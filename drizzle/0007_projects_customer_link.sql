-- Projects now belong to a customer (required), can have a team, and get new
-- status/phase/visibility fields. Hand-edited so existing rows are converted, not lost.

CREATE TYPE "public"."project_phase" AS ENUM('discovery', 'build', 'maintenance', 'support');--> statement-breakpoint
CREATE TYPE "public"."project_visibility" AS ENUM('public', 'private');--> statement-breakpoint

-- Team <-> project is now a single optional projects.team_id; the join table is unused.
DROP TABLE "project_teams";--> statement-breakpoint

-- Status: planned -> active, on_hold -> paused; completed/cancelled stay as they are.
ALTER TYPE "public"."project_status" RENAME TO "project_status_old";--> statement-breakpoint
CREATE TYPE "public"."project_status" AS ENUM('active', 'paused', 'cancelled', 'completed');--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "status" SET DATA TYPE "public"."project_status" USING (
  CASE "status"::text
    WHEN 'planned' THEN 'active'
    WHEN 'on_hold' THEN 'paused'
    ELSE "status"::text
  END
)::"public"."project_status";--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "status" SET DEFAULT 'active';--> statement-breakpoint
DROP TYPE "public"."project_status_old";--> statement-breakpoint

-- due_date -> target_end_date; completed_at (timestamp) -> close_date (date).
ALTER TABLE "projects" RENAME COLUMN "due_date" TO "target_end_date";--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "completed_at" SET DATA TYPE date USING "completed_at"::date;--> statement-breakpoint
ALTER TABLE "projects" RENAME COLUMN "completed_at" TO "close_date";--> statement-breakpoint
DROP INDEX "projects_due_date_idx";--> statement-breakpoint
CREATE INDEX "projects_target_end_date_idx" ON "projects" USING btree ("target_end_date") WHERE "projects"."archived_at" IS NULL;--> statement-breakpoint

ALTER TABLE "projects" ADD COLUMN "team_id" uuid;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "summary" varchar(280);--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "visibility" "project_visibility" DEFAULT 'public' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "phase" "project_phase" DEFAULT 'discovery' NOT NULL;--> statement-breakpoint

-- Customer is required. Projects that already exist get a placeholder "Unassigned"
-- customer (one per workspace) so the column can be NOT NULL.
ALTER TABLE "projects" ADD COLUMN "customer_id" uuid;--> statement-breakpoint
INSERT INTO "customers" ("organization_id", "name", "type", "contract_type", "status", "description")
SELECT DISTINCT "company_id", 'Unassigned', 'internal'::"customer_type", 'other'::"customer_contract_type", 'inactive'::"customer_status",
  'Created automatically for projects that existed before customers were required. Reassign them to a real customer.'
FROM "projects"
ON CONFLICT DO NOTHING;--> statement-breakpoint
UPDATE "projects" p SET "customer_id" = c."id"
FROM "customers" c
WHERE c."organization_id" = p."company_id" AND lower(c."name") = 'unassigned';--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "customer_id" SET NOT NULL;--> statement-breakpoint

ALTER TABLE "projects" ADD CONSTRAINT "projects_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "projects_customer_idx" ON "projects" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "projects_team_idx" ON "projects" USING btree ("team_id");
