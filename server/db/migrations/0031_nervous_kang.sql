CREATE TABLE IF NOT EXISTS `digital_agent_delegations` (
  `id` varchar(36) NOT NULL,
  `agent_id` varchar(36) NOT NULL,
  `scope` enum('HEALTH_CHECK','RESERVATION_SUMMARY','PAYMENT_SUMMARY','NOTIFICATION_SUMMARY','FINANCE_SUMMARY','INCIDENT_SUMMARY') NOT NULL,
  `granted_by` varchar(36) NOT NULL,
  `reason` varchar(500) NOT NULL,
  `expires_at` datetime NOT NULL,
  `revoked_at` datetime,
  `revoked_by` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `digital_agent_delegations_id` PRIMARY KEY (`id`)
);
--> statement-breakpoint
ALTER TABLE `digital_agent_delegations`
  ADD CONSTRAINT `digital_agent_delegations_agent_fk`
  FOREIGN KEY (`agent_id`) REFERENCES `digital_agent_identities`(`id`)
  ON DELETE NO ACTION ON UPDATE NO ACTION;
--> statement-breakpoint
ALTER TABLE `digital_agent_delegations`
  ADD CONSTRAINT `digital_agent_delegations_granted_by_fk`
  FOREIGN KEY (`granted_by`) REFERENCES `users`(`id`)
  ON DELETE NO ACTION ON UPDATE NO ACTION;
--> statement-breakpoint
ALTER TABLE `digital_agent_delegations`
  ADD CONSTRAINT `digital_agent_delegations_revoked_by_fk`
  FOREIGN KEY (`revoked_by`) REFERENCES `users`(`id`)
  ON DELETE NO ACTION ON UPDATE NO ACTION;
--> statement-breakpoint
CREATE INDEX `ix_digital_agent_delegation_scope_expiry`
  ON `digital_agent_delegations` (`agent_id`,`scope`,`revoked_at`,`expires_at`);
--> statement-breakpoint
CREATE INDEX `ix_digital_agent_delegation_grantor_created`
  ON `digital_agent_delegations` (`granted_by`,`created_at`);
