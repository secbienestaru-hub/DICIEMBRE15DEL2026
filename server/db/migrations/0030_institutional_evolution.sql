CREATE TABLE IF NOT EXISTS `credit_expedients` (
	`id` varchar(36) NOT NULL,
	`code` varchar(50) NOT NULL,
	`name` varchar(180) NOT NULL,
	`financing_entity` varchar(180) NOT NULL,
	`responsible_organization` varchar(180) NOT NULL,
	`fund_origin` varchar(180) NOT NULL,
	`funding_nature` varchar(120) NOT NULL,
	`resolution_reference` varchar(180),
	`agreement_reference` varchar(180),
	`institutional_authorization` varchar(180),
	`authorized_amount` decimal(12,2) NOT NULL DEFAULT '0',
	`received_amount` decimal(12,2) NOT NULL DEFAULT '0',
	`committed_amount` decimal(12,2) NOT NULL DEFAULT '0',
	`used_amount` decimal(12,2) NOT NULL DEFAULT '0',
	`available_amount` decimal(12,2) NOT NULL DEFAULT '0',
	`currency` char(3) NOT NULL DEFAULT 'ARS',
	`authorized_at` datetime,
	`received_at` datetime,
	`valid_from` date,
	`valid_until` date,
	`responsible_user_id` varchar(36) NOT NULL,
	`approval_status` enum('BORRADOR','PENDIENTE','APROBADO','RECHAZADO','CERRADO') NOT NULL DEFAULT 'BORRADOR',
	`financial_status` enum('SIN_FONDOS','AUTORIZADO','RECIBIDO_PARCIAL','RECIBIDO','COMPROMETIDO','EJECUTADO','CERRADO') NOT NULL DEFAULT 'SIN_FONDOS',
	`observations` text,
	`created_by` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE now(),
	CONSTRAINT `credit_expedients_id` PRIMARY KEY(`id`),
	CONSTRAINT `credit_expedients_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `credit_beneficiaries` (
	`expedient_id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`linked_by` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pk_credit_beneficiary` PRIMARY KEY(`expedient_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `credit_movements` (
	`id` varchar(36) NOT NULL,
	`expedient_id` varchar(36) NOT NULL,
	`movement_type` enum('AUTORIZACION','RECEPCION','COMPROMISO','UTILIZACION','AJUSTE','DEVOLUCION','ANULACION','CIERRE') NOT NULL,
	`amount` decimal(12,2) NOT NULL,
	`currency` char(3) NOT NULL DEFAULT 'ARS',
	`reference` varchar(191),
	`evidence_reference` varchar(191),
	`note` text,
	`actor_id` varchar(36) NOT NULL,
	`created_at` timestamp(6) NOT NULL DEFAULT (CURRENT_TIMESTAMP(6)),
	`superseded_by` varchar(36),
	CONSTRAINT `credit_movements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `credit_documents` (
	`id` varchar(36) NOT NULL,
	`expedient_id` varchar(36) NOT NULL,
	`original_name` varchar(180) NOT NULL,
	`stored_name` varchar(220) NOT NULL,
	`mime_type` varchar(100) NOT NULL,
	`real_mime_type` varchar(100) NOT NULL,
	`file_size` int unsigned NOT NULL,
	`file_data` mediumblob NOT NULL,
	`sha256` char(64) NOT NULL,
	`document_type` varchar(80) NOT NULL,
	`version` int unsigned NOT NULL DEFAULT 1,
	`analysis_status` enum('PENDIENTE','EN_ANALISIS','LIMPIO','SOSPECHOSO','MALWARE','ERROR') NOT NULL DEFAULT 'PENDIENTE',
	`uploaded_by` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `credit_documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `credit_document_access_logs` (
	`id` varchar(36) NOT NULL,
	`document_id` varchar(36) NOT NULL,
	`actor_id` varchar(36) NOT NULL,
	`action` enum('CARGA','DESCARGA','VERSIONADO','CUARENTENA','RECHAZO') NOT NULL,
	`outcome` enum('SUCCESS','DENIED','FAILURE') NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `credit_document_access_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `notification_outbox` (
	`id` varchar(36) NOT NULL,
	`event_id` varchar(100) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`channel` enum('IN_APP','EMAIL','PUSH') NOT NULL DEFAULT 'IN_APP',
	`title` varchar(160) NOT NULL,
	`body` text NOT NULL,
	`status` enum('PENDIENTE','ENVIADA','FALLIDA','CANCELADA') NOT NULL DEFAULT 'PENDIENTE',
	`attempts` int unsigned NOT NULL DEFAULT 0,
	`last_error` text,
	`next_attempt_at` timestamp NULL,
	`sent_at` timestamp NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE now(),
	CONSTRAINT `notification_outbox_id` PRIMARY KEY(`id`),
	CONSTRAINT `notification_outbox_event_id_unique` UNIQUE(`event_id`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `digital_agent_identities` (
	`id` varchar(36) NOT NULL,
	`agent_type` enum('SUPERVISOR','ADMINISTRADOR') NOT NULL,
	`name` varchar(120) NOT NULL,
	`status` enum('ACTIVO','SOLO_LECTURA','SUSPENDIDO','DETENIDO') NOT NULL DEFAULT 'ACTIVO',
	`emergency_stopped_at` datetime,
	`emergency_stopped_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE now(),
	CONSTRAINT `digital_agent_identities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `digital_agent_actions` (
	`id` varchar(36) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`action` varchar(100) NOT NULL,
	`resource_type` varchar(80) NOT NULL,
	`resource_id` varchar(36),
	`outcome` enum('SUCCESS','DENIED','FAILURE') NOT NULL,
	`evidence` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `digital_agent_actions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `audit_event_chain` (
	`id` varchar(36) NOT NULL,
	`previous_hash` char(64) NOT NULL,
	`event_hash` char(64) NOT NULL,
	`actor_id` varchar(36),
	`action` varchar(100) NOT NULL,
	`resource_type` varchar(80) NOT NULL,
	`resource_id` varchar(36),
	`payload_hash` char(64) NOT NULL,
	`created_at` timestamp(6) NOT NULL DEFAULT (CURRENT_TIMESTAMP(6)),
	CONSTRAINT `audit_event_chain_id` PRIMARY KEY(`id`),
	CONSTRAINT `audit_event_chain_event_hash_unique` UNIQUE(`event_hash`)
);
--> statement-breakpoint
ALTER TABLE `credit_expedients` ADD CONSTRAINT `credit_expedients_responsible_user_fk` FOREIGN KEY (`responsible_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `credit_expedients` ADD CONSTRAINT `credit_expedients_created_by_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `credit_beneficiaries` ADD CONSTRAINT `credit_beneficiaries_expedient_fk` FOREIGN KEY (`expedient_id`) REFERENCES `credit_expedients`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `credit_beneficiaries` ADD CONSTRAINT `credit_beneficiaries_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `credit_beneficiaries` ADD CONSTRAINT `credit_beneficiaries_linked_by_fk` FOREIGN KEY (`linked_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `credit_movements` ADD CONSTRAINT `credit_movements_expedient_fk` FOREIGN KEY (`expedient_id`) REFERENCES `credit_expedients`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `credit_movements` ADD CONSTRAINT `credit_movements_actor_fk` FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `credit_documents` ADD CONSTRAINT `credit_documents_expedient_fk` FOREIGN KEY (`expedient_id`) REFERENCES `credit_expedients`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `credit_documents` ADD CONSTRAINT `credit_documents_uploaded_by_fk` FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `credit_document_access_logs` ADD CONSTRAINT `credit_document_access_document_fk` FOREIGN KEY (`document_id`) REFERENCES `credit_documents`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `credit_document_access_logs` ADD CONSTRAINT `credit_document_access_actor_fk` FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `notification_outbox` ADD CONSTRAINT `notification_outbox_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `digital_agent_identities` ADD CONSTRAINT `digital_agent_stopped_by_fk` FOREIGN KEY (`emergency_stopped_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `digital_agent_actions` ADD CONSTRAINT `digital_agent_actions_agent_fk` FOREIGN KEY (`agent_id`) REFERENCES `digital_agent_identities`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `audit_event_chain` ADD CONSTRAINT `audit_event_chain_actor_fk` FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `ix_credit_expedient_responsible` ON `credit_expedients` (`responsible_user_id`,`approval_status`);
--> statement-breakpoint
CREATE INDEX `ix_credit_expedient_status` ON `credit_expedients` (`approval_status`,`financial_status`);
--> statement-breakpoint
CREATE INDEX `ix_credit_movement_expedient_created` ON `credit_movements` (`expedient_id`,`created_at`);
--> statement-breakpoint
CREATE INDEX `ix_credit_document_expedient_version` ON `credit_documents` (`expedient_id`,`version`);
--> statement-breakpoint
CREATE INDEX `ix_notification_outbox_status_attempt` ON `notification_outbox` (`status`,`next_attempt_at`,`attempts`);
--> statement-breakpoint
CREATE INDEX `ix_digital_agent_action_agent_created` ON `digital_agent_actions` (`agent_id`,`created_at`);
--> statement-breakpoint
CREATE INDEX `ix_audit_event_chain_created` ON `audit_event_chain` (`created_at`);
--> statement-breakpoint
ALTER TABLE `payment_finance_events` MODIFY COLUMN `event_type` enum(
	'COMPROBANTE_PRESENTADO','DOCUMENTACION_VERIFICADA','DOCUMENTACION_RECHAZADA',
	'ACREDITACION_CONFIRMADA','DIFERENCIA_DETECTADA','COBRO_EFECTIVO',
	'COMPROBANTE_RECIBIDO','EN_REVISION','OBSERVADO','RECHAZADO','REVERSADO',
	'DEVOLUCION_PENDIENTE','DEVOLUCION_SOLICITADA','DEVOLUCION_AUTORIZADA',
	'DEVOLUCION_EJECUTADA','DEVOLUCION_RECHAZADA','AJUSTE_REGISTRADO'
) NOT NULL;
--> statement-breakpoint
INSERT IGNORE INTO `digital_agent_identities` (`id`,`agent_type`,`name`,`status`) VALUES
('00000000-0000-4000-8000-000000000001','SUPERVISOR','Supervisor Digital','ACTIVO'),
('00000000-0000-4000-8000-000000000002','ADMINISTRADOR','Administrador Digital','ACTIVO');
