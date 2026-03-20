-- Remove feed_groups table and move feeds to reference profiles directly

CREATE TABLE `feeds_new` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`profile_key` text NOT NULL REFERENCES `profiles`(`key`) ON DELETE CASCADE,
	`name` text NOT NULL,
	`url` text NOT NULL,
	`sort` integer NOT NULL
);

INSERT INTO `feeds_new` (`id`, `profile_key`, `name`, `url`, `sort`)
SELECT f.`id`, fg.`profile_key`, f.`name`, f.`url`, f.`sort`
FROM `feeds` f
INNER JOIN `feed_groups` fg ON f.`group_id` = fg.`id`;

DROP TABLE `feeds`;

ALTER TABLE `feeds_new` RENAME TO `feeds`;

DROP TABLE `feed_groups`;
