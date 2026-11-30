CREATE INDEX `entries_visibility_title` ON `entries` (`visibility`, `title`);
--> statement-breakpoint
-- void:allow-destructive
DROP INDEX `entries_title`;
