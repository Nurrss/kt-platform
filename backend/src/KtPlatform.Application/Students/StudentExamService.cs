using KtPlatform.Application.Common;
using KtPlatform.Application.Exams;
using KtPlatform.Domain.Common;
using KtPlatform.Domain.Exams;
using Microsoft.EntityFrameworkCore;

namespace KtPlatform.Application.Students;

/// <summary>Экзамены глазами студента: список, начать, отвечать, завершить.</summary>
public class StudentExamService(IAppDbContext db, ICurrentUser currentUser, IIdentityService identity, TimeProvider clock)
{
    public async Task<IReadOnlyList<MyExamDto>> ListAsync(CancellationToken ct)
    {
        var groupId = await RequireGroupIdAsync(ct);
        var studentId = currentUser.RequireUserId();
        var now = clock.GetUtcNow();

        var exams = await db.ExamSessions.AsNoTracking()
            .Where(e => e.GroupId == groupId)
            .OrderByDescending(e => e.StartsAt)
            .ToListAsync(ct);
        var examIds = exams.Select(e => e.Id).ToList();
        var attempts = await db.Attempts.AsNoTracking()
            .Where(a => a.StudentId == studentId && examIds.Contains(a.ExamSessionId))
            .ToDictionaryAsync(a => a.ExamSessionId, ct);

        return exams.Select(e =>
        {
            var a = attempts.GetValueOrDefault(e.Id);
            // Истёкшая, но не закрытая попытка для студента выглядит как завершённая;
            // реально закроется при следующем обращении к ней.
            var status = a is null ? (AttemptStatus?)null : a.IsExpired(now) ? AttemptStatus.Finished : a.Status;
            return new MyExamDto(e.Id, e.Title, e.StartsAt, e.EndsAt, e.DurationMinutes,
                e.Content.Sections.Sum(s => s.Questions.Count), e.Content.MaxScore,
                ExamService.StateOf(e, now), a?.Id, status, a?.Score, a?.Passed, a?.Expelled ?? false);
        }).ToList();
    }

    /// <summary>
    /// Начать экзамен. Если попытка уже есть — возвращает её (студент обновил страницу
    /// или зашёл с другого устройства — продолжает с того же места).
    /// </summary>
    public async Task<AttemptViewDto> StartAsync(Guid examId, CancellationToken ct)
    {
        var groupId = await RequireGroupIdAsync(ct);
        var studentId = currentUser.RequireUserId();
        var exam = await db.ExamSessions.FirstOrDefaultAsync(e => e.Id == examId && e.GroupId == groupId, ct)
            ?? throw new NotFoundException("Экзамен не найден.");

        var now = clock.GetUtcNow();
        var attempt = await db.Attempts.FirstOrDefaultAsync(a => a.ExamSessionId == examId && a.StudentId == studentId, ct);
        if (attempt is null)
        {
            attempt = Attempt.Start(exam, studentId, now);
            db.Attempts.Add(attempt);
            await db.SaveChangesAsync(ct);
        }
        else
        {
            await FinishIfExpiredAsync(attempt, exam, now, ct);
        }

        return ToView(attempt, exam, now);
    }

    public async Task<AttemptViewDto> GetAttemptAsync(Guid attemptId, CancellationToken ct)
    {
        var (attempt, exam) = await LoadAsync(attemptId, ct);
        var now = clock.GetUtcNow();
        await FinishIfExpiredAsync(attempt, exam, now, ct);
        return ToView(attempt, exam, now);
    }

    public async Task<SaveAnswerResult> SaveAnswerAsync(Guid attemptId, SaveAnswerRequest request, CancellationToken ct)
    {
        var (attempt, exam) = await LoadAsync(attemptId, ct);
        var now = clock.GetUtcNow();

        if (await FinishIfExpiredAsync(attempt, exam, now, ct))
            throw new DomainException("Время вышло. Экзамен завершён автоматически.");

        attempt.SaveAnswer(exam, request.QuestionId, request.OptionIds ?? [], now);
        await db.SaveChangesAsync(ct);
        return new SaveAnswerResult(attempt.Answers.Count(a => a.OptionIds.Count > 0), attempt.Deadline);
    }

    /// <summary>Студент ушёл со страницы экзамена (фронт сообщает сам). Попытка ждёт решения учителя.</summary>
    public async Task<AttemptViewDto> ReportLeaveAsync(Guid attemptId, ReportLeaveRequest request, CancellationToken ct)
    {
        var (attempt, exam) = await LoadAsync(attemptId, ct);
        var now = clock.GetUtcNow();
        if (!await FinishIfExpiredAsync(attempt, exam, now, ct))
        {
            attempt.ReportLeave(exam, request.How, now);
            await db.SaveChangesAsync(ct);
        }
        return ToView(attempt, exam, now);
    }

    public async Task<AttemptViewDto> ExplainAsync(Guid attemptId, ExplainRequest request, CancellationToken ct)
    {
        var (attempt, exam) = await LoadAsync(attemptId, ct);
        var now = clock.GetUtcNow();
        attempt.Explain(request.Note ?? "", now);
        await db.SaveChangesAsync(ct);
        return ToView(attempt, exam, now);
    }

    public async Task<ExamResult> FinishAsync(Guid attemptId, CancellationToken ct)
    {
        var (attempt, exam) = await LoadAsync(attemptId, ct);
        if (attempt.IsLocked)
            throw new DomainException("Экзамен приостановлен: дождитесь решения учителя.");
        var result = attempt.Finish(exam, clock.GetUtcNow());
        await db.SaveChangesAsync(ct);
        return result;
    }

    private async Task<bool> FinishIfExpiredAsync(Attempt attempt, ExamSession exam, DateTimeOffset now, CancellationToken ct)
    {
        if (!attempt.IsExpired(now))
            return false;

        attempt.Finish(exam, now);
        await db.SaveChangesAsync(ct);
        return true;
    }

    private async Task<(Attempt, ExamSession)> LoadAsync(Guid attemptId, CancellationToken ct)
    {
        var studentId = currentUser.RequireUserId();
        // Студент видит только свои попытки.
        var attempt = await db.Attempts.FirstOrDefaultAsync(a => a.Id == attemptId && a.StudentId == studentId, ct)
            ?? throw new NotFoundException("Попытка не найдена.");
        var exam = await db.ExamSessions.FirstAsync(e => e.Id == attempt.ExamSessionId, ct);
        return (attempt, exam);
    }

    private async Task<Guid> RequireGroupIdAsync(CancellationToken ct)
    {
        var student = await identity.FindStudentAsync(currentUser.RequireOrganizationId(), currentUser.RequireUserId(), ct);
        return student?.GroupId ?? throw new ForbiddenException("Студент не состоит в группе.");
    }

    /// <summary>
    /// Собирает то, что видит студент. Порядок вопросов и вариантов перемешан по ShuffleSeed
    /// попытки: у каждого студента свой, но стабильный при обновлении страницы.
    /// Как в ЕНТ, внутри раздела вопросы идут блоками по типу (один ответ → несколько ответов →
    /// ситуационные), а перемешиваются только внутри своего блока.
    /// </summary>
    private static AttemptViewDto ToView(Attempt attempt, ExamSession exam, DateTimeOffset now)
    {
        var random = new Random(attempt.ShuffleSeed);
        var sections = new List<StudentSectionDto>();
        foreach (var section in exam.Content.Sections)
        {
            var questions = new List<StudentQuestionDto>();
            foreach (var block in section.Questions.GroupBy(q => q.Type).OrderBy(g => g.Key))
            {
                var blockQuestions = block.Select(q =>
                {
                    var options = q.Options.Select(o => new StudentOptionDto(o.Id, o.Text)).ToArray();
                    random.Shuffle(options);
                    return new StudentQuestionDto(q.Id, q.Type, q.Context, q.Text, q.Points, [.. options]);
                }).ToArray();
                random.Shuffle(blockQuestions);
                questions.AddRange(blockQuestions);
            }
            sections.Add(new StudentSectionDto(section.Title, questions));
        }

        var answers = attempt.Answers
            .Where(a => a.OptionIds.Count > 0)
            .ToDictionary(a => a.QuestionId, a => a.OptionIds.ToList());

        var finished = attempt.Status == AttemptStatus.Finished;
        return new AttemptViewDto(attempt.Id, exam.Id, exam.Title, attempt.Status, attempt.StartedAt,
            attempt.Deadline, now, sections, answers,
            finished ? attempt.GetResult() : null,
            finished ? BuildReview(attempt, exam, sections, now) : null,
            exam.AllowCalculator, exam.LockOnLeave, attempt.IsLocked, attempt.StudentNote, attempt.Expelled);
    }

    private static AttemptReviewDto BuildReview(
        Attempt attempt, ExamSession exam, List<StudentSectionDto> sections, DateTimeOffset now)
    {
        var scores = AttemptReview.ScoreQuestions(exam.Content, attempt.AnswerMap());
        var scoreById = scores.ToDictionary(s => s.QuestionId);
        var revealed = exam.AnswersRevealed(now);

        var questions = new List<ReviewQuestionDto>();
        var number = 0; // сквозная нумерация, как на экране экзамена
        foreach (var section in sections)
        {
            foreach (var shown in section.Questions)
            {
                var q = exam.Content.FindQuestion(shown.Id)!;
                var score = scoreById[q.Id];
                questions.Add(new ReviewQuestionDto(q.Id, ++number, score.Score, score.MaxScore,
                    revealed ? q.Options.Where(o => o.IsCorrect).Select(o => o.Id).ToList() : null,
                    revealed ? q.Explanation : null));
            }
        }

        var availableAt = !revealed && exam.RevealAnswersAfterClose ? exam.EndsAt : (DateTimeOffset?)null;
        return new AttemptReviewDto(revealed, availableAt, questions, AttemptReview.ScoreTopics(exam.Content, scores));
    }
}
