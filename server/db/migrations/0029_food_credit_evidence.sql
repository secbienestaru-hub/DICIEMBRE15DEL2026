CREATE TABLE `food_credit_evidence` (
	`request_id` varchar(36) NOT NULL,
	`uploaded_by` varchar(36) NOT NULL,
	`file_name` varchar(180) NOT NULL,
	`mime_type` varchar(100) NOT NULL,
	`file_size` int unsigned NOT NULL,
	`file_data` mediumblob NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `food_credit_evidence_request_id` PRIMARY KEY(`request_id`)
);
--> statement-breakpoint
ALTER TABLE `food_credit_evidence` ADD CONSTRAINT `food_credit_evidence_request_id_food_credit_requests_id_fk` FOREIGN KEY (`request_id`) REFERENCES `food_credit_requests`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `food_credit_evidence` ADD CONSTRAINT `food_credit_evidence_uploaded_by_users_id_fk` FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;