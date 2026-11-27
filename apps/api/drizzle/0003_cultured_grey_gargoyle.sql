CREATE TABLE "workout_summaries" (
	"session_id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" text NOT NULL,
	"headline" text,
	"body" text
);
--> statement-breakpoint
ALTER TABLE "workout_summaries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "workout_summaries" ADD CONSTRAINT "workout_summaries_session_id_workout_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."workout_sessions"("id") ON DELETE cascade ON UPDATE no action;