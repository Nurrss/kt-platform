using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KtPlatform.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class OrganizationInvites : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "invite_expires_at",
                table: "organizations",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "invite_token_hash",
                table: "organizations",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_organizations_invite_token_hash",
                table: "organizations",
                column: "invite_token_hash",
                unique: true,
                filter: "invite_token_hash IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_organizations_invite_token_hash",
                table: "organizations");

            migrationBuilder.DropColumn(
                name: "invite_expires_at",
                table: "organizations");

            migrationBuilder.DropColumn(
                name: "invite_token_hash",
                table: "organizations");
        }
    }
}
