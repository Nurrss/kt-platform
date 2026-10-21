using KtPlatform.Domain.Organizations;
using KtPlatform.Domain.Subjects;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KtPlatform.Infrastructure.Persistence.Configurations;

public class SubjectConfiguration : IEntityTypeConfiguration<Subject>
{
    public void Configure(EntityTypeBuilder<Subject> e)
    {
        e.ToTable("subjects");
        e.Property(s => s.Name).HasMaxLength(Subject.NameMaxLength).IsRequired();
        e.HasIndex(s => new { s.OrganizationId, s.Name }).IsUnique();
        e.Property(s => s.LibraryKey).HasMaxLength(Subject.LibraryKeyMaxLength);
        e.HasIndex(s => new { s.OrganizationId, s.LibraryKey }).IsUnique().HasFilter("library_key IS NOT NULL");
        e.HasOne<Organization>().WithMany().HasForeignKey(s => s.OrganizationId).OnDelete(DeleteBehavior.Restrict);
    }
}
