using KtPlatform.Application.Exams;
using KtPlatform.Domain.Exams;
using KtPlatform.Domain.Questions;

namespace KtPlatform.Application.Students;

public record MyExamDto(
    Guid Id,
    string Title,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    int DurationMinutes,
    int QuestionCount,
    int MaxScore,
    ExamState State,
    Guid? AttemptId,
    AttemptStatus? AttemptStatus,
    int? Score,
    bool? Passed,
    bool Expelled);

// То, что видит студент во время экзамена. ВНИМАНИЕ: здесь нет IsCorrect —
// правильные ответы никогда не отправляются в браузер.

public record StudentOptionDto(Guid Id, string Text);

public record StudentQuestionDto(
    Guid Id,
    QuestionType Type,
    string? Context,
    string Text,
    int Points,
    List<StudentOptionDto> Options);

public record StudentSectionDto(string Title, List<StudentQuestionDto> Questions);

public record AttemptViewDto(
    Guid Id,
    Guid ExamId,
    string ExamTitle,
    AttemptStatus Status,
    DateTimeOffset StartedAt,
    DateTimeOffset Deadline,
    DateTimeOffset ServerNow, // фронт сверяет свои часы с сервером для таймера
    List<StudentSectionDto> Sections,
    Dictionary<Guid, List<Guid>> Answers,
    ExamResult? Result,
    AttemptReviewDto? Review, // только у завершённой попытки
    bool AllowCalculator,
    bool LockOnLeave,
    bool IsLocked,           // ушёл со страницы — ждёт решения учителя
    string? StudentNote,     // что ученик написал учителю
    bool Expelled);          // учитель удалил с экзамена

/// <param name="How">Как ушёл: «tab» (другая вкладка/свернул) или «window» (другое окно).</param>
public record ReportLeaveRequest(string? How);

public record ExplainRequest(string Note);

/// <summary>
/// Разбор вопроса после экзамена. Number — номер вопроса, как его видел студент (сквозной по всем разделам).
/// CorrectOptionIds и Explanation заполнены, только когда экзамен закрыт и учитель разрешил показывать ключи.
/// </summary>
public record ReviewQuestionDto(
    Guid QuestionId,
    int Number,
    int Score,
    int MaxScore,
    List<Guid>? CorrectOptionIds,
    string? Explanation);

/// <param name="AnswersAvailableAt">Когда откроются правильные ответы; null — уже открыты или учитель их не показывает.</param>
public record AttemptReviewDto(
    bool AnswersRevealed,
    DateTimeOffset? AnswersAvailableAt,
    List<ReviewQuestionDto> Questions,
    IReadOnlyList<TopicScore> Topics);

public record SaveAnswerRequest(Guid QuestionId, List<Guid> OptionIds);

public record SaveAnswerResult(int AnsweredCount, DateTimeOffset Deadline);
