using KtPlatform.Application.Admin;
using KtPlatform.Application.Common;
using KtPlatform.Domain.Common;
using KtPlatform.Domain.Exams;
using KtPlatform.Domain.Questions;
using KtPlatform.Domain.Users;
using KtPlatform.Infrastructure.Identity;
using KtPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace KtPlatform.Infrastructure.Admin;

/// <summary>
/// Запросы админ-панели. ВАЖНО: здесь сознательно используется IgnoreQueryFilters() —
/// админ платформы видит все колледжи. Доступ к этому сервису есть только у роли Admin.
/// </summary>
public class AdminService(
    AppDbContext db, UserManager<AppUser> userManager, ICurrentUser currentUser, TimeProvider clock, IMemoryCache cache)
    : IAdminService
{
    public async Task<AdminStatsDto> GetStatsAsync(CancellationToken ct)
    {
        var weekAgo = clock.GetUtcNow().AddDays(-7);
        var byRole = await UsersByRoleQuery(organizationId: null)
            .GroupBy(x => x.Role)
            .Select(g => new { Role = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Role, x => x.Count, ct);

        return new AdminStatsDto(
            Organizations: await db.Organizations.CountAsync(ct),
            Teachers: byRole.GetValueOrDefault(Roles.Teacher),
            Students: byRole.GetValueOrDefault(Roles.Student),
            Questions: await db.Questions.IgnoreQueryFilters().CountAsync(ct),
            ApprovedQuestions: await db.Questions.IgnoreQueryFilters().CountAsync(q => q.Status == QuestionStatus.Approved, ct),
            Tests: await db.Tests.IgnoreQueryFilters().CountAsync(ct),
            Exams: await db.ExamSessions.IgnoreQueryFilters().CountAsync(ct),
            FinishedAttempts: await db.Attempts.IgnoreQueryFilters().CountAsync(a => a.Status == AttemptStatus.Finished, ct),
            NewOrganizationsLast7Days: await db.Organizations.CountAsync(o => o.CreatedAt >= weekAgo, ct),
            NewUsersLast7Days: await db.Users.CountAsync(u => u.CreatedAt >= weekAgo, ct),
            AttemptsLast7Days: await db.Attempts.IgnoreQueryFilters().CountAsync(a => a.StartedAt >= weekAgo, ct));
    }

    public async Task<IReadOnlyList<AdminOrganizationDto>> ListOrganizationsAsync(string? search, CancellationToken ct)
    {
        var query = db.Organizations.AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(o => o.Name.ToLower().Contains(s));
        }
        var organizations = await query.OrderByDescending(o => o.CreatedAt).ThenBy(o => o.Id).ToListAsync(ct);
        var counts = await CountsByOrganizationAsync(organizationId: null, ct);

        return organizations.Select(o => ToDto(o.Id, o.Name, o.CreatedAt, counts)).ToList();
    }

    public async Task<AdminOrganizationDetailsDto> GetOrganizationAsync(Guid id, CancellationToken ct)
    {
        var org = await db.Organizations.FirstOrDefaultAsync(o => o.Id == id, ct)
            ?? throw new NotFoundException("Колледж не найден.");
        var counts = await CountsByOrganizationAsync(id, ct);

        var teachers = (await ListUsersAsync(new AdminUserFilter(null, Roles.Teacher, id, 1, 500), ct)).Items.ToList();

        var groups = await db.Groups.IgnoreQueryFilters().Where(g => g.OrganizationId == id).OrderBy(g => g.Name).ToListAsync(ct);
        var studentsByGroup = await db.Users
            .Where(u => u.OrganizationId == id && u.GroupId != null)
            .GroupBy(u => u.GroupId!.Value)
            .ToDictionaryAsync(g => g.Key, g => g.Count(), ct);
        var groupNames = groups.ToDictionary(g => g.Id, g => g.Name);

        var exams = await db.ExamSessions.IgnoreQueryFilters().AsNoTracking()
            .Where(e => e.OrganizationId == id)
            .OrderByDescending(e => e.StartsAt)
            .ToListAsync(ct);
        var examIds = exams.Select(e => e.Id).ToList();
        var attempts = await db.Attempts.IgnoreQueryFilters().AsNoTracking()
            .Where(a => examIds.Contains(a.ExamSessionId) && a.Status == AttemptStatus.Finished)
            .Select(a => new { a.ExamSessionId, a.Score, a.Passed })
            .ToListAsync(ct);
        var attemptsByExam = attempts.ToLookup(a => a.ExamSessionId);

        return new AdminOrganizationDetailsDto(
            ToDto(org.Id, org.Name, org.CreatedAt, counts),
            teachers,
            groups.Select(g => new AdminGroupDto(g.Id, g.Name, studentsByGroup.GetValueOrDefault(g.Id))).ToList(),
            exams.Select(e =>
            {
                var finished = attemptsByExam[e.Id].ToList();
                return new AdminExamDto(e.Id, e.Title, groupNames.GetValueOrDefault(e.GroupId, "?"), e.StartsAt, e.EndsAt,
                    e.Content.Sections.Sum(s => s.Questions.Count), e.Content.MaxScore,
                    finished.Count, finished.Count(a => a.Passed == true),
                    finished.Count > 0 ? Math.Round(finished.Average(a => a.Score ?? 0), 1) : null);
            }).ToList());
    }

    public async Task<PagedResult<AdminUserDto>> ListUsersAsync(AdminUserFilter filter, CancellationToken ct)
    {
        var page = Math.Max(1, filter.Page);
        var pageSize = Math.Clamp(filter.PageSize, 1, 500);

        var query = db.Users.AsQueryable();
        if (filter.OrganizationId is { } orgId)
            query = query.Where(u => u.OrganizationId == orgId);
        if (!string.IsNullOrWhiteSpace(filter.Role))
        {
            var roleId = db.Roles.Where(r => r.Name == filter.Role).Select(r => r.Id);
            query = query.Where(u => db.UserRoles.Any(ur => ur.UserId == u.Id && roleId.Contains(ur.RoleId)));
        }
        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var s = filter.Search.Trim().ToLower();
            query = query.Where(u => u.FullName.ToLower().Contains(s)
                || u.UserName!.ToLower().Contains(s)
                || (u.Email != null && u.Email.ToLower().Contains(s)));
        }

        var total = await query.CountAsync(ct);
        // ThenBy(Id): у многих пользователей может быть одинаковая дата — без второго ключа
        // порядок между страницами нестабилен (кто-то повторится, кто-то пропадёт).
        var users = await query
            .OrderByDescending(u => u.CreatedAt).ThenBy(u => u.Id)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .ToListAsync(ct);
        return new PagedResult<AdminUserDto>(await ToDtosAsync(users, ct), total, page, pageSize);
    }

    /// <summary>
    /// Блокировка через механизм Identity (LockoutEnd). Заблокированный пользователь не может войти,
    /// а его уже выданный токен перестаёт работать на следующем же запросе (см. проверку в Program.cs).
    /// </summary>
    public async Task<AdminUserDto> SetBlockedAsync(Guid userId, bool blocked, CancellationToken ct)
    {
        var user = await userManager.FindByIdAsync(userId.ToString())
            ?? throw new NotFoundException("Пользователь не найден.");
        if (user.Id == currentUser.UserId)
            throw new DomainException("Нельзя заблокировать самого себя.");
        if (await userManager.IsInRoleAsync(user, Roles.Admin))
            throw new DomainException("Нельзя заблокировать администратора платформы.");

        // Оба поля меняем в памяти и сохраняем ОДНИМ UpdateAsync — либо всё, либо ничего.
        user.LockoutEnabled = true;
        user.LockoutEnd = blocked ? UserStatus.BlockedUntil(clock.GetUtcNow()) : null;
        if (!blocked)
            user.AccessFailedCount = 0;
        var result = await userManager.UpdateAsync(user);
        if (!result.Succeeded)
            throw new DomainException(string.Join(" ", result.Errors.Select(e => e.Description)));

        // Сбрасываем кэш «пользователь активен», чтобы блокировка подействовала сразу.
        cache.Remove(UserStatus.CacheKey(user.Id));
        return (await ToDtosAsync([user], ct))[0];
    }

    /// <summary>Пользователи с их ролью (SQL: users JOIN user_roles JOIN roles).</summary>
    private IQueryable<UserWithRole> UsersByRoleQuery(Guid? organizationId) =>
        from u in db.Users
        join ur in db.UserRoles on u.Id equals ur.UserId
        join r in db.Roles on ur.RoleId equals r.Id
        where organizationId == null || u.OrganizationId == organizationId
        // Инициализация свойств (а не конструктор): только так EF Core может дальше делать GROUP BY в SQL.
        select new UserWithRole { UserId = u.Id, OrganizationId = u.OrganizationId, Role = r.Name! };

    private class UserWithRole
    {
        public Guid UserId { get; init; }
        public Guid? OrganizationId { get; init; }
        public string Role { get; init; } = null!;
    }

    private async Task<List<AdminUserDto>> ToDtosAsync(List<AppUser> users, CancellationToken ct)
    {
        var ids = users.Select(u => u.Id).ToList();
        var roles = (await (from ur in db.UserRoles
                            join r in db.Roles on ur.RoleId equals r.Id
                            where ids.Contains(ur.UserId)
                            select new { ur.UserId, r.Name })
                .ToListAsync(ct))
            .GroupBy(x => x.UserId)
            .ToDictionary(g => g.Key, g => g.First().Name!); // если ролей несколько — берём первую
        var orgIds = users.Where(u => u.OrganizationId != null).Select(u => u.OrganizationId!.Value).Distinct().ToList();
        var orgNames = await db.Organizations
            .Where(o => orgIds.Contains(o.Id))
            .ToDictionaryAsync(o => o.Id, o => o.Name, ct);
        var groupIds = users.Where(u => u.GroupId != null).Select(u => u.GroupId!.Value).Distinct().ToList();
        var groupNames = await db.Groups.IgnoreQueryFilters()
            .Where(g => groupIds.Contains(g.Id))
            .ToDictionaryAsync(g => g.Id, g => g.Name, ct);
        var now = clock.GetUtcNow();

        return users.Select(u => new AdminUserDto(
            u.Id, u.FullName, u.UserName!, u.Email,
            roles.GetValueOrDefault(u.Id, "?"),
            u.OrganizationId,
            u.OrganizationId is { } o ? orgNames.GetValueOrDefault(o) : null,
            u.GroupId is { } g ? groupNames.GetValueOrDefault(g) : null,
            u.CreatedAt,
            UserStatus.IsBlocked(u, now))).ToList();
    }

    private record OrgCounts(
        Dictionary<Guid, int> Teachers, Dictionary<Guid, int> Students, Dictionary<Guid, int> Questions,
        Dictionary<Guid, int> Exams, Dictionary<Guid, int> Attempts);

    /// <summary>
    /// Счётчики по колледжам — GROUP BY в базе, в память попадают только итоги.
    /// organizationId: считать только для одного колледжа (страница колледжа).
    /// </summary>
    private async Task<OrgCounts> CountsByOrganizationAsync(Guid? organizationId, CancellationToken ct)
    {
        var people = await UsersByRoleQuery(organizationId)
            .Where(x => x.OrganizationId != null)
            .GroupBy(x => new { OrganizationId = x.OrganizationId!.Value, x.Role })
            .Select(g => new { g.Key.OrganizationId, g.Key.Role, Count = g.Count() })
            .ToListAsync(ct);
        Dictionary<Guid, int> ByRole(string role) =>
            people.Where(x => x.Role == role).ToDictionary(x => x.OrganizationId, x => x.Count);

        var questions = db.Questions.IgnoreQueryFilters().Where(q => organizationId == null || q.OrganizationId == organizationId);
        var exams = db.ExamSessions.IgnoreQueryFilters().Where(e => organizationId == null || e.OrganizationId == organizationId);
        var attempts = db.Attempts.IgnoreQueryFilters()
            .Where(a => a.Status == AttemptStatus.Finished && (organizationId == null || a.OrganizationId == organizationId));

        return new OrgCounts(
            ByRole(Roles.Teacher),
            ByRole(Roles.Student),
            await questions.GroupBy(q => q.OrganizationId).ToDictionaryAsync(g => g.Key, g => g.Count(), ct),
            await exams.GroupBy(e => e.OrganizationId).ToDictionaryAsync(g => g.Key, g => g.Count(), ct),
            await attempts.GroupBy(a => a.OrganizationId).ToDictionaryAsync(g => g.Key, g => g.Count(), ct));
    }

    private static AdminOrganizationDto ToDto(Guid id, string name, DateTimeOffset createdAt, OrgCounts c) => new(
        id, name, createdAt,
        c.Teachers.GetValueOrDefault(id), c.Students.GetValueOrDefault(id), c.Questions.GetValueOrDefault(id),
        c.Exams.GetValueOrDefault(id), c.Attempts.GetValueOrDefault(id));
}
