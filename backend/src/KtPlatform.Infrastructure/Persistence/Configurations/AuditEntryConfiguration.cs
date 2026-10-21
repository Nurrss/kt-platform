using KtPlatform.Domain.Audit;
using KtPlatform.Domain.Organizations;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KtPlatform.Infrastructure.Persistence.Configurations;

public class AuditEntryConfiguration : IEntityTypeConfiguration<AuditEntry>
{
    public void Configure(EntityTypeBuilder<AuditEntry> e)
    {
        e.ToTable("audit_entries");
        e.Property(x => x.UserName).HasMaxLength(200).IsRequired();
        e.Property(x => x.Action).HasMaxLength(50).IsRequired();
        e.Property(x => x.Target).HasMaxLength(AuditEntry.TargetMaxLength);
        e.HasOne<Organization>().WithMany().HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Restrict);
        // Журнал читается «свежие сверху» в пределах колледжа.
        e.HasIndex(x => new { x.OrganizationId, x.CreatedAt });
    }
}
