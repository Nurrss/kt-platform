using KtPlatform.Domain.Groups;
using KtPlatform.Domain.Organizations;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KtPlatform.Infrastructure.Persistence.Configurations;

public class GroupConfiguration : IEntityTypeConfiguration<Group>
{
    public void Configure(EntityTypeBuilder<Group> e)
    {
        e.ToTable("groups");
        e.Property(g => g.Name).HasMaxLength(Group.NameMaxLength).IsRequired();
        e.HasIndex(g => new { g.OrganizationId, g.Name }).IsUnique();
        e.HasOne<Organization>().WithMany().HasForeignKey(g => g.OrganizationId).OnDelete(DeleteBehavior.Restrict);
    }
}
