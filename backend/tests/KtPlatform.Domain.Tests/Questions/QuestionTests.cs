using KtPlatform.Domain.Common;
using KtPlatform.Domain.Questions;

namespace KtPlatform.Domain.Tests.Questions;

public class QuestionTests
{
    private static readonly Guid OrgId = Guid.NewGuid();
    private static readonly Guid SubjectId = Guid.NewGuid();
    private static readonly Guid AuthorId = Guid.NewGuid();

    private static QuestionContent Content(
        QuestionType type = QuestionType.Single,
        string text = "Чему равно сопротивление по закону Ома?",
        string? context = null,
        params (string Text, bool IsCorrect)[] options)
    {
        if (options.Length == 0)
            options = [("R = U / I", true), ("R = U * I", false), ("R = I / U", false), ("R = U + I", false)];

        return new QuestionContent(type, Language.Ru, Difficulty.Medium, text,
            options.Select(o => new OptionContent(o.Text, o.IsCorrect)).ToList(), context);
    }

    private static Question Create(QuestionContent content, QuestionSource source = QuestionSource.Manual) =>
        Question.Create(OrgId, SubjectId, AuthorId, source, content);

    [Fact]
    public void Create_ValidSingle_KeepsOptionsInOrder()
    {
        var q = Create(Content());

        Assert.Equal(4, q.Options.Count);
        Assert.Equal([0, 1, 2, 3], q.Options.Select(o => o.Order));
        Assert.Single(q.Options, o => o.IsCorrect);
    }

    [Fact]
    public void Create_TeacherQuestions_AreApproved_AiQuestions_AreDrafts()
    {
        Assert.Equal(QuestionStatus.Approved, Create(Content(), QuestionSource.Manual).Status);
        Assert.Equal(QuestionStatus.Approved, Create(Content(), QuestionSource.Import).Status);
        Assert.Equal(QuestionStatus.Approved, Create(Content(), QuestionSource.Library).Status);
        Assert.Equal(QuestionStatus.Draft, Create(Content(), QuestionSource.Ai).Status);
    }

    [Fact]
    public void Approve_DraftBecomesApproved()
    {
        var q = Create(Content(), QuestionSource.Ai);

        q.Approve();

        Assert.Equal(QuestionStatus.Approved, q.Status);
    }

    [Fact]
    public void Single_WithTwoCorrect_Throws()
    {
        var content = Content(QuestionType.Single, options: [("A", true), ("B", true), ("C", false)]);

        Assert.Throws<DomainException>(() => Create(content));
    }

    [Fact]
    public void Single_WithNoCorrect_Throws()
    {
        var content = Content(QuestionType.Single, options: [("A", false), ("B", false)]);

        Assert.Throws<DomainException>(() => Create(content));
    }

    [Fact]
    public void Multiple_WithSeveralCorrect_IsValid()
    {
        var content = Content(QuestionType.Multiple, options: [("A", true), ("B", true), ("C", false), ("D", false)]);

        Assert.Equal(2, Create(content).Options.Count(o => o.IsCorrect));
    }

    [Fact]
    public void Multiple_AllCorrect_Throws()
    {
        var content = Content(QuestionType.Multiple, options: [("A", true), ("B", true)]);

        Assert.Throws<DomainException>(() => Create(content));
    }

    [Fact]
    public void Situational_WithoutContext_Throws()
    {
        Assert.Throws<DomainException>(() => Create(Content(QuestionType.Situational)));
    }

    [Fact]
    public void Situational_WithContext_IsValid()
    {
        var q = Create(Content(QuestionType.Situational, context: "На участке цепи напряжение 220 В..."));

        Assert.Equal("На участке цепи напряжение 220 В...", q.Context);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void EmptyText_Throws(string text)
    {
        Assert.Throws<DomainException>(() => Create(Content(text: text)));
    }

    [Fact]
    public void TooFewOptions_Throws()
    {
        Assert.Throws<DomainException>(() => Create(Content(options: [("A", true)])));
    }

    [Fact]
    public void DuplicateOptions_IgnoringCase_Throws()
    {
        var content = Content(options: [("Ампер", true), ("ампер ", false), ("Вольт", false)]);

        Assert.Throws<DomainException>(() => Create(content));
    }

    [Fact]
    public void Update_ReplacesOptionsAndSubject()
    {
        var q = Create(Content());
        var newSubject = Guid.NewGuid();

        q.Update(newSubject, Content(options: [("Да", true), ("Нет", false)]));

        Assert.Equal(newSubject, q.SubjectId);
        Assert.Equal(["Да", "Нет"], q.Options.Select(o => o.Text));
    }

    [Fact]
    public void Create_TrimsTextAndDropsBlankOptionalFields()
    {
        var content = Content(text: "  Вопрос?  ") with { Explanation = "   ", Topic = " Закон Ома " };

        var q = Create(content);

        Assert.Equal("Вопрос?", q.Text);
        Assert.Null(q.Explanation);
        Assert.Equal("Закон Ома", q.Topic);
    }
}
