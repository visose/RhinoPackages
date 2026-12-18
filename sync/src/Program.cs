using System.Diagnostics;
using System.Net;
using RhinoPackages.Sync;

if (args is not ([_] or [_, "--bootstrap"]) || args[0].StartsWith('-'))
{
    Console.WriteLine("Usage: RhinoPackages.Sync <output.json> [--bootstrap]");
    return args is ["--help" or "-h"] ? 0 : 2;
}

using var cancellation = new CancellationTokenSource();
Console.CancelKeyPress += (_, eventArgs) =>
{
    eventArgs.Cancel = true;
    cancellation.Cancel();
};

using var client = new HttpClient(new YakHandler(new SocketsHttpHandler
{
    AllowAutoRedirect = false,
    ConnectTimeout = TimeSpan.FromSeconds(30)
}))
{
    Timeout = TimeSpan.FromMinutes(5)
};
client.DefaultRequestHeaders.UserAgent.ParseAdd("RhinoPackages/0.3 (+https://www.rhinopackages.com/)");

try
{
    var clock = Stopwatch.StartNew();
    var cancel = cancellation.Token;
    var store = new FileCatalogStore(args[0]);
    var previous = await store.Load(cancel);
    if (previous is null && args.Length == 1)
    {
        using var http = new HttpClient(new SocketsHttpHandler { AutomaticDecompression = DecompressionMethods.All });
        await using var stream = await http.GetStreamAsync("https://www.rhinopackages.com/catalog.json", cancel);
        previous = await CatalogJson.Deserialize(stream, cancel);
    }

    var registry = new YakRegistryClient(client);
    var result = await new CatalogSyncService(registry).Run(previous, cancel);
    await store.Publish(result, cancel);
    Console.WriteLine($"Generated {Path.GetFullPath(args[0])} in {clock.Elapsed.TotalSeconds:F1}s. Archive failures: {registry.InspectionFailures}.");
    return 0;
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
