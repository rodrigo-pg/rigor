CREATE TABLE "account_deletions" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "account_deletions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "apple_credentials" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"encrypted_token" text NOT NULL,
	"full_name" text
);
--> statement-breakpoint
ALTER TABLE "apple_credentials" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "apple_credentials" ADD CONSTRAINT "apple_credentials_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;