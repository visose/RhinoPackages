namespace RhinoPackages.Sync;

public interface IYakRegistry
{
    Task<IReadOnlyList<YakIndexEntry>> FetchIndex(CancellationToken cancel);

    Task<Package?> Inspect(YakIndexEntry entry, Package? previous, CancellationToken cancel);
}

public class RegistryValidationException(string message) : Exception(message);

public class PackageInspectionException(string message, Exception? inner = null) :
    Exception(message, inner);

public record YakIndexEntry(
    string Authors,
    long DownloadCount,
    string Name,
    DateTimeOffset UpdatedAt,
    string Version);

internal record YakDownloads(long? LastWeek = null);

internal record YakRelease(
    string Name,
    bool Prerelease,
    string Version,
    DateTimeOffset CreatedAt,
    IReadOnlyList<YakDistribution> Distributions,
    YakDownloads? Downloads = null,
    string? Description = null,
    string? HomepageUrl = null,
    string? IconUrl = null,
    IReadOnlyList<string>? Keywords = null,
    string? License = null);

internal record YakDistribution(
    string Filename,
    string Platform,
    string RhinoVersion,
    string? Url = null,
    long? Size = null,
    DateTimeOffset? CreatedAt = null);
