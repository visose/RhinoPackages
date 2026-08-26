using System.Net;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using RhinoPackages.Catalog;

const string publicCatalogUrl =
    "https://rhinopackages.blob.core.windows.net/packages/catalog-2.json";

using var cancellation = new CancellationTokenSource();
Console.CancelKeyPress += (_, eventArgs) =>
{
    eventArgs.Cancel = true;
    cancellation.Cancel();
};

try
{
    return args switch
    {
        [] or ["--help"] or ["-h"] => ShowHelp(),
        [string output] when !output.StartsWith('-') => await Generate(output, cancellation.Token),
        _ => ShowUsageError()
    };
}
catch (OperationCanceledException) when (cancellation.IsCancellationRequested)
{
    Console.Error.WriteLine("Catalog synchronization was cancelled.");
    return 1;
}
catch (Exception exception)
{
    Console.Error.WriteLine(exception.Message);
    return 1;
}

static async Task<int> Generate(string output, CancellationToken cancel)
{
    string path = Path.GetFullPath(output);
    var store = new FileCatalogStore(path);
    if (!File.Exists(path))
    {
        await SeedFromProduction(store, cancel);
    }

    var services = new ServiceCollection();
    services.AddLogging(builder => builder
        .AddFilter("System.Net.Http.HttpClient", LogLevel.Warning)
        .AddSimpleConsole(options => options.SingleLine = true));
    services.AddSingleton<ICatalogStore>(store);
    services.AddRhinoPackagesCatalog();
    await using var provider = services.BuildServiceProvider();
    await provider.GetRequiredService<CatalogSyncService>().Run(cancel);
    Console.WriteLine($"Generated {path}");
    return 0;
}

static async Task SeedFromProduction(FileCatalogStore store, CancellationToken cancel)
{
    using var handler = new SocketsHttpHandler
    {
        AutomaticDecompression = DecompressionMethods.All,
        ConnectTimeout = TimeSpan.FromSeconds(30)
    };
    using var client = new HttpClient(handler) { Timeout = TimeSpan.FromMinutes(1) };
    using var response = await client.GetAsync(
        publicCatalogUrl,
        HttpCompletionOption.ResponseHeadersRead,
        cancel);
    if (response.StatusCode == HttpStatusCode.NotFound)
    {
        Console.WriteLine("No production v2 catalog exists; generating the complete catalog.");
        return;
    }

    response.EnsureSuccessStatusCode();
    await using var stream = await response.Content.ReadAsStreamAsync(cancel);
    var catalog = CatalogJson.Deserialize(stream);
    await store.Publish(catalog, cancel);
    Console.WriteLine("Seeded the local catalog from production.");
}

static int ShowHelp()
{
    Console.WriteLine(
        """
        Usage:
          RhinoPackages.Sync <output-path>

        Reconcile Yak into a plain local JSON file without changing Azure.
        """);
    return 0;
}

static int ShowUsageError()
{
    Console.Error.WriteLine("Run with --help to see the supported commands.");
    return 2;
}
