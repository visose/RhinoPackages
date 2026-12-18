namespace RhinoPackages.Sync;

public class CatalogSyncService(IYakRegistry registry)
{
    private const double MinimumCoverage = 0.8;

    public async Task<Catalog> Run(Catalog? prior, CancellationToken cancel = default)
    {
        var entries = await registry.FetchIndex(cancel);
        if (prior is not null && entries.Count < prior.SourceCount * MinimumCoverage)
        {
            throw new RegistryValidationException(
                $"Registry fell from {prior.SourceCount} to {entries.Count} entries. Review before rebuilding.");
        }

        var fetchedAt = DateTimeOffset.UtcNow;
        var previous = prior?.Packages.ToDictionary(p => p.Id, StringComparer.OrdinalIgnoreCase)
            ?? new(StringComparer.OrdinalIgnoreCase);
        var results = new Package?[entries.Count];
        await Parallel.ForEachAsync(
            Enumerable.Range(0, entries.Count),
            new ParallelOptions { MaxDegreeOfParallelism = 8, CancellationToken = cancel },
            async (index, token) =>
            {
                var entry = entries[index];
                previous.TryGetValue(entry.Name, out var old);
                try
                {
                    results[index] = await registry.Inspect(entry, old, token);
                }
                catch (PackageInspectionException exception)
                {
                    Console.Error.WriteLine(
                        $"Could not refresh {entry.Name}: {exception.GetBaseException().GetType().Name}");
                    if (old is not null)
                    {
                        results[index] = old with
                        {
                            Id = entry.Name,
                            Status = PackageStatus.Stale,
                            Downloads = entry.DownloadCount,
                            Weekly = null
                        };
                    }
                }
            });

        var packages = results.OfType<Package>().ToArray();
        int stale = packages.Count(p => p.Status == PackageStatus.Stale);
        int current = packages.Length - stale;
        if (current == 0 || current < entries.Count * MinimumCoverage)
        {
            throw new RegistryValidationException(
                $"Only {current}/{entries.Count} packages refreshed successfully. Review synchronization logs.");
        }

        int added = packages.Count(p => !previous.ContainsKey(p.Id));
        int changed = packages.Count(p => previous.TryGetValue(p.Id, out var old) &&
            (p.Version != old.Version || p.SourceUpdatedAt != old.SourceUpdatedAt));
        int removed = previous.Count + added - packages.Length;
        Console.WriteLine($"{packages.Length}/{entries.Count} packages. " +
            $"Added {added}, changed {changed}, removed {removed}, stale {stale}.");
        return new(3, fetchedAt, entries.Count, packages);
    }
}
