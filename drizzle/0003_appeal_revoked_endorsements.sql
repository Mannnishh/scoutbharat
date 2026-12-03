ALTER TABLE `audit_logs` ADD `previous_decision_id` text;--> statement-breakpoint
UPDATE audit_logs AS revocation SET previous_decision_id = (
  SELECT prior.id FROM (
    SELECT recent.id, recent.outcome_code FROM audit_logs AS recent
    WHERE recent.workspace_id = revocation.workspace_id AND recent.target_kind = 'endorsement'
      AND recent.target_id = revocation.target_id AND recent.event_code = 'endorsement.adjudicated'
      AND recent.rowid < revocation.rowid
    ORDER BY recent.rowid DESC LIMIT 1
  ) AS prior WHERE prior.outcome_code = 'suspended'
) WHERE revocation.event_code = 'endorsement.adjudicated' AND revocation.target_kind = 'endorsement'
  AND revocation.outcome_code = 'revoked';
