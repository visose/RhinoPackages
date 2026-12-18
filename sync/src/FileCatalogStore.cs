using System.Text.Json;

namespace RhinoPackages.Sync;

public class FileCatalogStore(string path)
{
    private readonly string path = Path.GetFullPath(path);

    public async Task<Catalog?> Load(CancellationToken cancel)
    {
        if (!File.Exists(path))
        {
            return null;
        }

        await using var stream = File.OpenRead(path);
        return await CatalogJson.Deserialize(stream, cancel);
    }

    public async Task Publish(Catalog catalog, CancellationToken cancel)
    {
        CatalogJson.Validate(catalog);
        string directory = Path.GetDirectoryName(path)
            ?? throw new InvalidOperationException("The catalog path has no directory.");
        Directory.CreateDirectory(directory);
        string temporaryPath = $"{path}.{Guid.NewGuid():N}.tmp";

        try
        {
            await using (var stream = File.Create(temporaryPath))
            {
                await JsonSerializer.SerializeAsync(stream, catalog, CatalogJson.Options, cancel);
            }
            cancel.ThrowIfCancellationRequested();
            File.Move(temporaryPath, path, overwrite: true);
        }
        finally
        {
            File.Delete(temporaryPath);
        }
    }
}
