using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KtPlatform.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class UserCreatedAt : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "created_at",
                table: "AspNetUsers",
                type: "timestamp with time zone",
                nullable: false,
                defaultValueSql: "now()");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "created_at",
                table: "AspNetUsers");
        }
    }
}
