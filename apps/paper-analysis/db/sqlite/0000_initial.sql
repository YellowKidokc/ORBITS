CREATE TABLE `analysis_run_options` (
	`run_id` text PRIMARY KEY NOT NULL,
	`model_id` text,
	`created_at` integer DEFAULT (unixepoch()*1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()*1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `analysis_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`source_kind` text NOT NULL,
	`source_locator` text NOT NULL,
	`source_author` text DEFAULT 'Not supplied' NOT NULL,
	`source_published_at` text DEFAULT 'Not supplied' NOT NULL,
	`source_content_hash` text NOT NULL,
	`source_char_count` integer NOT NULL,
	`source_truncated` integer DEFAULT false NOT NULL,
	`source_text` text NOT NULL,
	`status` text NOT NULL,
	`current_stage` text NOT NULL,
	`report` text,
	`sections` text,
	`error` text,
	`created_at` integer DEFAULT (unixepoch()*1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()*1000) NOT NULL,
	`completed_at` integer
);
