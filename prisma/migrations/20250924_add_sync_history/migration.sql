-- CreateTable
CREATE TABLE `SyncHistory` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `type` ENUM('automatic', 'manual') NOT NULL,
    `status` ENUM('running', 'completed', 'failed') NOT NULL,
    `startTime` DATETIME(3) NOT NULL,
    `endTime` DATETIME(3) NULL,
    `duration` INTEGER NULL,
    `errorMessage` TEXT NULL,
    `details` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
