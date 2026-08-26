namespace RhinoPackages.Catalog;

public record Catalog(
    int SchemaVersion,
    DateTimeOffset FetchedAt,
    IReadOnlyList<Package> Packages);

public record Package(
    string Id,
    string Version,
    DateTimeOffset ReleasedAt,
    DateTimeOffset SourceUpdatedAt,
    string Authors,
    IReadOnlyList<Owner> Owners,
    long Downloads,
    string Description,
    IReadOnlyList<string> Keywords,
    bool Prerelease,
    PackageStatus Status,
    IReadOnlyList<Compatibility> Compatibility,
    string? IconUrl = null,
    string? HomepageUrl = null);

public record Owner(int Id, string Name);

public record Compatibility(
    string Platform,
    string PlatformRaw,
    RhinoVersion RhinoVersion,
    IReadOnlyList<string> Hosts);

public record RhinoVersion(string Raw, int? Major = null);

public enum PackageStatus
{
    Current,
    Stale
}
