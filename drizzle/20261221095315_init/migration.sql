CREATE TABLE `highlights` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`passage_id` integer NOT NULL,
	`position` integer NOT NULL,
	`surface` text NOT NULL,
	`lemma` text,
	`meaning_ja` text,
	`sentence` text NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	CONSTRAINT `fk_highlights_passage_id_passages_id_fk` FOREIGN KEY (`passage_id`) REFERENCES `passages`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `passages` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`date` text NOT NULL UNIQUE,
	`level` text NOT NULL,
	`topic` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`status` text DEFAULT 'unread' NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `highlights_passage_position` ON `highlights` (`passage_id`,`position`);--> statement-breakpoint
CREATE INDEX `highlights_lemma` ON `highlights` (`lemma`);