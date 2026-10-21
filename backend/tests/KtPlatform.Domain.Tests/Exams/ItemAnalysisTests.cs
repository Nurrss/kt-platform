using KtPlatform.Domain.Exams;
using KtPlatform.Domain.Questions;
using static KtPlatform.Domain.Tests.Exams.ExamFixture;

namespace KtPlatform.Domain.Tests.Exams;

public class ItemAnalysisTests
{
    private static Dictionary<Guid, IReadOnlyCollection<Guid>> Answers(params (Question Q, Guid[] Options)[] items) =>
        items.ToDictionary(i => i.Q.Id, i => (IReadOnlyCollection<Guid>)i.Options);

    [Fact]
    public void Analyze_CountsDifficultyAndOptionChoices()
    {
        var (session, qs) = Session();
        var attempts = new List<IReadOnlyDictionary<Guid, IReadOnlyCollection<Guid>>>
        {
            Answers((qs[0], [Correct(qs[0])]), (qs[3], [Option(qs[3], "A")])), // s2: 1 из 2
            Answers((qs[0], [Wrong(qs[0])])),
        };

        var stats = ItemAnalysis.Analyze(session.Content, attempts);

        var g1 = stats.Single(s => s.QuestionId == qs[0].Id);
        Assert.Equal(0.5, g1.Difficulty);
        Assert.Equal(1, g1.Options.Single(o => o.IsCorrect).Chosen);
        Assert.Equal(0.25, stats.Single(s => s.QuestionId == qs[3].Id).Difficulty); // (1/2 + 0) / 2
        Assert.All(stats, s => Assert.Empty(s.Flags)); // мало попыток — без выводов
        Assert.All(stats, s => Assert.Null(s.Discrimination));
    }

    [Fact]
    public void Analyze_WrongKey_StrongStudentsPickDistractor_IsFlagged()
    {
        var (session, qs) = Session();
        var keyLooksWrong = Option(qs[0], "неверно 1");
        var attempts = new List<IReadOnlyDictionary<Guid, IReadOnlyCollection<Guid>>>();
        // Сильные: всё остальное верно, а в g1 выбирают «неверно 1».
        for (var i = 0; i < 4; i++)
            attempts.Add(Answers((qs[0], [keyLooksWrong]), (qs[1], [Correct(qs[1])]), (qs[2], [Correct(qs[2])]),
                (qs[3], [Option(qs[3], "A"), Option(qs[3], "B")])));
        // Слабые: остальное неверно, а в g1 угадывают «ключ».
        for (var i = 0; i < 2; i++)
            attempts.Add(Answers((qs[0], [Correct(qs[0])]), (qs[1], [Wrong(qs[1])])));

        var g1 = ItemAnalysis.Analyze(session.Content, attempts).Single(s => s.QuestionId == qs[0].Id);

        Assert.True(g1.Discrimination < 0);
        Assert.Contains(ItemFlag.NegativeDiscrimination, g1.Flags);
        Assert.Contains(ItemFlag.PopularDistractor, g1.Flags);
    }

    [Fact]
    public void Analyze_EveryoneCorrect_IsTooEasy()
    {
        var (session, qs) = Session();
        var attempts = Enumerable.Range(0, 6)
            .Select(_ => (IReadOnlyDictionary<Guid, IReadOnlyCollection<Guid>>)Answers((qs[1], [Correct(qs[1])])))
            .ToList();

        var g2 = ItemAnalysis.Analyze(session.Content, attempts).Single(s => s.QuestionId == qs[1].Id);

        Assert.Equal(1, g2.Difficulty);
        Assert.Equal([ItemFlag.TooEasy], g2.Flags);
    }
}
