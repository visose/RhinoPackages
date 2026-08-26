using Microsoft.Azure.Functions.Worker;
using RhinoPackages.Catalog;

namespace RhinoPackages.Functions;

public class CatalogTimer(CatalogSyncService service)
{
    [Function("catalog-sync")]
    [FixedDelayRetry(5, "00:00:10")]
    public Task Run(
        [TimerTrigger("0 0 */6 * * *")] TimerInfo _,
        CancellationToken cancel) => service.Run(cancel);
}
