using KtPlatform.Domain.Organizations;
using KtPlatform.Domain.Testing;
using KtPlatform.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KtPlatform.Infrastructure.Persistence.Configurations;

public class TestConfiguration : IEntityTypeConfiguration<Test>
{
    public void Configure(EntityTypeBuilder<Test> e)
    {
        e.ToTable("tests");
        e.Property(t => t.Title).HasMaxLength(Test.TitleMaxLength).IsRequired();
        e.Property(t => t.Language).HasConversion<string>().HasMaxLength(5);
        e.Property(t => t.TemplateKey).HasMaxLength(50);
        e.Property(t => t.Sections).HasJsonConversion();

        e.HasOne<Organization>().WithMany().HasForeignKey(t => t.OrganizationId).OnDelete(DeleteBehavior.Restrict);
        e.HasOne<AppUser>().WithMany().HasForeignKey(t => t.AuthorId).OnDelete(DeleteBehavior.Restrict);
        e.HasIndex(t => t.OrganizationId);
    }
}
