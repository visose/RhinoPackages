using System.Text.Json.Serialization;

namespace RhinoPackages.Catalog;

public record YakIndexEntry(
    [property: JsonPropertyName("authors")] string Authors,
    [property: JsonPropertyName("download_count")] long DownloadCount,
    [property: JsonPropertyName("name")] string Name,
    [property: JsonPropertyName("updated_at")] DateTimeOffset UpdatedAt,
    [property: JsonPropertyName("version")] string Version);

internal record YakPackageDetails(
    [property: JsonPropertyName("created_at")] DateTimeOffset CreatedAt,
    [property: JsonPropertyName("distributions")] IReadOnlyList<YakDistribution> Distributions,
    [property: JsonPropertyName("description")] string? Description = null,
    [property: JsonPropertyName("homepage_url")] string? HomepageUrl = null,
    [property: JsonPropertyName("icon_url")] string? IconUrl = null,
    [property: JsonPropertyName("keywords")] IReadOnlyList<string>? Keywords = null,
    [property: JsonPropertyName("prerelease")] bool Prerelease = false);

internal record YakDistribution(
    [property: JsonPropertyName("filename")] string Filename,
    [property: JsonPropertyName("platform")] string Platform,
    [property: JsonPropertyName("rhino_version")] string RhinoVersion,
    [property: JsonPropertyName("url")] string Url);

internal record YakOwner(
    [property: JsonPropertyName("id")] int Id,
    [property: JsonPropertyName("name")] string Name);

public record InspectedPackage(
    DateTimeOffset ReleasedAt,
    string Description,
    IReadOnlyList<string> Keywords,
    bool Prerelease,
    string? HomepageUrl,
    string? IconUrl,
    IReadOnlyList<Owner> Owners,
    IReadOnlyList<Compatibility> Compatibility);
