using System.IO.Compression;

namespace RhinoPackages.Sync.Tests;

public class CompatibilityAndArchiveTests
{
    [Test]
    public void PreservesUnknownPlatformAndHostForAPublishedRhinoVersion()
    {
        var version = CompatibilityParser.ParsePublishedRhinoVersion("rh9_2-preview")
            ?? throw new InvalidOperationException("Rhino 9 should be published.");
        string result = CompatibilityParser.Platform("linux-arm64");

        Assert.Multiple(() =>
        {
            Assert.That(result, Is.EqualTo("unknown"));
            Assert.That(version, Is.EqualTo(new RhinoVersion("rh9_2-preview", 9, 2)));
        });
    }

    [TestCase("rh7", true)]
    [TestCase("rh8_0", true)]
    [TestCase("rh9.1", true)]
    [TestCase("any", true)]
    [TestCase("rh6", true)]
    [TestCase("rh4_0", true)]
    [TestCase("rh10", false)]
    public void KeepsOlderTagsThatCanServeCurrentRhinoVersions(
        string rawVersion,
        bool expected)
    {
        Assert.That(
            CompatibilityParser.ParsePublishedRhinoVersion(rawVersion) is not null,
            Is.EqualTo(expected));
    }

    [TestCase("unknown")]
    [TestCase("rh8_12345678901")]
    public void MalformedTargetsAreNotTreatedAsUnsupportedOrUniversal(string target)
    {
        Assert.That(() => CompatibilityParser.ParsePublishedRhinoVersion(target),
            Throws.TypeOf<RegistryValidationException>());
    }

    [TestCase("readme.txt", "unknown")]
    [TestCase("nested/plugin.GHPY", "grasshopper")]
    public void DetectsPackageTypeFromArchive(string entry, string expected)
    {
        using var stream = CreateArchive(entry);

        var hosts = ArchiveInspector.Inspect(stream);

        Assert.That(hosts, Is.EqualTo([expected]));
    }

    [TestCase(30)]
    [TestCase(64)]
    [TestCase(161)]
    public async Task KeepsOnlyTheFinalWindowAndRejectsExcessBytes(int length)
    {
        byte[] bytes = [.. Enumerable.Range(0, length).Select(n => (byte)n)];
        using var stream = new MemoryStream(bytes);
        using var suffix = await ArchiveTail.ReadSuffix(stream, 64, length, default);
        Assert.That(suffix.Length, Is.EqualTo(length));
        Assert.That(suffix.ToArray(), Is.EqualTo(bytes.TakeLast(64)));
        stream.Position = 0;
        Assert.That(async () => await ArchiveTail.ReadSuffix(stream, 64, length - 1, default),
            Throws.TypeOf<ArchiveLimitException>());
    }

    [Test]
    public void RejectsArchiveAboveEntryLimit()
    {
        using var stream = CreateArchive("one.txt", "two.txt");

        Assert.That(
            () => ArchiveInspector.Inspect(stream, maximumEntries: 1),
            Throws.TypeOf<ArchiveLimitException>());
    }

    [Test]
    public void OnlyRecommendsTheBestAvailableFileForEachTarget()
    {
        Distribution win = new("win.yak", "windows", new("rh8_21", 8, 21));
        Distribution both = new("both.yak", "any", new("rh8", 8));
        Distribution old = new("old.yak", "any", new("rh7", 7));
        Distribution beta = new("preview.yak", "any", new("any"));
        var sameFileInOldRelease = win with { };
        var targets = CompatibilityParser.Recommend([
            new("2.0", TestData.Now, false, [both, win]),
            new("1.0", TestData.Now, false, [old, sameFileInOldRelease]),
            new("3.0-beta", TestData.Now, true, [beta])]);
        Assert.That(targets.ContainsKey(sameFileInOldRelease), Is.False);
        Assert.That(targets[win], Is.EqualTo([new Target(8, "windows"), new Target(9, "windows")]));
        Assert.That(targets[both], Is.EqualTo([
            new Target(8, "windows", 20), new Target(8, "macos"), new Target(9, "macos")]));
        Assert.That(targets[old].Select(t => t.Major), Is.EqualTo([7, 7]));
        Assert.That(targets.ContainsKey(beta), Is.False);
    }

    [Test]
    public void PrefersVersionThenPlatformAndKeepsEarlierServiceReleaseChoices()
    {
        Distribution common = new("both.yak", "any", new("rh8_21", 8, 21));
        Distribution win = new("win.yak", "windows", new("rh8_21", 8, 21));
        Distribution mac = new("mac.yak", "macos", new("rh8_10", 8, 10));
        Distribution old = new("old.yak", "any", new("rh6_30", 6, 30));
        Distribution beta = new("beta.yak", "windows", new("rh9_2", 9, 2));
        var targets = CompatibilityParser.Recommend([
            new("2.0", TestData.Now, false, [common, win, mac]),
            new("1.0", TestData.Now, false, [old]),
            new("3.0-beta", TestData.Now, true, [beta])]);
        Assert.That(targets[win], Is.EqualTo([new Target(8, "windows"), new Target(9, "windows")]));
        Assert.That(targets[common], Is.EqualTo([new Target(8, "macos"), new Target(9, "macos")]));
        Assert.That(targets[mac], Is.EqualTo([new Target(8, "macos", 20)]));
        Assert.That(targets[old], Is.EqualTo([new Target(7, "windows"), new Target(7, "macos"),
            new Target(8, "windows", 20), new Target(8, "macos", 9)]));
        Assert.That(targets[beta], Is.EqualTo([new Target(9, "windows", TargetedOnly: true)]));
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
