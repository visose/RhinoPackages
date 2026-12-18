using System.Net;

namespace RhinoPackages.Sync;

public class YakHandler(HttpMessageHandler inner) : DelegatingHandler(inner)
{
    internal static bool Allowed(Uri url) =>
        url.Scheme == Uri.UriSchemeHttps && url.IsDefaultPort && url.UserInfo.Length == 0 &&
        url.Host is "yak.rhino3d.com" or "files.mcneel.com";

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var url = request.RequestUri ?? throw new InvalidOperationException("Missing Yak URL.");
        int retries = 0;
        int redirects = 0;
        while (Allowed(url))
        {
            using var next = new HttpRequestMessage(HttpMethod.Get, url);
            foreach (var header in request.Headers)
            {
                next.Headers.TryAddWithoutValidation(header.Key, header.Value);
            }

            HttpResponseMessage response;
            try
            {
                response = await base.SendAsync(next, cancellationToken);
            }
            catch (HttpRequestException) when (retries < 3)
            {
                await Retry(++retries, null, cancellationToken);
                continue;
            }

            if ((int)response.StatusCode is >= 300 and < 400 && response.Headers.Location is Uri location)
            {
                response.Dispose();
                if (++redirects > 3 || !Uri.TryCreate(url, location, out url))
                {
                    break;
                }
                continue;
            }

            if (request.Headers.Range is null && response.IsSuccessStatusCode && response.StatusCode != HttpStatusCode.OK)
            {
                response.Dispose();
                throw new HttpRequestException($"Expected complete Yak metadata, got HTTP {(int)response.StatusCode}.");
            }

            if (retries == 3 || ((int)response.StatusCode < 500 &&
                response.StatusCode != HttpStatusCode.TooManyRequests))
            {
                return response;
            }
            var after = response.Headers.RetryAfter;
            response.Dispose();
            await Retry(++retries, after?.Delta ?? after?.Date - DateTimeOffset.UtcNow, cancellationToken);
        }

        throw new HttpRequestException("Unexpected Yak download host or redirect.");
    }

    private static Task Retry(int attempt, TimeSpan? after, CancellationToken cancel)
    {
        var delay = after ?? TimeSpan.FromSeconds(1 << (attempt - 1));
        if (delay > TimeSpan.FromMinutes(5))
        {
            throw new HttpRequestException("Yak requested a retry beyond the request timeout.");
        }
        return Task.Delay((delay > TimeSpan.Zero ? delay : TimeSpan.Zero) +
            TimeSpan.FromMilliseconds(Random.Shared.Next(250)), cancel);
    }
}
