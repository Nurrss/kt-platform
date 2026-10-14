using KtPlatform.Domain.Questions;

namespace KtPlatform.Application.Testing;

/// <summary>Какой предмет банка использовать для раздела шаблона.</summary>
public record TemplateSectionSubject(string Key, Guid SubjectId);

/// <summary>
/// Собрать тест по шаблону: система сама выберет случайные одобренные вопросы нужных типов.
/// PassingScore — если нужно переопределить порог (например, 35 для педагогических).
/// </summary>
public record CreateFromTemplateRequest(
    string TemplateKey,
    string Title,
    Language Language,
    List<TemplateSectionSubject> Sections,
    int? PassingScore = null);

public record TestItemDto(Guid QuestionId, int Points);

public record SaveTestSectionDto(string Title, Guid SubjectId, List<TestItemDto> Items);

/// <summary>Тест, собранный (или отредактированный) вручную.</summary>
public record SaveTestRequest(
    string Title,
    Language Language,
    int DurationMinutes,
    int PassingScore,
    int SectionMinScore,
    List<SaveTestSectionDto> Sections);

public record TestSummaryDto(
    Guid Id,
    string Title,
    Language Language,
    string? TemplateKey,
    int QuestionCount,
    int MaxScore,
    int DurationMinutes,
    int PassingScore,
    DateTimeOffset CreatedAt);

public record TestItemDetailsDto(Guid QuestionId, int Points, QuestionType? Type, string? Text, QuestionStatus? Status);

public record TestSectionDetailsDto(string Title, Guid SubjectId, List<TestItemDetailsDto> Items);

public record TestDetailsDto(
    Guid Id,
    string Title,
    Language Language,
    string? TemplateKey,
    int DurationMinutes,
    int PassingScore,
    int SectionMinScore,
    int MaxScore,
    List<TestSectionDetailsDto> Sections,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);
