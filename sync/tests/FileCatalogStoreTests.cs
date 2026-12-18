using System.Text.Json;

namespace RhinoPackages.Sync.Tests;

public class FileCatalogStoreTests
{
    [Test]
    public async Task MissingFileCanBeWrittenReadAndReplaced()
    {
        string directory = Directory.CreateTempSubdirectory().FullName;
        try
        {
            string path = Path.Combine(directory, "catalog.json");
            var store = new FileCatalogStore(path);
            Assert.That(await store.Load(CancellationToken.None), Is.Null);

            await store.Publish(TestData.Catalog(TestData.Package("First")), CancellationToken.None);
            await store.Publish(TestData.Catalog(TestData.Package("Second")), CancellationToken.None);

            var invalid = TestData.Catalog(TestData.Package("Invalid")) with { SchemaVersion = 2 };
            Assert.That(async () => await store.Publish(invalid, default), Throws.TypeOf<JsonException>());
            Assert.That(async () => await store.Publish(TestData.Catalog(TestData.Package("Third")), new(true)),
                Throws.InstanceOf<OperationCanceledException>());

            var loaded = await store.Load(CancellationToken.None);
            Assert.That(loaded?.Packages.Single().Id, Is.EqualTo("Second"));
            string json = await File.ReadAllTextAsync(path);
            Assert.That(json.TrimStart(), Does.StartWith("{"));
            Assert.That(json, Does.Contain("\"status\":\"current\""));
            Assert.That(json, Does.Not.Contain("iconUrl"));
            Assert.That(json, Does.Not.Contain("homepageUrl"));
            Assert.That(Directory.GetFiles(directory, "*.tmp"), Is.Empty);
        }
        finally
        {
            Directory.Delete(directory, recursive: true);
        }
    }

    [Test]
    public void RejectsInvalidPriorState()
    {
        var package = TestData.Package("Example");
        var release = package.Releases[0];
        foreach (var catalog in new[]
        {
            TestData.Catalog(package) with { SchemaVersion = 2 },
            TestData.Catalog(package, package),
            TestData.Catalog(package with { Releases = [release, release] }),
            TestData.Catalog(package with { Releases = [release with { Files = [release.Files[0], release.Files[0]] }] }),
            TestData.Catalog(package with { Weekly = -1 })
        })
        {
            Assert.That(() => CatalogJson.Validate(catalog), Throws.TypeOf<JsonException>());
        }
    }
}
