CREATE TABLE `articles` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`link` text,
	`pub_date` text,
	`content` text,
	`content_snippet` text,
	`feed_id` integer NOT NULL,
	`is_read` integer DEFAULT 0,
	`is_favorite` integer DEFAULT 0,
	`ai_analysis` text,
	`sentiment` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (`feed_id`) REFERENCES `feeds`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_articles_feed_id` ON `articles` (`feed_id`);--> statement-breakpoint
CREATE INDEX `idx_articles_pub_date` ON `articles` (`pub_date`);--> statement-breakpoint
CREATE INDEX `idx_articles_is_read` ON `articles` (`is_read`);--> statement-breakpoint
CREATE INDEX `idx_articles_is_favorite` ON `articles` (`is_favorite`);--> statement-breakpoint
CREATE INDEX `idx_articles_feed_read` ON `articles` (`feed_id`,`is_read`);--> statement-breakpoint
CREATE INDEX `idx_articles_read_date` ON `articles` (`is_read`,`pub_date`);--> statement-breakpoint
CREATE INDEX `idx_articles_created_at` ON `articles` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_articles_favorite_date` ON `articles` (`is_favorite`,`pub_date`);--> statement-breakpoint
CREATE INDEX `idx_articles_feed_unread_date` ON `articles` (`feed_id`,`is_read`,`pub_date`);--> statement-breakpoint
CREATE TABLE `feed_groups` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`profile_key` text NOT NULL,
	`sort` integer NOT NULL,
	FOREIGN KEY (`profile_key`) REFERENCES `profiles`(`key`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `feeds` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`group_id` integer NOT NULL,
	`name` text NOT NULL,
	`url` text NOT NULL,
	`sort` integer NOT NULL,
	FOREIGN KEY (`group_id`) REFERENCES `feed_groups`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`key` text NOT NULL,
	`sort` integer NOT NULL,
	`fetch_interval` integer DEFAULT 10 NOT NULL,
	`ai_enabled` integer DEFAULT 0,
	`ai_system_prompt` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `profiles_key_unique` ON `profiles` (`key`);