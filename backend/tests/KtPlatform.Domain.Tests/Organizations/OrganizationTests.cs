using KtPlatform.Domain.Organizations;

namespace KtPlatform.Domain.Tests.Organizations;

public class OrganizationTests
{
    [Fact]
    public void Constructor_TrimsName()
    {
        var org = new Organization("  Колледж связи  ");

        Assert.Equal("Колледж связи", org.Name);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Constructor_EmptyName_Throws(string name)
    {
        Assert.Throws<ArgumentException>(() => new Organization(name));
    }
}
