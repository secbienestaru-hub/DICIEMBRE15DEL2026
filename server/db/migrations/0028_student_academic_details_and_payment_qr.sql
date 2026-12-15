ALTER TABLE `users`
  ADD COLUMN `matricula_universitaria` varchar(30) NULL,
  ADD COLUMN `carrera` varchar(160) NULL,
  ADD CONSTRAINT `users_matricula_universitaria_unique` UNIQUE (`matricula_universitaria`);
--> statement-breakpoint

CREATE TABLE `payment_qr_assets` (
  `id` varchar(16) NOT NULL,
  `mime_type` varchar(20) NOT NULL,
  `image_data` mediumblob NOT NULL,
  `updated_by` varchar(36) NOT NULL,
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `payment_qr_assets_id` PRIMARY KEY (`id`),
  CONSTRAINT `payment_qr_assets_updated_by_users_id_fk`
    FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`)
);
