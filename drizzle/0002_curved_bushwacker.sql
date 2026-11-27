CREATE TABLE "duo_comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"duo_reading_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "duo_readings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"work_id" uuid NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shelf_items" ADD COLUMN "is_favorite" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "shelf_items" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "synopsis" text;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "publisher" text;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "published_year" text;--> statement-breakpoint
ALTER TABLE "duo_comments" ADD CONSTRAINT "duo_comments_duo_reading_id_duo_readings_id_fk" FOREIGN KEY ("duo_reading_id") REFERENCES "public"."duo_readings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duo_comments" ADD CONSTRAINT "duo_comments_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duo_readings" ADD CONSTRAINT "duo_readings_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "duo_comments_duo_reading_id_idx" ON "duo_comments" USING btree ("duo_reading_id");--> statement-breakpoint
CREATE INDEX "duo_comments_profile_id_idx" ON "duo_comments" USING btree ("profile_id");--> statement-breakpoint
CREATE INDEX "duo_readings_work_id_idx" ON "duo_readings" USING btree ("work_id");