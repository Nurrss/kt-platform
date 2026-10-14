using KtPlatform.Domain.Common;
using KtPlatform.Domain.Exams;
using KtPlatform.Domain.Questions;
using KtPlatform.Domain.Testing;
using static KtPlatform.Domain.Tests.Exams.ExamFixture;

namespace KtPlatform.Domain.Tests.Exams;

public class AttemptTests
{
    private static readonly Guid StudentId = Guid.NewGuid();

    [Fact]
    public void Start_DeadlineIsStartPlusDuration()
    {
        var (session, _) = Session(durationMinutes: 60);

        var attempt = Attempt.Start(session, StudentId, Now);

        Assert.Equal(Now.AddMinutes(60), attempt.Deadline);
        Assert.Equal(AttemptStatus.InProgress, attempt.Status);
    }

    [Fact]
    public void Start_NearEndOfWindow_DeadlineIsWindowEnd()
    {
        // Окно закрывается через 20 минут, а тест на 60 — у студента только 20.
        var (session, _) = Session(durationMinutes: 60, endsAt: Now.AddMinutes(20));

        var attempt = Attempt.Start(session, StudentId, Now);

        Assert.Equal(Now.AddMinutes(20), attempt.Deadline);
    }

    [Fact]
    public void Start_BeforeWindow_Throws()
    {
        var (session, _) = Session(startsAt: Now.AddHours(1), endsAt: Now.AddHours(2));

        Assert.Throws<DomainException>(() => Attempt.Start(session, StudentId, Now));
    }

    [Fact]
    public void SaveAnswer_OverwritesPreviousAnswer()
    {
        var (session, qs) = Session();
        var attempt = Attempt.Start(session, StudentId, Now);

        attempt.SaveAnswer(session, qs[0].Id, [Wrong(qs[0])], Now.AddMinutes(1));
        attempt.SaveAnswer(session, qs[0].Id, [Correct(qs[0])], Now.AddMinutes(2));

        var answer = Assert.Single(attempt.Answers);
        Assert.Equal([Correct(qs[0])], answer.OptionIds);
    }

    [Fact]
    public void SaveAnswer_TwoOptionsForSingle_Throws()
    {
        var (session, qs) = Session();
        var attempt = Attempt.Start(session, StudentId, Now);

        Assert.Throws<DomainException>(() =>
            attempt.SaveAnswer(session, qs[0].Id, [Correct(qs[0]), Wrong(qs[0])], Now));
    }

    [Fact]
    public void SaveAnswer_OptionFromAnotherQuestion_Throws()
    {
        var (session, qs) = Session();
        var attempt = Attempt.Start(session, StudentId, Now);

        Assert.Throws<DomainException>(() => attempt.SaveAnswer(session, qs[0].Id, [Correct(qs[1])], Now));
    }

    [Fact]
    public void SaveAnswer_AfterDeadline_Throws_ButGracePeriodAllowed()
    {
        var (session, qs) = Session(durationMinutes: 30);
        var attempt = Attempt.Start(session, StudentId, Now);

        // В пределах запаса на сеть — ок.
        attempt.SaveAnswer(session, qs[0].Id, [Correct(qs[0])], attempt.Deadline.AddSeconds(5));

        Assert.Throws<DomainException>(() =>
            attempt.SaveAnswer(session, qs[1].Id, [Correct(qs[1])], attempt.Deadline.AddMinutes(1)));
    }

    [Fact]
    public void Finish_CalculatesScore_AndIsIdempotent()
    {
        var (session, qs) = Session();
        var attempt = Attempt.Start(session, StudentId, Now);
        attempt.SaveAnswer(session, qs[0].Id, [Correct(qs[0])], Now);
        attempt.SaveAnswer(session, qs[3].Id, [Option(qs[3], "A")], Now);

        var first = attempt.Finish(session, Now.AddMinutes(10));
        var second = attempt.Finish(session, Now.AddMinutes(20));

        Assert.Equal(2, first.Score); // 1 + 1 (multiple с одной ошибкой)
        Assert.Equal(first.Score, second.Score);
        Assert.Equal(Now.AddMinutes(10), attempt.FinishedAt);
        Assert.Equal(AttemptStatus.Finished, attempt.Status);
    }

    [Fact]
    public void Finish_ExpiredAttempt_FinishedAtIsDeadline()
    {
        var (session, _) = Session(durationMinutes: 30);
        var attempt = Attempt.Start(session, StudentId, Now);

        Assert.True(attempt.IsExpired(Now.AddHours(1)));
        attempt.Finish(session, Now.AddHours(1));

        Assert.Equal(attempt.Deadline, attempt.FinishedAt);
    }

    [Fact]
    public void SaveAnswer_AfterFinish_Throws()
    {
        var (session, qs) = Session();
        var attempt = Attempt.Start(session, StudentId, Now);
        attempt.Finish(session, Now);

        Assert.Throws<DomainException>(() => attempt.SaveAnswer(session, qs[0].Id, [Correct(qs[0])], Now));
    }

    [Fact]
    public void ExamSession_UnapprovedQuestion_Throws()
    {
        var draft = Question.Create(OrgId, Guid.NewGuid(), Guid.NewGuid(), QuestionSource.Ai,
            new QuestionContent(QuestionType.Single, Language.Ru, Difficulty.Easy,
                "черновик", [new("a", true), new("b", false)]));
        var test = Test.Create(OrgId, Guid.NewGuid(),
            new TestSettings("T", Language.Ru, 10, 0, 0),
            [new("S", Guid.NewGuid(), [new(draft.Id, 1)])]);

        Assert.Throws<DomainException>(() => ExamSession.Create(Guid.NewGuid(), Guid.NewGuid(), test,
            new Dictionary<Guid, Question> { [draft.Id] = draft }, Now, Now.AddHours(1), Now));
    }

    [Fact]
    public void ExamSession_IsSnapshot_EditingBankQuestionDoesNotChangeExam()
    {
        var (session, qs) = Session();

        qs[0].Update(qs[0].SubjectId, new QuestionContent(QuestionType.Single,
            Language.Ru, Difficulty.Easy, "изменённый текст", [new("x", true), new("y", false)]));

        Assert.Equal("g1", session.Content.FindQuestion(qs[0].Id)!.Text);
    }
}
