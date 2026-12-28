namespace RhinoPackages.Sync.Tests;

public class ReconciliationTests
{
    [Test]
    public async Task RemovesMissingPackagesButRejectsSuspiciousLoss()
    {
        var prior = TestData.Catalog([.. "ABCDE".Select(c => TestData.Package(c.ToString()))]);
        var registry = new FakeRegistry([.. "ABCD".Select(c => TestData.Entry(c.ToString()))]);
        var result = await new CatalogSyncService(registry).Run(prior);
        Assert.That(result.Packages.Select(p => p.Id), Is.EqualTo(["A", "B", "C", "D"]));

        var smaller = new FakeRegistry([TestData.Entry("A")]);
        Assert.That(async () => await new CatalogSyncService(smaller).Run(prior),
            Throws.TypeOf<InvalidDataException>());
    }

    [Test]
    public async Task FailedInspectionKeepsAnExistingPackageAndSkipsANewPackage()
    {
        var prior = TestData.Catalog(TestData.Package("Existing"));
        var registry = new FakeRegistry([
            TestData.Entry("Existing", version: "2.0.0", downloads: 25) with { Authors = "New author" },
            TestData.Entry("New"),
            .. Enumerable.Range(1, 8).Select(i => TestData.Entry($"Good{i}"))
        ]);
        registry.Failures["Existing"] = new InvalidDataException();
        registry.Failures["New"] = new HttpRequestException();
        var result = await new CatalogSyncService(registry).Run(prior);

        Assert.That(result.Packages, Has.Count.EqualTo(9));
        Assert.That(result.Packages.Select(p => p.Id), Does.Not.Contain("New"));
        Assert.That(result.Packages[0].Status, Is.EqualTo(PackageStatus.Stale));
        Assert.That(result.Packages[0].Version, Is.EqualTo("1.0.0"));
        Assert.That(result.Packages[0].Authors, Is.EqualTo(prior.Packages[0].Authors));
        Assert.That(result.Packages[0].Downloads, Is.EqualTo(25));
        Assert.That(result.Packages[0].Weekly, Is.Null);
    }

    [Test]
    public void UnexpectedInspectionFailureAbortsTheRun()
    {
        var registry = new FakeRegistry([TestData.Entry("Alpha")]);
        registry.Failures["Alpha"] = new InvalidOperationException("programmer defect");
        Assert.That(async () => await new CatalogSyncService(registry).Run(null),
            Throws.TypeOf<InvalidOperationException>());
    }

    [Test]
    public async Task UnchangedPackageStillRefreshesDownloadCounts()
    {
        var prior = TestData.Catalog(TestData.Package("Alpha"));
        var registry = new FakeRegistry([TestData.Entry("ALPHA", downloads: 20)]);
        var result = await new CatalogSyncService(registry).Run(prior);
        Assert.That(result.Packages.Single().Downloads, Is.EqualTo(20));
        Assert.That(result.Packages[0].Id, Is.EqualTo("ALPHA"));
    }

    [Test]
    public void StaleRecordsCannotHideAWidespreadRefreshFailure()
    {
        var prior = TestData.Catalog([.. "ABCD".Select(c => TestData.Package(c.ToString()))]);
        var registry = new FakeRegistry([.. "ABCD".Select(c => TestData.Entry(c.ToString()))]);
        registry.Failures["B"] = new TaskCanceledException("request timed out");
        Assert.That(async () => await new CatalogSyncService(registry).Run(prior),
            Throws.TypeOf<InvalidDataException>());
    }

    [Test]
    public async Task OmitsANewPackageWithoutSupportedCompatibility()
    {
        var entries = "ABCD".Select(c => TestData.Entry(c.ToString()));
        var registry = new FakeRegistry([.. entries, TestData.Entry("Unsupported")]);
        var result = await new CatalogSyncService(registry).Run(null);
        Assert.That(result.Packages.Select(p => p.Id), Is.EqualTo(["A", "B", "C", "D"]));
    }
}
