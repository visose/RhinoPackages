using System.Text.RegularExpressions;

namespace RhinoPackages.Sync;

internal static partial class CompatibilityParser
{
    public static RhinoVersion? ParsePublishedRhinoVersion(string rawVersion)
    {
        string value = rawVersion.Trim();
        if (value.Equals("any", StringComparison.OrdinalIgnoreCase))
        {
            return new("any");
        }

        var match = RhinoVersionPattern().Match(value);
        if (!match.Success || !int.TryParse(match.Groups["major"].Value, out int major))
        {
            throw new RegistryValidationException("Invalid Rhino version.");
        }
        if (major is < 1 or > 9)
        {
            return null;
        }

        int? minor = null;
        if (match.Groups["minor"].Success)
        {
            minor = int.TryParse(match.Groups["minor"].Value, out int number)
                ? number : throw new RegistryValidationException("Invalid Rhino service release.");
        }
        return new(value, major, minor);
    }

    public static string Platform(string value) => value.Trim().ToLowerInvariant() switch
    {
        "win" or "windows" => "windows",
        "mac" or "macos" or "osx" => "macos",
        "any" or "all" => "any",
        _ => "unknown"
    };

    public static Dictionary<Distribution, List<Target>> Recommend(IReadOnlyList<Release> releases)
    {
        // Releases are stable first, newest first. Within a release Yak prefers
        // the closest eligible Rhino version, then the more specific platform.
        var files = releases.SelectMany(r => r.Files
            .OrderByDescending(f => f.RhinoVersion.Major)
            .ThenByDescending(f => f.RhinoVersion.Minor ?? 0)
            .ThenByDescending(f => f.Platform != "any")).ToArray();
        Dictionary<Distribution, List<Target>> result = new(ReferenceEqualityComparer.Instance);
        for (int major = 7; major <= 9; major++)
        {
            foreach (string platform in new[] { "windows", "macos" })
            {
                var candidates = files.Where(file =>
                    (file.Platform == platform || file.Platform == "any") &&
                    (file.RhinoVersion.Major ?? 0) <= major).ToArray();
                if (candidates.Length == 0)
                {
                    continue;
                }

                int? maxMinor = null;
                foreach (var file in candidates)
                {
                    // A requirement such as rh8_21 applies from 8.21, but also from 9.0.
                    int minMinor = file.RhinoVersion.Major == major ? file.RhinoVersion.Minor ?? 0 : 0;
                    if (minMinor > maxMinor)
                    {
                        continue;
                    }
                    Add(file, new(major, platform, maxMinor));
                    if (minMinor == 0)
                    {
                        break;
                    }
                    maxMinor = minMinor - 1;
                }

                // A newer stable release may outrank a dedicated build. Keep
                // that build for the explicit-only filter, not as Yak's choice.
                if (candidates[0].RhinoVersion.Major != major &&
                    candidates.FirstOrDefault(f => f.RhinoVersion.Major == major) is { } direct)
                {
                    Add(direct, new(major, platform, TargetedOnly: true));
                }
            }
        }
        return result;

        void Add(Distribution file, Target target)
        {
            if (!result.TryGetValue(file, out var targets))
            {
                targets = [];
                result.Add(file, targets);
            }
            targets.Add(target);
        }
    }

    [GeneratedRegex(@"^rh(?<major>[0-9]+)(?:[_.](?<minor>[0-9]+))?(?:-.*)?$", RegexOptions.IgnoreCase)]
    private static partial Regex RhinoVersionPattern();
}
