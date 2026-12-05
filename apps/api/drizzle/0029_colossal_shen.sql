CREATE TABLE "meal_photo_analyses" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"path" text NOT NULL,
	"slot" text,
	"status" text NOT NULL,
	"result" jsonb,
	"error" text,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "meal_photo_analyses_path_unique" UNIQUE("path")
);
--> statement-breakpoint
ALTER TABLE "meal_photo_analyses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "meal_photo_analyses" ADD CONSTRAINT "meal_photo_analyses_user_id_nutrition_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."nutrition_profiles"("user_id") ON DELETE cascade ON UPDATE no action;