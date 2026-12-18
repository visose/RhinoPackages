using NuGet.Versioning;
using System.Net.Http.Json;
using System.Text.Json;
using System.Web;

namespace RhinoPackages.Sync;

public class YakRegistryClient(HttpClient client) : IYakRegistry
{
    private static readonly Uri RegistryUri = new("https://yak.rhino3d.com/");
    private static readonly JsonSerializerOptions YakJson = new(CatalogJson.Options)
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower
    };
    private const long MaxSafeInteger = (1L << 53) - 1; // JavaScript's exact integer range.
    private int failures;
    public int InspectionFailures => failures;
    private readonly ArchiveInspector archives = new(client);

    public async Task<IReadOnlyList<YakIndexEntry>> FetchIndex(CancellationToken cancel)
    {
        var entries = await GetJson<IReadOnlyList<YakIndexEntry>>(
            new(RegistryUri, "packages"),
            cancel);
        return ValidateIndex(entries);
    }

    public async Task<Package?> Inspect(YakIndexEntry entry, Package? previous, CancellationToken cancel)
    {
        try
        {
            string name = Uri.EscapeDataString(entry.Name);
            var history = await GetJson<YakRelease[]>(new(RegistryUri, $"versions/{name}"), cancel);
            var releases = PublishedReleases(entry, history);
            if (releases.Length == 0)
            {
                return null;
            }

            var owners = await GetJson<Owner[]>(new(RegistryUri, $"packages/{name}/owners"), cancel);
            if (owners.Any(o => o is null || o.Id < 0 || string.IsNullOrWhiteSpace(o.Name)) ||
                owners.DistinctBy(o => o.Id).Count() != owners.Length)
            {
                throw new RegistryValidationException("Yak returned an invalid package owner.");
            }

            var inspected = await InspectReleases(releases, previous, cancel);
            var details = history.First(r => r.Version == releases[0].Version);
            return new(entry.Name, entry.Version, entry.UpdatedAt.ToUniversalTime(), entry.Authors.Trim(),
                [.. owners.Select(o => o with { Name = o.Name.Trim() }).OrderBy(o => o.Id)],
                entry.DownloadCount, details.Description?.Trim() ?? string.Empty,
                [.. (details.Keywords ?? []).Where(k => !string.IsNullOrWhiteSpace(k))
                    .Select(k => k.Trim()).Distinct(StringComparer.OrdinalIgnoreCase)
                    .Order(StringComparer.OrdinalIgnoreCase)],
                PackageStatus.Current, inspected,
                WeeklyDownloads(history),
                NormalizeWebUrl(details.IconUrl),
                NormalizeWebUrl(details.HomepageUrl), details.License?.Trim());
        }
        catch (Exception exception) when (IsExpectedFailure(exception, cancel))
        {
            throw new PackageInspectionException(
                $"Could not inspect package '{entry.Name}' version '{entry.Version}'.", exception);
        }
    }

    private async Task<List<Release>> InspectReleases(Release[] releases, Package? previous, CancellationToken cancel)
    {
        var targets = CompatibilityParser.Recommend(releases);
        var prior = previous?.Releases.ToDictionary(r => r.Version);
        var inspected = new List<Release>(releases.Length);
        foreach (var release in releases)
        {
            var cached = prior?.GetValueOrDefault(release.Version)?.Files;
            var files = new List<Distribution>(release.Files.Count);
            foreach (var file in release.Files)
            {
                // Recommendations change independently of the archive's contents.
                var old = cached?.FirstOrDefault(f => f.Filename == file.Filename &&
                    f.Url == file.Url && f.CreatedAt == file.CreatedAt && (file.Size is null || f.Size == file.Size));
                var updated = file with { Targets = targets.GetValueOrDefault(file) };
                if (old?.Hosts is { Count: > 0 } && old.InspectionFailed != true)
                {
                    updated = updated with { Hosts = old.Hosts, Size = file.Size ?? old.Size };
                }
                else if (updated.Targets is not null)
                {
                    updated = await InspectArchive(updated, cancel);
                }
                files.Add(updated);
            }
            inspected.Add(release with { Files = files });
        }
        return inspected;
    }

    // Yak reports rolling totals per release. Never publish a partial sum.
    private static long? WeeklyDownloads(YakRelease[] history)
    {
        long total = 0;
        foreach (var release in history)
        {
            long? count = release.Downloads?.LastWeek;
            if (count is null or < 0 || count > MaxSafeInteger - total)
            {
                return null;
            }
            total += count.Value;
        }
        return total;
    }

    private static Release[] PublishedReleases(YakIndexEntry entry, YakRelease[] history)
    {
        var versions = new HashSet<string>(StringComparer.Ordinal);
        foreach (var item in history)
        {
            if (item is null || !entry.Name.Equals(item.Name, StringComparison.OrdinalIgnoreCase) ||
                string.IsNullOrWhiteSpace(item.Version) || !versions.Add(item.Version) ||
                item.CreatedAt == default || item.Distributions.Count == 0)
            {
                throw new RegistryValidationException("Yak returned invalid release metadata.");
            }
        }
        if (!versions.Contains(entry.Version))
        {
            throw new RegistryValidationException("The indexed version is missing from the release history.");
        }

        return [.. history.Select(ToRelease)
            .Where(r => r.Files.Count > 0)
            .OrderBy(r => r.Prerelease)
            .ThenByDescending(r => NuGetVersion.TryParse(r.Version, out var v) ? v : null)
            .ThenByDescending(r => r.ReleasedAt)];
    }

    private static Release ToRelease(YakRelease release)
    {
        List<Distribution> files = [];
        var filenames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var item in release.Distributions.OrderBy(d => d?.Filename, StringComparer.Ordinal))
        {
            if (item is null || string.IsNullOrWhiteSpace(item.Filename) || !filenames.Add(item.Filename) ||
                string.IsNullOrWhiteSpace(item.Platform) || string.IsNullOrWhiteSpace(item.RhinoVersion))
            {
                throw new RegistryValidationException("Yak returned invalid distribution metadata.");
            }

            var rhino = CompatibilityParser.ParsePublishedRhinoVersion(item.RhinoVersion);
            if (rhino is null)
            {
                continue;
            }

            string? url = Uri.TryCreate(item.Url, UriKind.Absolute, out var uri) &&
                YakHandler.Allowed(uri) && uri.AbsolutePath.EndsWith(".yak", StringComparison.OrdinalIgnoreCase) &&
                !HasCredentials(uri)
                ? uri.AbsoluteUri : null;
            files.Add(new(item.Filename, CompatibilityParser.Platform(item.Platform), rhino, url,
                item.Size is > 0 and <= MaxSafeInteger ? item.Size : null, CreatedAt: item.CreatedAt));
        }
        return new(release.Version, release.CreatedAt.ToUniversalTime(), release.Prerelease, files);
    }

    private static IReadOnlyList<YakIndexEntry> ValidateIndex(IReadOnlyList<YakIndexEntry> entries)
    {
        if (entries.Count == 0)
        {
            throw new RegistryValidationException("The Yak package index is empty.");
        }

        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var entry in entries)
        {
            if (entry is null || entry.Authors is null || string.IsNullOrWhiteSpace(entry.Name) ||
                entry.Name is "." or ".." || entry.Name.Any(c => !char.IsAsciiLetterOrDigit(c) && c is not ('-' or '_' or '.')) ||
                string.IsNullOrWhiteSpace(entry.Version) || entry.UpdatedAt == default ||
                entry.DownloadCount is < 0 or > MaxSafeInteger)
            {
                throw new RegistryValidationException("The Yak package index contains an invalid entry.");
            }

            if (!names.Add(entry.Name))
            {
                throw new RegistryValidationException(
                    $"The Yak package index contains duplicate package '{entry.Name}'.");
            }
        }

        return [.. entries.OrderBy(entry => entry.Name, StringComparer.OrdinalIgnoreCase)];
    }

    private async Task<Distribution> InspectArchive(Distribution file, CancellationToken cancel)
    {
        try
        {
            if (!Uri.TryCreate(file.Url, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps)
            {
                throw new RegistryValidationException("A distribution URL must be absolute HTTPS.");
            }

            var (hosts, size) = await archives.Read(uri, cancel);
            return file with { Hosts = hosts, Size = file.Size ?? size };
        }
        catch (Exception exception) when (
            exception is OutOfMemoryException || IsExpectedFailure(exception, cancel))
        {
            Interlocked.Increment(ref failures);
            Console.Error.WriteLine($"Could not inspect {file.Filename.ReplaceLineEndings(" ")} " +
                $"({exception.GetType().Name}); host compatibility is unknown.");
            return file with { Hosts = ["unknown"], InspectionFailed = true };
        }
    }

    private async Task<T> GetJson<T>(Uri uri, CancellationToken cancel) =>
        await client.GetFromJsonAsync<T>(uri, YakJson, cancel) ??
        throw new RegistryValidationException("Yak returned an empty JSON response.");

    private static string? NormalizeWebUrl(string? rawUrl)
    {
        if (Uri.TryCreate(rawUrl, UriKind.Absolute, out var uri) &&
            (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp) && !HasCredentials(uri))
        {
            return uri.AbsoluteUri;
        }

        return null;
    }

    private static bool HasCredentials(Uri uri) =>
        uri.UserInfo.Length > 0 || (uri.Query.Length > 0 &&
            uri.Query[1..].Split('&').Any(pair => HttpUtility.UrlDecode(pair.Split('=', 2)[0]).ToLowerInvariant() is
                "token" or "access_token" or "api_key" or "apikey" or "password" or
                "sig" or "signature" or "x-amz-signature" or "x-goog-signature"));

    private static bool IsExpectedFailure(Exception exception, CancellationToken cancel) =>
        exception is RegistryValidationException or ArchiveLimitException or
            HttpRequestException or IOException or InvalidDataException or JsonException ||
        exception is OperationCanceledException && !cancel.IsCancellationRequested;
}
