CREATE TABLE `audit_log` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36),
	`actor_id` varchar(36),
	`action` varchar(80) NOT NULL,
	`entity` varchar(40),
	`entity_id` varchar(80),
	`summary` text,
	`before` json,
	`after` json,
	`ip` varchar(64),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `authority_queries` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`project_id` varchar(36) NOT NULL,
	`submission_id` varchar(36),
	`text` text NOT NULL,
	`due_on` timestamp NOT NULL,
	`status` enum('open','answered') NOT NULL DEFAULT 'open',
	`response` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `authority_queries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `checklist_templates` (
	`id` varchar(36) NOT NULL,
	`pack_id` varchar(36) NOT NULL,
	`items` json NOT NULL,
	CONSTRAINT `checklist_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `checks` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`project_id` varchar(36) NOT NULL,
	`revision_id` varchar(36) NOT NULL,
	`pack_id` varchar(36) NOT NULL,
	`ran_by` varchar(36),
	`ran_at` timestamp NOT NULL DEFAULT (now()),
	`duration_ms` int NOT NULL DEFAULT 0,
	`summary` json,
	CONSTRAINT `checks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `comments` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`entity` varchar(40) NOT NULL,
	`entity_id` varchar(36) NOT NULL,
	`body` text NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `comments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deviation_checks` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`project_id` varchar(36) NOT NULL,
	`sanctioned_revision_id` varchar(36) NOT NULL,
	`as_built` json NOT NULL,
	`results` json NOT NULL,
	`tolerance_pct` double NOT NULL,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `deviation_checks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `documents` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`project_id` varchar(36) NOT NULL,
	`type` varchar(60) NOT NULL,
	`title` varchar(200) NOT NULL,
	`file_path` text,
	`file_name` varchar(240),
	`issued_on` timestamp,
	`expires_on` timestamp,
	`status` enum('present','expiring','expired','missing') NOT NULL DEFAULT 'present',
	`uploaded_by` varchar(36),
	`deleted_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `drawings` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`project_id` varchar(36) NOT NULL,
	`revision_id` varchar(36) NOT NULL,
	`kind` enum('dxf','pdf') NOT NULL,
	`file_name` varchar(240) NOT NULL,
	`file_path` text,
	`page` int NOT NULL DEFAULT 1,
	`scale_calibration` json,
	`layer_map` json,
	`thumbnail_path` text,
	`status` enum('processing','ready','error') NOT NULL DEFAULT 'ready',
	`error` text,
	`deleted_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `drawings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `finding_diffs` (
	`id` varchar(36) NOT NULL,
	`from_check_id` varchar(36) NOT NULL,
	`to_check_id` varchar(36) NOT NULL,
	`rule_id` varchar(36) NOT NULL,
	`change` enum('resolved','new','unchanged','changed') NOT NULL,
	CONSTRAINT `finding_diffs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `findings` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`check_id` varchar(36) NOT NULL,
	`rule_id` varchar(36) NOT NULL,
	`rule_code` varchar(24) NOT NULL,
	`category` varchar(60) NOT NULL,
	`status` enum('pass','fail','warning','needs_info','not_applicable') NOT NULL,
	`measured` double,
	`allowed` double,
	`unit` varchar(20),
	`difference` double,
	`location` json,
	`explanation` text,
	`fix` text,
	`resolution` enum('open','fixed','accepted_with_note') NOT NULL DEFAULT 'open',
	`note` text,
	`resolved_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `findings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `geometry` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`revision_id` varchar(36) NOT NULL,
	`drawing_id` varchar(36),
	`layer` varchar(40) NOT NULL,
	`polygon` json NOT NULL,
	`source` enum('dxf','traced') NOT NULL DEFAULT 'dxf',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `geometry_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `integrations` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`kind` enum('authority_portal','ekhata','email','whatsapp') NOT NULL,
	`status` enum('connected','disconnected') NOT NULL DEFAULT 'connected',
	`simulated` boolean NOT NULL DEFAULT true,
	`settings` json,
	CONSTRAINT `integrations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invites` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`email` varchar(320) NOT NULL,
	`role` enum('owner','architect','drafter','reviewer') NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`invited_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `invites_token_uq` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `job_runs` (
	`id` varchar(36) NOT NULL,
	`name` varchar(80) NOT NULL,
	`status` enum('running','success','failed') NOT NULL DEFAULT 'running',
	`started_at` timestamp NOT NULL DEFAULT (now()),
	`finished_at` timestamp,
	`detail` text,
	CONSTRAINT `job_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `jurisdictions` (
	`id` varchar(36) NOT NULL,
	`name` varchar(160) NOT NULL,
	`state` varchar(80) NOT NULL,
	`authority` varchar(160) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `jurisdictions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lookup_tables` (
	`id` varchar(36) NOT NULL,
	`pack_id` varchar(36) NOT NULL,
	`key` varchar(60) NOT NULL,
	`label` varchar(120) NOT NULL,
	`columns` json NOT NULL,
	`rows` json NOT NULL,
	CONSTRAINT `lookup_tables_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `memberships` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`role` enum('owner','architect','drafter','reviewer') NOT NULL,
	`status` enum('active','suspended') NOT NULL DEFAULT 'active',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `memberships_id` PRIMARY KEY(`id`),
	CONSTRAINT `memberships_uq` UNIQUE(`org_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`user_id` varchar(36),
	`title` varchar(200) NOT NULL,
	`body` text,
	`href` varchar(300),
	`read_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `organizations` (
	`id` varchar(36) NOT NULL,
	`name` varchar(160) NOT NULL,
	`slug` varchar(80) NOT NULL,
	`logo_url` text,
	`license_nos` json,
	`default_jurisdiction_id` varchar(36),
	`timezone` varchar(60) NOT NULL DEFAULT 'Asia/Kolkata',
	`is_demo` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `organizations_id` PRIMARY KEY(`id`),
	CONSTRAINT `orgs_slug_uq` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `outbox` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36),
	`channel` enum('email','whatsapp','portal') NOT NULL,
	`recipient` varchar(320) NOT NULL,
	`subject` varchar(240),
	`body` text,
	`simulated` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `outbox_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `password_resets` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `password_resets_id` PRIMARY KEY(`id`),
	CONSTRAINT `resets_token_uq` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `plan_values` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`revision_id` varchar(36) NOT NULL,
	`key` varchar(60) NOT NULL,
	`value` double NOT NULL,
	`unit` varchar(20) NOT NULL,
	`source` enum('dxf','traced','entered','pdf_text') NOT NULL DEFAULT 'entered',
	`overridden_by` varchar(36),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `plan_values_id` PRIMARY KEY(`id`),
	CONSTRAINT `plan_values_uq` UNIQUE(`revision_id`,`key`)
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`name` varchar(200) NOT NULL,
	`client_name` varchar(160) NOT NULL,
	`client_phone` varchar(40),
	`survey_no` varchar(80),
	`address` text,
	`zone` varchar(60),
	`road_width_mm` int NOT NULL DEFAULT 9000,
	`plot_shape` json,
	`use_type` varchar(60) NOT NULL DEFAULT 'residential',
	`application_type` varchar(60) NOT NULL DEFAULT 'new_building',
	`units_count` int NOT NULL DEFAULT 1,
	`jurisdiction_id` varchar(36) NOT NULL,
	`pinned_pack_id` varchar(36) NOT NULL,
	`status` enum('draft','checking','needs_fixes','ready','submitted','query','approved','rejected') NOT NULL DEFAULT 'draft',
	`lead_architect_id` varchar(36),
	`deleted_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `projects_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`project_id` varchar(36) NOT NULL,
	`check_id` varchar(36) NOT NULL,
	`status` enum('draft','approved') NOT NULL DEFAULT 'draft',
	`pdf_path` text,
	`approved_by` varchar(36),
	`approved_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `revisions` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`project_id` varchar(36) NOT NULL,
	`number` int NOT NULL,
	`note` text,
	`sanctioned` boolean NOT NULL DEFAULT false,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `revisions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rule_packs` (
	`id` varchar(36) NOT NULL,
	`jurisdiction_id` varchar(36) NOT NULL,
	`name` varchar(200) NOT NULL,
	`application_type` varchar(60) NOT NULL,
	`version` int NOT NULL,
	`status` enum('sample','draft','notified') NOT NULL DEFAULT 'sample',
	`effective_from` timestamp NOT NULL,
	`tolerance_pct` double NOT NULL DEFAULT 5,
	`notes` text,
	`published_by` varchar(36),
	`published_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rule_packs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rule_sources` (
	`id` varchar(36) NOT NULL,
	`pack_id` varchar(36) NOT NULL,
	`title` varchar(240) NOT NULL,
	`document_ref` varchar(160) NOT NULL,
	CONSTRAINT `rule_sources_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rule_tests` (
	`id` varchar(36) NOT NULL,
	`rule_id` varchar(36) NOT NULL,
	`name` varchar(160) NOT NULL,
	`inputs` json NOT NULL,
	`expected` json NOT NULL,
	CONSTRAINT `rule_tests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rules` (
	`id` varchar(36) NOT NULL,
	`pack_id` varchar(36) NOT NULL,
	`code` varchar(24) NOT NULL,
	`title` varchar(240) NOT NULL,
	`category` varchar(60) NOT NULL,
	`clause_ref` varchar(40) NOT NULL,
	`clause_text` text NOT NULL,
	`source_id` varchar(36),
	`page` int,
	`applies_when` json,
	`expression` json NOT NULL,
	`messages` json,
	`fix_template` text,
	`sort_order` int NOT NULL DEFAULT 0,
	CONSTRAINT `rules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`ip` varchar(64),
	`user_agent` varchar(400),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessions_token_uq` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `share_links` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`report_id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`views` int NOT NULL DEFAULT 0,
	`revoked_at` timestamp,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `share_links_id` PRIMARY KEY(`id`),
	CONSTRAINT `share_token_uq` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `submissions` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`project_id` varchar(36) NOT NULL,
	`revision_id` varchar(36) NOT NULL,
	`reference_no` varchar(60) NOT NULL,
	`submitted_at` timestamp NOT NULL DEFAULT (now()),
	`outcome` enum('pending','approved','rejected','query') NOT NULL DEFAULT 'pending',
	`decided_at` timestamp,
	`simulated` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `submissions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(36) NOT NULL,
	`email` varchar(320) NOT NULL,
	`name` varchar(160) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`platform_role` enum('none','admin') NOT NULL DEFAULT 'none',
	`locale` varchar(12) NOT NULL DEFAULT 'en-IN',
	`theme` enum('light','dark') NOT NULL DEFAULT 'light',
	`unit_pref` enum('metric','imperial') NOT NULL DEFAULT 'metric',
	`failed_logins` int NOT NULL DEFAULT 0,
	`locked_until` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_uq` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE INDEX `audit_org_idx` ON `audit_log` (`org_id`);--> statement-breakpoint
CREATE INDEX `queries_project_idx` ON `authority_queries` (`project_id`);--> statement-breakpoint
CREATE INDEX `checks_project_idx` ON `checks` (`project_id`);--> statement-breakpoint
CREATE INDEX `checks_rev_idx` ON `checks` (`revision_id`);--> statement-breakpoint
CREATE INDEX `comments_entity_idx` ON `comments` (`entity`,`entity_id`);--> statement-breakpoint
CREATE INDEX `deviation_project_idx` ON `deviation_checks` (`project_id`);--> statement-breakpoint
CREATE INDEX `documents_project_idx` ON `documents` (`project_id`);--> statement-breakpoint
CREATE INDEX `drawings_project_idx` ON `drawings` (`project_id`);--> statement-breakpoint
CREATE INDEX `findings_check_idx` ON `findings` (`check_id`);--> statement-breakpoint
CREATE INDEX `geometry_rev_idx` ON `geometry` (`revision_id`);--> statement-breakpoint
CREATE INDEX `lookup_pack_idx` ON `lookup_tables` (`pack_id`);--> statement-breakpoint
CREATE INDEX `memberships_org_idx` ON `memberships` (`org_id`);--> statement-breakpoint
CREATE INDEX `notifications_org_idx` ON `notifications` (`org_id`);--> statement-breakpoint
CREATE INDEX `projects_org_idx` ON `projects` (`org_id`);--> statement-breakpoint
CREATE INDEX `projects_status_idx` ON `projects` (`status`);--> statement-breakpoint
CREATE INDEX `reports_project_idx` ON `reports` (`project_id`);--> statement-breakpoint
CREATE INDEX `revisions_project_idx` ON `revisions` (`project_id`);--> statement-breakpoint
CREATE INDEX `packs_jur_idx` ON `rule_packs` (`jurisdiction_id`);--> statement-breakpoint
CREATE INDEX `sources_pack_idx` ON `rule_sources` (`pack_id`);--> statement-breakpoint
CREATE INDEX `tests_rule_idx` ON `rule_tests` (`rule_id`);--> statement-breakpoint
CREATE INDEX `rules_pack_idx` ON `rules` (`pack_id`);--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `submissions_project_idx` ON `submissions` (`project_id`);