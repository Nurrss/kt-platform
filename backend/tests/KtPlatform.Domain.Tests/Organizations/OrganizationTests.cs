using KtPlatform.Domain.Common;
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
        // DomainException — чтобы API ответил понятной ошибкой 400, а не 500.
        Assert.Throws<DomainException>(() => new Organization(name));
    }

    [Fact]
    public void Constructor_TooLongName_Throws()
    {
        Assert.Throws<DomainException>(() => new Organization(new string('к', Organization.NameMaxLength + 1)));
    }
}
