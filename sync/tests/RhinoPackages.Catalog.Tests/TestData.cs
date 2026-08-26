using Microsoft.Extensions.Logging.Abstractions;

namespace RhinoPackages.Catalog.Tests;

internal static class TestData
{
    public static readonly DateTimeOffset Now = new(2026, 8, 13, 12, 0, 0, TimeSpan.Zero);

    public static YakIndexEntry Entry(
        string id,
        string version = "1.0.0",
        long downloads = 10,
        DateTimeOffset? updatedAt = null) => new(
            $"{id} Author",
            downloads,
            id,
            updatedAt ?? Now.AddHours(-1),
            version);

    public static InspectedPackage Inspected() => new(
        Now.AddDays(-1),
        "Description",
        ["keyword"],
        false,
        "https://example.com/",
        null,
        [new(1, "Owner")],
        [new("windows", "win", new("rh8", 8), ["rhino"])]);

    public static Package Package(string id, PackageStatus status = PackageStatus.Current) => new(
        id,
        "1.0.0",
        Now.AddDays(-1),
        Now.AddHours(-1),
        $"{id} Author",
        [new(1, "Owner")],
        10,
        "Description",
        ["keyword"],
        false,
        status,
        [new("windows", "win", new("rh8", 8), ["rhino"])]);

    public static Catalog Catalog(params Package[] packages) => new(2, Now, packages);

    public static CatalogSyncService Service(IYakRegistry registry, FakeStore store) => new(
        registry,
        store,
        NullLogger<CatalogSyncService>.Instance);
}

internal class FakeRegistry(IReadOnlyList<YakIndexEntry> entries) : IYakRegistry
{
    public Dictionary<string, InspectedPackage> Inspections { get; } =
        new(StringComparer.OrdinalIgnoreCase);

    public HashSet<string> Failures { get; } = new(StringComparer.OrdinalIgnoreCase);

    public Exception? UnexpectedFailure { get; init; }

    public int InspectCount { get; private set; }

    public Task<IReadOnlyList<YakIndexEntry>> FetchIndex(CancellationToken cancel) =>
        Task.FromResult<IReadOnlyList<YakIndexEntry>>(entries
            .OrderBy(entry => entry.Name, StringComparer.OrdinalIgnoreCase)
            .ToArray());

    public Task<InspectedPackage> Inspect(YakIndexEntry entry, CancellationToken cancel)
    {
        InspectCount++;
        return UnexpectedFailure is not null
            ? Task.FromException<InspectedPackage>(UnexpectedFailure)
            : Failures.Contains(entry.Name)
                ? Task.FromException<InspectedPackage>(new PackageInspectionException("fixture failure"))
                : Task.FromResult(Inspections[entry.Name]);
    }
}

internal class FakeStore(Catalog? initial = null) : ICatalogStore
{
    public Catalog? Catalog { get; private set; } = initial;

    public Task<Catalog?> Load(CancellationToken cancel) => Task.FromResult(Catalog);

    public Task Publish(Catalog catalog, CancellationToken cancel)
    {
        Catalog = catalog;
        return Task.CompletedTask;
    }
}
