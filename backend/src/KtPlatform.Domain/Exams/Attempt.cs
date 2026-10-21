using KtPlatform.Domain.Common;
using KtPlatform.Domain.Questions;

namespace KtPlatform.Domain.Exams;

public enum AttemptStatus
{
    InProgress,
    Finished,
}

/// <summary>Ответ студента на один вопрос (выбранные варианты).</summary>
public class AttemptAnswer
{
    public Guid QuestionId { get; private set; }
    public List<Guid> OptionIds { get; private set; } = [];
    public DateTimeOffset AnsweredAt { get; private set; }

    private AttemptAnswer() { }

    internal AttemptAnswer(Guid questionId, List<Guid> optionIds, DateTimeOffset now)
    {
        QuestionId = questionId;
        Set(optionIds, now);
    }

    internal void Set(List<Guid> optionIds, DateTimeOffset now)
    {
        OptionIds = optionIds;
        AnsweredAt = now;
    }
}

/// <summary>
/// Попытка студента сдать экзамен. Одна попытка на студента на экзамен.
/// Время контролирует сервер: Deadline вычисляется при старте и не зависит от браузера.
/// </summary>
public class Attempt : Entity
{
    /// <summary>
    /// Запас на сетевую задержку: ответ, отправленный в последнюю секунду,
    /// может прийти на сервер чуть позже дедлайна.
    /// </summary>
    public static readonly TimeSpan GracePeriod = TimeSpan.FromSeconds(10);

    private readonly List<AttemptAnswer> _answers = [];

    public Guid OrganizationId { get; private set; }
    public Guid ExamSessionId { get; private set; }
    public Guid StudentId { get; private set; }

    /// <summary>Зерно для перемешивания вопросов и вариантов — у каждого студента свой порядок.</summary>
    public int ShuffleSeed { get; private set; }

    public DateTimeOffset StartedAt { get; private set; }
    public DateTimeOffset Deadline { get; private set; }
    public DateTimeOffset? FinishedAt { get; private set; }
    public AttemptStatus Status { get; private set; }

    public int? Score { get; private set; }
    public int? MaxScore { get; private set; }
    public bool? Passed { get; private set; }
    public List<SectionScore> SectionScores { get; private set; } = [];

    public IReadOnlyList<AttemptAnswer> Answers => _answers;

    private Attempt() { }

    public static Attempt Start(ExamSession session, Guid studentId, DateTimeOffset now)
    {
        if (now < session.StartsAt)
            throw new DomainException("Экзамен ещё не начался.");
        if (now >= session.EndsAt)
            throw new DomainException("Экзамен уже закончился.");

        var byDuration = now.AddMinutes(session.DurationMinutes);
        return new Attempt
        {
            OrganizationId = session.OrganizationId,
            ExamSessionId = session.Id,
            StudentId = studentId,
            ShuffleSeed = Random.Shared.Next(),
            StartedAt = now,
            Deadline = byDuration < session.EndsAt ? byDuration : session.EndsAt,
            Status = AttemptStatus.InProgress,
        };
    }

    /// <summary>Время вышло, но попытка ещё не закрыта (студент закрыл браузер и т.п.).</summary>
    public bool IsExpired(DateTimeOffset now) => Status == AttemptStatus.InProgress && now > Deadline + GracePeriod;

    /// <summary>
    /// Сохраняет ответ на вопрос. Пустой список — студент снял выбор.
    /// </summary>
    public void SaveAnswer(ExamSession session, Guid questionId, IReadOnlyCollection<Guid> optionIds, DateTimeOffset now)
    {
        if (Status == AttemptStatus.Finished)
            throw new DomainException("Попытка уже завершена.");
        if (now > Deadline + GracePeriod)
            throw new DomainException("Время вышло.");

        var question = session.Content.FindQuestion(questionId)
            ?? throw new DomainException("Вопрос не относится к этому экзамену.");

        var selected = optionIds.Distinct().ToList();
        if (selected.Any(id => question.Options.All(o => o.Id != id)))
            throw new DomainException("Выбран вариант, которого нет в вопросе.");
        if (question.Type is QuestionType.Single or QuestionType.Situational && selected.Count > 1)
            throw new DomainException("В этом вопросе можно выбрать только один вариант.");

        var existing = _answers.FirstOrDefault(a => a.QuestionId == questionId);
        if (existing is null)
            _answers.Add(new AttemptAnswer(questionId, selected, now));
        else
            existing.Set(selected, now);
    }

    /// <summary>Завершает попытку и считает баллы. Повторный вызов ничего не меняет.</summary>
    public ExamResult Finish(ExamSession session, DateTimeOffset now)
    {
        if (Status == AttemptStatus.Finished)
            return GetResult();

        var result = ExamScoring.Score(session.Content, AnswerMap(), session.PassingScore, session.SectionMinScore);

        Status = AttemptStatus.Finished;
        // Если попытку закрыли «задним числом» (истекла) — фиксируем время дедлайна, а не текущее.
        FinishedAt = now < Deadline ? now : Deadline;
        Score = result.Score;
        MaxScore = result.MaxScore;
        Passed = result.Passed;
        SectionScores = result.Sections;
        return result;
    }

    /// <summary>Ответы студента: вопрос → выбранные варианты.</summary>
    public IReadOnlyDictionary<Guid, IReadOnlyCollection<Guid>> AnswerMap() =>
        _answers.ToDictionary(a => a.QuestionId, a => (IReadOnlyCollection<Guid>)a.OptionIds);

    public ExamResult GetResult()
    {
        if (Status != AttemptStatus.Finished)
            throw new DomainException("Попытка ещё не завершена.");
        return new ExamResult(Score!.Value, MaxScore!.Value, Passed!.Value, SectionScores);
    }
}
