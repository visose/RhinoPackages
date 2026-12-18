using System.IO.Compression;
using System.Net;
using System.Text;
using System.Text.Json;

namespace RhinoPackages.Sync.Tests;

public class ArchiveRefreshTests
{
    [TestCase(0, 2)]
    [TestCase(1500, 4)]
    public async Task RequestsLargerTailsOnlyWhenTheDirectoryDoesNotFit(int files, int requests)
    {
        var handler = new YakHandler(extraFiles: files);
        using var client = new HttpClient(handler);
        var inspected = await new YakRegistryClient(client).Inspect(TestData.Entry("Alpha"), null, default)
            ?? throw new InvalidOperationException();

        Assert.That(inspected.Weekly, Is.EqualTo(6));
        Assert.That(handler.ArchiveRequests, Is.EqualTo(requests));
        Assert.That(inspected.Releases[0].Files.SelectMany(item => item.Hosts ?? []),
            Is.EqualTo(["rhino", "grasshopper"]));
    }

    [TestCase(ArchiveFailure.MissingUrl, 1)]
    [TestCase(ArchiveFailure.Oversized, 2)]
    [TestCase(ArchiveFailure.Truncated, 2)]
    [TestCase(ArchiveFailure.OutOfMemory, 2)]
    public async Task ArchiveFailureOnlyAffectsThatDistribution(ArchiveFailure failure, int requests)
    {
        var handler = new YakHandler(failure);
        using var client = new HttpClient(handler);
        var inspected = await new YakRegistryClient(client).Inspect(TestData.Entry("Alpha"), null, default)
            ?? throw new InvalidOperationException();

        Assert.Multiple(() =>
        {
            Assert.That(handler.ArchiveRequests, Is.EqualTo(requests));
            Assert.That(inspected.Description, Is.EqualTo("Description"));
            Assert.That(inspected.IconUrl, Is.Null);
            Assert.That(inspected.HomepageUrl, Is.EqualTo("https://example.com/?lang=en"));
            Assert.That(inspected.Owners, Is.EqualTo([new Owner(1, "Publisher")]));
            Assert.That(inspected.Releases[0].Files.Select(item => item.Platform),
                Is.EqualTo(["windows", "macos"]));
            Assert.That(inspected.Releases[0].Files[1].Hosts, Is.EqualTo(["grasshopper"]));
            Assert.That(inspected.Releases[0].Files[0].Hosts, Is.EqualTo(["unknown"]));
        });
    }

    [TestCase("""{"last_week": 4}""", 7)]
    [TestCase("{}", null)]
    [TestCase("""{"last_week": 9223372036854775807}""", null)]
    public async Task OnlyReportsCompleteWeeklyDownloads(string olderCounts, long? weekly)
    {
        using var http = new HttpClient(new YakHandler { OlderCounts = olderCounts });
        var package = await new YakRegistryClient(http).Inspect(TestData.Entry("Alpha"), null, default)
            ?? throw new InvalidOperationException();
        Assert.That(package.Weekly, Is.EqualTo(weekly));
    }

    [Test]
    public async Task RematchesCachedFilesAndRetriesOnlyFailedInspections()
    {
        var handler = new YakHandler(ArchiveFailure.Truncated);
        using var http = new HttpClient(handler);
        var client = new YakRegistryClient(http);
        var entry = TestData.Entry("Alpha");
        var before = await client.Inspect(entry, null, default)
            ?? throw new InvalidOperationException();
        var release = before.Releases[0];
        var cached = release.Files[1] with { Targets = [new(8, "macos")] };
        var prior = before with { Releases = [release with { Files = [release.Files[0], cached] }] };
        handler.Failure = null;
        var again = await client.Inspect(entry, prior, default)
            ?? throw new InvalidOperationException();
        var files = again.Releases[0].Files;
        Assert.That(handler.ArchiveRequests, Is.EqualTo(3));
        Assert.That(files[0].Hosts, Is.EqualTo(["rhino"]));
        Assert.That(files[0].InspectionFailed, Is.Null);
        Assert.That(files[1].Size, Is.Positive);
        Assert.That(files[1].Targets, Is.EqualTo([new Target(8, "macos"), new Target(9, "macos")]));
    }

    [Test]
    public async Task KeepsInspectionsWhenANewerReleaseTemporarilyWins()
    {
        var handler = new YakHandler { OlderOnly = true };
        using var http = new HttpClient(handler);
        var client = new YakRegistryClient(http);
        var old = TestData.Entry("Alpha", "0.9.0");
        var prior = await client.Inspect(old, null, default);
        handler.OlderOnly = false;
        var refreshed = await client.Inspect(TestData.Entry("Alpha"), prior, default)
            ?? throw new InvalidOperationException();
        Assert.That(refreshed.Releases[1].Files[0].Targets, Is.Null);
        handler.OlderOnly = true;
        var restored = await client.Inspect(old, refreshed, default);
        Assert.That(restored?.Releases[0].Files[0].Targets, Has.Count.EqualTo(2));
        Assert.That(handler.ArchiveRequests, Is.EqualTo(4));
    }

    [TestCase("Alpha", "1.0.0", "first.yak")]
    [TestCase("Other", "1.0.0")]
    [TestCase("Alpha", "2.0.0")]
    public void RejectsInconsistentReleaseHistory(string name, string version, string second = "second.yak")
    {
        var handler = new YakHandler(second: second);
        using var http = new HttpClient(handler);
        Assert.That(async () => await new YakRegistryClient(http).Inspect(
            TestData.Entry(name, version), null, default), Throws.TypeOf<PackageInspectionException>());
        Assert.That(handler.ArchiveRequests, Is.Zero);
    }

    [Test]
    public void DoesNotSwallowCancellation()
    {
        using var cancel = new CancellationTokenSource();
        cancel.Cancel();
        using var client = new HttpClient(new YakHandler(extraFiles: 0));
        Assert.That(async () => await new YakRegistryClient(client).Inspect(
            TestData.Entry("Alpha"), null, cancel.Token),
            Throws.InstanceOf<OperationCanceledException>());
    }

    public enum ArchiveFailure { MissingUrl, Oversized, Truncated, OutOfMemory }

    private class YakHandler(ArchiveFailure? failure = null, int? extraFiles = null, string second = "second.yak") : HttpMessageHandler
    {
        public ArchiveFailure? Failure { get; set; } = failure;
        public int ArchiveRequests { get; private set; }
        public string? OlderCounts { get; init; }
        public bool OlderOnly { get; set; }

        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            string path = request.RequestUri?.AbsolutePath ?? string.Empty;
            if (request.RequestUri?.Host == "files.mcneel.com")
            {
                ArchiveRequests++;
                string extension = path.Contains("second", StringComparison.Ordinal) ? ".gha" : ".rhp";
                byte[] archive = CreateArchive($"plugin{extension}", extraFiles);
                if (extraFiles.HasValue)
                {
                    var range = request.Headers.Range?.Ranges.Single();
                    Assert.That(range?.From, Is.Null);
                    int bytes = checked((int)(range?.To ?? 0));
                    Assert.That(bytes, Is.Positive);
                    int start = Math.Max(0, archive.Length - bytes);
                    var partial = Response(archive[start..]);
                    partial.StatusCode = HttpStatusCode.PartialContent;
                    partial.Content.Headers.ContentRange = new(start, archive.Length - 1, archive.Length);
                    return Task.FromResult(partial);
                }

                var response = Response(archive);
                if (extension == ".gha")
                {
                    return Task.FromResult(response);
                }

                if (Failure == ArchiveFailure.Oversized)
                {
                    response.Content.Headers.ContentLength =
                        ArchiveInspector.MaximumArchiveBytes + 1;
                }
                else if (Failure == ArchiveFailure.Truncated)
                {
                    response.StatusCode = HttpStatusCode.PartialContent;
                    response.Content.Headers.ContentRange = new(0, archive.Length, archive.Length + 1);
                    response.Content.Headers.ContentLength = null;
                }
                else if (Failure == ArchiveFailure.OutOfMemory)
                {
                    response.Content = new StreamContent(new OutOfMemoryStream());
                }

                return Task.FromResult(response);
            }

            if (path.EndsWith("/owners", StringComparison.Ordinal))
            {
                return Task.FromResult(Json("""[{"id":1,"name":" Publisher "}]"""));
            }

            string? url = Failure == ArchiveFailure.MissingUrl ? null : "https://files.mcneel.com/first.yak";
            const string counts = """{ "last_week": 3 }""";
            string details = $$"""
                {
                  "name": "Alpha",
                  "version": "1.0.0",
                  "created_at": "2026-08-12T12:00:00Z",
                  "description": "Description",
                  "downloads": {{counts}},
                  "distributions": [
                    { "filename": "first.yak", "platform": "win", "rhino_version": "rh8", "url": {{JsonSerializer.Serialize(url)}} },
                    { "filename": "{{second}}", "platform": "mac", "rhino_version": "rh8", "url": "https://files.mcneel.com/second.yak" },
                    { "filename": "future.yak", "platform": "win", "rhino_version": "rh10", "url": "https://files.mcneel.com/future.yak" }
                  ],
                  "homepage_url": "https://example.com/?lang=en",
                  "icon_url": "https://example.com/icon?size=32&To%6Ben",
                  "keywords": ["alpha"],
                  "prerelease": false
                }
                """;
            string older = details.Replace("1.0.0", "0.9.0", StringComparison.Ordinal);
            if (OlderCounts is not null)
            {
                older = older.Replace(counts, OlderCounts, StringComparison.Ordinal);
            }
            return Task.FromResult(Json(OlderOnly ? $"[{older}]" : $"[{details},{older}]"));
        }

        private static HttpResponseMessage Json(string json) => new(HttpStatusCode.OK)
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json")
        };

        private static HttpResponseMessage Response(byte[] content) => new(HttpStatusCode.OK)
        {
            Content = new ByteArrayContent(content)
        };

        private static byte[] CreateArchive(string entryName, int? files)
        {
            using var output = new MemoryStream();
            using (var archive = new ZipArchive(output, ZipArchiveMode.Create, leaveOpen: true))
            {
                archive.CreateEntry(entryName);
                if (files is int count)
                {
                    using (var data = archive.CreateEntry("data", CompressionLevel.NoCompression).Open())
                    {
                        data.Write(new byte[100_000]);
                    }

                    for (int i = 0; i < count; i++)
                    {
                        archive.CreateEntry($"files/{i}.txt");
                    }
                }
            }

            return output.ToArray();
        }
    }

    private class OutOfMemoryStream : MemoryStream
    {
        public override ValueTask<int> ReadAsync(
            Memory<byte> buffer,
            CancellationToken cancellationToken = default) =>
            ValueTask.FromException<int>(new OutOfMemoryException());
    }
}
