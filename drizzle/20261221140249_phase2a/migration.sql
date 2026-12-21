CREATE TABLE `questions` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`passage_id` integer NOT NULL,
	`number` integer NOT NULL,
	`type` text NOT NULL,
	`question` text NOT NULL,
	`choices` text NOT NULL,
	`answer` integer NOT NULL,
	`explanation_ja` text NOT NULL,
	`evidence` text NOT NULL,
	`chosen` integer,
	CONSTRAINT `fk_questions_passage_id_passages_id_fk` FOREIGN KEY (`passage_id`) REFERENCES `passages`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY,
	`value` text NOT NULL
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_passages` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`level` integer NOT NULL,
	`topic` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`aloud_candidates` text NOT NULL,
	`status` text DEFAULT 'reading' NOT NULL,
	`checked_at` text,
	`done_at` text
);
--> statement-breakpoint
-- 手で修正: フェーズ1の英文 (問題なし) は「完了済み」として残す。レベルは初期値の 3 にする。
INSERT INTO `__new_passages`(`id`, `created_at`, `level`, `topic`, `title`, `body`, `aloud_candidates`, `status`, `checked_at`, `done_at`)
SELECT `id`, `created_at`, 3, `topic`, `title`, `body`, '[]',
	CASE WHEN `status` = 'checked' THEN 'done' ELSE 'reading' END,
	CASE WHEN `status` = 'checked' THEN `created_at` END,
	CASE WHEN `status` = 'checked' THEN `created_at` END
FROM `passages`;--> statement-breakpoint
DROP TABLE `passages`;--> statement-breakpoint
ALTER TABLE `__new_passages` RENAME TO `passages`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `passages_status` ON `passages` (`status`);--> statement-breakpoint
CREATE INDEX `passages_done_at` ON `passages` (`done_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `questions_passage_number` ON `questions` (`passage_id`,`number`);