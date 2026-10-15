namespace KtPlatform.Infrastructure.Identity;

/// <summary>
/// Блокировки пользователя. В Identity оба вида хранятся в одном поле LockoutEnd:
/// - блокировка админом — «навсегда» (на 100 лет), снимает только админ;
/// - временная — после нескольких неверных паролей подряд (защита от подбора), на несколько минут.
/// </summary>
public static class UserStatus
{
    /// <summary>Сколько хранится в кэше признак «пользователь активен» (проверка на каждом запросе).</summary>
    public static readonly TimeSpan CacheTtl = TimeSpan.FromSeconds(30);

    public static string CacheKey(Guid userId) => $"user-active:{userId}";

    public static DateTimeOffset BlockedUntil(DateTimeOffset now) => now.AddYears(100);

    /// <summary>Заблокирован админом (а не временно за неверные пароли).</summary>
    public static bool IsBlocked(AppUser user, DateTimeOffset now) => user.LockoutEnd > now.AddYears(50);
}
