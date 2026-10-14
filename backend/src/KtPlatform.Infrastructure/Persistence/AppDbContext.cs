using KtPlatform.Application.Common;
using KtPlatform.Domain.Organizations;
using KtPlatform.Domain.Questions;
using KtPlatform.Domain.Subjects;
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

        builder.Entity<AppUser>(e =>
        {
            e.Property(u => u.FullName).HasMaxLength(200).IsRequired();
            e.HasOne<Organization>()
                .WithMany()
                .HasForeignKey(u => u.OrganizationId)
                .OnDelete(DeleteBehavior.Restrict);
        });
    }
}
