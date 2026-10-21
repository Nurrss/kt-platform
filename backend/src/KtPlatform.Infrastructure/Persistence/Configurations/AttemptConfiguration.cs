using KtPlatform.Domain.Exams;
using KtPlatform.Domain.Organizations;
using KtPlatform.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KtPlatform.Infrastructure.Persistence.Configurations;

public class AttemptConfiguration : IEntityTypeConfiguration<Attempt>
{
    public void Configure(EntityTypeBuilder<Attempt> e)
    {
        e.ToTable("attempts");
        e.Property(a => a.Status).HasConversion<string>().HasMaxLength(20);
        e.Property(a => a.SectionScores).HasJsonConversion();
        e.Property(a => a.Events).HasJsonConversion();
        e.Property(a => a.StudentNote).HasMaxLength(Attempt.NoteMaxLength);

        e.HasOne<Organization>().WithMany().HasForeignKey(a => a.OrganizationId).OnDelete(DeleteBehavior.Restrict);
        e.HasOne<ExamSession>().WithMany().HasForeignKey(a => a.ExamSessionId).OnDelete(DeleteBehavior.Restrict);
        e.HasOne<AppUser>().WithMany().HasForeignKey(a => a.StudentId).OnDelete(DeleteBehavior.Restrict);

        // Одна попытка на студента на экзамен — гарантирует сама база.
        e.HasIndex(a => new { a.ExamSessionId, a.StudentId }).IsUnique();

        // Ответы — отдельные строки (attempt_id, question_id). Сохранение ответа на один вопрос
        // не перезаписывает ответы на другие, даже если запросы пришли одновременно.
        e.OwnsMany(a => a.Answers, a =>
        {
            a.ToTable("attempt_answers");
            a.WithOwner().HasForeignKey("AttemptId");
            a.HasKey("AttemptId", nameof(AttemptAnswer.QuestionId));
            a.Property(x => x.OptionIds).HasColumnType("uuid[]");
        });
        e.Navigation(a => a.Answers).HasField("_answers").UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}
