using KtPlatform.Domain.Organizations;
using KtPlatform.Domain.Questions;
using KtPlatform.Domain.Subjects;
using KtPlatform.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KtPlatform.Infrastructure.Persistence.Configurations;

public class QuestionConfiguration : IEntityTypeConfiguration<Question>
{
    public void Configure(EntityTypeBuilder<Question> e)
    {
        e.ToTable("questions");

        // Enum храним строкой ("Single"), а не числом — так база читаема и порядок enum можно менять.
        e.Property(q => q.Type).HasConversion<string>().HasMaxLength(20);
        e.Property(q => q.Language).HasConversion<string>().HasMaxLength(5);
        e.Property(q => q.Difficulty).HasConversion<string>().HasMaxLength(10);
        e.Property(q => q.Status).HasConversion<string>().HasMaxLength(20);
        e.Property(q => q.Source).HasConversion<string>().HasMaxLength(20);

        e.Property(q => q.Text).HasMaxLength(Question.TextMaxLength).IsRequired();
        e.Property(q => q.Context).HasMaxLength(Question.ContextMaxLength);
        e.Property(q => q.Explanation).HasMaxLength(Question.ExplanationMaxLength);
        e.Property(q => q.Topic).HasMaxLength(Question.TopicMaxLength);

        e.HasOne<Organization>().WithMany().HasForeignKey(q => q.OrganizationId).OnDelete(DeleteBehavior.Restrict);
        e.HasOne<Subject>().WithMany().HasForeignKey(q => q.SubjectId).OnDelete(DeleteBehavior.Restrict);
        e.HasOne<AppUser>().WithMany().HasForeignKey(q => q.AuthorId).OnDelete(DeleteBehavior.Restrict);

        // Индекс под самый частый запрос: «вопросы колледжа по предмету».
        e.HasIndex(q => new { q.OrganizationId, q.SubjectId });

        // Варианты ответа — часть вопроса, хранятся в отдельной таблице answer_options.
        e.OwnsMany(q => q.Options, o =>
        {
            o.ToTable("answer_options");
            o.WithOwner().HasForeignKey("QuestionId");
            o.HasKey(x => x.Id);
            o.Property(x => x.Id).ValueGeneratedNever();
            o.Property(x => x.Text).HasMaxLength(Question.OptionMaxLength).IsRequired();
        });
        e.Navigation(q => q.Options).HasField("_options").UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}
