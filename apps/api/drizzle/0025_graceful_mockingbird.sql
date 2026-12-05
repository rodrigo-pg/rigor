ALTER TABLE "foods" ALTER COLUMN "fiber" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "foods" ADD COLUMN "barcode_cached_at" timestamp with time zone;