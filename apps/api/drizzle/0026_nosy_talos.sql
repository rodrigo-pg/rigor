CREATE TABLE "monthly_recaps" (
	"user_id" uuid NOT NULL,
	"month" date NOT NULL,
	"time_zone" text NOT NULL,
	"training_version" uuid,
	"data" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "monthly_recaps_user_id_month_time_zone_pk" PRIMARY KEY("user_id","month","time_zone")
);
--> statement-breakpoint
ALTER TABLE "monthly_recaps" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "training_version" uuid;--> statement-breakpoint
ALTER TABLE "monthly_recaps" ADD CONSTRAINT "monthly_recaps_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE FUNCTION public.rigor_invalidate_recaps() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (OLD.user_id, OLD.completed_at, OLD.data) IS NOT DISTINCT FROM
       (NEW.user_id, NEW.completed_at, NEW.data) THEN
      RETURN NULL;
    END IF;
  END IF;

  IF TG_OP <> 'INSERT' AND OLD.completed_at IS NOT NULL THEN
    UPDATE public.users SET training_version = pg_catalog.gen_random_uuid() WHERE id = OLD.user_id;
  END IF;
  IF TG_OP <> 'DELETE' AND NEW.completed_at IS NOT NULL THEN
    IF TG_OP = 'INSERT' OR OLD.completed_at IS NULL OR OLD.user_id <> NEW.user_id THEN
      UPDATE public.users SET training_version = pg_catalog.gen_random_uuid() WHERE id = NEW.user_id;
    END IF;
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER rigor_invalidate_recaps
AFTER INSERT OR UPDATE OR DELETE ON public.workout_sessions
FOR EACH ROW EXECUTE FUNCTION public.rigor_invalidate_recaps();