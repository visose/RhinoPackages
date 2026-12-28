namespace RhinoPackages.Sync.Tests;

public class ReconciliationTests
{
    [Test]
    public async Task RefreshesHistoryEverySixHoursAndOwnersDailyInUtc()
    {
        var sync = new CatalogSyncService(new FakeRegistry([]));
        var prior = TestData.Package("Alpha") with { Weekly = 0 };
        var entry = TestData.Entry("Alpha", downloads: 15);
        var noon = TestData.Now;
        var cached = await sync.Refresh(entry, prior, noon, noon.AddHours(4));
        Assert.That(cached, Is.EqualTo(prior with { Downloads = 15 }));

        var evening = noon.AddHours(6);
        var refreshed = await sync.Refresh(entry, prior, evening.AddMinutes(-1), evening);
        Assert.That(refreshed?.Weekly, Is.EqualTo(2));
        Assert.That(refreshed?.Owners, Is.SameAs(prior.Owners));

        var midnight = evening.AddHours(6);
        var daily = await sync.Refresh(entry, prior, midnight.AddHours(-2), midnight);
        Assert.That(daily?.Owners, Is.Empty);
    }

    [Test]
    public async Task RechecksMetadataChangesAndIncompletePackagesWithinTheWindow()
    {
        var sync = new CatalogSyncService(new FakeRegistry([]));
        var prior = TestData.Package("Alpha");
        var entry = TestData.Entry("Alpha");
        Task<Package?> Refresh(Package old) => sync.Refresh(entry, old, TestData.Now, TestData.Now.AddHours(2));

        Assert.That((await Refresh(prior with { Status = PackageStatus.Stale }))?.Owners, Is.Empty);
        Assert.That((await Refresh(prior with { Authors = "Other" }))?.Owners, Is.Empty);
        Assert.That((await Refresh(prior with { SourceUpdatedAt = TestData.Now }))?.Owners, Is.Empty);
        Assert.That((await Refresh(prior with { Version = "0.9" }))?.Owners, Is.Empty);
        Assert.That((await Refresh(prior with { Weekly = null }))?.Weekly, Is.EqualTo(2));

        var release = prior.Releases[0];
        var failed = release with { Files = [release.Files[0] with { InspectionFailed = true }] };
        var retried = await Refresh(prior with { Releases = [failed] });
        Assert.That(retried?.Releases[0].Files[0].InspectionFailed, Is.Null);
    }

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
