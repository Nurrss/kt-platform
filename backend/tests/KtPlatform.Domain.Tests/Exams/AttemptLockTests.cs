using KtPlatform.Domain.Common;
using KtPlatform.Domain.Exams;
using static KtPlatform.Domain.Tests.Exams.ExamFixture;

namespace KtPlatform.Domain.Tests.Exams;

public class AttemptLockTests
{
    private static readonly Guid StudentId = Guid.NewGuid();

    [Fact]
    public void ReportLeave_LocksAttempt_AnswersRejected()
    {
        var (session, qs) = Session();
        var attempt = Attempt.Start(session, StudentId, Now);

        attempt.ReportLeave(session, "tab", Now.AddMinutes(1));

        Assert.True(attempt.IsLocked);
        Assert.Equal(1, attempt.LeaveCount);
        Assert.Throws<DomainException>(() => attempt.SaveAnswer(session, qs[0].Id, [Correct(qs[0])], Now.AddMinutes(2)));
    }

    [Fact]
    public void ReportLeave_ExamWithoutLock_Ignored()
    {
        var (session, _) = Session(lockOnLeave: false);
        var attempt = Attempt.Start(session, StudentId, Now);

        attempt.ReportLeave(session, "tab", Now);

        Assert.False(attempt.IsLocked);
        Assert.Empty(attempt.Events);
    }

    [Fact]
    public void ReportLeave_WhileLocked_CountedOnce()
    {
        var (session, _) = Session();
        var attempt = Attempt.Start(session, StudentId, Now);

        attempt.ReportLeave(session, "tab", Now);
        attempt.ReportLeave(session, "window", Now.AddSeconds(5));

        Assert.Equal(1, attempt.LeaveCount);
        Assert.Equal(2, attempt.Events.Count);
    }

    [Fact]
    public void ExplainAndAllow_StudentContinues()
    {
        var (session, qs) = Session();
        var attempt = Attempt.Start(session, StudentId, Now);
        attempt.ReportLeave(session, "tab", Now);

        attempt.Explain("  Позвонила мама  ", Now.AddMinutes(1));
        attempt.Allow("Учитель", Now.AddMinutes(2));
        attempt.SaveAnswer(session, qs[0].Id, [Correct(qs[0])], Now.AddMinutes(3));

        Assert.False(attempt.IsLocked);
        Assert.Equal("Позвонила мама", attempt.StudentNote);
        Assert.Equal([AttemptEventType.Left, AttemptEventType.Explained, AttemptEventType.Allowed], attempt.Events.Select(e => e.Type));
    }

    [Fact]
    public void Expel_FinishesWithGivenAnswersCounted()
    {
        var (session, qs) = Session();
        var attempt = Attempt.Start(session, StudentId, Now);
        attempt.SaveAnswer(session, qs[0].Id, [Correct(qs[0])], Now);
        attempt.ReportLeave(session, "tab", Now.AddMinutes(1));

        var result = attempt.Expel(session, "Учитель", Now.AddMinutes(2));

        Assert.Equal(AttemptStatus.Finished, attempt.Status);
        Assert.True(attempt.Expelled);
        Assert.False(attempt.IsLocked);
        Assert.Equal(1, result.Score);
    }

    [Fact]
    public void Explain_Empty_Throws()
    {
        var (session, _) = Session();
        var attempt = Attempt.Start(session, StudentId, Now);
        attempt.ReportLeave(session, "tab", Now);

        Assert.Throws<DomainException>(() => attempt.Explain("   ", Now));
    }

    [Fact]
    public void Finish_WhileLocked_Unlocks()
    {
        var (session, _) = Session(durationMinutes: 10);
        var attempt = Attempt.Start(session, StudentId, Now);
        attempt.ReportLeave(session, "tab", Now);

        attempt.Finish(session, Now.AddMinutes(20)); // время вышло, пока ждал учителя

        Assert.False(attempt.IsLocked);
        Assert.Equal(AttemptStatus.Finished, attempt.Status);
    }
}
