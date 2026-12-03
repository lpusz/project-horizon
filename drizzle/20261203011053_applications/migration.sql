CREATE TYPE "application_engagement" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "application_status" AS ENUM('no_response', 'in_progress', 'offer', 'rejected', 'closed');--> statement-breakpoint
CREATE TYPE "employment_type" AS ENUM('uop', 'b2b');--> statement-breakpoint
CREATE TYPE "position_category" AS ENUM('employee', 'manager');--> statement-breakpoint
CREATE TYPE "work_mode" AS ENUM('onsite', 'hybrid', 'remote');--> statement-breakpoint
CREATE TABLE "application_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"application_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"content_type" varchar(127) NOT NULL,
	"size_bytes" integer NOT NULL,
	"storage_key" varchar(64) NOT NULL UNIQUE,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "application_history_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"application_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"occurred_on" date NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "application_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"application_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"label" varchar(200) NOT NULL,
	"url" varchar(2048) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"company" varchar(200) NOT NULL,
	"position" varchar(200) NOT NULL,
	"applied_on" date NOT NULL,
	"status" "application_status" DEFAULT 'no_response'::"application_status" NOT NULL,
	"engagement" "application_engagement" DEFAULT 'medium'::"application_engagement" NOT NULL,
	"position_category" "position_category",
	"salary" integer,
	"employment_types" "employment_type"[] DEFAULT '{}'::"employment_type"[] NOT NULL,
	"work_modes" "work_mode"[] DEFAULT '{}'::"work_mode"[] NOT NULL,
	"job_url" varchar(2048),
	"job_description" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "applications_id_user_id_unique" UNIQUE("id","user_id"),
	CONSTRAINT "applications_salary_non_negative" CHECK ("salary" >= 0)
);
--> statement-breakpoint
CREATE INDEX "application_files_application_idx" ON "application_files" ("application_id","user_id");--> statement-breakpoint
CREATE INDEX "application_history_entries_application_idx" ON "application_history_entries" ("application_id","user_id");--> statement-breakpoint
CREATE INDEX "application_links_application_idx" ON "application_links" ("application_id","user_id");--> statement-breakpoint
CREATE INDEX "applications_user_id_applied_on_idx" ON "applications" ("user_id","applied_on");--> statement-breakpoint
CREATE INDEX "applications_user_id_updated_at_idx" ON "applications" ("user_id","updated_at");--> statement-breakpoint
ALTER TABLE "application_files" ADD CONSTRAINT "application_files_application_owner_fk" FOREIGN KEY ("application_id","user_id") REFERENCES "applications"("id","user_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "application_history_entries" ADD CONSTRAINT "application_history_entries_application_owner_fk" FOREIGN KEY ("application_id","user_id") REFERENCES "applications"("id","user_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "application_links" ADD CONSTRAINT "application_links_application_owner_fk" FOREIGN KEY ("application_id","user_id") REFERENCES "applications"("id","user_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;