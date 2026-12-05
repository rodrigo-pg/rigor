CREATE TABLE "social_blocks" (
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"blocker" uuid NOT NULL,
	"blocked" uuid NOT NULL,
	CONSTRAINT "social_blocks_blocker_blocked_pk" PRIMARY KEY("blocker","blocked"),
	CONSTRAINT "social_blocks_id_unique" UNIQUE("id")
);
--> statement-breakpoint
ALTER TABLE "social_blocks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "social_blocks" ADD CONSTRAINT "social_blocks_blocker_users_id_fk" FOREIGN KEY ("blocker") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_blocks" ADD CONSTRAINT "social_blocks_blocked_users_id_fk" FOREIGN KEY ("blocked") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;