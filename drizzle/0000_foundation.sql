CREATE TABLE `accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `account_user` ON `accounts` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `account_provider_id` ON `accounts` (`provider_id`,`account_id`);--> statement-breakpoint
CREATE TABLE `auth_rate_limits` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`count` integer NOT NULL,
	`last_request` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `auth_rate_limits_key_unique` ON `auth_rate_limits` (`key`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_token_unique` ON `sessions` (`token`);--> statement-breakpoint
CREATE INDEX `session_user` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`role` text NOT NULL,
	`workspace_id` text NOT NULL,
	`academy_id` text,
	`school_udise_code` text,
	`verification_state` text NOT NULL,
	`verified_at` integer,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`academy_id`) REFERENCES `academies`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "user_role" CHECK("users"."role" IN ('player_guardian', 'coach_teacher', 'verified_scout', 'admin')),
	CONSTRAINT "user_verification" CHECK("users"."verification_state" IN ('pending', 'verified', 'revoked')),
	CONSTRAINT "verified_scout_academy" CHECK("users"."role" <> 'verified_scout' OR "users"."verification_state" <> 'verified' OR "users"."academy_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE INDEX `user_workspace` ON `users` (`workspace_id`);--> statement-breakpoint
CREATE TABLE `verifications` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `verification_identifier` ON `verifications` (`identifier`);--> statement-breakpoint
CREATE TABLE `academies` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`display_name` text NOT NULL,
	`verification_state` text NOT NULL,
	`verified_at` integer,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "academy_verification" CHECK("academies"."verification_state" IN ('pending', 'verified', 'revoked'))
);
--> statement-breakpoint
CREATE INDEX `academy_workspace` ON `academies` (`workspace_id`);--> statement-breakpoint
CREATE TABLE `workspaces` (
	`id` text PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer,
	CONSTRAINT "workspace_mode" CHECK("workspaces"."mode" IN ('synthetic', 'restricted'))
);
--> statement-breakpoint
CREATE INDEX `workspace_expiry` ON `workspaces` (`mode`,`expires_at`);--> statement-breakpoint
CREATE TABLE `appeals` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`opened_by` text NOT NULL,
	`benchmark_id` text,
	`endorsement_id` text,
	`reason_code` text NOT NULL,
	`status` text NOT NULL,
	`reviewer_user_id` text,
	`resolution_code` text,
	`created_at` integer NOT NULL,
	`resolved_at` integer,
	FOREIGN KEY (`profile_id`) REFERENCES `player_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`opened_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`benchmark_id`) REFERENCES `drill_benchmarks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`endorsement_id`) REFERENCES `endorsements`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`reviewer_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "appeal_target" CHECK(("appeals"."benchmark_id" IS NULL) <> ("appeals"."endorsement_id" IS NULL)),
	CONSTRAINT "appeal_status" CHECK("appeals"."status" IN ('open', 'in_review', 'upheld', 'denied', 'withdrawn')),
	CONSTRAINT "appeal_independent_reviewer" CHECK("appeals"."reviewer_user_id" <> "appeals"."opened_by")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `appeal_active_benchmark` ON `appeals` (`benchmark_id`) WHERE "appeals"."status" IN ('open','in_review');--> statement-breakpoint
CREATE UNIQUE INDEX `appeal_active_endorsement` ON `appeals` (`endorsement_id`) WHERE "appeals"."status" IN ('open','in_review');--> statement-breakpoint
CREATE TABLE `capture_challenges` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`issued_to` text NOT NULL,
	`drill` text NOT NULL,
	`protocol_version` text NOT NULL,
	`gesture_codes_json` text NOT NULL,
	`nonce_digest` text NOT NULL,
	`expires_at` integer NOT NULL,
	`consumed_at` integer,
	FOREIGN KEY (`profile_id`) REFERENCES `player_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`issued_to`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "challenge_drill" CHECK("capture_challenges"."drill" IN ('sprint20', 'illinois', 'wall_pass'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `capture_challenges_nonce_digest_unique` ON `capture_challenges` (`nonce_digest`);--> statement-breakpoint
CREATE TABLE `drill_benchmarks` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`actor_user_id` text NOT NULL,
	`mutation_id` text NOT NULL,
	`payload_digest` text NOT NULL,
	`drill` text NOT NULL,
	`raw_value` integer NOT NULL,
	`age_band` text NOT NULL,
	`position_snapshot` text NOT NULL,
	`protocol_version` text NOT NULL,
	`reference_version` text NOT NULL,
	`consent_version` integer NOT NULL,
	`percentile` real,
	`tier` text NOT NULL,
	`challenge_id` text,
	`supersedes_id` text,
	`quality_flags_json` text NOT NULL,
	`summary_json` text NOT NULL,
	`created_at` integer NOT NULL,
	`reviewed_at` integer,
	FOREIGN KEY (`profile_id`) REFERENCES `player_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`challenge_id`) REFERENCES `capture_challenges`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`supersedes_id`) REFERENCES `drill_benchmarks`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "benchmark_position" CHECK("drill_benchmarks"."position_snapshot" IN ('GK', 'DEF', 'MID', 'FWD')),
	CONSTRAINT "benchmark_band" CHECK("drill_benchmarks"."age_band" IN ('U-13', 'U-15', 'U-17', 'U-19')),
	CONSTRAINT "benchmark_tier" CHECK("drill_benchmarks"."tier" IN ('offline_queued', 'review_ready', 'flagged_retest')),
	CONSTRAINT "benchmark_percentile" CHECK("drill_benchmarks"."percentile" BETWEEN 0 AND 100),
	CONSTRAINT "benchmark_measurement" CHECK(("drill_benchmarks"."drill" = 'sprint20' AND "drill_benchmarks"."raw_value" BETWEEN 1000 AND 30000)
    OR ("drill_benchmarks"."drill" = 'illinois' AND "drill_benchmarks"."raw_value" BETWEEN 5000 AND 120000)
    OR ("drill_benchmarks"."drill" = 'wall_pass' AND "drill_benchmarks"."raw_value" BETWEEN 0 AND 20))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `drill_benchmarks_challenge_id_unique` ON `drill_benchmarks` (`challenge_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `drill_benchmarks_supersedes_id_unique` ON `drill_benchmarks` (`supersedes_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `benchmark_mutation` ON `drill_benchmarks` (`actor_user_id`,`mutation_id`);--> statement-breakpoint
CREATE INDEX `benchmark_profile_drill_created` ON `drill_benchmarks` (`profile_id`,`drill`,`created_at`);--> statement-breakpoint
CREATE TABLE `endorsements` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`benchmark_id` text,
	`attester_user_id` text,
	`squad_id` text,
	`pathway` text NOT NULL,
	`state` text NOT NULL,
	`claim_code` text NOT NULL,
	`grade_consistency` text,
	`created_at` integer NOT NULL,
	`decided_at` integer,
	FOREIGN KEY (`profile_id`) REFERENCES `player_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`benchmark_id`) REFERENCES `drill_benchmarks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`attester_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`squad_id`) REFERENCES `squads`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "endorsement_state" CHECK("endorsements"."state" IN ('pending', 'active', 'suspended', 'revoked')),
	CONSTRAINT "endorsement_grade" CHECK("endorsements"."grade_consistency" IN ('match', 'mismatch', 'unavailable')),
	CONSTRAINT "endorsement_pathway" CHECK(("endorsements"."pathway" = 'school' AND "endorsements"."attester_user_id" IS NOT NULL
    AND "endorsements"."benchmark_id" IS NOT NULL AND "endorsements"."squad_id" IS NULL)
    OR ("endorsements"."pathway" = 'squad' AND "endorsements"."attester_user_id" IS NOT NULL
    AND "endorsements"."squad_id" IS NOT NULL AND "endorsements"."grade_consistency" IS NULL)
    OR ("endorsements"."pathway" = 'solo' AND "endorsements"."benchmark_id" IS NOT NULL
    AND "endorsements"."attester_user_id" IS NULL AND "endorsements"."squad_id" IS NULL AND "endorsements"."grade_consistency" IS NULL))
);
--> statement-breakpoint
CREATE INDEX `endorsement_profile` ON `endorsements` (`profile_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `endorsement_active_school` ON `endorsements` (`profile_id`,`claim_code`,`benchmark_id`,`attester_user_id`) WHERE "endorsements"."state" = 'active' AND "endorsements"."pathway" = 'school';--> statement-breakpoint
CREATE UNIQUE INDEX `endorsement_active_solo` ON `endorsements` (`profile_id`,`claim_code`,`benchmark_id`) WHERE "endorsements"."state" = 'active' AND "endorsements"."pathway" = 'solo';--> statement-breakpoint
CREATE UNIQUE INDEX `endorsement_active_squad_benchmark` ON `endorsements` (`profile_id`,`claim_code`,`benchmark_id`,`attester_user_id`,`squad_id`) WHERE "endorsements"."state" = 'active' AND "endorsements"."pathway" = 'squad' AND "endorsements"."benchmark_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `endorsement_active_squad` ON `endorsements` (`profile_id`,`claim_code`,`attester_user_id`,`squad_id`) WHERE "endorsements"."state" = 'active' AND "endorsements"."pathway" = 'squad' AND "endorsements"."benchmark_id" IS NULL;--> statement-breakpoint
CREATE TABLE `guardian_consents` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`guardian_user_id` text NOT NULL,
	`version` integer NOT NULL,
	`notice_version` text NOT NULL,
	`method_code` text NOT NULL,
	`capture_allowed` integer NOT NULL,
	`scout_share_allowed` integer NOT NULL,
	`granted_at` integer NOT NULL,
	`revoked_at` integer,
	FOREIGN KEY (`profile_id`) REFERENCES `player_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`guardian_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "consent_version_positive" CHECK("guardian_consents"."version" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `consent_version` ON `guardian_consents` (`profile_id`,`version`);--> statement-breakpoint
CREATE UNIQUE INDEX `consent_current` ON `guardian_consents` (`profile_id`) WHERE "guardian_consents"."revoked_at" IS NULL;--> statement-breakpoint
CREATE TABLE `player_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`guardian_user_id` text NOT NULL,
	`initials` text NOT NULL,
	`dob` text NOT NULL,
	`state_code` text NOT NULL,
	`district_code` text,
	`position` text NOT NULL,
	`visibility` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`removed_at` integer,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`guardian_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "profile_position" CHECK("player_profiles"."position" IN ('GK', 'DEF', 'MID', 'FWD')),
	CONSTRAINT "profile_visibility" CHECK("player_profiles"."visibility" IN ('private', 'scouts'))
);
--> statement-breakpoint
CREATE INDEX `profile_discovery` ON `player_profiles` (`workspace_id`,`visibility`,`state_code`,`district_code`);--> statement-breakpoint
CREATE TABLE `squad_confirmations` (
	`id` text PRIMARY KEY NOT NULL,
	`endorsement_id` text NOT NULL,
	`voter_profile_id` text NOT NULL,
	`guardian_user_id` text NOT NULL,
	`decision` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`endorsement_id`) REFERENCES `endorsements`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`voter_profile_id`) REFERENCES `player_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`guardian_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "squad_confirmation_decision" CHECK("squad_confirmations"."decision" IN ('affirm', 'decline'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `squad_confirmation_vote` ON `squad_confirmations` (`endorsement_id`,`voter_profile_id`);--> statement-breakpoint
CREATE TABLE `squad_members` (
	`squad_id` text NOT NULL,
	`profile_id` text NOT NULL,
	`joined_at` integer NOT NULL,
	`left_at` integer,
	PRIMARY KEY(`squad_id`, `profile_id`),
	FOREIGN KEY (`squad_id`) REFERENCES `squads`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`profile_id`) REFERENCES `player_profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `squads` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`coach_user_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`coach_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `squad_workspace` ON `squads` (`workspace_id`);--> statement-breakpoint
CREATE TABLE `trial_invites` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`academy_id` text NOT NULL,
	`scout_user_id` text NOT NULL,
	`status` text NOT NULL,
	`venue_code` text NOT NULL,
	`slot_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`outcome_code` text,
	`discrepancy_code` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `player_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`academy_id`) REFERENCES `academies`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`scout_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "invite_status" CHECK("trial_invites"."status" IN ('sent', 'accepted', 'declined', 'withdrawn', 'expired', 'completed'))
);
--> statement-breakpoint
CREATE INDEX `invite_academy_status` ON `trial_invites` (`academy_id`,`status`);--> statement-breakpoint
CREATE INDEX `invite_profile_status` ON `trial_invites` (`profile_id`,`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `invite_active` ON `trial_invites` (`academy_id`,`profile_id`) WHERE "trial_invites"."status" IN ('sent', 'accepted');--> statement-breakpoint
CREATE TABLE `api_rate_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`window_start` integer NOT NULL,
	`count` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `api_rate_expiry` ON `api_rate_limits` (`expires_at`);--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`actor_user_id` text,
	`event_code` text NOT NULL,
	`target_kind` text NOT NULL,
	`target_id` text,
	`outcome_code` text NOT NULL,
	`request_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `audit_workspace_time` ON `audit_logs` (`workspace_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `audit_target_time` ON `audit_logs` (`target_kind`,`target_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `mutation_receipts` (
	`actor_user_id` text NOT NULL,
	`operation` text NOT NULL,
	`mutation_id` text NOT NULL,
	`payload_digest` text NOT NULL,
	`resource_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	PRIMARY KEY(`actor_user_id`, `operation`, `mutation_id`),
	FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
