using KtPlatform.Application.Audit;
using KtPlatform.Application.Common;
using KtPlatform.Domain.Exams;
using Microsoft.EntityFrameworkCore;

namespace KtPlatform.Application.Exams;

/// <summary>Экзамены глазами учителя: назначить тест группе, посмотреть результаты.</summary>
public class ExamService(IAppDbContext db, ICurrentUser currentUser, IIdentityService identity, TimeProvider clock, AuditLog audit)
{
    public async Task<IReadOnlyList<ExamDto>> ListAsync(CancellationToken ct)
    {
        var exams = await db.ExamSessions.AsNoTracking().OrderByDescending(e => e.StartsAt).ToListAsync(ct);
        var groupNames = await db.Groups.ToDictionaryAsync(g => g.Id, g => g.Name, ct);
        var studentCounts = await identity.CountStudentsByGroupAsync(currentUser.RequireOrganizationId(), ct);
        var counts = await db.Attempts
            .GroupBy(a => a.ExamSessionId)
            .Select(g => new
            {
                g.Key,
                Finished = g.Count(a => a.Status == AttemptStatus.Finished),
                Waiting = g.Count(a => a.IsLocked),
            })
            .ToDictionaryAsync(x => x.Key, ct);
        var now = clock.GetUtcNow();
        return exams.Select(e =>
        {
            var c = counts.GetValueOrDefault(e.Id);
            return ToDto(e, groupNames.GetValueOrDefault(e.GroupId, "?"), now,
                studentCounts.GetValueOrDefault(e.GroupId), c?.Finished ?? 0, c?.Waiting ?? 0);
        }).ToList();
    }

    /// <summary>
    /// Назначает тест группе. В этот момент тест «замораживается»: вопросы копируются в экзамен,
    /// и дальнейшие правки банка/теста на этот экзамен уже не влияют.
    /// </summary>
    public async Task<ExamDto> CreateAsync(CreateExamRequest request, CancellationToken ct)
    {
        var test = await db.Tests.FirstOrDefaultAsync(t => t.Id == request.TestId, ct)
            ?? throw new NotFoundException("Тест не найден.");
        var group = await db.Groups.FirstOrDefaultAsync(g => g.Id == request.GroupId, ct)
            ?? throw new NotFoundException("Группа не найдена.");

        var ids = test.Sections.SelectMany(s => s.Items).Select(i => i.QuestionId).ToList();
        var questions = await db.Questions.Where(q => ids.Contains(q.Id)).ToDictionaryAsync(q => q.Id, ct);

        var now = clock.GetUtcNow();
        var exam = ExamSession.Create(currentUser.RequireUserId(), group.Id, test, questions,
            request.StartsAt, request.EndsAt, now, request.RevealAnswersAfterClose, request.AllowCalculator, request.LockOnLeave);

        db.ExamSessions.Add(exam);
        audit.Record(AuditActions.ExamCreated, $"{exam.Title} → {group.Name}", exam.Id);
        await db.SaveChangesAsync(ct);
        var students = await identity.ListStudentsAsync(exam.OrganizationId, group.Id, ct);
        return ToDto(exam, group.Name, now, students.Count, 0, 0);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var exam = await FindAsync(id, ct);
        if (await db.Attempts.AnyAsync(a => a.ExamSessionId == id, ct))
            throw new ConflictException("Нельзя удалить экзамен, который уже начали сдавать.");

        db.ExamSessions.Remove(exam);
        audit.Record(AuditActions.ExamDeleted, exam.Title, exam.Id);
        await db.SaveChangesAsync(ct);
    }

    public async Task<ExamResultsDto> GetResultsAsync(Guid id, CancellationToken ct)
    {
        var exam = await FindAsync(id, ct);
        var now = clock.GetUtcNow();

        // Закрываем попытки, у которых истекло время (студент мог просто закрыть браузер).
        var attempts = await db.Attempts.Where(a => a.ExamSessionId == id).ToListAsync(ct);
        var expired = attempts.Where(a => a.IsExpired(now)).ToList();
        foreach (var attempt in expired)
            attempt.Finish(exam, now);
        if (expired.Count > 0)
            await db.SaveChangesAsync(ct);

        var group = await db.Groups.FirstOrDefaultAsync(g => g.Id == exam.GroupId, ct);
        var students = await identity.ListStudentsAsync(exam.OrganizationId, exam.GroupId, ct);
        var byStudent = attempts.ToDictionary(a => a.StudentId);

        var rows = students.Select(s =>
        {
            var a = byStudent.GetValueOrDefault(s.Id);
            return new ExamResultRowDto(s.Id, s.FullName, s.Login, a?.Status, a?.StartedAt, a?.FinishedAt,
                a?.Score, a?.Passed, a?.Status == AttemptStatus.Finished ? a.SectionScores : null,
                a?.Id, a?.IsLocked ?? false, a?.LockedAt, a?.LeaveCount ?? 0, a?.StudentNote, a?.Expelled ?? false, a?.Events ?? []);
        }).ToList();

        var finished = attempts.Where(a => a.Status == AttemptStatus.Finished).ToList();
        var summary = new ExamResultsSummaryDto(
            students.Count,
            attempts.Count,
            finished.Count,
            finished.Count(a => a.Passed == true),
            finished.Count > 0 ? Math.Round(finished.Average(a => a.Score!.Value), 1) : null);

        return new ExamResultsDto(ToDto(exam, group?.Name ?? "?", now, students.Count, finished.Count, attempts.Count(a => a.IsLocked)),
            summary, rows);
    }

    /// <summary>Студент ушёл со страницы и ждёт решения: разрешить продолжить.</summary>
    public async Task AllowAsync(Guid examId, Guid attemptId, CancellationToken ct)
    {
        var (exam, attempt) = await FindAttemptAsync(examId, attemptId, ct);
        attempt.Allow(currentUser.FullName ?? "?", clock.GetUtcNow());
        audit.Record(AuditActions.AttemptAllowed, await StudentLabelAsync(exam, attempt, ct), attempt.Id);
        await db.SaveChangesAsync(ct);
    }

    /// <summary>Удалить студента с экзамена: попытка завершается, данные ответы засчитываются.</summary>
    public async Task ExpelAsync(Guid examId, Guid attemptId, CancellationToken ct)
    {
        var (exam, attempt) = await FindAttemptAsync(examId, attemptId, ct);
        attempt.Expel(exam, currentUser.FullName ?? "?", clock.GetUtcNow());
        audit.Record(AuditActions.AttemptExpelled, await StudentLabelAsync(exam, attempt, ct), attempt.Id);
        await db.SaveChangesAsync(ct);
    }

    private async Task<(ExamSession, Attempt)> FindAttemptAsync(Guid examId, Guid attemptId, CancellationToken ct)
    {
        var exam = await FindAsync(examId, ct);
        var attempt = await db.Attempts.FirstOrDefaultAsync(a => a.Id == attemptId && a.ExamSessionId == examId, ct)
            ?? throw new NotFoundException("Попытка не найдена.");
        return (exam, attempt);
    }

    private async Task<string> StudentLabelAsync(ExamSession exam, Attempt attempt, CancellationToken ct)
    {
        var student = await identity.FindStudentAsync(exam.OrganizationId, attempt.StudentId, ct);
        return $"{student?.FullName ?? "?"} — {exam.Title}";
    }

    public async Task<ExamQuestionStatsDto> GetQuestionStatsAsync(Guid id, CancellationToken ct)
    {
        var exam = await FindAsync(id, ct);
        var attempts = await db.Attempts.AsNoTracking()
            .Where(a => a.ExamSessionId == id && a.Status == AttemptStatus.Finished)
            .ToListAsync(ct);
        var answers = attempts.Select(a => a.AnswerMap()).ToList();
        return new ExamQuestionStatsDto(attempts.Count, ItemAnalysis.MinAttemptsForFlags, ItemAnalysis.Analyze(exam.Content, answers));
    }

    private async Task<ExamSession> FindAsync(Guid id, CancellationToken ct) =>
        await db.ExamSessions.FirstOrDefaultAsync(e => e.Id == id, ct)
        ?? throw new NotFoundException("Экзамен не найден.");

    internal static ExamState StateOf(ExamSession e, DateTimeOffset now) =>
        now < e.StartsAt ? ExamState.Upcoming : now < e.EndsAt ? ExamState.Open : ExamState.Closed;

    private static ExamDto ToDto(
        ExamSession e, string groupName, DateTimeOffset now, int studentCount, int finishedCount, int waitingCount) => new(
        e.Id, e.Title, e.TestId, e.GroupId, groupName, e.StartsAt, e.EndsAt, e.DurationMinutes,
        e.Content.Sections.Sum(s => s.Questions.Count), e.Content.MaxScore, e.PassingScore, StateOf(e, now),
        e.RevealAnswersAfterClose, studentCount, finishedCount, e.AllowCalculator, e.LockOnLeave, waitingCount);
}
