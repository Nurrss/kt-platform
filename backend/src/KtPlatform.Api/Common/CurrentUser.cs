using KtPlatform.Api.Auth;
using KtPlatform.Application.Common;

namespace KtPlatform.Api.Common;

/// <summary>Читает текущего пользователя из JWT-токена запроса.</summary>
public class CurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    public Guid? UserId => ReadGuid("sub");
    public Guid? OrganizationId => ReadGuid(JwtTokenService.OrganizationClaim);
    public string? FullName => accessor.HttpContext?.User.FindFirst("name")?.Value;

    private Guid? ReadGuid(string claimType) =>
        Guid.TryParse(accessor.HttpContext?.User.FindFirst(claimType)?.Value, out var id) ? id : null;
}
