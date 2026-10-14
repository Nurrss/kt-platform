using System.Security.Cryptography;
using KtPlatform.Application.Common;
using KtPlatform.Domain.Common;
using KtPlatform.Domain.Users;
using KtPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace KtPlatform.Infrastructure.Identity;

/// <summary>
/// Работа со студентами через ASP.NET Identity.
/// Таблица пользователей НЕ фильтруется автоматически, поэтому организацию проверяем явно в каждом запросе.
/// </summary>
public class IdentityService(UserManager<AppUser> userManager, AppDbContext db) : IIdentityService
{
    // Без похожих символов (0/O, 1/l/I), чтобы студенты не путались при вводе.
    private const string Lower = "abcdefghjkmnpqrstuvwxyz";
    private const string Upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private const string Digits = "23456789";

    public async Task<IReadOnlyList<StudentInfo>> ListStudentsAsync(Guid organizationId, Guid groupId, CancellationToken ct) =>
        await StudentsQuery(organizationId)
            .Where(u => u.GroupId == groupId)
            .OrderBy(u => u.FullName)
            .Select(u => new StudentInfo(u.Id, u.FullName, u.UserName!, u.GroupId))
            .ToListAsync(ct);

    public async Task<IReadOnlyDictionary<Guid, int>> CountStudentsByGroupAsync(Guid organizationId, CancellationToken ct) =>
        await StudentsQuery(organizationId)
            .Where(u => u.GroupId != null)
            .GroupBy(u => u.GroupId!.Value)
            .ToDictionaryAsync(g => g.Key, g => g.Count(), ct);

    public async Task<StudentInfo?> FindStudentAsync(Guid organizationId, Guid studentId, CancellationToken ct) =>
        await StudentsQuery(organizationId)
            .Where(u => u.Id == studentId)
            .Select(u => new StudentInfo(u.Id, u.FullName, u.UserName!, u.GroupId))
            .FirstOrDefaultAsync(ct);

    public async Task<StudentCredentials> CreateStudentAsync(
        Guid organizationId, Guid groupId, string fullName, CancellationToken ct)
    {
        var login = await GenerateLoginAsync();
        var password = GeneratePassword();
        var user = new AppUser
        {
            UserName = login,
            FullName = fullName,
            OrganizationId = organizationId,
            GroupId = groupId,
        };

        EnsureSucceeded(await userManager.CreateAsync(user, password));
        EnsureSucceeded(await userManager.AddToRoleAsync(user, Roles.Student));
        return new StudentCredentials(user.Id, fullName, login, password);
    }

    public async Task<string> ResetStudentPasswordAsync(Guid organizationId, Guid studentId, CancellationToken ct)
    {
        var user = await userManager.Users.FirstOrDefaultAsync(u => u.Id == studentId && u.OrganizationId == organizationId, ct)
            ?? throw new NotFoundException("Студент не найден.");

        var password = GeneratePassword();
        EnsureSucceeded(await userManager.RemovePasswordAsync(user));
        EnsureSucceeded(await userManager.AddPasswordAsync(user, password));
        return password;
    }

    /// <summary>Пользователи организации с ролью Student.</summary>
    private IQueryable<AppUser> StudentsQuery(Guid organizationId)
    {
        var studentRoleId = db.Roles.Where(r => r.Name == Roles.Student).Select(r => r.Id);
        return db.Users.Where(u => u.OrganizationId == organizationId
            && db.UserRoles.Any(ur => ur.UserId == u.Id && studentRoleId.Contains(ur.RoleId)));
    }

    /// <summary>Логин вида st482915 — коротко и легко продиктовать.</summary>
    private async Task<string> GenerateLoginAsync()
    {
        for (var i = 0; i < 20; i++)
        {
            var login = "st" + RandomNumberGenerator.GetInt32(100_000, 1_000_000);
            if (await userManager.FindByNameAsync(login) is null)
                return login;
        }
        throw new InvalidOperationException("Не удалось сгенерировать уникальный логин.");
    }

    /// <summary>Пароль из 8 символов: обязательно есть строчная, заглавная буква и цифра.</summary>
    private static string GeneratePassword()
    {
        var all = Lower + Upper + Digits;
        var chars = new[]
        {
            Lower[RandomNumberGenerator.GetInt32(Lower.Length)],
            Upper[RandomNumberGenerator.GetInt32(Upper.Length)],
            Digits[RandomNumberGenerator.GetInt32(Digits.Length)],
        }.Concat(Enumerable.Range(0, 5).Select(_ => all[RandomNumberGenerator.GetInt32(all.Length)])).ToArray();

        RandomNumberGenerator.Shuffle(chars.AsSpan());
        return new string(chars);
    }

    private static void EnsureSucceeded(IdentityResult result)
    {
        if (!result.Succeeded)
            throw new DomainException(string.Join(" ", result.Errors.Select(e => e.Description)));
    }
}
