using System.Text.Json;
using System.Text.Json.Serialization;

namespace RhinoPackages.Catalog;

public static class CatalogJson
{
    public static JsonSerializerOptions Options { get; } = CreateOptions();

    public static byte[] Serialize(Catalog value) =>
        JsonSerializer.SerializeToUtf8Bytes(value, Options);

    public static Catalog Deserialize(Stream stream)
    {
        var catalog = JsonSerializer.Deserialize<Catalog>(stream, Options);
        if (catalog is null || catalog.SchemaVersion != 2)
        {
            throw new JsonException("The catalog is not schema version 2.");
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
