CREATE TABLE "shopping_checks" (
	"user_id" uuid NOT NULL,
	"week" date NOT NULL,
	"food" text NOT NULL,
	CONSTRAINT "shopping_checks_user_id_week_food_pk" PRIMARY KEY("user_id","week","food")
);
--> statement-breakpoint
ALTER TABLE "shopping_checks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "shopping_checks" ADD CONSTRAINT "shopping_checks_user_id_nutrition_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."nutrition_profiles"("user_id") ON DELETE cascade ON UPDATE no action;