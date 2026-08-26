using System.Text.RegularExpressions;

namespace RhinoPackages.Catalog;

internal static partial class CompatibilityParser
{
    public static RhinoVersion? ParsePublishedRhinoVersion(string rawVersion)
    {
        string value = rawVersion.Trim();
        if (value.Equals("any", StringComparison.OrdinalIgnoreCase))
        {
            return new(value);
        }

        var match = RhinoVersionPattern().Match(value);
        if (!match.Success ||
            !int.TryParse(match.Groups["major"].Value, out int major) ||
            major is < 7 or > 9)
        {
            return null;
        }

        return new(value, major);
    }

    public static Compatibility Create(
        string platformRaw,
        RhinoVersion rhinoVersion,
        IReadOnlyList<string> hosts)
    {
        string rawPlatform = platformRaw.Trim();
        string platform = rawPlatform.ToLowerInvariant() switch
        {
            "win" or "windows" => "windows",
            "mac" or "macos" or "osx" => "macos",
            "any" or "all" => "any",
            _ => "unknown"
        };

        return new(
            platform,
            rawPlatform,
            rhinoVersion,
            hosts);
    }

    [GeneratedRegex(@"^rh(?<major>\d+)", RegexOptions.IgnoreCase)]
    private static partial Regex RhinoVersionPattern();
}
