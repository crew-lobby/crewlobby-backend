CREATE TYPE "public"."customer_contract_type" AS ENUM('fixed', 'hourly', 'retainer', 'other');--> statement-breakpoint
CREATE TYPE "public"."customer_status" AS ENUM('active', 'inactive');--> statement-breakpoint
CREATE TYPE "public"."customer_type" AS ENUM('company', 'government', 'individual', 'internal');--> statement-breakpoint
CREATE TABLE "customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" varchar(150) NOT NULL,
	"type" "customer_type" NOT NULL,
	"description" text,
	"status" "customer_status" DEFAULT 'active' NOT NULL,
	"industry" varchar(80),
	"contract_type" "customer_contract_type" NOT NULL,
	"address" text,
	"city" varchar(100),
	"state" varchar(100),
	"country" varchar(100),
	"timezone" varchar(64),
	"website" text,
	"social_links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"contacts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "customers_organization_name_unique" ON "customers" USING btree ("organization_id",lower("name"));--> statement-breakpoint
CREATE INDEX "customers_organization_status_idx" ON "customers" USING btree ("organization_id","status");