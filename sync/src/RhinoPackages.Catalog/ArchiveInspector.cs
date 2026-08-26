using System.IO.Compression;

namespace RhinoPackages.Catalog;

internal class ArchiveInspector(int maximumEntries = 10_000)
{
    public IReadOnlyList<string> Inspect(Stream stream)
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
            : hosts.Order(StringComparer.Ordinal).ToArray();
    }
}
