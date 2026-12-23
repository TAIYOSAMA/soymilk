CREATE TABLE `quota_changes` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`changed_at` text DEFAULT (datetime('now')) NOT NULL,
	`daily_quota` integer NOT NULL
);
