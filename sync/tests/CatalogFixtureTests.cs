using System.Text.Json;

namespace RhinoPackages.Sync.Tests;

public class CatalogFixtureTests
{
    [Test]
    public async Task WritesDeterministicCatalogForTheWebsiteBuild()
    {
        var now = TestData.Now;
        var first = TestData.Package("Example") with
        {
            Version = "2.0.0",
            Downloads = 900,
            Weekly = 70,
            Description = "An **example** package.\n\n- One\n- Two",
            HomepageUrl = "https://example.com",
            License = "MIT",
            Releases = [
                new("2.0.0", now.AddDays(-1), false, [
                    new("Example-rh9.yak", "any", new("rh9_2", 9, 2),
                        "https://files.mcneel.com/Example-rh9.yak", 123456,
                        [new(9, "windows"), new(9, "macos")], ["grasshopper", "rhino"], now.AddDays(-1))]),
                new("1.0.0", now.AddDays(-92), false, [
                    new("Example-rh8.yak", "windows", new("rh8", 8),
                        "https://files.mcneel.com/Example-rh8.yak", null,
                        [new(8, "windows"), new(9, "windows", 1)], ["rhino"])])]
        };
        var second = TestData.Package("Preview", PackageStatus.Stale);
        var catalog = TestData.Catalog(first, second with
        {
            Version = "2.0-beta",
            Weekly = null,
            Releases = [second.Releases[0] with { Version = "2.0-beta", Prerelease = true }]
        });
        string path = Path.GetFullPath("../../../fixture.json", TestContext.CurrentContext.TestDirectory);
        var store = new FileCatalogStore(path);
        await store.Publish(catalog, CancellationToken.None);
        var loaded = await store.Load(CancellationToken.None) ?? throw new InvalidDataException();
        Assert.That(await File.ReadAllTextAsync(path), Is.EqualTo(JsonSerializer.Serialize(loaded, CatalogJson.Options)));
    }
}
