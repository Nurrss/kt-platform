using KtPlatform.Domain.Common;
using KtPlatform.Domain.Questions;

namespace KtPlatform.Domain.Testing;

/// <summary>Вопрос внутри теста и сколько баллов он стоит в этом тесте.</summary>
public record TestItem(Guid QuestionId, int Points);

/// <summary>Раздел теста — обычно одна дисциплина (предмет банка).</summary>
public record TestSection(string Title, Guid SubjectId, List<TestItem> Items);

public record TestSettings(
    string Title,
    Language Language,
    int DurationMinutes,
    int PassingScore,
    int SectionMinScore,
    string? TemplateKey = null);

/// <summary>
/// Тест — набор вопросов из банка, разбитый на разделы.
/// Тест можно редактировать сколько угодно: экзамены используют его снимок (см. ExamSession).
/// </summary>
public class Test : Entity
{
    public const int TitleMaxLength = 200;
    public const int MaxDurationMinutes = 600;
    public const int MaxItemPoints = 10;

    public Guid OrganizationId { get; private set; }
    public Guid AuthorId { get; private set; }
    public string Title { get; private set; } = null!;
    public Language Language { get; private set; }
    public int DurationMinutes { get; private set; }
    public int PassingScore { get; private set; }
    public int SectionMinScore { get; private set; }

    /// <summary>По какому шаблону собран (null — собран вручную).</summary>
    public string? TemplateKey { get; private set; }

    public List<TestSection> Sections { get; private set; } = [];
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public int MaxScore => Sections.Sum(s => s.Items.Sum(i => i.Points));
    public int QuestionCount => Sections.Sum(s => s.Items.Count);

    private Test() { }

    public static Test Create(Guid organizationId, Guid authorId, TestSettings settings, List<TestSection> sections)
    {
        var test = new Test
        {
            OrganizationId = organizationId,
            AuthorId = authorId,
            CreatedAt = DateTimeOffset.UtcNow,
        };
        test.Update(settings, sections);
        return test;
    }

    public void Update(TestSettings settings, List<TestSection> sections)
    {
        if (string.IsNullOrWhiteSpace(settings.Title))
            throw new DomainException("Название теста не может быть пустым.");
        if (settings.Title.Trim().Length > TitleMaxLength)
            throw new DomainException($"Название теста длиннее {TitleMaxLength} символов.");
        if (settings.DurationMinutes is < 1 or > MaxDurationMinutes)
            throw new DomainException($"Длительность теста должна быть от 1 до {MaxDurationMinutes} минут.");

        if (sections.Count == 0)
            throw new DomainException("В тесте должен быть хотя бы один раздел.");
        foreach (var section in sections)
        {
            if (string.IsNullOrWhiteSpace(section.Title))
                throw new DomainException("Название раздела не может быть пустым.");
            if (section.Items.Count == 0)
                throw new DomainException($"Раздел «{section.Title}» пуст.");
            if (section.Items.Any(i => i.Points is < 1 or > MaxItemPoints))
                throw new DomainException($"Балл за вопрос должен быть от 1 до {MaxItemPoints}.");
        }

        var allIds = sections.SelectMany(s => s.Items).Select(i => i.QuestionId).ToList();
        if (allIds.Distinct().Count() != allIds.Count)
            throw new DomainException("Один и тот же вопрос не может встречаться в тесте дважды.");

        var maxScore = sections.Sum(s => s.Items.Sum(i => i.Points));
        if (settings.PassingScore < 0 || settings.PassingScore > maxScore)
            throw new DomainException($"Пороговый балл должен быть от 0 до {maxScore}.");
        if (settings.SectionMinScore < 0)
            throw new DomainException("Минимальный балл по разделу не может быть отрицательным.");

        Title = settings.Title.Trim();
        Language = settings.Language;
        DurationMinutes = settings.DurationMinutes;
        PassingScore = settings.PassingScore;
        SectionMinScore = settings.SectionMinScore;
        TemplateKey = settings.TemplateKey;
        Sections = sections.Select(s => s with { Title = s.Title.Trim(), Items = [.. s.Items] }).ToList();
        UpdatedAt = DateTimeOffset.UtcNow;
    }
}
