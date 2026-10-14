using KtPlatform.Domain.Common;

namespace KtPlatform.Domain.Groups;

/// <summary>Учебная группа, например «ЭТ-21». Экзамены назначаются группе.</summary>
public class Group : Entity
{
    public const int NameMaxLength = 100;

    public Guid OrganizationId { get; private set; }
    public string Name { get; private set; } = null!;
    public DateTimeOffset CreatedAt { get; private set; }

    private Group() { }

    public Group(Guid organizationId, string name)
    {
        OrganizationId = organizationId;
        Rename(name);
        CreatedAt = DateTimeOffset.UtcNow;
    }

    public void Rename(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new DomainException("Название группы не может быть пустым.");
        if (name.Trim().Length > NameMaxLength)
            throw new DomainException($"Название группы длиннее {NameMaxLength} символов.");

        Name = name.Trim();
    }
}
