using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Logging;

namespace RhinoPackages.Catalog;

public class YakRegistryClient(
    HttpClient client,
    ILogger<YakRegistryClient>? logger = null) : IYakRegistry
{
    internal const long MaximumArchiveBytes = 768L * 1024 * 1024;
    private const int ArchiveConcurrency = 8;
    private const long ConcurrentArchiveBytes = 64L * 1024 * 1024;
    private static readonly Uri RegistryUri = new("https://yak.rhino3d.com/");
    private readonly SemaphoreSlim archiveSlots = new(ArchiveConcurrency, ArchiveConcurrency);
    private readonly SemaphoreSlim largeArchiveSlot = new(1, 1);

    public async Task<IReadOnlyList<YakIndexEntry>> FetchIndex(CancellationToken cancel)
    {
        var entries = await GetJson<IReadOnlyList<YakIndexEntry>>(
            new(RegistryUri, "packages"),
            cancel);
        return ValidateIndex(entries);
    }

    public async Task<InspectedPackage> Inspect(YakIndexEntry entry, CancellationToken cancel)
    {
        try
        {
            string name = Uri.EscapeDataString(entry.Name);
            string version = Uri.EscapeDataString(entry.Version);
            var detailsTask = GetJson<YakPackageDetails>(
                new(RegistryUri, $"versions/{name}/{version}"),
                cancel);
            var ownersTask = GetJson<IReadOnlyList<YakOwner>>(
                new(RegistryUri, $"packages/{name}/owners"),
                cancel);

            await Task.WhenAll(detailsTask, ownersTask);
            var details = await detailsTask;
            var owners = await ownersTask;
            ValidateDetails(details);
            if (owners.Any(owner => owner.Id < 0 || string.IsNullOrWhiteSpace(owner.Name)))
            {
                throw new RegistryValidationException("Yak returned an invalid package owner.");
            }

            var distributions = details.Distributions
                .OrderBy(distribution => distribution.Platform, StringComparer.Ordinal)
                .ThenBy(distribution => distribution.RhinoVersion, StringComparer.Ordinal)
                .ThenBy(distribution => distribution.Filename, StringComparer.Ordinal)
                .ThenBy(distribution => distribution.Url, StringComparer.Ordinal)
                .ToArray();
            var compatibility = new List<Compatibility>(distributions.Length);
            foreach (var distribution in distributions)
            {
                var rhinoVersion = CompatibilityParser.ParsePublishedRhinoVersion(
                    distribution.RhinoVersion);
                if (rhinoVersion is null)
                {
                    continue;
                }

                var hosts = await InspectArchive(
                    distribution.Url,
                    distribution.Filename,
                    cancel);
                compatibility.Add(CompatibilityParser.Create(
                    distribution.Platform,
                    rhinoVersion,
                    hosts));
            }

            return new(
                details.CreatedAt.ToUniversalTime(),
                details.Description?.Trim() ?? string.Empty,
                (details.Keywords ?? [])
                    .Where(keyword => !string.IsNullOrWhiteSpace(keyword))
                    .Select(keyword => keyword.Trim())
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .Order(StringComparer.OrdinalIgnoreCase)
                    .ToArray(),
                details.Prerelease,
                NormalizeWebUrl(details.HomepageUrl),
                NormalizeWebUrl(details.IconUrl),
                owners
                    .Select(owner => new Owner(owner.Id, owner.Name.Trim()))
                    .OrderBy(owner => owner.Name, StringComparer.OrdinalIgnoreCase)
                    .ThenBy(owner => owner.Id)
                    .ToArray(),
                compatibility);
        }
        catch (Exception exception) when (IsExpectedFailure(exception, cancel))
        {
            throw new PackageInspectionException(
                $"Could not inspect package '{entry.Name}' version '{entry.Version}'.",
                exception);
        }
    }

    internal static IReadOnlyList<YakIndexEntry> ValidateIndex(
        IReadOnlyList<YakIndexEntry>? entries)
    {
        if (entries is null || entries.Count == 0)
        {
            throw new RegistryValidationException("The Yak package index is empty.");
        }

        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var entry in entries)
        {
            if (entry.Authors is null || string.IsNullOrWhiteSpace(entry.Name) ||
                string.IsNullOrWhiteSpace(entry.Version) || entry.UpdatedAt == default ||
                entry.DownloadCount < 0)
            {
                throw new RegistryValidationException("The Yak package index contains an invalid entry.");
            }

            if (!names.Add(entry.Name))
            {
                throw new RegistryValidationException(
                    $"The Yak package index contains duplicate package '{entry.Name}'.");
            }
        }

        return entries.OrderBy(entry => entry.Name, StringComparer.OrdinalIgnoreCase).ToArray();
    }

    internal static async Task CopyBounded(
        Stream input,
        Stream output,
        long maximumBytes,
        CancellationToken cancel)
    {
        byte[] buffer = new byte[81_920];
        long total = 0;
        int read;
        while ((read = await input.ReadAsync(buffer.AsMemory(), cancel)) != 0)
        {
            total += read;
            if (total > maximumBytes)
            {
                throw new ArchiveLimitException(
                    $"Archive exceeded the {maximumBytes}-byte download limit.");
            }

            await output.WriteAsync(buffer.AsMemory(0, read), cancel);
        }
    }

    private async Task<IReadOnlyList<string>> InspectArchive(
        string rawUrl,
        string filename,
        CancellationToken cancel)
    {
        try
        {
            return await InspectArchiveCore(rawUrl, cancel);
        }
        catch (Exception exception) when (
            exception is OutOfMemoryException || IsExpectedFailure(exception, cancel))
        {
            logger?.LogWarning(
                "Could not inspect distribution {Filename} ({FailureType}); host compatibility is unknown.",
                filename,
                exception.GetType().Name);
            return ["unknown"];
        }
    }

    private async Task<IReadOnlyList<string>> InspectArchiveCore(
        string rawUrl,
        CancellationToken cancel)
    {
        if (!Uri.TryCreate(rawUrl, UriKind.Absolute, out var uri) ||
            uri.Scheme != Uri.UriSchemeHttps)
        {
            throw new RegistryValidationException("A distribution URL must be absolute HTTPS.");
        }

        using var response = await client.GetAsync(uri, HttpCompletionOption.ResponseHeadersRead, cancel);
        response.EnsureSuccessStatusCode();
        long? contentLength = response.Content.Headers.ContentLength;
        if (contentLength > MaximumArchiveBytes)
        {
            throw new ArchiveLimitException("The archive is larger than the download limit.");
        }

        bool useLargeArchiveSlot = contentLength is null ||
            contentLength > ConcurrentArchiveBytes;
        if (useLargeArchiveSlot)
        {
            await largeArchiveSlot.WaitAsync(cancel);
        }

        int slots = useLargeArchiveSlot ? ArchiveConcurrency : 1;
        int acquiredSlots = 0;
        try
        {
            while (acquiredSlots < slots)
            {
                await archiveSlots.WaitAsync(cancel);
                acquiredSlots++;
            }

            int capacity = contentLength is long length
                ? checked((int)length)
                : 0;
            using var archiveStream = new MemoryStream(capacity);
            await using var input = await response.Content.ReadAsStreamAsync(cancel);
            await CopyBounded(input, archiveStream, MaximumArchiveBytes, cancel);
            archiveStream.Position = 0;
            return new ArchiveInspector().Inspect(archiveStream);
        }
        finally
        {
            if (acquiredSlots > 0)
            {
                archiveSlots.Release(acquiredSlots);
            }

            if (useLargeArchiveSlot)
            {
                largeArchiveSlot.Release();
            }
        }
    }

    private async Task<T> GetJson<T>(Uri uri, CancellationToken cancel) =>
        await client.GetFromJsonAsync<T>(uri, CatalogJson.Options, cancel) ??
        throw new RegistryValidationException("Yak returned an empty JSON response.");

    private static string? NormalizeWebUrl(string? rawUrl)
    {
        if (Uri.TryCreate(rawUrl, UriKind.Absolute, out var uri) &&
            (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp))
        {
            return uri.AbsoluteUri;
        }

        return null;
    }

    private static void ValidateDetails(YakPackageDetails details)
    {
        if (details.CreatedAt == default || details.Distributions.Count == 0 ||
            details.Distributions.Any(distribution =>
                string.IsNullOrWhiteSpace(distribution.Url) ||
                string.IsNullOrWhiteSpace(distribution.Platform) ||
                string.IsNullOrWhiteSpace(distribution.RhinoVersion)))
        {
            throw new RegistryValidationException("Yak returned invalid package details.");
        }
    }

    private static bool IsExpectedFailure(Exception exception, CancellationToken cancel) =>
        exception is RegistryValidationException or ArchiveLimitException or
            HttpRequestException or HttpIOException or InvalidDataException or JsonException ||
        exception is OperationCanceledException && !cancel.IsCancellationRequested;

}
