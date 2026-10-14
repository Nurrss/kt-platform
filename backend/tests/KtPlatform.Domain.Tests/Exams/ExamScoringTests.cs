using KtPlatform.Domain.Exams;
using static KtPlatform.Domain.Tests.Exams.ExamFixture;

namespace KtPlatform.Domain.Tests.Exams;

public class ExamScoringTests
{
    private static ExamQuestion Snapshot(ExamSession session, Guid id) => session.Content.FindQuestion(id)!;

    [Fact]
    public void Single_Correct_GivesPoints_Wrong_GivesZero()
    {
        var (session, qs) = Session();
        var q = Snapshot(session, qs[0].Id);

        Assert.Equal(1, ExamScoring.ScoreQuestion(q, [Correct(qs[0])]));
        Assert.Equal(0, ExamScoring.ScoreQuestion(q, [Wrong(qs[0])]));
        Assert.Equal(0, ExamScoring.ScoreQuestion(q, []));
    }

    [Theory]
    [InlineData(new[] { "A", "B" }, 2)]      // всё верно
    [InlineData(new[] { "A" }, 1)]           // пропущен один верный
    [InlineData(new[] { "A", "B", "C" }, 1)] // один лишний
    [InlineData(new[] { "A", "C" }, 0)]      // две ошибки
    [InlineData(new[] { "C", "D" }, 0)]      // всё мимо
    [InlineData(new string[0], 0)]           // ничего не выбрано
    public void Multiple_EachMistakeCostsOnePoint(string[] selected, int expected)
    {
        var (session, qs) = Session();
        var q = Snapshot(session, qs[3].Id);

        var ids = selected.Select(t => Option(qs[3], t)).ToList();

        Assert.Equal(expected, ExamScoring.ScoreQuestion(q, ids));
    }

    [Fact]
    public void Score_AllCorrect_Passes()
    {
        var (session, qs) = Session();
        var answers = new Dictionary<Guid, IReadOnlyCollection<Guid>>
        {
            [qs[0].Id] = [Correct(qs[0])],
            [qs[1].Id] = [Correct(qs[1])],
            [qs[2].Id] = [Correct(qs[2])],
            [qs[3].Id] = [Option(qs[3], "A"), Option(qs[3], "B")],
        };

        var result = ExamScoring.Score(session.Content, answers, passingScore: 3, sectionMinScore: 1);

        Assert.Equal(5, result.Score);
        Assert.Equal(5, result.MaxScore);
        Assert.True(result.Passed);
        Assert.Equal([2, 3], result.Sections.Select(s => s.Score));
    }

    [Fact]
    public void Score_EnoughTotal_ButSectionBelowMinimum_Fails()
    {
        var (session, qs) = Session();
        // «Общий» — 0 баллов, «Спец» — 3 балла. Порог 3 набран, но минимум по разделу (1) — нет.
        var answers = new Dictionary<Guid, IReadOnlyCollection<Guid>>
        {
            [qs[2].Id] = [Correct(qs[2])],
            [qs[3].Id] = [Option(qs[3], "A"), Option(qs[3], "B")],
        };

        var result = ExamScoring.Score(session.Content, answers, passingScore: 3, sectionMinScore: 1);

        Assert.Equal(3, result.Score);
        Assert.False(result.Sections[0].Passed);
        Assert.False(result.Passed);
    }

    [Fact]
    public void Score_BelowPassingScore_Fails()
    {
        var (session, qs) = Session();
        var answers = new Dictionary<Guid, IReadOnlyCollection<Guid>>
        {
            [qs[0].Id] = [Correct(qs[0])],
            [qs[2].Id] = [Correct(qs[2])],
        };

        var result = ExamScoring.Score(session.Content, answers, passingScore: 3, sectionMinScore: 1);

        Assert.Equal(2, result.Score);
        Assert.False(result.Passed);
    }

    [Fact]
    public void EntShortenedTemplate_Has60Questions_70Points()
    {
        var t = KtPlatform.Domain.Testing.TestTemplates.EntShortened;

        Assert.Equal(60, t.Sections.Sum(s => s.Blocks.Sum(b => b.Count)));
        Assert.Equal(70, t.MaxScore);
        Assert.Equal(120, t.DurationMinutes);
    }
}
