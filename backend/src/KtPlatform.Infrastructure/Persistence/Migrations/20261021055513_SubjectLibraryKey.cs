using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KtPlatform.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SubjectLibraryKey : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "library_key",
                table: "subjects",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_subjects_organization_id_library_key",
                table: "subjects",
                columns: new[] { "organization_id", "library_key" },
                unique: true,
                filter: "library_key IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_subjects_organization_id_library_key",
                table: "subjects");

            migrationBuilder.DropColumn(
                name: "library_key",
                table: "subjects");
        }
    }
}
