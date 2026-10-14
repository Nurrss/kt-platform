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
    bool? Passed);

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
    ExamResult? Result);

public record SaveAnswerRequest(Guid QuestionId, List<Guid> OptionIds);

public record SaveAnswerResult(int AnsweredCount, DateTimeOffset Deadline);
