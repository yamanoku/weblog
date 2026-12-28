-- void:allow-destructive
DELETE FROM `note_images` WHERE `entry_id` IN (SELECT `id` FROM `entries` WHERE `kind` = 'note');--> statement-breakpoint
DELETE FROM `edges` WHERE `source_id` IN (SELECT `id` FROM `entries` WHERE `kind` = 'note');--> statement-breakpoint
DELETE FROM `past_titles` WHERE `entry_id` IN (SELECT `id` FROM `entries` WHERE `kind` = 'note');--> statement-breakpoint
DELETE FROM `path_redirects` WHERE `entry_id` IN (SELECT `id` FROM `entries` WHERE `kind` = 'note');--> statement-breakpoint
DELETE FROM `delivery_records` WHERE `entry_id` IN (SELECT `id` FROM `entries` WHERE `kind` = 'note');--> statement-breakpoint
DELETE FROM `tombstones` WHERE `entry_id` IN (SELECT `id` FROM `entries` WHERE `kind` = 'note');--> statement-breakpoint
DELETE FROM `entries` WHERE `kind` = 'note';--> statement-breakpoint
DROP INDEX `entries_search_title`;--> statement-breakpoint
DROP INDEX `entries_thread`;--> statement-breakpoint
ALTER TABLE `entries` DROP COLUMN `in_reply_to_id`;--> statement-breakpoint
ALTER TABLE `entries` DROP COLUMN `thread_root_id`;--> statement-breakpoint
CREATE INDEX `entries_search_title` ON `entries` (`visibility`, `kind`, `updated_at`, `id`, `title`, `view_path`) WHERE `visibility` = 'public' AND `kind` IN ('article', 'diary', 'bookmark');
