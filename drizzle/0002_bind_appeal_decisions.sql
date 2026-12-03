ALTER TABLE `appeals` ADD `disputed_decision_id` text;--> statement-breakpoint
ALTER TABLE `appeals` ADD `restoration_applied_at` integer;--> statement-breakpoint
ALTER TABLE `drill_benchmarks` ADD `disputed_decision_id` text;--> statement-breakpoint
ALTER TABLE `endorsements` ADD `disputed_decision_id` text;--> statement-breakpoint
-- Recover current decisions from the scoped audit history. Older appeals stay unbound.
UPDATE `drill_benchmarks` SET `disputed_decision_id` = (
  SELECT a.id FROM audit_logs a JOIN player_profiles p ON p.id = drill_benchmarks.profile_id
  WHERE a.workspace_id = p.workspace_id AND a.target_kind = 'benchmark'
    AND a.target_id = drill_benchmarks.id AND a.event_code = 'benchmark.flagged'
  ORDER BY a.rowid DESC LIMIT 1
) WHERE tier = 'flagged_retest';--> statement-breakpoint
UPDATE `endorsements` SET `disputed_decision_id` = (
  SELECT a.id FROM audit_logs a JOIN player_profiles p ON p.id = endorsements.profile_id
  WHERE a.workspace_id = p.workspace_id AND a.target_kind = 'endorsement'
    AND a.target_id = endorsements.id AND a.event_code = 'endorsement.adjudicated'
    AND a.outcome_code = endorsements.state
  ORDER BY a.rowid DESC LIMIT 1
) WHERE state IN ('suspended', 'revoked');
