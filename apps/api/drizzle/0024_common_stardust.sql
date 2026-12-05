ALTER TABLE "posts" ADD COLUMN "source_session_id" uuid;--> statement-breakpoint
ALTER TABLE "social_profiles" ADD COLUMN "auto_post_records" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "posts_author_source_session_idx" ON "posts" USING btree ("author","source_session_id");