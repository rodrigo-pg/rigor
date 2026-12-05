CREATE TABLE "challenge_wins" (
	"user_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	CONSTRAINT "challenge_wins_user_id_group_id_pk" PRIMARY KEY("user_id","group_id")
);
--> statement-breakpoint
ALTER TABLE "challenge_wins" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "challenge_wins" ADD CONSTRAINT "challenge_wins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;