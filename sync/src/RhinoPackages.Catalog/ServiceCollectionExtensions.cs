using System.Net;
using Microsoft.Extensions.DependencyInjection;

namespace RhinoPackages.Catalog;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddRhinoPackagesCatalog(this IServiceCollection services)
    {
        services.AddSingleton<CatalogSyncService>();
        services
            .AddHttpClient<IYakRegistry, YakRegistryClient>(client =>
            {
                client.DefaultRequestHeaders.UserAgent.ParseAdd("RhinoPackages");
                client.Timeout = TimeSpan.FromMinutes(5);
            })
            .ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
            {
                AutomaticDecompression = DecompressionMethods.All,
                ConnectTimeout = TimeSpan.FromSeconds(30)
            });
        return services;
    }
}
