ALTER TABLE `revision` ADD `part_of` text;--> statement-breakpoint
ALTER TABLE `revision` ADD `uses` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `revision` ADD `target` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `revision` ADD `stage` text;--> statement-breakpoint
ALTER TABLE `revision` ADD `tasks` text DEFAULT '[]' NOT NULL;