ALTER TABLE "groups" ADD COLUMN "gym_key" text;--> statement-breakpoint
CREATE INDEX "groups_gym_key_idx" ON "groups" USING btree ("gym_key");