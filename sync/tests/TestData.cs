namespace RhinoPackages.Sync.Tests;

internal static class TestData
{
    public static readonly DateTimeOffset Now = new(2026, 8, 13, 12, 0, 0, TimeSpan.Zero);

    public static YakIndexEntry Entry(string id, string version = "1.0.0", long downloads = 10) =>
        new($"{id} Author", downloads, id, Now.AddHours(-1), version);

    public static Package Package(string id, PackageStatus status = PackageStatus.Current) => new(
        id, "1.0.0", Now.AddHours(-1), $"{id} Author", [new(1, "Owner")], 10,
        "Description", ["keyword"], status,
        [new("1.0.0", Now.AddDays(-1), false, [
            new($"{id}.yak", "windows", new("rh8", 8),
                $"https://files.mcneel.com/{id}.yak", null, [new(8, "windows"), new(9, "windows")], ["rhino"])])], Weekly: 2);

    public static Catalog Catalog(params Package[] packages) => new(3, Now, packages.Length, packages);
}

internal class FakeRegistry(IReadOnlyList<YakIndexEntry> entries) : IYakRegistry
{
    public Dictionary<string, Exception> Failures { get; } = [];

    public Task<IReadOnlyList<YakIndexEntry>> FetchIndex(CancellationToken cancel) =>
        Task.FromResult(entries);

    public Task<Package?> Inspect(YakIndexEntry entry, IReadOnlyList<Release>? previous,
        IReadOnlyList<Owner>? owners, CancellationToken cancel)
    {
        if (Failures.TryGetValue(entry.Name, out var failure))
        {
            throw failure;
        }
        return Task.FromResult<Package?>(entry.Name == "Unsupported"
            ? null
            : TestData.Package(entry.Name) with { Downloads = entry.DownloadCount, Owners = owners ?? [] });
    }
}
