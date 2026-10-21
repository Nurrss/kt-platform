using KtPlatform.Application.Library;
using KtPlatform.Domain.Questions;
using KtPlatform.Domain.Testing;

namespace KtPlatform.Domain.Tests.Library;

/// <summary>Готовые банки должны загружаться и покрывать свой шаблон — иначе мастер экзамена упадёт у учителя.</summary>
public class QuestionLibraryTests
{
    public static TheoryData<string> Packs() => [.. QuestionLibrary.All.Select(p => p.Key)];

    [Theory]
    [MemberData(nameof(Packs))]
    public void Pack_HasEnoughValidQuestionsForEveryTemplateBlock(string key)
    {
        var pack = QuestionLibrary.Find(key)!;
        var template = TestTemplates.Find(pack.TemplateKey)!;

        foreach (var templateSection in template.Sections)
        {
            var section = Assert.Single(pack.Sections, s => s.TemplateSectionKey == templateSection.Key);
            var questions = QuestionLibrary.Load(section);

            foreach (var q in questions)
            {
                Question.Validate(q); // те же правила, что при сохранении вопроса
                Assert.Equal(pack.Language, q.Language);
            }
            foreach (var block in templateSection.Blocks)
                Assert.True(questions.Count(q => q.Type == block.Type) >= block.Count,
                    $"{key}/{templateSection.Key}: мало вопросов типа {block.Type}");
        }
    }
}
