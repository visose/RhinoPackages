using Azure.Storage.Blobs;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using RhinoPackages.Catalog;

var host = new HostBuilder()
    .ConfigureFunctionsWorkerDefaults()
    .ConfigureServices(services =>
    {
        string connectionString = Environment.GetEnvironmentVariable("AzureWebJobsStorage")
            ?? throw new InvalidOperationException("AzureWebJobsStorage is required.");
        services.AddLogging(builder =>
            builder.AddFilter("System.Net.Http.HttpClient", LogLevel.Warning));
        services.AddSingleton(new BlobServiceClient(connectionString));
        services.AddSingleton<ICatalogStore, BlobCatalogStore>();
        services.AddRhinoPackagesCatalog();
    })
    .Build();

await host.RunAsync();
