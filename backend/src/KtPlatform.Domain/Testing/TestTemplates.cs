using KtPlatform.Domain.Questions;

namespace KtPlatform.Domain.Testing;

/// <summary>Блок шаблона: «20 вопросов типа single по 1 баллу».</summary>
public record TemplateBlock(QuestionType Type, int Count, int Points);

/// <summary>Раздел шаблона (дисциплина). Учитель выбирает, какой предмет банка ему соответствует.</summary>
public record TemplateSection(string Key, string Title, IReadOnlyList<TemplateBlock> Blocks)
{
    public int MaxScore => Blocks.Sum(b => b.Count * b.Points);
}

public record TestTemplate(
    string Key,
    string Title,
    int DurationMinutes,
    int PassingScore,
    int SectionMinScore,
    IReadOnlyList<TemplateSection> Sections)
{
    public int MaxScore => Sections.Sum(s => s.MaxScore);
}

/// <summary>
/// Каталог готовых форматов. Пока форматы заданы в коде;
/// позже учителя смогут сохранять свои шаблоны в базе.
/// </summary>
public static class TestTemplates
{
    /// <summary>Порог для области «Педагогические науки» (вместо 25).</summary>
    public const int EntShortenedPedagogicalPassingScore = 35;

    /// <summary>
    /// ЕНТ для поступающих на сокращённые сроки обучения (выпускники колледжей).
    /// Источник: testcenter.kz — 60 заданий, 70 баллов, 120 минут, порог 25, не меньше 5 по каждой дисциплине.
    /// </summary>
    public static readonly TestTemplate EntShortened = new(
        Key: "ent-shortened",
        Title: "ЕНТ — сокращённые сроки обучения",
        DurationMinutes: 120,
        PassingScore: 25,
        SectionMinScore: 5,
        Sections:
        [
            new("general-professional", "Общепрофессиональная дисциплина",
            [
                new(QuestionType.Single, 20, 1),
            ]),
            new("special", "Специальная дисциплина",
            [
                new(QuestionType.Single, 20, 1),
                new(QuestionType.Multiple, 10, 2),
                new(QuestionType.Situational, 10, 1),
            ]),
        ]);

    public static readonly IReadOnlyList<TestTemplate> All = [EntShortened];

    public static TestTemplate? Find(string key) => All.FirstOrDefault(t => t.Key == key);
}
