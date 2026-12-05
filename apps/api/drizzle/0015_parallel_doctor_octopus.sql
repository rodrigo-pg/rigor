CREATE TABLE "streak_freeze_ledger" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"zone" text NOT NULL,
	"redeemed" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "streak_freeze_ledger" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "streak_freeze_ledger" ADD CONSTRAINT "streak_freeze_ledger_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;