using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KtPlatform.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ExamRevealAnswers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "reveal_answers_after_close",
                table: "exam_sessions",
                type: "boolean",
                nullable: false,
                // Уже назначенные экзамены: ключи показываются после окончания (как у новых по умолчанию).
                defaultValue: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "reveal_answers_after_close",
                table: "exam_sessions");
        }
    }
}
