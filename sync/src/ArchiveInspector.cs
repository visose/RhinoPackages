using System.IO.Compression;
using System.Net;

namespace RhinoPackages.Sync;

internal class ArchiveLimitException(string message) : IOException(message);

internal class ArchiveInspector(HttpClient client)
{
    internal const long MaximumArchiveBytes = 768L * 1024 * 1024;
    private const int FirstRange = 64 * 1024;
    private const int MaximumRange = 8 * 1024 * 1024;
    private readonly SemaphoreSlim fullTransfer = new(1, 1);

    public async Task<(IReadOnlyList<string> Hosts, long Size)> Read(Uri uri, CancellationToken cancel)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancel);
        timeout.CancelAfter(TimeSpan.FromMinutes(5));
        return await ReadDirectory(uri, FirstRange, timeout.Token);
    }

    private async Task<(IReadOnlyList<string> Hosts, long Size)> ReadDirectory(Uri uri, int bytes, CancellationToken cancel)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, uri);
        request.Headers.Range = new(null, bytes);
        request.Headers.AcceptEncoding.ParseAdd("identity");
        using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancel);
        response.EnsureSuccessStatusCode();
        var content = response.Content;
        if (response.StatusCode == HttpStatusCode.OK)
        {
            if (content.Headers.ContentLength > MaximumArchiveBytes)
            {
                throw new ArchiveLimitException("The archive is larger than the download limit.");
            }

            // Limit simultaneous full transfers even though only their tails are retained.
            await fullTransfer.WaitAsync(cancel);
            try
            {
                await using var stream = await content.ReadAsStreamAsync(cancel);
                int capacity = (int)Math.Clamp(content.Headers.ContentLength ?? MaximumRange, 1, MaximumRange);
                using var suffix = await ArchiveTail.ReadSuffix(stream, capacity, MaximumArchiveBytes, cancel);
                if (content.Headers.ContentLength is long expected && suffix.Length != expected)
                {
                    throw new InvalidDataException("Incomplete archive.");
                }
                return (Inspect(suffix), suffix.Length);
            }
            finally
            {
                fullTransfer.Release();
            }
        }

        var range = content.Headers.ContentRange;
        if (response.StatusCode != HttpStatusCode.PartialContent ||
            range?.Unit != "bytes" || range.From is not long start ||
            range.Length is not long total || range.To != total - 1 ||
            start != Math.Max(0, total - bytes) ||
            content.Headers.ContentLength is long length && length != total - start)
        {
            throw new InvalidDataException("Invalid archive range.");
        }

        byte[] tail = new byte[total - start];
        await using var input = await content.ReadAsStreamAsync(cancel);
        await input.ReadExactlyAsync(tail, cancel);
        using var directory = new ArchiveTail(tail, start);
        try
        {
            return (Inspect(directory), total);
        }
        catch (InvalidDataException) when (start > 0 && bytes == FirstRange)
        {
            return await ReadDirectory(uri, MaximumRange, cancel);
        }
    }

    public static IReadOnlyList<string> Inspect(Stream stream, int maximumEntries = 10_000)
    {
        using var archive = new ZipArchive(stream, ZipArchiveMode.Read, leaveOpen: true);
        if (archive.Entries.Count > maximumEntries)
        {
            throw new ArchiveLimitException(
                $"Archive contains {archive.Entries.Count} entries; the limit is {maximumEntries}.");
        }

        var hosts = new HashSet<string>(StringComparer.Ordinal);
        foreach (var entry in archive.Entries)
        {
            switch (Path.GetExtension(entry.FullName).ToLowerInvariant())
            {
                case ".rhp":
                    hosts.Add("rhino");
                    break;
                case ".gha" or ".ghpy":
                    hosts.Add("grasshopper");
                    break;
            }
        }

        return hosts.Count == 0
            ? ["unknown"]
            : [.. hosts.Order(StringComparer.Ordinal)];
    }
}
