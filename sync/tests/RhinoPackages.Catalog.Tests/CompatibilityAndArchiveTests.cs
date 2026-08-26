using System.IO.Compression;

namespace RhinoPackages.Catalog.Tests;

public class CompatibilityAndArchiveTests
{
    [Test]
    public void PreservesUnknownPlatformAndHostForAPublishedRhinoVersion()
    {
        var version = CompatibilityParser.ParsePublishedRhinoVersion("rh9_2-preview")
            ?? throw new InvalidOperationException("Rhino 9 should be published.");
        var result = CompatibilityParser.Create("linux-arm64", version, ["unknown"]);

        Assert.Multiple(() =>
        {
            Assert.That(result.Platform, Is.EqualTo("unknown"));
            Assert.That(result.PlatformRaw, Is.EqualTo("linux-arm64"));
            Assert.That(result.RhinoVersion, Is.EqualTo(new RhinoVersion("rh9_2-preview", 9)));
            Assert.That(result.Hosts, Is.EqualTo(new[] { "unknown" }));
        });
    }

    [TestCase("rh7", true)]
    [TestCase("rh8_0", true)]
    [TestCase("rh9.1", true)]
    [TestCase("any", true)]
    [TestCase("rh10", false)]
    [TestCase("unknown", false)]
    public void PublishesOnlyDisplayedRhinoVersionsAndUniversalPackages(
        string rawVersion,
        bool expected)
    {
        Assert.That(
            CompatibilityParser.ParsePublishedRhinoVersion(rawVersion) is not null,
            Is.EqualTo(expected));
    }

    [TestCase("readme.txt", "unknown")]
    [TestCase("nested/plugin.GHPY", "grasshopper")]
    public void DetectsPackageTypeFromArchive(string entry, string expected)
    {
        using var stream = CreateArchive(entry);

        var hosts = new ArchiveInspector().Inspect(stream);

        Assert.That(hosts, Is.EqualTo(new[] { expected }));
    }

    [Test]
    public void RejectsArchiveAboveEntryLimit()
    {
        using var stream = CreateArchive("one.txt", "two.txt");

        Assert.That(
            () => new ArchiveInspector(maximumEntries: 1).Inspect(stream),
            Throws.TypeOf<ArchiveLimitException>());
    }

    [Test]
    public void RejectsChunkedContentAboveByteLimit()
    {
        using var input = new MemoryStream(new byte[11]);
        using var output = new MemoryStream();

        Assert.That(
            async () => await YakRegistryClient.CopyBounded(input, output, 10, CancellationToken.None),
            Throws.TypeOf<ArchiveLimitException>());
    }

    private static MemoryStream CreateArchive(params string[] entries)
    {
        var stream = new MemoryStream();
        using (var archive = new ZipArchive(stream, ZipArchiveMode.Create, leaveOpen: true))
        {
            foreach (string entry in entries)
            {
                archive.CreateEntry(entry);
            }
        }

        stream.Position = 0;
        return stream;
    }
}
