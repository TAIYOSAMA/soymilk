CREATE TABLE `word_questions` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`passage_id` integer NOT NULL,
	`number` integer NOT NULL,
	`position` integer NOT NULL,
	`surface` text NOT NULL,
	`lemma` text NOT NULL,
	`sentence` text NOT NULL,
	`choices` text NOT NULL,
	`answer` integer NOT NULL,
	`chosen` integer,
	CONSTRAINT `fk_word_questions_passage_id_passages_id_fk` FOREIGN KEY (`passage_id`) REFERENCES `passages`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
ALTER TABLE `highlights` ADD `source` text DEFAULT 'tap' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `word_questions_passage_number` ON `word_questions` (`passage_id`,`number`);