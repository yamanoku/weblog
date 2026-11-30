CREATE INDEX `entries_title` ON `entries` (`title`);
--> statement-breakpoint
CREATE INDEX `entries_created_at` ON `entries` (`created_at`, `id`);
