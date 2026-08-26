using System.IO.Compression;
using System.Net;
using System.Text;

namespace RhinoPackages.Catalog.Tests;

public class ArchiveRefreshTests
{
    [Test]
    public async Task OversizedDistributionKeepsOtherPackageMetadata()
    {
        var handler = new YakHandler(oversizeFirstArchive: true);
        using var client = new HttpClient(handler);
        var registry = new YakRegistryClient(client);

        var inspected = await registry.Inspect(TestData.Entry("Alpha"), CancellationToken.None);

        var windows = inspected.Compatibility.Single(item => item.Platform == "windows");
        var macos = inspected.Compatibility.Single(item => item.Platform == "macos");
        Assert.Multiple(() =>
        {
            Assert.That(handler.ArchiveRequests, Is.EqualTo(2));
            Assert.That(inspected.Description, Is.EqualTo("Description"));
            Assert.That(inspected.Compatibility.Select(item => item.Platform),
                Is.EqualTo(new[] { "macos", "windows" }));
            Assert.That(windows.Hosts, Is.EqualTo(new[] { "unknown" }));
            Assert.That(macos.Hosts, Is.EqualTo(new[] { "grasshopper" }));
        });
    }

    [Test]
    public async Task OutOfMemoryDistributionKeepsOtherPackageMetadata()
    {
        var handler = new YakHandler(outOfMemoryFirstArchive: true);
        using var client = new HttpClient(handler);
        var registry = new YakRegistryClient(client);

        var inspected = await registry.Inspect(TestData.Entry("Alpha"), CancellationToken.None);

        Assert.Multiple(() =>
        {
            Assert.That(inspected.Compatibility.Single(item => item.Platform == "windows").Hosts,
                Is.EqualTo(new[] { "unknown" }));
            Assert.That(inspected.Compatibility.Single(item => item.Platform == "macos").Hosts,
                Is.EqualTo(new[] { "grasshopper" }));
        });
    }

    private class YakHandler(
        bool oversizeFirstArchive = false,
        bool outOfMemoryFirstArchive = false) : HttpMessageHandler
    {
        private int archiveRequests;

        public int ArchiveRequests => Volatile.Read(ref archiveRequests);

        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            string path = request.RequestUri?.AbsolutePath ?? string.Empty;
            if (request.RequestUri?.Host == "files.example.com")
            {
                Interlocked.Increment(ref archiveRequests);
                string extension = path.Contains("second", StringComparison.Ordinal) ? ".gha" : ".rhp";
                var response = Response(CreateArchive($"plugin{extension}"));
                if (oversizeFirstArchive && path.Contains("first", StringComparison.Ordinal))
                {
                    response.Content.Headers.ContentLength =
                        YakRegistryClient.MaximumArchiveBytes + 1;
                }
                else if (outOfMemoryFirstArchive && path.Contains("first", StringComparison.Ordinal))
                {
                    response.Content = new StreamContent(new OutOfMemoryStream());
                }

                return Task.FromResult(response);
            }

            if (path.EndsWith("/owners", StringComparison.Ordinal))
            {
                return Task.FromResult(Json("[]"));
            }

            const string details = """
                {
                  "created_at": "2026-08-12T12:00:00Z",
                  "description": "Description",
                  "distributions": [
                    { "filename": "first.yak", "platform": "win", "rhino_version": "rh8", "url": "https://files.example.com/first.yak" },
                    { "filename": "second.yak", "platform": "mac", "rhino_version": "rh8", "url": "https://files.example.com/second.yak" },
                    { "filename": "future.yak", "platform": "win", "rhino_version": "rh10", "url": "https://files.example.com/future.yak" }
                  ],
                  "homepage_url": "https://example.com",
                  "icon_url": null,
                  "keywords": ["alpha"],
                  "prerelease": false
                }
                """;
            return Task.FromResult(Json(details));
        }

        private static HttpResponseMessage Json(string json) => new(HttpStatusCode.OK)
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json")
        };

        private static HttpResponseMessage Response(byte[] content) => new(HttpStatusCode.OK)
        {
            Content = new ByteArrayContent(content)
        };

        private static byte[] CreateArchive(string entryName)
        {
            using var output = new MemoryStream();
            using (var archive = new ZipArchive(output, ZipArchiveMode.Create, leaveOpen: true))
            {
                archive.CreateEntry(entryName);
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
