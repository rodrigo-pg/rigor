CREATE TABLE "nutrition_weekly_reviews" (
	"user_id" uuid NOT NULL,
	"week" date NOT NULL,
	"review" jsonb NOT NULL,
	CONSTRAINT "nutrition_weekly_reviews_user_id_week_pk" PRIMARY KEY("user_id","week")
);
--> statement-breakpoint
ALTER TABLE "nutrition_weekly_reviews" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "body_metrics" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"kg" real NOT NULL,
	CONSTRAINT "body_metrics_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
ALTER TABLE "body_metrics" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "nutrition_profiles" ADD COLUMN "weekly_offset" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "nutrition_weekly_reviews" ADD CONSTRAINT "nutrition_weekly_reviews_user_id_nutrition_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."nutrition_profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "body_metrics" ADD CONSTRAINT "body_metrics_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;