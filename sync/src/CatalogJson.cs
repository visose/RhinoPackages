using System.Text.Json;
using System.Text.Json.Serialization;

namespace RhinoPackages.Sync;

public static class CatalogJson
{
    public static JsonSerializerOptions Options { get; } = CreateOptions();

    public static async Task<Catalog> Deserialize(Stream stream, CancellationToken cancel)
    {
        var catalog = await JsonSerializer.DeserializeAsync<Catalog>(stream, Options, cancel);
        return Validate(catalog);
    }

    internal static Catalog Validate(Catalog? catalog)
    {
        if (catalog is null || catalog.SchemaVersion != 3 || catalog.FetchedAt == default ||
            catalog.SourceCount < catalog.Packages.Count || catalog.Packages.Count == 0)
        {
            throw new JsonException("Invalid or empty version 3 catalog.");
        }

        var ids = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var package in catalog.Packages)
        {
            if (package is null || string.IsNullOrWhiteSpace(package.Id) || !ids.Add(package.Id) ||
                package.Releases.Count == 0 || package.Downloads < 0 || package.Weekly < 0)
            {
                throw new JsonException("Invalid or duplicate package in catalog.");
            }

            var versions = new HashSet<string>(StringComparer.Ordinal);
            foreach (var release in package.Releases)
            {
                if (release is null || string.IsNullOrWhiteSpace(release.Version) ||
                    !versions.Add(release.Version) || release.Files.Count == 0)
                {
                    throw new JsonException($"Invalid or duplicate release for {package.Id}.");
                }

                var filenames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach (var file in release.Files)
                {
                    if (file is null || string.IsNullOrWhiteSpace(file.Filename) || !filenames.Add(file.Filename) ||
                        file.Targets is not null && file.Hosts is not { Count: > 0 })
                    {
                        throw new JsonException($"Invalid or duplicate distribution for {package.Id} {release.Version}.");
                    }
                }
            }
        }

        return catalog;
    }

    private static JsonSerializerOptions CreateOptions()
    {
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web)
        {
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
            RespectNullableAnnotations = true,
            RespectRequiredConstructorParameters = true
        };
        options.Converters.Add(new JsonStringEnumConverter(
            JsonNamingPolicy.CamelCase,
            allowIntegerValues: false));
        return options;
    }
}
