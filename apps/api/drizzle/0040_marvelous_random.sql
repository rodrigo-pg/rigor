CREATE TABLE "water_logs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"ml" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "water_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "water_settings" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"reminder" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE "water_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "water_logs" ADD CONSTRAINT "water_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "water_settings" ADD CONSTRAINT "water_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "water_logs_user_day_idx" ON "water_logs" USING btree ("user_id","day");