using KtPlatform.Domain.Organizations;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KtPlatform.Infrastructure.Persistence.Configurations;

public class OrganizationConfiguration : IEntityTypeConfiguration<Organization>
{
    public void Configure(EntityTypeBuilder<Organization> e)
    {
        e.ToTable("organizations");
        e.Property(o => o.Name).HasMaxLength(Organization.NameMaxLength).IsRequired();
        e.Property(o => o.InviteTokenHash).HasMaxLength(64);
        // Поиск колледжа по ссылке-приглашению.
        e.HasIndex(o => o.InviteTokenHash).IsUnique().HasFilter("invite_token_hash IS NOT NULL");
    }
}
