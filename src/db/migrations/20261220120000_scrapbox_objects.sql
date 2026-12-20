CREATE TABLE `scrapbox_objects` (
	`file_id` text NOT NULL,
	`extension` text NOT NULL,
	`object_key` text NOT NULL,
	PRIMARY KEY(`file_id`, `extension`)
);
