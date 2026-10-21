using KtPlatform.Domain.Common;

namespace KtPlatform.Domain.Questions;

/// <summary>
/// Вопрос в банке вопросов. Это «агрегат»: варианты ответов меняются только
/// через методы вопроса, поэтому вопрос всегда остаётся корректным.
/// </summary>
public class Question : Entity
{
    public const int TextMaxLength = 4000;
    public const int ContextMaxLength = 8000;
    public const int ExplanationMaxLength = 4000;
    public const int TopicMaxLength = 200;
    public const int OptionMaxLength = 1000;
    public const int MinOptions = 2;
    public const int MaxOptions = 8;

    private readonly List<AnswerOption> _options = [];

    public Guid OrganizationId { get; private set; }
    public Guid SubjectId { get; private set; }
    public Guid AuthorId { get; private set; }

    public QuestionType Type { get; private set; }
    public Language Language { get; private set; }
    public Difficulty Difficulty { get; private set; }
    public string? Topic { get; private set; }

    /// <summary>Текст кейса для ситуационной задачи.</summary>
    public string? Context { get; private set; }
    public string Text { get; private set; } = null!;

    /// <summary>Объяснение правильного ответа — показывается студенту после теста.</summary>
    public string? Explanation { get; private set; }

    public QuestionStatus Status { get; private set; }
    public QuestionSource Source { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public IReadOnlyList<AnswerOption> Options => _options;

    private Question() { }

    /// <summary>
    /// Создаёт вопрос. Вопросы, которые учитель добавил сам (вручную, импортом или из библиотеки
    /// платформы), сразу одобрены; сгенерированные ИИ — черновики, их нужно проверить.
    /// </summary>
    public static Question Create(
        Guid organizationId, Guid subjectId, Guid authorId, QuestionSource source, QuestionContent content)
    {
        var question = new Question
        {
            OrganizationId = organizationId,
            SubjectId = subjectId,
            AuthorId = authorId,
            Source = source,
            Status = source == QuestionSource.Ai ? QuestionStatus.Draft : QuestionStatus.Approved,
            CreatedAt = DateTimeOffset.UtcNow,
        };
        question.Apply(content);
        return question;
    }

    public void Update(Guid subjectId, QuestionContent content)
    {
        SubjectId = subjectId;
        Apply(content);
    }

    public void Approve()
    {
        Status = QuestionStatus.Approved;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    private void Apply(QuestionContent content)
    {
        Validate(content);

        Type = content.Type;
        Language = content.Language;
        Difficulty = content.Difficulty;
        Text = content.Text.Trim();
        Context = Normalize(content.Context);
        Explanation = Normalize(content.Explanation);
        Topic = Normalize(content.Topic);

        _options.Clear();
        for (var i = 0; i < content.Options.Count; i++)
        {
            var option = content.Options[i];
            _options.Add(new AnswerOption(option.Text.Trim(), option.IsCorrect, i));
        }

        UpdatedAt = DateTimeOffset.UtcNow;
    }

    /// <summary>Все правила корректности вопроса — в одном месте.</summary>
    public static void Validate(QuestionContent content)
    {
        if (string.IsNullOrWhiteSpace(content.Text))
            throw new DomainException("Текст вопроса не может быть пустым.");
        if (content.Text.Trim().Length > TextMaxLength)
            throw new DomainException($"Текст вопроса длиннее {TextMaxLength} символов.");
        if (content.Context?.Trim().Length > ContextMaxLength)
            throw new DomainException($"Текст кейса длиннее {ContextMaxLength} символов.");
        if (content.Explanation?.Trim().Length > ExplanationMaxLength)
            throw new DomainException($"Объяснение длиннее {ExplanationMaxLength} символов.");
        if (content.Topic?.Trim().Length > TopicMaxLength)
            throw new DomainException($"Тема длиннее {TopicMaxLength} символов.");

        if (content.Type == QuestionType.Situational && string.IsNullOrWhiteSpace(content.Context))
            throw new DomainException("Для ситуационной задачи нужен текст кейса (context).");

        var options = content.Options ?? [];
        if (options.Count < MinOptions || options.Count > MaxOptions)
            throw new DomainException($"Количество вариантов ответа должно быть от {MinOptions} до {MaxOptions}.");
        if (options.Any(o => string.IsNullOrWhiteSpace(o.Text)))
            throw new DomainException("Вариант ответа не может быть пустым.");
        if (options.Any(o => o.Text.Trim().Length > OptionMaxLength))
            throw new DomainException($"Вариант ответа длиннее {OptionMaxLength} символов.");

        var distinct = options.Select(o => o.Text.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).Count();
        if (distinct != options.Count)
            throw new DomainException("Варианты ответа не должны повторяться.");

        var correct = options.Count(o => o.IsCorrect);
        switch (content.Type)
        {
            case QuestionType.Single or QuestionType.Situational when correct != 1:
                throw new DomainException("У вопроса с одним ответом должен быть ровно один верный вариант.");
            case QuestionType.Multiple when correct < 1:
                throw new DomainException("У вопроса с несколькими ответами должен быть хотя бы один верный вариант.");
            case QuestionType.Multiple when correct == options.Count:
                throw new DomainException("Все варианты не могут быть верными — должен быть хотя бы один неверный.");
        }
    }

    private static string? Normalize(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
