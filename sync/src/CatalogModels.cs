namespace RhinoPackages.Sync;

public record Catalog(
    int SchemaVersion,
    DateTimeOffset FetchedAt,
    int SourceCount,
    IReadOnlyList<Package> Packages);

public record Package(
    string Id,
    string Version,
    DateTimeOffset SourceUpdatedAt,
    string Authors,
    IReadOnlyList<Owner> Owners,
    long Downloads,
    string Description,
    IReadOnlyList<string> Keywords,
    PackageStatus Status,
    IReadOnlyList<Release> Releases,
    long? Weekly = null,
    string? IconUrl = null,
    string? HomepageUrl = null,
    string? License = null);

public record Owner(int Id, string Name);

public record Release(
    string Version,
    DateTimeOffset ReleasedAt,
    bool Prerelease,
    IReadOnlyList<Distribution> Files);

public record Distribution(
    string Filename,
    string Platform,
    RhinoVersion RhinoVersion,
    string? Url = null,
    long? Size = null,
    IReadOnlyList<Target>? Targets = null,
    IReadOnlyList<string>? Hosts = null,
    DateTimeOffset? CreatedAt = null,
    bool? InspectionFailed = null);

public record Target(int Major, string Platform, int? MaxMinor = null, bool? TargetedOnly = null);
public record RhinoVersion(string Raw, int? Major = null, int? Minor = null);

public enum PackageStatus
{
    Current,
    Stale
}
