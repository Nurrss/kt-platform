using KtPlatform.Domain.Common;

namespace KtPlatform.Domain.Audit;

/// <summary>
/// Запись журнала действий колледжа: кто, что и когда изменил («учитель Х удалил экзамен Y»).
/// Нужна, когда возникают споры («мне неправильно посчитали», «кто удалил вопрос»).
/// Только добавляется — записи журнала не меняются и не удаляются.
/// </summary>
public class AuditEntry : Entity
{
    public const int TargetMaxLength = 300;

    public Guid OrganizationId { get; private set; }
    public Guid UserId { get; private set; }

    /// <summary>Имя на момент действия — чтобы запись читалась, даже если пользователя переименуют.</summary>
    public string UserName { get; private set; } = null!;

    /// <summary>Код действия, например «exam.created» (перевод — в интерфейсе).</summary>
    public string Action { get; private set; } = null!;

    /// <summary>Над чем действие: название экзамена, ФИО студента и т.п.</summary>
    public string? Target { get; private set; }

    public Guid? EntityId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    private AuditEntry() { }

    public AuditEntry(Guid organizationId, Guid userId, string userName, string action, string? target, Guid? entityId, DateTimeOffset now)
    {
        OrganizationId = organizationId;
        UserId = userId;
        UserName = userName;
        Action = action;
        Target = target is { Length: > TargetMaxLength } ? target[..TargetMaxLength] : target;
        EntityId = entityId;
        CreatedAt = now;
    }
}
