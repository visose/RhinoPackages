using Microsoft.Extensions.Logging;

namespace RhinoPackages.Catalog;

public class CatalogSyncService(
    IYakRegistry registry,
    ICatalogStore store,
    ILogger<CatalogSyncService> logger)
{
    private const int Concurrency = 8;

    public async Task Run(CancellationToken cancel = default)
    {
        var priorCatalog = await store.Load(cancel);
        var entries = await registry.FetchIndex(cancel);
        DateTimeOffset fetchedAt = DateTimeOffset.UtcNow;
        var previous = priorCatalog?.Packages.ToDictionary(
            package => package.Id,
            StringComparer.OrdinalIgnoreCase) ??
            new Dictionary<string, Package>(StringComparer.OrdinalIgnoreCase);
        var results = new Package?[entries.Count];

        await Parallel.ForEachAsync(
            Enumerable.Range(0, entries.Count),
            new ParallelOptions
            {
                MaxDegreeOfParallelism = Concurrency,
                CancellationToken = cancel
            },
            async (index, token) =>
            {
                var entry = entries[index];
                previous.TryGetValue(entry.Name, out var prior);
                results[index] = await Process(entry, prior, token);
            });

        var packages = results.OfType<Package>().ToArray();
        var catalog = new Catalog(2, fetchedAt, packages);

        await store.Publish(catalog, cancel);
        logger.LogInformation(
            "Published {PublishedCount} packages from {RegistryCount} Yak entries.",
            packages.Length,
            entries.Count);
    }

    private async Task<Package?> Process(
        YakIndexEntry entry,
        Package? prior,
        CancellationToken cancel)
    {
        if (prior is not null &&
            prior.Version.Equals(entry.Version, StringComparison.Ordinal) &&
            prior.SourceUpdatedAt == entry.UpdatedAt)
        {
            return prior with
            {
                Authors = entry.Authors.Trim(),
                Downloads = entry.DownloadCount,
                SourceUpdatedAt = entry.UpdatedAt.ToUniversalTime(),
                Status = PackageStatus.Current
            };
        }

        try
        {
            var inspected = await registry.Inspect(entry, cancel);
            if (inspected.Compatibility.Count == 0)
            {
                return null;
            }

            return new Package(
                entry.Name,
                entry.Version,
                inspected.ReleasedAt,
                entry.UpdatedAt.ToUniversalTime(),
                entry.Authors.Trim(),
                inspected.Owners,
                entry.DownloadCount,
                inspected.Description,
                inspected.Keywords,
                inspected.Prerelease,
                PackageStatus.Current,
                inspected.Compatibility,
                inspected.IconUrl,
                inspected.HomepageUrl);
        }
        catch (PackageInspectionException exception)
        {
            logger.LogWarning(exception, "Could not inspect package {PackageId}.", entry.Name);
            return prior is null
                ? null
                : prior with
                {
                    Authors = entry.Authors.Trim(),
                    Downloads = entry.DownloadCount,
                    Status = PackageStatus.Stale
                };
        }
    }
}
