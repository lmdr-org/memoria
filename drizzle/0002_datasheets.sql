ALTER TABLE `revision` ADD `project` text;--> statement-breakpoint
ALTER TABLE `revision` ADD `about` text;--> statement-breakpoint
ALTER TABLE `revision` ADD `facts` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `revision` ADD `code_map` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `revision` ADD `glossary` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `revision` ADD `sections` text DEFAULT '[]' NOT NULL;