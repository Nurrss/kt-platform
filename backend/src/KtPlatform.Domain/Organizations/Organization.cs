using System.Security.Cryptography;
using System.Text;
using KtPlatform.Domain.Common;

namespace KtPlatform.Domain.Organizations;

/// <summary>
/// Организация — колледж (или школа). Все данные платформы принадлежат организации,
/// поэтому несколько колледжей могут работать изолированно друг от друга.
/// </summary>
public class Organization : Entity
{
    public const int NameMaxLength = 200;
    public static readonly TimeSpan InviteLifetime = TimeSpan.FromDays(7);

    public string Name { get; private set; } = null!;
    public DateTimeOffset CreatedAt { get; private set; }

    /// <summary>
    /// SHA-256 ссылки-приглашения для учителей (сама ссылка в базе не хранится — по хешу её не восстановить).
    /// Одна активная ссылка на колледж: новая заменяет старую.
    /// </summary>
    public string? InviteTokenHash { get; private set; }
    public DateTimeOffset? InviteExpiresAt { get; private set; }

    // Нужен EF Core для загрузки из базы.
    private Organization() { }

    public Organization(string name)
    {
        Rename(name);
        CreatedAt = DateTimeOffset.UtcNow;
    }

    public void Rename(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new DomainException("Название колледжа не может быть пустым.");
        if (name.Trim().Length > NameMaxLength)
            throw new DomainException($"Название колледжа длиннее {NameMaxLength} символов.");

        Name = name.Trim();
    }

    /// <summary>Создаёт новую ссылку-приглашение (старая перестаёт работать). Возвращает токен для ссылки.</summary>
    public string CreateInvite(DateTimeOffset now)
    {
        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(24)).Replace('+', '-').Replace('/', '_');
        InviteTokenHash = Hash(token);
        InviteExpiresAt = now + InviteLifetime;
        return token;
    }

    public void RevokeInvite()
    {
        InviteTokenHash = null;
        InviteExpiresAt = null;
    }

    public bool HasActiveInvite(DateTimeOffset now) => InviteTokenHash is not null && InviteExpiresAt > now;

    public static string Hash(string token) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
