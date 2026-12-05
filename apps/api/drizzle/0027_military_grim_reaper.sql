CREATE TABLE "nutrition_completed_workouts" (
	"user_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"completed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "nutrition_completed_workouts_user_id_session_id_pk" PRIMARY KEY("user_id","session_id")
);
--> statement-breakpoint
ALTER TABLE "nutrition_completed_workouts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "nutrition_completed_workouts" ADD CONSTRAINT "nutrition_completed_workouts_user_id_nutrition_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."nutrition_profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "nutrition_workouts_user_completed_idx" ON "nutrition_completed_workouts" USING btree ("user_id","completed_at");