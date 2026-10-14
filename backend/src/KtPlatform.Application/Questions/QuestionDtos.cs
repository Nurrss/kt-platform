using KtPlatform.Domain.Questions;

namespace KtPlatform.Application.Questions;

public record OptionDto(string Text, bool IsCorrect);

/// <summary>Содержимое вопроса, которое присылает фронт (или импорт).</summary>
public record QuestionContentDto(
    QuestionType Type,
    Language Language,
    Difficulty Difficulty,
    string Text,
    List<OptionDto> Options,
    string? Context = null,
    string? Explanation = null,
    string? Topic = null)
{
    public QuestionContent ToDomain() => new(
        Type, Language, Difficulty, Text ?? "",
        (Options ?? []).Select(o => new OptionContent(o.Text ?? "", o.IsCorrect)).ToList(),
        Context, Explanation, Topic);
}

public record SaveQuestionRequest(Guid SubjectId, QuestionContentDto Question);

public record ImportQuestionsRequest(Guid SubjectId, List<QuestionContentDto> Questions);

public record ImportQuestionsResult(int Imported, IReadOnlyList<Guid> Ids);

/// <summary>Фильтры для списка вопросов: GET /api/questions?subjectId=...&type=single&page=1</summary>
public record QuestionFilter(
    Guid? SubjectId = null,
    QuestionType? Type = null,
    QuestionStatus? Status = null,
    Language? Language = null,
    Difficulty? Difficulty = null,
    string? Search = null,
    int Page = 1,
    int PageSize = 20);

/// <summary>Полный вопрос для учителя (с правильными ответами).</summary>
public record QuestionDto(
    Guid Id,
    Guid SubjectId,
    QuestionType Type,
    Language Language,
    Difficulty Difficulty,
    string? Topic,
    string? Context,
    string Text,
    string? Explanation,
    QuestionStatus Status,
    QuestionSource Source,
    IReadOnlyList<OptionDto> Options,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt)
{
    public static QuestionDto From(Question q) => new(
        q.Id, q.SubjectId, q.Type, q.Language, q.Difficulty, q.Topic, q.Context, q.Text, q.Explanation,
        q.Status, q.Source,
        q.Options.OrderBy(o => o.Order).Select(o => new OptionDto(o.Text, o.IsCorrect)).ToList(),
        q.CreatedAt, q.UpdatedAt);
}
