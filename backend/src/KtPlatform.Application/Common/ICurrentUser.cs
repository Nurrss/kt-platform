namespace KtPlatform.Application.Common;

/// <summary>
/// Кто сейчас выполняет запрос. Application не знает про HTTP —
/// реализация живёт в Api и читает данные из JWT-токена.
/// </summary>
public interface ICurrentUser
{
    Guid? UserId { get; }
    Guid? OrganizationId { get; }
    string? FullName { get; }
}

public static class CurrentUserExtensions
{
    public static Guid RequireUserId(this ICurrentUser user) =>
        user.UserId ?? throw new ForbiddenException("Пользователь не определён.");

    public static Guid RequireOrganizationId(this ICurrentUser user) =>
        user.OrganizationId ?? throw new ForbiddenException("Пользователь не привязан к организации.");
}
