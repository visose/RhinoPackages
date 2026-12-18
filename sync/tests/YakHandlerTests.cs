using System.Net;
using System.Net.Http.Json;

namespace RhinoPackages.Sync.Tests;

public class YakHandlerTests
{
    [Test]
    public async Task RetriesTransientFailuresAndPreservesRangesOnAllowedRedirects()
    {
        int requests = 0;
        using var client = new HttpClient(new YakHandler(new Handler(request =>
        {
            Assert.That(request.Headers.Range?.Ranges.Single().To, Is.EqualTo(65536));
            return ++requests switch
            {
                1 => new(HttpStatusCode.TooManyRequests) { Headers = { RetryAfter = new(TimeSpan.Zero) } },
                2 => new(HttpStatusCode.Redirect) { Headers = { Location = new("https://files.mcneel.com/plugin.yak") } },
                _ => new(HttpStatusCode.OK)
            };
        })));
        using var message = new HttpRequestMessage(HttpMethod.Get, "https://yak.rhino3d.com/file");
        message.Headers.Range = new(null, 65536);
        using var response = await client.SendAsync(message);
        Assert.That(response.IsSuccessStatusCode, Is.True);
        Assert.That(requests, Is.EqualTo(3));
    }

    [Test]
    public async Task ReadsYakIndexFields()
    {
        using var client = IndexClient(HttpStatusCode.OK, "Alpha");
        var entry = (await new YakRegistryClient(client).FetchIndex(default)).Single();
        Assert.That(entry.DownloadCount, Is.EqualTo(42));
        Assert.That(entry.UpdatedAt, Is.EqualTo(new DateTimeOffset(2026, 8, 12, 12, 0, 0, TimeSpan.Zero)));
    }

    [TestCase(HttpStatusCode.Accepted)]
    [TestCase(HttpStatusCode.PartialContent)]
    public void RejectsIncompleteMetadataEvenWhenTheJsonIsValid(HttpStatusCode status)
    {
        using var client = IndexClient(status, "Alpha");
        Assert.That(async () => await new YakRegistryClient(client).FetchIndex(default),
            Throws.TypeOf<HttpRequestException>());
    }

    [TestCase]
    [TestCase("Alpha", "alpha")]
    public void RejectsEmptyAndDuplicateIndexes(params string[] names)
    {
        using var client = IndexClient(HttpStatusCode.OK, names);
        Assert.That(async () => await new YakRegistryClient(client).FetchIndex(default),
            Throws.TypeOf<RegistryValidationException>());
    }

    private static HttpClient IndexClient(HttpStatusCode status, params string[] names)
    {
        var index = names.Select(name => new
        {
            name,
            authors = "Author",
            version = "1.0.0",
            download_count = 42,
            updated_at = "2026-08-12T12:00:00Z"
        });
        return new(new YakHandler(new Handler(_ => new(status) { Content = JsonContent.Create(index) })));
    }

    [TestCase("https://example.org/file", 1)]
    [TestCase("https://files.mcneel.com/file", 4)]
    public void RejectsForeignHostsAndRedirectLoops(string target, int expected)
    {
        int requests = 0;
        using var client = new HttpClient(new YakHandler(new Handler(_ =>
        {
            requests++;
            return new(HttpStatusCode.Redirect) { Headers = { Location = new(target) } };
        })));
        Assert.That(async () => await client.GetAsync("https://yak.rhino3d.com/file"),
            Throws.TypeOf<HttpRequestException>());
        Assert.That(requests, Is.EqualTo(expected));
    }

    private class Handler(Func<HttpRequestMessage, HttpResponseMessage> reply) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,
            CancellationToken cancellationToken) => Task.FromResult(reply(request));
    }
}
