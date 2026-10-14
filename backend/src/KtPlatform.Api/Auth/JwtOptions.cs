namespace KtPlatform.Api.Auth;

/// <summary>Настройки JWT из секции "Jwt" в appsettings.</summary>
public class JwtOptions
{
    public const string Section = "Jwt";

    public string Issuer { get; set; } = "kt-platform";
    public string Audience { get; set; } = "kt-platform";
    public string Key { get; set; } = null!; // секретный ключ, минимум 32 символа
    public int ExpiresMinutes { get; set; } = 480;
}
