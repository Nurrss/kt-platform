using KtPlatform.Application.Audit;
using KtPlatform.Application.Common;
using KtPlatform.Application.Testing;
using KtPlatform.Domain.Questions;
using KtPlatform.Domain.Subjects;
using KtPlatform.Domain.Testing;
using Microsoft.EntityFrameworkCore;

namespace KtPlatform.Application.Library;

public record LibraryPackDto(
    string Key,
    LocalizedText Title,
    Language Language,
    string TemplateKey,
    int QuestionCount,
    int MaxScore,
    int DurationMinutes);

/// <summary>Готовые банки вопросов платформы.</summary>
public class LibraryService(IAppDbContext db, ICurrentUser currentUser, AuditLog audit)
{
    public IReadOnlyList<LibraryPackDto> List() => QuestionLibrary.All.Select(p =>
    {
        var template = TestTemplates.Find(p.TemplateKey)!;
        return new LibraryPackDto(p.Key, p.Title, p.Language, p.TemplateKey,
            template.Sections.Sum(s => s.Blocks.Sum(b => b.Count)), template.MaxScore, template.DurationMinutes);
    }).ToList();

    /// <summary>
    /// Копирует банк в колледж учителя (только при первом использовании) и возвращает,
    /// какой предмет взять для каждого раздела шаблона. Скопированные вопросы — обычные вопросы
    /// колледжа: учитель видит их в «Моих вопросах» и может править.
    /// </summary>
    public async Task<List<TemplateSectionSubject>> EnsureImportedAsync(LibraryPack pack, CancellationToken ct)
    {
        var organizationId = currentUser.RequireOrganizationId();
        var authorId = currentUser.RequireUserId();
        var result = new List<TemplateSectionSubject>();

        foreach (var section in pack.Sections)
        {
            var key = QuestionLibrary.SubjectKey(pack, section);
            var subject = await db.Subjects.FirstOrDefaultAsync(s => s.LibraryKey == key, ct);
            if (subject is null)
            {
                subject = new Subject(organizationId, await FreeNameAsync(section.SubjectName.Get(pack.Language), ct), key);
                db.Subjects.Add(subject);
                db.Questions.AddRange(QuestionLibrary.Load(section).Select(content =>
                    Question.Create(organizationId, subject.Id, authorId, QuestionSource.Library, content)));
                audit.Record(AuditActions.LibraryImported, subject.Name, subject.Id);
                await db.SaveChangesAsync(ct);
            }
            result.Add(new TemplateSectionSubject(section.TemplateSectionKey, subject.Id));
        }
        return result;
    }

    /// <summary>Названия предметов уникальны в колледже: если имя занято, добавляем номер.</summary>
    private async Task<string> FreeNameAsync(string name, CancellationToken ct)
    {
        var candidate = name;
        for (var n = 2; await db.Subjects.AnyAsync(s => s.Name.ToLower() == candidate.ToLower(), ct); n++)
            candidate = $"{name} ({n})";
        return candidate;
    }
}
