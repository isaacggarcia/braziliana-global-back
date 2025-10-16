-- CreateTable
CREATE TABLE `User` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(191) NOT NULL,
    `password` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NULL,
    `role` VARCHAR(191) NOT NULL DEFAULT 'user',
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `lastLogin` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Config` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(191) NOT NULL,
    `value` LONGTEXT NOT NULL,
    `description` VARCHAR(191) NULL,
    `category` VARCHAR(191) NOT NULL DEFAULT 'general',
    `isPublic` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Config_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Store` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `identifier` VARCHAR(191) NOT NULL,
    `dbHost` VARCHAR(191) NOT NULL,
    `dbName` VARCHAR(191) NOT NULL,
    `dbUser` VARCHAR(191) NOT NULL,
    `dbPassword` VARCHAR(191) NOT NULL,
    `dbPort` INTEGER NOT NULL DEFAULT 3306,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `lastSync` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Store_identifier_key`(`identifier`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Order` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `externalId` VARCHAR(191) NOT NULL,
    `storeId` INTEGER NOT NULL,
    `orderNumber` VARCHAR(191) NULL,
    `status` VARCHAR(191) NOT NULL,
    `total` DECIMAL(10, 2) NOT NULL,
    `subtotal` DECIMAL(10, 2) NOT NULL,
    `taxTotal` DECIMAL(10, 2) NOT NULL,
    `shippingTotal` DECIMAL(10, 2) NOT NULL,
    `currency` VARCHAR(191) NOT NULL DEFAULT 'BRL',
    `type` VARCHAR(191) NULL,
    `parentOrderId` VARCHAR(191) NULL,
    `orderKey` VARCHAR(191) NULL,
    `cartHash` VARCHAR(191) NULL,
    `ipAddress` VARCHAR(191) NULL,
    `userAgent` VARCHAR(191) NULL,
    `customerNote` TEXT NULL,
    `stockReduced` BOOLEAN NULL DEFAULT false,
    `downloadPermissionGranted` BOOLEAN NULL DEFAULT false,
    `newOrderEmailSent` BOOLEAN NULL DEFAULT false,
    `recordedSales` BOOLEAN NULL DEFAULT false,
    `pricesIncludeTax` BOOLEAN NULL DEFAULT false,
    `couponUsagesCounted` BOOLEAN NULL DEFAULT false,
    `datePaid` DATETIME(3) NULL,
    `dateCompleted` DATETIME(3) NULL,
    `customerId` VARCHAR(191) NULL,
    `customerEmail` VARCHAR(191) NULL,
    `customerPhone` VARCHAR(191) NULL,
    `billingFirstName` VARCHAR(191) NULL,
    `billingLastName` VARCHAR(191) NULL,
    `billingCompany` VARCHAR(191) NULL,
    `billingAddress1` VARCHAR(191) NULL,
    `billingAddress2` VARCHAR(191) NULL,
    `billingCity` VARCHAR(191) NULL,
    `billingState` VARCHAR(191) NULL,
    `billingPostcode` VARCHAR(191) NULL,
    `billingCountry` VARCHAR(191) NULL,
    `billingEmail` VARCHAR(191) NULL,
    `billingPhone` VARCHAR(191) NULL,
    `billingAddress` JSON NULL,
    `shippingFirstName` VARCHAR(191) NULL,
    `shippingLastName` VARCHAR(191) NULL,
    `shippingCompany` VARCHAR(191) NULL,
    `shippingAddress1` VARCHAR(191) NULL,
    `shippingAddress2` VARCHAR(191) NULL,
    `shippingCity` VARCHAR(191) NULL,
    `shippingState` VARCHAR(191) NULL,
    `shippingPostcode` VARCHAR(191) NULL,
    `shippingCountry` VARCHAR(191) NULL,
    `shippingAddress` JSON NULL,
    `paymentMethod` VARCHAR(191) NULL,
    `paymentMethodTitle` VARCHAR(191) NULL,
    `transactionId` VARCHAR(191) NULL,
    `discountTotal` DECIMAL(10, 2) NULL,
    `discountTax` DECIMAL(10, 2) NULL,
    `shippingTax` DECIMAL(10, 2) NULL,
    `totalTax` DECIMAL(10, 2) NULL,
    `createdVia` VARCHAR(191) NULL,
    `woocommerceVersion` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `rawData` JSON NULL,
    `dateCreated` DATETIME(3) NOT NULL,
    `dateModified` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Order_externalId_storeId_idx`(`externalId`, `storeId`),
    INDEX `Order_status_idx`(`status`),
    INDEX `Order_dateCreated_idx`(`dateCreated`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OrderItem` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `externalId` VARCHAR(191) NOT NULL,
    `productId` VARCHAR(191) NULL,
    `variationId` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `price` DECIMAL(10, 2) NOT NULL,
    `total` DECIMAL(10, 2) NOT NULL,
    `taxTotal` DECIMAL(10, 2) NULL,
    `sku` VARCHAR(191) NULL,
    `weight` DECIMAL(8, 3) NULL,
    `dimensions` JSON NULL,
    `productType` VARCHAR(191) NULL,
    `regularPrice` DECIMAL(10, 2) NULL,
    `salePrice` DECIMAL(10, 2) NULL,
    `taxClass` VARCHAR(191) NULL,
    `taxStatus` VARCHAR(191) NULL,
    `stockQuantity` INTEGER NULL,
    `stockStatus` VARCHAR(191) NULL,
    `manageStock` BOOLEAN NULL DEFAULT false,
    `backorders` VARCHAR(191) NULL,
    `virtual` BOOLEAN NULL DEFAULT false,
    `downloadable` BOOLEAN NULL DEFAULT false,
    `imageId` VARCHAR(191) NULL,
    `galleryImageIds` JSON NULL,
    `attributes` JSON NULL,
    `variationData` JSON NULL,
    `categoryIds` JSON NULL,
    `tagIds` JSON NULL,
    `shippingClass` VARCHAR(191) NULL,
    `shippingRequired` BOOLEAN NULL DEFAULT true,
    `ncmCode` VARCHAR(191) NULL,
    `cfopCode` VARCHAR(191) NULL,
    `icmsRate` DECIMAL(5, 2) NULL,
    `ipiRate` DECIMAL(5, 2) NULL,
    `pisRate` DECIMAL(5, 2) NULL,
    `cofinsRate` DECIMAL(5, 2) NULL,
    `metaData` JSON NULL,
    `rawData` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `OrderItem_orderId_idx`(`orderId`),
    INDEX `OrderItem_productId_idx`(`productId`),
    INDEX `OrderItem_sku_idx`(`sku`),
    INDEX `OrderItem_ncmCode_idx`(`ncmCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PickupPoint` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `address` VARCHAR(191) NOT NULL,
    `city` VARCHAR(191) NULL,
    `state` VARCHAR(191) NULL,
    `zip` VARCHAR(191) NULL,
    `country` VARCHAR(191) NOT NULL DEFAULT 'BR',
    `phone` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `contactName` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `workingHours` JSON NULL,
    `latitude` DECIMAL(10, 8) NULL,
    `longitude` DECIMAL(11, 8) NULL,
    `maxPackages` INTEGER NULL,
    `maxWeight` DECIMAL(8, 3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PickupRequest` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NULL,
    `pickupPointId` INTEGER NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `priority` VARCHAR(191) NOT NULL DEFAULT 'normal',
    `scheduledDate` DATETIME(3) NULL,
    `scheduledTime` VARCHAR(191) NULL,
    `requesterName` VARCHAR(191) NULL,
    `requesterEmail` VARCHAR(191) NULL,
    `requesterPhone` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `internalNotes` TEXT NULL,
    `trackingCode` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `PickupRequest_status_idx`(`status`),
    INDEX `PickupRequest_scheduledDate_idx`(`scheduledDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Declaration` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NULL,
    `senderName` VARCHAR(191) NOT NULL,
    `senderAddress` VARCHAR(191) NOT NULL,
    `senderCity` VARCHAR(191) NOT NULL,
    `senderState` VARCHAR(191) NOT NULL,
    `senderZip` VARCHAR(191) NOT NULL,
    `senderCountry` VARCHAR(191) NOT NULL DEFAULT 'BR',
    `recipientName` VARCHAR(191) NOT NULL,
    `recipientAddress` VARCHAR(191) NOT NULL,
    `recipientCity` VARCHAR(191) NOT NULL,
    `recipientState` VARCHAR(191) NOT NULL,
    `recipientZip` VARCHAR(191) NOT NULL,
    `recipientCountry` VARCHAR(191) NOT NULL,
    `items` JSON NOT NULL,
    `totalValue` DECIMAL(10, 2) NOT NULL,
    `totalWeight` DECIMAL(8, 3) NOT NULL,
    `currency` VARCHAR(191) NOT NULL DEFAULT 'BRL',
    `shippingType` VARCHAR(191) NOT NULL,
    `purpose` VARCHAR(191) NULL,
    `invoiceNumber` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Declaration_orderId_idx`(`orderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Packslip` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NULL,
    `filename` VARCHAR(191) NOT NULL,
    `pdfPath` VARCHAR(191) NOT NULL,
    `pdfSize` INTEGER NOT NULL,
    `template` VARCHAR(191) NOT NULL DEFAULT 'default',
    `language` VARCHAR(191) NOT NULL DEFAULT 'pt-BR',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Packslip_orderId_idx`(`orderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OrderFinancial` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `productCost` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `shippingCost` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `packagingCost` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `handlingCost` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `customsCost` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `otherCosts` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `orderTotal` DECIMAL(10, 2) NOT NULL,
    `shippingRevenue` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `taxRevenue` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `totalCosts` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `totalRevenue` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `profit` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `profitMargin` DECIMAL(5, 2) NOT NULL DEFAULT 0,
    `currency` VARCHAR(191) NOT NULL DEFAULT 'BRL',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `OrderFinancial_profit_idx`(`profit`),
    UNIQUE INDEX `OrderFinancial_orderId_key`(`orderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ExpenseCategory` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Expense` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `categoryId` INTEGER NOT NULL,
    `description` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `currency` VARCHAR(191) NOT NULL DEFAULT 'BRL',
    `date` DATETIME(3) NOT NULL,
    `orderId` INTEGER NULL,
    `invoiceNumber` VARCHAR(191) NULL,
    `receipt` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Expense_date_idx`(`date`),
    INDEX `Expense_categoryId_idx`(`categoryId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WooCustomer` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `externalId` VARCHAR(191) NOT NULL,
    `storeId` INTEGER NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `username` VARCHAR(191) NULL,
    `firstName` VARCHAR(191) NULL,
    `lastName` VARCHAR(191) NULL,
    `displayName` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `billingAddress` JSON NULL,
    `shippingAddress` JSON NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `dateCreated` DATETIME(3) NOT NULL,
    `dateModified` DATETIME(3) NULL,
    `lastOrderDate` DATETIME(3) NULL,
    `ordersCount` INTEGER NOT NULL DEFAULT 0,
    `totalSpent` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `metadata` JSON NULL,
    `rawData` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `WooCustomer_email_idx`(`email`),
    INDEX `WooCustomer_storeId_idx`(`storeId`),
    UNIQUE INDEX `WooCustomer_externalId_storeId_key`(`externalId`, `storeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WooCoupon` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `externalId` VARCHAR(191) NOT NULL,
    `storeId` INTEGER NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `discountType` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `individualUse` BOOLEAN NOT NULL DEFAULT false,
    `productIds` JSON NULL,
    `excludedProductIds` JSON NULL,
    `usageLimit` INTEGER NULL,
    `usageLimitPerUser` INTEGER NULL,
    `limitUsageToXItems` INTEGER NULL,
    `minimumAmount` DECIMAL(10, 2) NULL,
    `maximumAmount` DECIMAL(10, 2) NULL,
    `dateExpires` DATETIME(3) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `usageCount` INTEGER NOT NULL DEFAULT 0,
    `metadata` JSON NULL,
    `rawData` JSON NULL,
    `dateCreated` DATETIME(3) NOT NULL,
    `dateModified` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `WooCoupon_storeId_idx`(`storeId`),
    INDEX `WooCoupon_dateExpires_idx`(`dateExpires`),
    UNIQUE INDEX `WooCoupon_code_storeId_key`(`code`, `storeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WooShippingMethod` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `externalId` VARCHAR(191) NOT NULL,
    `storeId` INTEGER NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `methodId` VARCHAR(191) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `settings` JSON NULL,
    `zoneId` VARCHAR(191) NULL,
    `zoneName` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `rawData` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `WooShippingMethod_storeId_idx`(`storeId`),
    INDEX `WooShippingMethod_methodId_idx`(`methodId`),
    UNIQUE INDEX `WooShippingMethod_externalId_storeId_key`(`externalId`, `storeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WooProductAttribute` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `externalId` VARCHAR(191) NOT NULL,
    `storeId` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL DEFAULT 'select',
    `orderBy` VARCHAR(191) NOT NULL DEFAULT 'menu_order',
    `hasArchives` BOOLEAN NOT NULL DEFAULT false,
    `metadata` JSON NULL,
    `rawData` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `WooProductAttribute_storeId_idx`(`storeId`),
    INDEX `WooProductAttribute_slug_idx`(`slug`),
    UNIQUE INDEX `WooProductAttribute_externalId_storeId_key`(`externalId`, `storeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WooMedia` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `externalId` VARCHAR(191) NOT NULL,
    `storeId` INTEGER NOT NULL,
    `title` VARCHAR(191) NULL,
    `filename` VARCHAR(191) NOT NULL,
    `url` VARCHAR(191) NOT NULL,
    `mimeType` VARCHAR(191) NOT NULL,
    `width` INTEGER NULL,
    `height` INTEGER NULL,
    `filesize` INTEGER NULL,
    `altText` VARCHAR(191) NULL,
    `caption` VARCHAR(191) NULL,
    `description` VARCHAR(191) NULL,
    `sizes` JSON NULL,
    `uploadedTo` VARCHAR(191) NULL,
    `dateCreated` DATETIME(3) NOT NULL,
    `dateModified` DATETIME(3) NULL,
    `metadata` JSON NULL,
    `rawData` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `WooMedia_storeId_idx`(`storeId`),
    INDEX `WooMedia_mimeType_idx`(`mimeType`),
    UNIQUE INDEX `WooMedia_externalId_storeId_key`(`externalId`, `storeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ActivityLog` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NULL,
    `action` VARCHAR(191) NOT NULL,
    `entity` VARCHAR(191) NOT NULL,
    `entityId` VARCHAR(191) NULL,
    `description` VARCHAR(191) NOT NULL,
    `ipAddress` VARCHAR(191) NULL,
    `userAgent` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ActivityLog_userId_idx`(`userId`),
    INDEX `ActivityLog_action_idx`(`action`),
    INDEX `ActivityLog_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `Store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PickupRequest` ADD CONSTRAINT `PickupRequest_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PickupRequest` ADD CONSTRAINT `PickupRequest_pickupPointId_fkey` FOREIGN KEY (`pickupPointId`) REFERENCES `PickupPoint`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Declaration` ADD CONSTRAINT `Declaration_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Packslip` ADD CONSTRAINT `Packslip_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderFinancial` ADD CONSTRAINT `OrderFinancial_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Expense` ADD CONSTRAINT `Expense_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `ExpenseCategory`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WooCustomer` ADD CONSTRAINT `WooCustomer_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `Store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WooCoupon` ADD CONSTRAINT `WooCoupon_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `Store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WooShippingMethod` ADD CONSTRAINT `WooShippingMethod_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `Store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WooProductAttribute` ADD CONSTRAINT `WooProductAttribute_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `Store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WooMedia` ADD CONSTRAINT `WooMedia_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `Store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
