using KtPlatform.Domain.Common;

namespace KtPlatform.Domain.Subjects;

/// <summary>
/// Предмет (дисциплина), например «Электротехника» или «Основы программирования».
/// Каждый колледж ведёт свой список предметов.
/// </summary>
public class Subject : Entity
{
    public const int NameMaxLength = 200;

    public Guid OrganizationId { get; private set; }
    public string Name { get; private set; } = null!;
    public DateTimeOffset CreatedAt { get; private set; }

    private Subject() { }

    public Subject(Guid organizationId, string name)
    {
        OrganizationId = organizationId;
        Rename(name);
        CreatedAt = DateTimeOffset.UtcNow;
    }

    public void Rename(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new DomainException("Название предмета не может быть пустым.");
        if (name.Trim().Length > NameMaxLength)
            throw new DomainException($"Название предмета длиннее {NameMaxLength} символов.");

        Name = name.Trim();
    }
}
