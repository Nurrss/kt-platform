using KtPlatform.Application.Audit;
using KtPlatform.Application.Common;
using KtPlatform.Application.Organizations;
using KtPlatform.Domain.Common;
using KtPlatform.Domain.Organizations;
using KtPlatform.Domain.Users;
using KtPlatform.Infrastructure.Identity;
using KtPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace KtPlatform.Infrastructure.Organizations;

/// <summary>
/// Колледж: учителя, приглашения, владельцы. Таблицы пользователей и колледжей не фильтруются
/// автоматически, поэтому организацию текущего пользователя проверяем явно в каждом запросе.
/// </summary>
public class OrganizationService(
    AppDbContext db, UserManager<AppUser> userManager, ICurrentUser currentUser, TimeProvider clock, IMemoryCache cache, AuditLog audit)
    : IOrganizationService
{
    public async Task<OrganizationDto> GetAsync(CancellationToken ct) => await ToDtoAsync(await CurrentAsync(ct), ct);

    public async Task<OrganizationDto> RenameAsync(RenameOrganizationRequest request, CancellationToken ct)
    {
        var organization = await CurrentAsync(ct);
        await RequireOwnerAsync();
        organization.Rename(request.Name ?? "");
        audit.Record(AuditActions.OrganizationRenamed, organization.Name, organization.Id);
        await db.SaveChangesAsync(ct);
        return await ToDtoAsync(organization, ct);
    }

    public async Task<InviteDto> CreateInviteAsync(CancellationToken ct)
    {
        var organization = await CurrentAsync(ct);
        await RequireOwnerAsync();
        var token = organization.CreateInvite(clock.GetUtcNow());
        audit.Record(AuditActions.InviteCreated);
        await db.SaveChangesAsync(ct);
        return new InviteDto(token, organization.InviteExpiresAt!.Value);
    }

    public async Task RevokeInviteAsync(CancellationToken ct)
    {
        var organization = await CurrentAsync(ct);
        await RequireOwnerAsync();
        organization.RevokeInvite();
        audit.Record(AuditActions.InviteRevoked);
        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    /// Отключение учителя — та же блокировка Identity, что и у админа платформы: войти нельзя,
    /// выданный токен перестаёт работать на следующем запросе. Созданные им вопросы и экзамены остаются колледжу.
    /// </summary>
    public async Task<OrganizationDto> SetTeacherDisabledAsync(Guid userId, bool disabled, CancellationToken ct)
    {
        var organization = await CurrentAsync(ct);
        await RequireOwnerAsync();
        var user = await FindTeacherAsync(organization.Id, userId, ct);
        if (user.Id == currentUser.UserId)
            throw new DomainException("Нельзя отключить самого себя.");
        if (await userManager.IsInRoleAsync(user, Roles.Owner))
            throw new DomainException("Нельзя отключить владельца колледжа.");

        user.LockoutEnabled = true;
        user.LockoutEnd = disabled ? UserStatus.BlockedUntil(clock.GetUtcNow()) : null;
        if (!disabled)
            user.AccessFailedCount = 0;
        EnsureSucceeded(await userManager.UpdateAsync(user));
        cache.Remove(UserStatus.CacheKey(user.Id)); // чтобы отключение подействовало сразу
        audit.Record(disabled ? AuditActions.TeacherDisabled : AuditActions.TeacherEnabled, user.FullName, user.Id);
        await db.SaveChangesAsync(ct);
        return await ToDtoAsync(organization, ct);
    }

    public async Task<OrganizationDto> MakeOwnerAsync(Guid userId, CancellationToken ct)
    {
        var organization = await CurrentAsync(ct);
        await RequireOwnerAsync();
        var user = await FindTeacherAsync(organization.Id, userId, ct);
        if (UserStatus.IsBlocked(user, clock.GetUtcNow()))
            throw new DomainException("Сначала включите учителя.");
        if (!await userManager.IsInRoleAsync(user, Roles.Owner))
        {
            EnsureSucceeded(await userManager.AddToRoleAsync(user, Roles.Owner));
            audit.Record(AuditActions.TeacherMadeOwner, user.FullName, user.Id);
            await db.SaveChangesAsync(ct);
        }
        return await ToDtoAsync(organization, ct);
    }

    public async Task<PagedResult<AuditEntryDto>> GetAuditAsync(int page, int pageSize, CancellationToken ct)
    {
        await RequireOwnerAsync();
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        // Фильтр по колледжу — глобальный (AppDbContext), как и у остальных данных колледжа.
        var query = db.AuditEntries.AsNoTracking().OrderByDescending(a => a.CreatedAt);
        var total = await query.CountAsync(ct);
        var items = await query.Skip((page - 1) * pageSize).Take(pageSize)
            .Select(a => new AuditEntryDto(a.Id, a.CreatedAt, a.UserName, a.Action, a.Target))
            .ToListAsync(ct);
        return new PagedResult<AuditEntryDto>(items, total, page, pageSize);
    }

    public async Task<InviteInfoDto?> FindInviteAsync(string token, CancellationToken ct)
    {
        var organization = await FindByInviteAsync(db, token, clock.GetUtcNow(), ct);
        return organization is null ? null : new InviteInfoDto(organization.Name);
    }

    /// <summary>Колледж по действующей ссылке-приглашению (используется и при регистрации).</summary>
    public static async Task<Organization?> FindByInviteAsync(AppDbContext db, string? token, DateTimeOffset now, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(token) || token.Length > 100)
            return null;
        var hash = Organization.Hash(token.Trim());
        var organization = await db.Organizations.FirstOrDefaultAsync(o => o.InviteTokenHash == hash, ct);
        return organization is not null && organization.HasActiveInvite(now) ? organization : null;
    }

    private async Task<Organization> CurrentAsync(CancellationToken ct)
    {
        var id = currentUser.RequireOrganizationId();
        return await db.Organizations.FirstOrDefaultAsync(o => o.Id == id, ct)
            ?? throw new NotFoundException("Колледж не найден.");
    }

    private async Task RequireOwnerAsync()
    {
        var me = await userManager.FindByIdAsync(currentUser.RequireUserId().ToString());
        if (me is null || !await userManager.IsInRoleAsync(me, Roles.Owner))
            throw new ForbiddenException("Это может сделать только владелец колледжа.");
    }

    private async Task<AppUser> FindTeacherAsync(Guid organizationId, Guid userId, CancellationToken ct)
    {
        var user = await TeachersQuery(organizationId).FirstOrDefaultAsync(u => u.Id == userId, ct);
        return user ?? throw new NotFoundException("Учитель не найден.");
    }

    private IQueryable<AppUser> TeachersQuery(Guid organizationId) => UsersInRole(organizationId, Roles.Teacher);

    private IQueryable<AppUser> UsersInRole(Guid organizationId, string role)
    {
        var roleId = db.Roles.Where(r => r.Name == role).Select(r => r.Id);
        return db.Users.Where(u => u.OrganizationId == organizationId
            && db.UserRoles.Any(ur => ur.UserId == u.Id && roleId.Contains(ur.RoleId)));
    }

    private async Task<OrganizationDto> ToDtoAsync(Organization organization, CancellationToken ct)
    {
        var teachers = await TeachersQuery(organization.Id).OrderBy(u => u.CreatedAt).ToListAsync(ct);
        var owners = (await UsersInRole(organization.Id, Roles.Owner).Select(u => u.Id).ToListAsync(ct)).ToHashSet();
        var now = clock.GetUtcNow();
        var meId = currentUser.UserId;
        var isOwner = meId is not null && owners.Contains(meId.Value);

        return new OrganizationDto(
            organization.Id,
            organization.Name,
            isOwner,
            teachers.Select(u => new OrganizationMemberDto(
                u.Id, u.FullName, u.Email ?? "", owners.Contains(u.Id), UserStatus.IsBlocked(u, now), u.Id == meId, u.CreatedAt)).ToList(),
            isOwner && organization.HasActiveInvite(now) ? organization.InviteExpiresAt : null);
    }

    private static void EnsureSucceeded(IdentityResult result)
    {
        if (!result.Succeeded)
            throw new DomainException(string.Join(" ", result.Errors.Select(e => e.Description)));
    }
}
