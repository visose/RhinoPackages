namespace RhinoPackages.Catalog.Tests;

public class FileCatalogStoreTests
{
    [Test]
    public async Task MissingFileCanBeWrittenReadAndReplaced()
    {
        string directory = CreateDirectory();
        try
        {
            string path = Path.Combine(directory, "catalog.json");
            var store = new FileCatalogStore(path);
            Assert.That(await store.Load(CancellationToken.None), Is.Null);

            await store.Publish(TestData.Catalog(TestData.Package("First")), CancellationToken.None);
            await store.Publish(TestData.Catalog(TestData.Package("Second")), CancellationToken.None);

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

    private static string CreateDirectory()
    {
        string path = Path.Combine(Path.GetTempPath(), $"RhinoPackages-{Guid.NewGuid():N}");
        Directory.CreateDirectory(path);
        return path;
    }
}
