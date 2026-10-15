using Microsoft.AspNetCore.Identity;

namespace KtPlatform.Infrastructure.Identity;

/// <summary>
/// Пользователь платформы. Наследуем IdentityUser — он уже умеет хранить
/// email, хэш пароля, блокировку и т.д. Добавляем свои поля.
/// </summary>
public class AppUser : IdentityUser<Guid>
{
    public string FullName { get; set; } = null!;

    /// <summary>К какому колледжу относится пользователь (null — только у админа платформы).</summary>
    public Guid? OrganizationId { get; set; }

    /// <summary>Группа студента (у учителей и админов — null).</summary>
    public Guid? GroupId { get; set; }

    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
