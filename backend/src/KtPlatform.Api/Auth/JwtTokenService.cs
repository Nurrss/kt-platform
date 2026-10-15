using System.Security.Claims;
using System.Text;
using KtPlatform.Infrastructure.Identity;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace KtPlatform.Api.Auth;

/// <summary>
/// Создаёт JWT-токен. Фронт получает токен при входе и отправляет его
/// в заголовке Authorization: Bearer {token} в каждом запросе.
/// </summary>
public class JwtTokenService(IOptions<JwtOptions> options)
{
    public const string OrganizationClaim = "org";

    private readonly JwtOptions _options = options.Value;

    /// <summary>Claims, которые выдаёт сам токен (их не копируем при продлении).</summary>
    private static readonly HashSet<string> TokenOwnClaims =
    [
        JwtRegisteredClaimNames.Exp, JwtRegisteredClaimNames.Iat, JwtRegisteredClaimNames.Nbf,
        JwtRegisteredClaimNames.Aud, JwtRegisteredClaimNames.Iss, JwtRegisteredClaimNames.Jti,
    ];

    public TimeSpan Lifetime => TimeSpan.FromMinutes(_options.ExpiresMinutes);

    public string CreateToken(AppUser user, IEnumerable<string> roles)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Name, user.FullName),
        };
        if (user.Email is not null)
            claims.Add(new Claim(JwtRegisteredClaimNames.Email, user.Email));
        if (user.OrganizationId is { } orgId)
            claims.Add(new Claim(OrganizationClaim, orgId.ToString()));
        claims.AddRange(roles.Select(r => new Claim(ClaimTypes.Role, r)));
        return CreateToken(claims);
    }

    /// <summary>Новый токен с теми же данными пользователя (продление сессии).</summary>
    public string Renew(ClaimsPrincipal principal) =>
        CreateToken(principal.Claims.Where(c => !TokenOwnClaims.Contains(c.Type)).Select(c => new Claim(c.Type, c.Value)));

    private string CreateToken(IEnumerable<Claim> claims)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.Key));
        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = _options.Issuer,
            Audience = _options.Audience,
            Subject = new ClaimsIdentity(claims),
            Expires = DateTime.UtcNow.Add(Lifetime),
            SigningCredentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256),
        };

        return new JsonWebTokenHandler().CreateToken(descriptor);
    }
}
