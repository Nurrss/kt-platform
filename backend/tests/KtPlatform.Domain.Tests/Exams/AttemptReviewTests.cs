using KtPlatform.Domain.Exams;
using static KtPlatform.Domain.Tests.Exams.ExamFixture;

namespace KtPlatform.Domain.Tests.Exams;

public class AttemptReviewTests
{
    private static readonly Guid StudentId = Guid.NewGuid();

    [Fact]
    public void ScoreQuestions_PerQuestionPoints_SumUpToTotal()
    {
        var (session, qs) = Session();
        var attempt = Attempt.Start(session, StudentId, Now);
        attempt.SaveAnswer(session, qs[0].Id, [Correct(qs[0])], Now);
        attempt.SaveAnswer(session, qs[1].Id, [Wrong(qs[1])], Now);
        attempt.SaveAnswer(session, qs[3].Id, [Option(qs[3], "A")], Now); // пропущен верный B → 1 из 2
        var result = attempt.Finish(session, Now.AddMinutes(10));

        var scores = AttemptReview.ScoreQuestions(session.Content, attempt.AnswerMap());

        Assert.Equal([1, 0, 0, 1], scores.Select(s => s.Score));
        Assert.Equal([1, 1, 1, 2], scores.Select(s => s.MaxScore));
        Assert.Equal(result.Score, scores.Sum(s => s.Score));
    }

    [Fact]
    public void ScoreTopics_GroupsBySectionAndTopic_UntaggedSeparately()
    {
        var (session, qs) = Session();
        var attempt = Attempt.Start(session, StudentId, Now);
        attempt.SaveAnswer(session, qs[0].Id, [Correct(qs[0])], Now);
        attempt.SaveAnswer(session, qs[2].Id, [Correct(qs[2])], Now);

        var scores = AttemptReview.ScoreQuestions(session.Content, attempt.AnswerMap());
        var topics = AttemptReview.ScoreTopics(session.Content, scores);

        Assert.Equal(
            [
                new TopicScore("Общий", "Алгебра", 2, 1, 2),
                new TopicScore("Спец", null, 1, 1, 1),
                new TopicScore("Спец", "ООП", 1, 0, 2),
            ],
            topics);
    }

    [Fact]
    public void AnswersRevealed_OnlyAfterExamEnds()
    {
        var (session, _) = Session(endsAt: Now.AddHours(1));

        Assert.False(session.AnswersRevealed(Now));
        Assert.True(session.AnswersRevealed(Now.AddHours(1)));
    }

    [Fact]
    public void AnswersRevealed_TeacherDisabled_NeverRevealed()
    {
        var (session, _) = Session(endsAt: Now.AddHours(1), revealAnswersAfterClose: false);

        Assert.False(session.AnswersRevealed(Now.AddDays(30)));
    }

    [Fact]
    public void Snapshot_KeepsQuestionTopic()
    {
        var (session, qs) = Session();

        Assert.Equal("ООП", session.Content.FindQuestion(qs[3].Id)!.Topic);
    }
}
