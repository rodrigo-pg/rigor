CREATE TABLE "meal_plans" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"plan" jsonb NOT NULL,
	CONSTRAINT "meal_plans_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
ALTER TABLE "meal_plans" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "meal_plans" ADD CONSTRAINT "meal_plans_user_id_nutrition_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."nutrition_profiles"("user_id") ON DELETE cascade ON UPDATE no action;