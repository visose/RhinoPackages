using System.IO.Compression;
using Azure;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;

namespace RhinoPackages.Catalog;

public class BlobCatalogStore(BlobServiceClient serviceClient) : ICatalogStore
{
    private const string CatalogName = "catalog-2.json";
    private const string PublicContainerName = "packages";

    public async Task<Catalog?> Load(CancellationToken cancel)
    {
        var blob = serviceClient
            .GetBlobContainerClient(PublicContainerName)
            .GetBlobClient(CatalogName);

        try
        {
            var response = await blob.DownloadStreamingAsync(cancellationToken: cancel);
            await using var stream = response.Value.Content;
            await using var decompressed = new BrotliStream(stream, CompressionMode.Decompress);
            return CatalogJson.Deserialize(decompressed);
        }
        catch (RequestFailedException exception) when (exception.Status == 404)
        {
            return null;
        }
    }

    public async Task Publish(Catalog catalog, CancellationToken cancel)
    {
        byte[] compressed = Compress(CatalogJson.Serialize(catalog));
        var catalogBlob = serviceClient
            .GetBlobContainerClient(PublicContainerName)
            .GetBlobClient(CatalogName);
        await catalogBlob.UploadAsync(
            BinaryData.FromBytes(compressed),
            new BlobUploadOptions
            {
                HttpHeaders = new BlobHttpHeaders
                {
                    ContentType = "application/json; charset=utf-8",
                    ContentEncoding = "br",
                    CacheControl = "public,max-age=900,stale-while-revalidate=21600"
                }
            },
            cancel);
    }

    private static byte[] Compress(byte[] value)
    {
        using var output = new MemoryStream();
        using (var brotli = new BrotliStream(output, CompressionLevel.SmallestSize, leaveOpen: true))
        {
            brotli.Write(value);
        }

        return output.ToArray();
    }
}
