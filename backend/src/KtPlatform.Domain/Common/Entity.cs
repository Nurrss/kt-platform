namespace KtPlatform.Domain.Common;

/// <summary>
/// Базовый класс для всех сущностей домена.
/// Guid v7 упорядочен по времени — это хорошо для индексов в PostgreSQL.
/// </summary>
public abstract class Entity
{
    public Guid Id { get; protected set; } = Guid.CreateVersion7();
}
