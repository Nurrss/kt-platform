using KtPlatform.Domain.Common;
using KtPlatform.Domain.Questions;
using KtPlatform.Domain.Testing;

namespace KtPlatform.Domain.Exams;

/// <summary>
/// Экзамен: тест, назначенный группе на окно времени [StartsAt, EndsAt).
/// Студент может начать в любой момент окна; на прохождение у него DurationMinutes,
/// но не дольше конца окна.
/// </summary>
public class ExamSession : Entity
{
    public Guid OrganizationId { get; private set; }
    public Guid TestId { get; private set; }
    public Guid GroupId { get; private set; }
    public Guid AuthorId { get; private set; }
    public string Title { get; private set; } = null!;
    public DateTimeOffset StartsAt { get; private set; }
    public DateTimeOffset EndsAt { get; private set; }
    public int DurationMinutes { get; private set; }
    public int PassingScore { get; private set; }
    public int SectionMinScore { get; private set; }
    public ExamContent Content { get; private set; } = null!;
    public DateTimeOffset CreatedAt { get; private set; }

    /// <summary>
    /// Показывать студентам правильные ответы и пояснения после окончания экзамена.
    /// До окончания ключи не показываются никогда — иначе первый сдавший перешлёт их остальным.
    /// </summary>
    public bool RevealAnswersAfterClose { get; private set; }

    /// <summary>Калькулятор на экране экзамена (как на ЕНТ).</summary>
    public bool AllowCalculator { get; private set; }

    /// <summary>
    /// Если студент уходит со страницы экзамена (другая вкладка, свернул браузер), попытка
    /// приостанавливается до решения учителя.
    /// </summary>
    public bool LockOnLeave { get; private set; }

    private ExamSession() { }

    /// <param name="questions">Вопросы теста из банка (по Id).</param>
    public static ExamSession Create(
        Guid authorId, Guid groupId, Test test, IReadOnlyDictionary<Guid, Question> questions,
        DateTimeOffset startsAt, DateTimeOffset endsAt, DateTimeOffset now, bool revealAnswersAfterClose = true,
        bool allowCalculator = true, bool lockOnLeave = true)
    {
        if (endsAt <= startsAt)
            throw new DomainException("Время окончания должно быть позже времени начала.");
        if (endsAt <= now)
            throw new DomainException("Нельзя назначить экзамен, который уже закончился.");

        var sections = new List<ExamSection>();
        foreach (var section in test.Sections)
        {
            var examQuestions = new List<ExamQuestion>();
            foreach (var item in section.Items)
            {
                if (!questions.TryGetValue(item.QuestionId, out var q))
                    throw new DomainException($"Вопрос {item.QuestionId} из теста не найден в банке (возможно, удалён).");
                if (q.Status != QuestionStatus.Approved)
                    throw new DomainException($"Вопрос «{Shorten(q.Text)}» ещё не одобрен.");

                examQuestions.Add(new ExamQuestion(
                    q.Id, q.Type, q.Context, q.Text, q.Explanation, item.Points,
                    q.Options.OrderBy(o => o.Order).Select(o => new ExamOption(o.Id, o.Text, o.IsCorrect)).ToList(),
                    q.Topic));
            }
            sections.Add(new ExamSection(section.Title, examQuestions));
        }

        return new ExamSession
        {
            OrganizationId = test.OrganizationId,
            TestId = test.Id,
            GroupId = groupId,
            AuthorId = authorId,
            Title = test.Title,
            StartsAt = startsAt,
            EndsAt = endsAt,
            DurationMinutes = test.DurationMinutes,
            PassingScore = test.PassingScore,
            SectionMinScore = test.SectionMinScore,
            Content = new ExamContent(sections),
            CreatedAt = now,
            RevealAnswersAfterClose = revealAnswersAfterClose,
            AllowCalculator = allowCalculator,
            LockOnLeave = lockOnLeave,
        };
    }

    public bool IsOpen(DateTimeOffset now) => now >= StartsAt && now < EndsAt;

    /// <summary>Можно ли уже показывать студентам правильные ответы.</summary>
    public bool AnswersRevealed(DateTimeOffset now) => RevealAnswersAfterClose && now >= EndsAt;

    private static string Shorten(string text) => text.Length <= 60 ? text : text[..60] + "…";
}
