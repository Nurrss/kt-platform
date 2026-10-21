using KtPlatform.Domain.Exams;

namespace KtPlatform.Application.Exams;

/// <summary>Состояние экзамена относительно текущего времени.</summary>
public enum ExamState
{
    Upcoming,
    Open,
    Closed,
}

public record CreateExamRequest(
    Guid TestId,
    Guid GroupId,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    bool RevealAnswersAfterClose = true,
    bool AllowCalculator = true,
    bool LockOnLeave = true);

public record ExamDto(
    Guid Id,
    string Title,
    Guid TestId,
    Guid GroupId,
    string GroupName,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    int DurationMinutes,
    int QuestionCount,
    int MaxScore,
    int PassingScore,
    ExamState State,
    bool RevealAnswersAfterClose,
    int StudentCount,   // сейчас в группе
    int FinishedCount,  // завершили попытку
    bool AllowCalculator,
    bool LockOnLeave,
    int WaitingCount);  // ушли со страницы и ждут решения учителя

/// <summary>Строка результатов: один студент группы.</summary>
/// <param name="IsLocked">Ушёл со страницы экзамена и ждёт решения учителя.</param>
public record ExamResultRowDto(
    Guid StudentId,
    string FullName,
    string Login,
    AttemptStatus? AttemptStatus, // null — не начинал
    DateTimeOffset? StartedAt,
    DateTimeOffset? FinishedAt,
    int? Score,
    bool? Passed,
    List<SectionScore>? Sections,
    Guid? AttemptId,
    bool IsLocked,
    DateTimeOffset? LockedAt,
    int LeaveCount,
    string? StudentNote,
    bool Expelled,
    List<AttemptEvent> Events);

public record ExamResultsSummaryDto(int Students, int Started, int Finished, int Passed, double? AverageScore);

public record ExamResultsDto(ExamDto Exam, ExamResultsSummaryDto Summary, List<ExamResultRowDto> Rows);

/// <summary>Статистика вопросов экзамена по завершённым попыткам.</summary>
/// <param name="MinAttemptsForFlags">Сколько попыток нужно, чтобы система начала помечать подозрительные вопросы.</param>
public record ExamQuestionStatsDto(int Attempts, int MinAttemptsForFlags, List<ItemStat> Questions);
