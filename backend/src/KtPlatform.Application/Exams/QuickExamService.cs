using KtPlatform.Application.Common;
using KtPlatform.Application.Groups;
using KtPlatform.Application.Library;
using KtPlatform.Application.Testing;
using KtPlatform.Domain.Common;
using KtPlatform.Domain.Questions;
using KtPlatform.Domain.Testing;
using Microsoft.EntityFrameworkCore;

namespace KtPlatform.Application.Exams;

/// <summary>
/// «Новый экзамен» одним запросом: что сдаём, кто сдаёт, когда.
/// Вопросы — из готового банка платформы (PackKey), свои (Sections: предмет для каждого раздела ЕНТ)
/// или уже собранный тест (TestId).
/// Группа — существующая (GroupId) или новая (NewGroupName + список ФИО).
/// </summary>
public record QuickExamRequest(
    string? Title,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    string? PackKey = null,
    List<TemplateSectionSubject>? Sections = null,
    Language? Language = null,
    Guid? GroupId = null,
    string? NewGroupName = null,
    List<string>? NewStudentNames = null,
    bool RevealAnswersAfterClose = true,
    Guid? TestId = null,
    bool AllowCalculator = true,
    bool LockOnLeave = true);

/// <param name="NewStudents">Логины и пароли новых студентов — показываются один раз.</param>
public record QuickExamResult(ExamDto Exam, IReadOnlyList<StudentCredentialsDto> NewStudents);

/// <summary>
/// Склеивает существующие шаги (банк → тест → группа → экзамен), чтобы учитель не ходил по пяти разделам.
/// Всё, что может не получиться, проверяется до того, как что-то создано.
/// </summary>
public class QuickExamService(
    IAppDbContext db,
    LibraryService library,
    TestService tests,
    GroupService groups,
    ExamService exams,
    TimeProvider clock)
{
    public async Task<QuickExamResult> CreateAsync(QuickExamRequest request, CancellationToken ct)
    {
        var pack = Validate(request);
        if (request.NewGroupName is { } newName
            && await db.Groups.AnyAsync(g => g.Name.ToLower() == newName.Trim().ToLower(), ct))
            throw new ConflictException($"Группа «{newName.Trim()}» уже существует — выберите её из списка.");
        if (request.GroupId is { } existingId && !await db.Groups.AnyAsync(g => g.Id == existingId, ct))
            throw new NotFoundException("Группа не найдена.");

        // 1. Тест: готовый или собранный по шаблону. Если вопросов не хватает — ошибка здесь, до группы.
        var testId = request.TestId ?? (await tests.CreateFromTemplateAsync(new CreateFromTemplateRequest(
            pack?.TemplateKey ?? TestTemplates.EntShortened.Key,
            request.Title!,
            pack?.Language ?? request.Language!.Value,
            pack is null ? request.Sections! : await library.EnsureImportedAsync(pack, ct)), ct)).Id;
        if (request.TestId is not null && !await db.Tests.AnyAsync(t => t.Id == testId, ct))
            throw new NotFoundException("Тест не найден.");

        // 2. Группа.
        IReadOnlyList<StudentCredentialsDto> newStudents = [];
        var groupId = request.GroupId;
        if (groupId is null)
        {
            groupId = (await groups.CreateAsync(new SaveGroupRequest(request.NewGroupName!), ct)).Id;
            var names = (request.NewStudentNames ?? []).Where(n => !string.IsNullOrWhiteSpace(n)).ToList();
            if (names.Count > 0)
                newStudents = await groups.AddStudentsAsync(groupId.Value, new AddStudentsRequest(names), ct);
        }

        // 3. Экзамен.
        var exam = await exams.CreateAsync(new CreateExamRequest(
            testId, groupId.Value, request.StartsAt, request.EndsAt, request.RevealAnswersAfterClose,
            request.AllowCalculator, request.LockOnLeave), ct);
        return new QuickExamResult(exam, newStudents);
    }

    private LibraryPack? Validate(QuickExamRequest request)
    {
        var errors = new Dictionary<string, string[]>();

        LibraryPack? pack = null;
        var sources = new object?[] { request.PackKey, request.Sections, request.TestId }.Count(x => x is not null);
        if (sources != 1)
            errors["packKey"] = ["Выберите один источник вопросов: готовый банк, свои предметы или готовый тест."];
        else if (request.PackKey is not null)
        {
            pack = QuestionLibrary.Find(request.PackKey);
            if (pack is null) errors["packKey"] = ["Банк вопросов не найден."];
        }
        else if (request.Sections is { Count: 0 })
            errors["sections"] = ["Выберите предметы для разделов теста."];
        else if (request.Sections is not null && request.Language is null)
            errors["language"] = ["Выберите язык теста."];

        if (request.GroupId is null && string.IsNullOrWhiteSpace(request.NewGroupName))
            errors["groupId"] = ["Выберите группу или введите название новой."];
        if (request.GroupId is not null && request.NewGroupName is not null)
            errors["groupId"] = ["Укажите либо существующую группу, либо новую."];
        if (request.NewStudentNames?.Count > GroupService.MaxStudentsPerRequest)
            errors["newStudentNames"] = [$"За один раз можно добавить не больше {GroupService.MaxStudentsPerRequest} студентов."];

        if (request.EndsAt <= request.StartsAt)
            errors["endsAt"] = ["Время окончания должно быть позже времени начала."];
        else if (request.EndsAt <= clock.GetUtcNow())
            errors["endsAt"] = ["Время окончания уже прошло."];

        // У готового теста название уже есть — экзамен назовётся так же; проверяем только новое.
        if (request.TestId is null)
        {
            if (string.IsNullOrWhiteSpace(request.Title))
                errors["title"] = ["Введите название."];
            else if (request.Title.Trim().Length > Test.TitleMaxLength)
                errors["title"] = [$"Название длиннее {Test.TitleMaxLength} символов."];
        }

        if (errors.Count > 0)
            throw new ValidationException(errors);
        return pack;
    }
}
