CREATE TABLE `memberships` (
	`user_id` text PRIMARY KEY NOT NULL,
	`hub` text NOT NULL,
	`organization` text,
	`bracket` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "membership_bracket" CHECK("memberships"."bracket" IN ('U-13','U-15','U-17','U-19')),
	CONSTRAINT "membership_details" CHECK(("memberships"."bracket" IS NULL) <> ("memberships"."organization" IS NULL))
);
--> statement-breakpoint
CREATE TABLE `open_trials` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text,
	`created_by` text,
	`audience` text NOT NULL,
	`hub` text NOT NULL,
	`state_code` text NOT NULL,
	`bracket` text NOT NULL,
	`position` text NOT NULL,
	`format` text NOT NULL,
	`starts_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "open_trial_audience" CHECK(("open_trials"."audience" = 'sample' AND "open_trials"."workspace_id" IS NULL AND "open_trials"."created_by" IS NULL)
    OR ("open_trials"."audience" IN ('open','guest') AND "open_trials"."workspace_id" IS NOT NULL AND "open_trials"."created_by" IS NOT NULL)),
	CONSTRAINT "open_trial_bracket" CHECK("open_trials"."bracket" IN ('U-13','U-15','U-17','U-19')),
	CONSTRAINT "open_trial_position" CHECK("open_trials"."position" IN ('GK','DEF','MID','FWD')),
	CONSTRAINT "open_trial_format" CHECK("open_trials"."format" IN ('district_selection','academy_assessment','position_clinic'))
);
--> statement-breakpoint
CREATE INDEX `open_trial_date` ON `open_trials` (`audience`,`starts_at`,`id`);--> statement-breakpoint
CREATE INDEX `open_trial_workspace` ON `open_trials` (`workspace_id`);--> statement-breakpoint
CREATE TABLE `trial_applications` (
	`id` text PRIMARY KEY NOT NULL,
	`trial_id` text NOT NULL,
	`profile_id` text NOT NULL,
	`consent_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`trial_id`) REFERENCES `open_trials`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`profile_id`) REFERENCES `player_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`consent_id`) REFERENCES `guardian_consents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `trial_application_profile` ON `trial_applications` (`profile_id`,`trial_id`);--> statement-breakpoint
CREATE INDEX `trial_application_consent` ON `trial_applications` (`consent_id`);
--> statement-breakpoint
-- Sample fixtures for a fresh installation. Times are 07:30 IST on the indicated day.
INSERT INTO open_trials (id, audience, hub, state_code, bracket, position, format, starts_at, created_at) VALUES
  ('1b4d4eb9-22c0-4f16-8f59-57f19c71008a', 'sample', 'imphal', 'MN', 'U-15', 'MID', 'district_selection', unixepoch('now','start of day','+7 days','+2 hours') * 1000, unixepoch() * 1000),
  ('6563a769-ca72-4378-a871-0179535baf84', 'sample', 'malappuram', 'KL', 'U-17', 'FWD', 'academy_assessment', unixepoch('now','start of day','+12 days','+2 hours') * 1000, unixepoch() * 1000),
  ('1e151727-2fb4-4331-bcc3-1584577d22b8', 'sample', 'margao', 'GA', 'U-19', 'GK', 'position_clinic', unixepoch('now','start of day','+16 days','+2 hours') * 1000, unixepoch() * 1000),
  ('63a389eb-647d-428d-983d-f107b06565fd', 'sample', 'gumla', 'JH', 'U-13', 'DEF', 'district_selection', unixepoch('now','start of day','+21 days','+2 hours') * 1000, unixepoch() * 1000),
  ('573ec5eb-3a3e-4241-ab43-984fab21d138', 'sample', 'kolkata', 'WB', 'U-17', 'MID', 'academy_assessment', unixepoch('now','start of day','+27 days','+2 hours') * 1000, unixepoch() * 1000);
