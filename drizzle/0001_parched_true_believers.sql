CREATE TABLE `driverSchedule` (
	`id` int AUTO_INCREMENT NOT NULL,
	`driverId` int NOT NULL,
	`dayOfWeek` int NOT NULL,
	`startTime` varchar(5) NOT NULL,
	`endTime` varchar(5) NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `driverSchedule_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `drivers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`phone` varchar(20),
	`vehicleType` varchar(50),
	`vehiclePlate` varchar(20),
	`licenseNumber` varchar(50),
	`isAvailable` boolean NOT NULL DEFAULT false,
	`currentLatitude` decimal(10,8),
	`currentLongitude` decimal(11,8),
	`lastLocationUpdate` timestamp,
	`rating` decimal(3,2) DEFAULT '5.00',
	`totalDeliveries` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `drivers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `locationTracking` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderId` int NOT NULL,
	`driverId` int NOT NULL,
	`latitude` decimal(10,8) NOT NULL,
	`longitude` decimal(11,8) NOT NULL,
	`speed` decimal(5,2),
	`heading` int,
	`accuracy` decimal(10,2),
	`timestamp` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `locationTracking_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`orderId` int,
	`type` enum('order_created','order_assigned','order_picked_up','order_in_transit','order_delivered','order_cancelled','driver_assigned','payment_received') NOT NULL,
	`title` varchar(200) NOT NULL,
	`message` text NOT NULL,
	`isRead` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`customerId` int NOT NULL,
	`driverId` int,
	`orderNumber` varchar(20) NOT NULL,
	`status` enum('pending','assigned','picked_up','in_transit','delivered','cancelled') NOT NULL DEFAULT 'pending',
	`pickupAddress` text NOT NULL,
	`pickupLatitude` decimal(10,8) NOT NULL,
	`pickupLongitude` decimal(11,8) NOT NULL,
	`pickupContactName` varchar(100),
	`pickupContactPhone` varchar(20),
	`deliveryAddress` text NOT NULL,
	`deliveryLatitude` decimal(10,8) NOT NULL,
	`deliveryLongitude` decimal(11,8) NOT NULL,
	`deliveryContactName` varchar(100) NOT NULL,
	`deliveryContactPhone` varchar(20) NOT NULL,
	`packageDescription` text,
	`packageWeight` decimal(10,2),
	`packageSize` varchar(20),
	`deliveryFee` decimal(10,2) NOT NULL,
	`distance` decimal(10,2),
	`estimatedDuration` int,
	`scheduledPickupTime` timestamp,
	`actualPickupTime` timestamp,
	`estimatedDeliveryTime` timestamp,
	`actualDeliveryTime` timestamp,
	`specialInstructions` text,
	`customerNotes` text,
	`driverNotes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `orders_id` PRIMARY KEY(`id`),
	CONSTRAINT `orders_orderNumber_unique` UNIQUE(`orderNumber`)
);
--> statement-breakpoint
CREATE TABLE `payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderId` int NOT NULL,
	`customerId` int NOT NULL,
	`driverId` int,
	`amount` decimal(10,2) NOT NULL,
	`paymentMethod` varchar(50),
	`paymentStatus` enum('pending','completed','failed','refunded') NOT NULL DEFAULT 'pending',
	`transactionId` varchar(100),
	`driverPayout` decimal(10,2),
	`platformFee` decimal(10,2),
	`payoutStatus` enum('pending','completed','failed') DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderId` int NOT NULL,
	`customerId` int NOT NULL,
	`driverId` int NOT NULL,
	`rating` int NOT NULL,
	`comment` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reviews_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('customer','driver','admin') NOT NULL DEFAULT 'customer';--> statement-breakpoint
ALTER TABLE `driverSchedule` ADD CONSTRAINT `driverSchedule_driverId_drivers_id_fk` FOREIGN KEY (`driverId`) REFERENCES `drivers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drivers` ADD CONSTRAINT `drivers_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `locationTracking` ADD CONSTRAINT `locationTracking_orderId_orders_id_fk` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `locationTracking` ADD CONSTRAINT `locationTracking_driverId_drivers_id_fk` FOREIGN KEY (`driverId`) REFERENCES `drivers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_orderId_orders_id_fk` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_customerId_users_id_fk` FOREIGN KEY (`customerId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_driverId_drivers_id_fk` FOREIGN KEY (`driverId`) REFERENCES `drivers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_orderId_orders_id_fk` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_customerId_users_id_fk` FOREIGN KEY (`customerId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_driverId_drivers_id_fk` FOREIGN KEY (`driverId`) REFERENCES `drivers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_orderId_orders_id_fk` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_customerId_users_id_fk` FOREIGN KEY (`customerId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_driverId_drivers_id_fk` FOREIGN KEY (`driverId`) REFERENCES `drivers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `driverId_idx` ON `driverSchedule` (`driverId`);--> statement-breakpoint
CREATE INDEX `userId_idx` ON `drivers` (`userId`);--> statement-breakpoint
CREATE INDEX `available_idx` ON `drivers` (`isAvailable`);--> statement-breakpoint
CREATE INDEX `orderId_idx` ON `locationTracking` (`orderId`);--> statement-breakpoint
CREATE INDEX `timestamp_idx` ON `locationTracking` (`timestamp`);--> statement-breakpoint
CREATE INDEX `userId_idx` ON `notifications` (`userId`);--> statement-breakpoint
CREATE INDEX `isRead_idx` ON `notifications` (`isRead`);--> statement-breakpoint
CREATE INDEX `customerId_idx` ON `orders` (`customerId`);--> statement-breakpoint
CREATE INDEX `driverId_idx` ON `orders` (`driverId`);--> statement-breakpoint
CREATE INDEX `status_idx` ON `orders` (`status`);--> statement-breakpoint
CREATE INDEX `orderNumber_idx` ON `orders` (`orderNumber`);--> statement-breakpoint
CREATE INDEX `orderId_idx` ON `payments` (`orderId`);--> statement-breakpoint
CREATE INDEX `customerId_idx` ON `payments` (`customerId`);--> statement-breakpoint
CREATE INDEX `driverId_idx` ON `payments` (`driverId`);--> statement-breakpoint
CREATE INDEX `driverId_idx` ON `reviews` (`driverId`);--> statement-breakpoint
CREATE INDEX `orderId_idx` ON `reviews` (`orderId`);