using KtPlatform.Domain.Organizations;

namespace KtPlatform.Domain.Tests.Organizations;

public class OrganizationInviteTests
{
    private static readonly DateTimeOffset Now = new(2026, 10, 21, 9, 0, 0, TimeSpan.Zero);

    [Fact]
    public void CreateInvite_StoresOnlyHash_ValidForAWeek()
    {
        var org = new Organization("Колледж");

        var token = org.CreateInvite(Now);

        Assert.NotEqual(token, org.InviteTokenHash);
        Assert.Equal(Organization.Hash(token), org.InviteTokenHash);
        Assert.True(org.HasActiveInvite(Now.AddDays(6)));
        Assert.False(org.HasActiveInvite(Now.AddDays(7)));
    }

    [Fact]
    public void CreateInvite_Again_ReplacesOldLink()
    {
        var org = new Organization("Колледж");
        var first = org.CreateInvite(Now);

        var second = org.CreateInvite(Now);

        Assert.NotEqual(first, second);
        Assert.NotEqual(Organization.Hash(first), org.InviteTokenHash);
    }

    [Fact]
    public void RevokeInvite_LinkStopsWorking()
    {
        var org = new Organization("Колледж");
        org.CreateInvite(Now);

        org.RevokeInvite();

        Assert.False(org.HasActiveInvite(Now));
        Assert.Null(org.InviteTokenHash);
    }
}
