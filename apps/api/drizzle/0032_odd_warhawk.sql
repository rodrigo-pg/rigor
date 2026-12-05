ALTER TABLE "challenge_sessions" ADD COLUMN "volume_kg" real DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "challenge_sessions" ADD COLUMN "prs" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "groups" ADD COLUMN "metric" text DEFAULT 'sessions' NOT NULL;