/*
  Warnings:

  - You are about to alter the column `type` on the `SyncHistory` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(0))` to `VarChar(191)`.
  - You are about to alter the column `status` on the `SyncHistory` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(1))` to `VarChar(191)`.
  - You are about to drop the `ProductSupplier` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE `OrderItem` DROP FOREIGN KEY `OrderItem_fornecedorId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductSupplier` DROP FOREIGN KEY `ProductSupplier_storeId_fkey`;

-- AlterTable
ALTER TABLE `Store` ADD COLUMN `lastSyncedOrderId` VARCHAR(191) NULL,
    ADD COLUMN `wpApiKey` VARCHAR(191) NULL,
    ADD COLUMN `wpUrl` VARCHAR(191) NULL,
    MODIFY `dbHost` VARCHAR(191) NULL,
    MODIFY `dbName` VARCHAR(191) NULL,
    MODIFY `dbUser` VARCHAR(191) NULL,
    MODIFY `dbPassword` VARCHAR(191) NULL,
    MODIFY `dbPort` INTEGER NULL DEFAULT 3306;

-- AlterTable
ALTER TABLE `SyncHistory` MODIFY `type` VARCHAR(191) NOT NULL,
    MODIFY `status` VARCHAR(191) NOT NULL;

-- DropTable
DROP TABLE `ProductSupplier`;

-- CreateTable
CREATE TABLE `product_suppliers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `contact` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `address` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `packages` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `trackingCode` VARCHAR(191) NULL,
    `containerId` INTEGER NULL,
    `weight` DOUBLE NULL,
    `dimensions` VARCHAR(191) NULL,
    `declarationValue` DOUBLE NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `containers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `unitCode` VARCHAR(191) NOT NULL,
    `billId` INTEGER NULL,
    `trackingCodes` JSON NULL,
    `weight` DOUBLE NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `containers_unitCode_key`(`unitCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bills` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `cn38Code` VARCHAR(191) NOT NULL,
    `departureId` INTEGER NULL,
    `totalWeight` DOUBLE NULL,
    `totalValue` DOUBLE NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `bills_cn38Code_key`(`cn38Code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `departures` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `flightNumber` VARCHAR(191) NULL,
    `departureDate` DATETIME(3) NULL,
    `destination` VARCHAR(191) NULL,
    `airline` VARCHAR(191) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoices` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `invoiceNumber` VARCHAR(191) NOT NULL,
    `items` JSON NOT NULL,
    `totalValue` DOUBLE NOT NULL,
    `attachedImages` JSON NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `invoices_invoiceNumber_key`(`invoiceNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `redirecionamento_faturas` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NULL,
    `faturaName` VARCHAR(191) NOT NULL,
    `faturaDescription` VARCHAR(191) NULL,
    `faturaValue` DOUBLE NOT NULL,
    `numeroSuite` VARCHAR(191) NULL,
    `productId` INTEGER NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'Pendente',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `package_labels` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `packageId` INTEGER NULL,
    `trackingCode` VARCHAR(191) NOT NULL,
    `fileName` VARCHAR(191) NOT NULL,
    `filePath` VARCHAR(191) NOT NULL,
    `fileSize` INTEGER NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'generated',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `package_labels_trackingCode_key`(`trackingCode`),
    INDEX `package_labels_trackingCode_idx`(`trackingCode`),
    INDEX `package_labels_orderId_idx`(`orderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_ProductSupplierToStore` (
    `A` INTEGER NOT NULL,
    `B` INTEGER NOT NULL,

    UNIQUE INDEX `_ProductSupplierToStore_AB_unique`(`A`, `B`),
    INDEX `_ProductSupplierToStore_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `SyncHistory_type_idx` ON `SyncHistory`(`type`);

-- CreateIndex
CREATE INDEX `SyncHistory_status_idx` ON `SyncHistory`(`status`);

-- CreateIndex
CREATE INDEX `SyncHistory_startTime_idx` ON `SyncHistory`(`startTime`);

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_fornecedorId_fkey` FOREIGN KEY (`fornecedorId`) REFERENCES `product_suppliers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `packages` ADD CONSTRAINT `packages_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `packages` ADD CONSTRAINT `packages_containerId_fkey` FOREIGN KEY (`containerId`) REFERENCES `containers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `containers` ADD CONSTRAINT `containers_billId_fkey` FOREIGN KEY (`billId`) REFERENCES `bills`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bills` ADD CONSTRAINT `bills_departureId_fkey` FOREIGN KEY (`departureId`) REFERENCES `departures`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `redirecionamento_faturas` ADD CONSTRAINT `redirecionamento_faturas_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `package_labels` ADD CONSTRAINT `package_labels_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `package_labels` ADD CONSTRAINT `package_labels_packageId_fkey` FOREIGN KEY (`packageId`) REFERENCES `packages`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_ProductSupplierToStore` ADD CONSTRAINT `_ProductSupplierToStore_A_fkey` FOREIGN KEY (`A`) REFERENCES `product_suppliers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_ProductSupplierToStore` ADD CONSTRAINT `_ProductSupplierToStore_B_fkey` FOREIGN KEY (`B`) REFERENCES `Store`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
