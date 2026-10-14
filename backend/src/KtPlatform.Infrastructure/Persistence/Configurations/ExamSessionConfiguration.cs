using KtPlatform.Domain.Exams;
using KtPlatform.Domain.Groups;
using KtPlatform.Domain.Organizations;
using KtPlatform.Domain.Testing;
using KtPlatform.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KtPlatform.Infrastructure.Persistence.Configurations;

public class ExamSessionConfiguration : IEntityTypeConfiguration<ExamSession>
{
    public void Configure(EntityTypeBuilder<ExamSession> e)
    {
        e.ToTable("exam_sessions");
        e.Property(x => x.Title).HasMaxLength(Test.TitleMaxLength).IsRequired();

        // Снимок теста целиком — в одной jsonb-колонке.
        e.Property(x => x.Content).HasJsonConversion();

        e.HasOne<Organization>().WithMany().HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Restrict);
        e.HasOne<Test>().WithMany().HasForeignKey(x => x.TestId).OnDelete(DeleteBehavior.Restrict);
        e.HasOne<Group>().WithMany().HasForeignKey(x => x.GroupId).OnDelete(DeleteBehavior.Restrict);
        e.HasOne<AppUser>().WithMany().HasForeignKey(x => x.AuthorId).OnDelete(DeleteBehavior.Restrict);

        e.HasIndex(x => new { x.OrganizationId, x.GroupId });
    }
}
