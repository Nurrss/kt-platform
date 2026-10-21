using KtPlatform.Application.Common;
using KtPlatform.Domain.Audit;
using KtPlatform.Domain.Exams;
using KtPlatform.Domain.Groups;
using KtPlatform.Domain.Organizations;
using KtPlatform.Domain.Questions;
using KtPlatform.Domain.Subjects;
using KtPlatform.Domain.Testing;
using KtPlatform.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace KtPlatform.Infrastructure.Persistence;

/// <summary>
/// Контекст базы данных. IdentityDbContext добавляет таблицы пользователей и ролей.
/// </summary>
public class AppDbContext(DbContextOptions<AppDbContext> options, ICurrentUser currentUser)
    : IdentityDbContext<AppUser, IdentityRole<Guid>, Guid>(options), IAppDbContext
{
    public DbSet<Organization> Organizations => Set<Organization>();
    public DbSet<Subject> Subjects => Set<Subject>();
    public DbSet<Question> Questions => Set<Question>();
    public DbSet<Group> Groups => Set<Group>();
    public DbSet<Test> Tests => Set<Test>();
    public DbSet<ExamSession> ExamSessions => Set<ExamSession>();
    public DbSet<Attempt> Attempts => Set<Attempt>();
    public DbSet<AuditEntry> AuditEntries => Set<AuditEntry>();

    // EF Core подставляет значение этого свойства в каждый запрос (см. фильтры ниже).
    private Guid? CurrentOrganizationId => currentUser.OrganizationId;

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // Подхватывает все классы IEntityTypeConfiguration из папки Configurations.
        builder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);

        // Изоляция колледжей: любой запрос к этим таблицам получает
        // WHERE organization_id = <организация текущего пользователя>.
        // Даже если в сервисе забыть фильтр, чужие данные не утекут.
        builder.Entity<Subject>().HasQueryFilter(s => s.OrganizationId == CurrentOrganizationId);
        builder.Entity<Question>().HasQueryFilter(q => q.OrganizationId == CurrentOrganizationId);
        builder.Entity<Group>().HasQueryFilter(g => g.OrganizationId == CurrentOrganizationId);
        builder.Entity<Test>().HasQueryFilter(t => t.OrganizationId == CurrentOrganizationId);
        builder.Entity<ExamSession>().HasQueryFilter(e => e.OrganizationId == CurrentOrganizationId);
        builder.Entity<Attempt>().HasQueryFilter(a => a.OrganizationId == CurrentOrganizationId);
        builder.Entity<AuditEntry>().HasQueryFilter(a => a.OrganizationId == CurrentOrganizationId);

        builder.Entity<AppUser>(e =>
        {
            e.Property(u => u.FullName).HasMaxLength(200).IsRequired();
            // Для уже существующих пользователей миграция проставит текущее время.
            e.Property(u => u.CreatedAt).HasDefaultValueSql("now()");
            e.HasOne<Organization>()
                .WithMany()
                .HasForeignKey(u => u.OrganizationId)
                .OnDelete(DeleteBehavior.Restrict);
            e.HasOne<Group>()
                .WithMany()
                .HasForeignKey(u => u.GroupId)
                .OnDelete(DeleteBehavior.Restrict);
        });
    }
}
