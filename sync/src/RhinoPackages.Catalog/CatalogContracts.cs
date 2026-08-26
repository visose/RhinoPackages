namespace RhinoPackages.Catalog;

public interface IYakRegistry
{
    Task<IReadOnlyList<YakIndexEntry>> FetchIndex(CancellationToken cancel);

    Task<InspectedPackage> Inspect(YakIndexEntry entry, CancellationToken cancel);
}

public interface ICatalogStore
{
    Task<Catalog?> Load(CancellationToken cancel);

    Task Publish(Catalog catalog, CancellationToken cancel);
}

public class RegistryValidationException(string message) : Exception(message);

public class PackageInspectionException(string message, Exception? inner = null) :
    Exception(message, inner);

public class ArchiveLimitException(string message) : Exception(message);
