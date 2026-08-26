namespace RhinoPackages.Catalog;

public class FileCatalogStore(string path) : ICatalogStore
{
    private readonly string path = Path.GetFullPath(path);

    public async Task<Catalog?> Load(CancellationToken cancel)
    {
        if (!File.Exists(path))
        {
            return null;
        }

        byte[] json = await File.ReadAllBytesAsync(path, cancel);
        using var stream = new MemoryStream(json);
        return CatalogJson.Deserialize(stream);
    }

    public async Task Publish(Catalog catalog, CancellationToken cancel)
    {
        string directory = Path.GetDirectoryName(path)
            ?? throw new InvalidOperationException("The catalog path has no directory.");
        Directory.CreateDirectory(directory);
        string temporaryPath = $"{path}.{Guid.NewGuid():N}.tmp";

        try
        {
            await File.WriteAllBytesAsync(temporaryPath, CatalogJson.Serialize(catalog), cancel);
            File.Move(temporaryPath, path, overwrite: true);
        }
        finally
        {
            File.Delete(temporaryPath);
        }
    }
}
