CREATE TABLE "challenge_sessions" (
	"group_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	CONSTRAINT "challenge_sessions_group_id_user_id_session_id_pk" PRIMARY KEY("group_id","user_id","session_id")
);
--> statement-breakpoint
ALTER TABLE "challenge_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "challenge_sessions" ADD CONSTRAINT "challenge_sessions_membership_fk" FOREIGN KEY ("group_id","user_id") REFERENCES "public"."group_members"("group_id","user_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- Preserve rankings for memberships and workouts predating the event projection.
INSERT INTO "challenge_sessions" ("group_id", "user_id", "session_id")
SELECT m.group_id, m.user_id, s.id
FROM "group_members" m
JOIN "groups" g ON g.id = m.group_id
JOIN "workout_sessions" s ON s.user_id = m.user_id
WHERE s.completed_at BETWEEN greatest(m.joined_at, g.starts_at) AND g.ends_at
ON CONFLICT DO NOTHING;