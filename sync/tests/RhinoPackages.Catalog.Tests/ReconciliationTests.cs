namespace RhinoPackages.Catalog.Tests;

public class ReconciliationTests
{
    [Test]
    public async Task RemovesPackagesMissingFromTheCurrentIndex()
    {
        var prior = TestData.Catalog(TestData.Package("Alpha"), TestData.Package("Removed"));
        var store = new FakeStore(prior);

        await TestData.Service(new FakeRegistry([TestData.Entry("Alpha")]), store).Run();

        Assert.That(store.Catalog?.Packages.Select(package => package.Id), Is.EqualTo(["Alpha"]));
    }

    [Test]
    public async Task FailedInspectionKeepsAnExistingPackageAndSkipsANewPackage()
    {
        var prior = TestData.Catalog(TestData.Package("Existing"));
        var registry = new FakeRegistry(
            [TestData.Entry("Existing", version: "2.0.0"), TestData.Entry("New")]);
        registry.Failures.UnionWith(["Existing", "New"]);
        var store = new FakeStore(prior);

        await TestData.Service(registry, store).Run();

        Assert.Multiple(() =>
        {
            Assert.That(store.Catalog?.Packages, Has.Count.EqualTo(1));
            Assert.That(store.Catalog?.Packages[0].Id, Is.EqualTo("Existing"));
            Assert.That(store.Catalog?.Packages[0].Status, Is.EqualTo(PackageStatus.Stale));
        });
    }

    [Test]
    public void UnexpectedInspectionFailureAbortsTheRun()
    {
        var registry = new FakeRegistry([TestData.Entry("Alpha")])
        {
            UnexpectedFailure = new InvalidOperationException("programmer defect")
        };
        var store = new FakeStore();

        Assert.That(
            async () => await TestData.Service(registry, store).Run(),
            Throws.TypeOf<InvalidOperationException>());
        Assert.That(store.Catalog, Is.Null);
    }

    [Test]
    public async Task UnchangedPackageReusesItsPreviousInspection()
    {
        var prior = TestData.Catalog(TestData.Package("Alpha"));
        var registry = new FakeRegistry([TestData.Entry("Alpha", downloads: 20)]);
        var store = new FakeStore(prior);

        await TestData.Service(registry, store).Run();

        Assert.Multiple(() =>
        {
            Assert.That(registry.InspectCount, Is.Zero);
            Assert.That(store.Catalog?.Packages[0].Downloads, Is.EqualTo(20));
        });
    }

    [Test]
    public async Task OmitsANewPackageWithoutSupportedCompatibility()
    {
        var registry = new FakeRegistry([TestData.Entry("Unsupported")]);
        registry.Inspections["Unsupported"] = TestData.Inspected() with
        {
            Compatibility = []
        };
        var store = new FakeStore();

        await TestData.Service(registry, store).Run();

        Assert.That(store.Catalog?.Packages, Is.Empty);
    }
}
