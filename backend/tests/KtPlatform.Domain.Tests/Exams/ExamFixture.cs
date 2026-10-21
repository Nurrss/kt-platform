using KtPlatform.Domain.Exams;
using KtPlatform.Domain.Questions;
using KtPlatform.Domain.Testing;

namespace KtPlatform.Domain.Tests.Exams;

/// <summary>Помогает собрать экзамен для тестов без базы данных.</summary>
internal static class ExamFixture
{
    public static readonly Guid OrgId = Guid.NewGuid();
    public static readonly DateTimeOffset Now = new(2026, 10, 14, 9, 0, 0, TimeSpan.FromHours(5));

    public static Question Single(string text, string? topic = null) => Question.Create(OrgId, Guid.NewGuid(), Guid.NewGuid(), QuestionSource.Manual,
        new QuestionContent(QuestionType.Single, Language.Ru, Difficulty.Easy, text,
            [new("верно", true), new("неверно 1", false), new("неверно 2", false), new("неверно 3", false)], Topic: topic));

    /// <summary>Multiple: варианты A, B — верные; C, D — неверные.</summary>
    public static Question Multiple(string text, string? topic = null) => Question.Create(OrgId, Guid.NewGuid(), Guid.NewGuid(), QuestionSource.Manual,
        new QuestionContent(QuestionType.Multiple, Language.Ru, Difficulty.Easy, text,
            [new("A", true), new("B", true), new("C", false), new("D", false)], Topic: topic));

    /// <summary>
    /// Экзамен из двух разделов: «Общий» (2 single по 1 баллу) и «Спец» (1 single + 1 multiple на 2 балла).
    /// Максимум 5 баллов. Темы: g1, g2 — «Алгебра»; s1 — без темы; s2 — «ООП».
    /// </summary>
    public static (ExamSession Session, Question[] Questions) Session(
        int durationMinutes = 60, int passingScore = 3, int sectionMinScore = 1,
        DateTimeOffset? startsAt = null, DateTimeOffset? endsAt = null, bool revealAnswersAfterClose = true,
        bool lockOnLeave = true)
    {
        Question[] qs = [Single("g1", "Алгебра"), Single("g2", "Алгебра"), Single("s1"), Multiple("s2", "ООП")];
        var test = Test.Create(OrgId, Guid.NewGuid(),
            new TestSettings("Пробный", Language.Ru, durationMinutes, passingScore, sectionMinScore),
            [
                new("Общий", Guid.NewGuid(), [new(qs[0].Id, 1), new(qs[1].Id, 1)]),
                new("Спец", Guid.NewGuid(), [new(qs[2].Id, 1), new(qs[3].Id, 2)]),
            ]);

        var session = ExamSession.Create(Guid.NewGuid(), Guid.NewGuid(), test, qs.ToDictionary(q => q.Id),
            startsAt ?? Now.AddMinutes(-5), endsAt ?? Now.AddHours(3), Now, revealAnswersAfterClose, lockOnLeave: lockOnLeave);
        return (session, qs);
    }

    public static Guid Correct(Question q) => q.Options.First(o => o.IsCorrect).Id;
    public static Guid Wrong(Question q) => q.Options.First(o => !o.IsCorrect).Id;
    public static Guid Option(Question q, string text) => q.Options.First(o => o.Text == text).Id;
}
