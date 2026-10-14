using KtPlatform.Domain.Common;

namespace KtPlatform.Domain.Organizations;

/// <summary>
/// Организация — колледж (или школа). Все данные платформы принадлежат организации,
/// поэтому несколько колледжей могут работать изолированно друг от друга.
/// </summary>
public class Organization : Entity
{
    public string Name { get; private set; } = null!;
    public DateTimeOffset CreatedAt { get; private set; }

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
            throw new ArgumentException("Название организации не может быть пустым.", nameof(name));

        Name = name.Trim();
    }
}
