using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KtPlatform.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ExamProctoring : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "allow_calculator",
                table: "exam_sessions",
                type: "boolean",
                nullable: false,
                // Уже назначенные экзамены: калькулятор есть, как и у новых по умолчанию.
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "lock_on_leave",
                table: "exam_sessions",
                type: "boolean",
                nullable: false,
                // Уже назначенные экзамены без контроля выхода — ученики о нём не предупреждены.
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "events",
                table: "attempts",
                type: "jsonb",
                nullable: false,
                // Пустая история событий (валидный JSON, а не пустая строка).
                defaultValue: "[]");

            migrationBuilder.AddColumn<bool>(
                name: "expelled",
                table: "attempts",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "is_locked",
                table: "attempts",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "leave_count",
                table: "attempts",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "locked_at",
                table: "attempts",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "student_note",
                table: "attempts",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "allow_calculator",
                table: "exam_sessions");

            migrationBuilder.DropColumn(
                name: "lock_on_leave",
                table: "exam_sessions");

            migrationBuilder.DropColumn(
                name: "events",
                table: "attempts");

            migrationBuilder.DropColumn(
                name: "expelled",
                table: "attempts");

            migrationBuilder.DropColumn(
                name: "is_locked",
                table: "attempts");

            migrationBuilder.DropColumn(
                name: "leave_count",
                table: "attempts");

            migrationBuilder.DropColumn(
                name: "locked_at",
                table: "attempts");

            migrationBuilder.DropColumn(
                name: "student_note",
                table: "attempts");
        }
    }
}
