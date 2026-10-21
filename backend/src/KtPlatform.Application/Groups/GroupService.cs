using KtPlatform.Application.Audit;
using KtPlatform.Application.Common;
using KtPlatform.Domain.Common;
using KtPlatform.Domain.Groups;
using Microsoft.EntityFrameworkCore;

namespace KtPlatform.Application.Groups;

/// <summary>Группы и студенты.</summary>
public class GroupService(IAppDbContext db, ICurrentUser currentUser, IIdentityService identity, AuditLog audit)
{
    public const int MaxStudentsPerRequest = 100;

    public async Task<IReadOnlyList<GroupDto>> ListAsync(CancellationToken ct)
    {
        var groups = await db.Groups.OrderBy(g => g.Name).ToListAsync(ct);
        var counts = await identity.CountStudentsByGroupAsync(currentUser.RequireOrganizationId(), ct);
        return groups.Select(g => new GroupDto(g.Id, g.Name, counts.GetValueOrDefault(g.Id))).ToList();
    }

    public async Task<GroupDto> CreateAsync(SaveGroupRequest request, CancellationToken ct)
    {
        var group = new Group(currentUser.RequireOrganizationId(), request.Name);
        await EnsureNameIsFreeAsync(group.Name, exceptId: null, ct);

        db.Groups.Add(group);
        audit.Record(AuditActions.GroupCreated, group.Name, group.Id);
        await db.SaveChangesAsync(ct);
        return new GroupDto(group.Id, group.Name, 0);
    }

    public async Task<GroupDto> RenameAsync(Guid id, SaveGroupRequest request, CancellationToken ct)
    {
        var group = await GetAsync(id, ct);
        group.Rename(request.Name);
        await EnsureNameIsFreeAsync(group.Name, exceptId: id, ct);
        audit.Record(AuditActions.GroupRenamed, group.Name, group.Id);
        await db.SaveChangesAsync(ct);

        var students = await identity.ListStudentsAsync(group.OrganizationId, id, ct);
        return new GroupDto(group.Id, group.Name, students.Count);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var group = await GetAsync(id, ct);
        if ((await identity.ListStudentsAsync(group.OrganizationId, id, ct)).Count > 0)
            throw new ConflictException("Нельзя удалить группу, в которой есть студенты.");
        if (await db.ExamSessions.AnyAsync(e => e.GroupId == id, ct))
            throw new ConflictException("Нельзя удалить группу, которой назначены экзамены.");

        db.Groups.Remove(group);
        audit.Record(AuditActions.GroupDeleted, group.Name, group.Id);
        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<StudentDto>> ListStudentsAsync(Guid groupId, CancellationToken ct)
    {
        var group = await GetAsync(groupId, ct);
        var students = await identity.ListStudentsAsync(group.OrganizationId, groupId, ct);
        return students.Select(s => new StudentDto(s.Id, s.FullName, s.Login)).ToList();
    }

    /// <summary>
    /// Добавляет студентов по списку ФИО. Логины и пароли генерируются автоматически —
    /// учитель распечатывает их и раздаёт студентам.
    /// </summary>
    public async Task<IReadOnlyList<StudentCredentialsDto>> AddStudentsAsync(
        Guid groupId, AddStudentsRequest request, CancellationToken ct)
    {
        var group = await GetAsync(groupId, ct);

        var names = (request.FullNames ?? []).Select(n => n?.Trim() ?? "").Where(n => n.Length > 0).ToList();
        if (names.Count == 0)
            throw new DomainException("Список студентов пуст.");
        if (names.Count > MaxStudentsPerRequest)
            throw new DomainException($"За один раз можно добавить не больше {MaxStudentsPerRequest} студентов.");
        if (names.Any(n => n.Length > 200))
            throw new DomainException("ФИО длиннее 200 символов.");

        var result = new List<StudentCredentialsDto>();
        foreach (var name in names)
        {
            var c = await identity.CreateStudentAsync(group.OrganizationId, groupId, name, ct);
            result.Add(new StudentCredentialsDto(c.Id, c.FullName, c.Login, c.Password));
        }
        audit.Record(AuditActions.StudentsAdded, $"{group.Name}: {result.Count}", group.Id);
        await db.SaveChangesAsync(ct);
        return result;
    }

    public async Task<StudentCredentialsDto> ResetPasswordAsync(Guid groupId, Guid studentId, CancellationToken ct)
    {
        var group = await GetAsync(groupId, ct);
        var student = await identity.FindStudentAsync(group.OrganizationId, studentId, ct);
        if (student is null || student.GroupId != groupId)
            throw new NotFoundException("Студент не найден.");

        var password = await identity.ResetStudentPasswordAsync(group.OrganizationId, studentId, ct);
        audit.Record(AuditActions.StudentPasswordReset, $"{student.FullName} ({group.Name})", student.Id);
        await db.SaveChangesAsync(ct);
        return new StudentCredentialsDto(student.Id, student.FullName, student.Login, password);
    }

    private async Task<Group> GetAsync(Guid id, CancellationToken ct) =>
        await db.Groups.FirstOrDefaultAsync(g => g.Id == id, ct)
        ?? throw new NotFoundException("Группа не найдена.");

    private async Task EnsureNameIsFreeAsync(string name, Guid? exceptId, CancellationToken ct)
    {
        var lower = name.ToLower();
        if (await db.Groups.AnyAsync(g => g.Name.ToLower() == lower && g.Id != exceptId, ct))
            throw new ConflictException($"Группа «{name}» уже существует.");
    }
}
