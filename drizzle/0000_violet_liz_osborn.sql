CREATE TABLE `inspections` (
	`id` int AUTO_INCREMENT NOT NULL,
	`inspectionCode` varchar(48) NOT NULL,
	`ownerId` int NOT NULL,
	`productId` int NOT NULL,
	`status` enum('COMPLIANT','NON_COMPLIANT','REVIEW') NOT NULL DEFAULT 'REVIEW',
	`detectedDeclarations` json NOT NULL,
	`violations` json NOT NULL,
	`analysisVersion` varchar(80) NOT NULL DEFAULT 'labelguard-demo-v1',
	`reviewedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `inspections_id` PRIMARY KEY(`id`),
	CONSTRAINT `inspections_inspectionCode_unique` UNIQUE(`inspectionCode`)
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`brandName` varchar(160) NOT NULL,
	`productName` varchar(240) NOT NULL,
	`imageUrl` text NOT NULL,
	`imageKey` varchar(512) NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`mimeType` varchar(100) NOT NULL,
	`manufacturingDetails` json,
	`countryOfOrigin` varchar(120),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `products_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`openId` varchar(64) NOT NULL,
	`name` text,
	`email` varchar(320),
	`loginMethod` varchar(64),
	`role` enum('user','admin') NOT NULL DEFAULT 'user',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`lastSignedIn` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_openId_unique` UNIQUE(`openId`)
);
--> statement-breakpoint
CREATE INDEX `inspections_owner_created_idx` ON `inspections` (`ownerId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `inspections_product_idx` ON `inspections` (`productId`);--> statement-breakpoint
CREATE INDEX `inspections_status_idx` ON `inspections` (`status`);--> statement-breakpoint
CREATE INDEX `products_owner_created_idx` ON `products` (`ownerId`,`createdAt`);