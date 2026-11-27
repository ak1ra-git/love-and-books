CREATE TYPE "public"."profile_color" AS ENUM('purple', 'yellow');--> statement-breakpoint
CREATE TYPE "public"."publication_status" AS ENUM('releasing', 'finished', 'hiatus');--> statement-breakpoint
CREATE TYPE "public"."recommendation_status" AS ENUM('new', 'accepted', 'dismissed');--> statement-breakpoint
CREATE TYPE "public"."shelf_status" AS ENUM('want', 'reading', 'done', 'paused');--> statement-breakpoint
CREATE TYPE "public"."work_source" AS ENUM('google_books', 'anilist', 'manual');--> statement-breakpoint
CREATE TYPE "public"."work_type" AS ENUM('book', 'ebook', 'manga', 'manhwa');--> statement-breakpoint
CREATE TYPE "public"."work_unit" AS ENUM('page', 'chapter', 'volume');--> statement-breakpoint
CREATE TABLE "app_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"target" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goals_profile_year_unique" UNIQUE("profile_id","year")
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"color" "profile_color" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_color_unique" UNIQUE("color")
);
--> statement-breakpoint
CREATE TABLE "progress_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shelf_item_id" uuid NOT NULL,
	"from_value" integer NOT NULL,
	"to_value" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shelf_item_id" uuid NOT NULL,
	"text" text NOT NULL,
	"location" text,
	"is_favorite" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recommendations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"from_profile_id" uuid NOT NULL,
	"to_profile_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"message" text,
	"status" "recommendation_status" DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shelf_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"status" "shelf_status" NOT NULL,
	"current_progress" integer DEFAULT 0 NOT NULL,
	"rating" smallint,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shelf_items_profile_work_unique" UNIQUE("profile_id","work_id"),
	CONSTRAINT "shelf_items_rating_range_check" CHECK ("shelf_items"."rating" IS NULL OR ("shelf_items"."rating" >= 1 AND "shelf_items"."rating" <= 5))
);
--> statement-breakpoint
CREATE TABLE "works" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "work_type" NOT NULL,
	"title" text NOT NULL,
	"author" text,
	"cover_url" text,
	"source" "work_source" NOT NULL,
	"external_id" text,
	"isbn" text,
	"total" integer,
	"unit" "work_unit" NOT NULL,
	"publication_status" "publication_status",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "works_source_external_id_unique" UNIQUE("source","external_id")
);
--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_logs" ADD CONSTRAINT "progress_logs_shelf_item_id_shelf_items_id_fk" FOREIGN KEY ("shelf_item_id") REFERENCES "public"."shelf_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_shelf_item_id_shelf_items_id_fk" FOREIGN KEY ("shelf_item_id") REFERENCES "public"."shelf_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_from_profile_id_profiles_id_fk" FOREIGN KEY ("from_profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_to_profile_id_profiles_id_fk" FOREIGN KEY ("to_profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shelf_items" ADD CONSTRAINT "shelf_items_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shelf_items" ADD CONSTRAINT "shelf_items_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "goals_profile_id_idx" ON "goals" USING btree ("profile_id");--> statement-breakpoint
CREATE INDEX "progress_logs_shelf_item_id_idx" ON "progress_logs" USING btree ("shelf_item_id");--> statement-breakpoint
CREATE INDEX "quotes_shelf_item_id_idx" ON "quotes" USING btree ("shelf_item_id");--> statement-breakpoint
CREATE INDEX "recommendations_from_profile_id_idx" ON "recommendations" USING btree ("from_profile_id");--> statement-breakpoint
CREATE INDEX "recommendations_to_profile_id_idx" ON "recommendations" USING btree ("to_profile_id");--> statement-breakpoint
CREATE INDEX "recommendations_work_id_idx" ON "recommendations" USING btree ("work_id");--> statement-breakpoint
CREATE INDEX "recommendations_to_profile_status_idx" ON "recommendations" USING btree ("to_profile_id","status");--> statement-breakpoint
CREATE INDEX "shelf_items_profile_id_idx" ON "shelf_items" USING btree ("profile_id");--> statement-breakpoint
CREATE INDEX "shelf_items_work_id_idx" ON "shelf_items" USING btree ("work_id");--> statement-breakpoint
CREATE INDEX "shelf_items_profile_status_idx" ON "shelf_items" USING btree ("profile_id","status");--> statement-breakpoint
CREATE INDEX "works_isbn_idx" ON "works" USING btree ("isbn");