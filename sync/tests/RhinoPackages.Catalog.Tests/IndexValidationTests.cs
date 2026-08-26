namespace RhinoPackages.Catalog.Tests;

public class IndexValidationTests
{
    [Test]
    public void RejectsEmptyAndDuplicateIndexes()
    {
        Assert.Multiple(() =>
        {
            Assert.That(
                () => YakRegistryClient.ValidateIndex([]),
                Throws.TypeOf<RegistryValidationException>());
            Assert.That(
                () => YakRegistryClient.ValidateIndex(
                    [TestData.Entry("Alpha"), TestData.Entry("alpha")]),
                Throws.TypeOf<RegistryValidationException>());
        });
    }
}
