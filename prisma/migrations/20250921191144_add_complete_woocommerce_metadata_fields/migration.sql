-- AlterTable
ALTER TABLE `Order` ADD COLUMN `billingCpf` VARCHAR(191) NULL,
    ADD COLUMN `deliveryDate` DATETIME(3) NULL,
    ADD COLUMN `diasAtraso` INTEGER NULL,
    ADD COLUMN `pickupDate` DATETIME(3) NULL,
    ADD COLUMN `redirecionamentoId` VARCHAR(191) NULL,
    ADD COLUMN `shippingCpf` VARCHAR(191) NULL,
    ADD COLUMN `suite` VARCHAR(191) NULL,
    ADD COLUMN `suiteId` INTEGER NULL,
    ADD COLUMN `taxPaymentMethod` VARCHAR(191) NULL,
    ADD COLUMN `totalWeight` DECIMAL(8, 3) NULL,
    ADD COLUMN `trackingCode` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `OrderItem` ADD COLUMN `descricaoCompleta` TEXT NULL,
    ADD COLUMN `fornecedor` VARCHAR(191) NULL,
    ADD COLUMN `fornecedorId` INTEGER NULL,
    ADD COLUMN `foto` VARCHAR(191) NULL,
    ADD COLUMN `recebimento` DATETIME(3) NULL,
    ADD COLUMN `statusItem` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `WooCustomer` ADD COLUMN `cpf` VARCHAR(191) NULL,
    ADD COLUMN `numeroSuite` VARCHAR(191) NULL,
    ADD COLUMN `registrationData` JSON NULL,
    ADD COLUMN `subscriptionIds` JSON NULL,
    ADD COLUMN `suite` VARCHAR(191) NULL,
    ADD COLUMN `suiteId` INTEGER NULL;

-- CreateTable
CREATE TABLE `Suite` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `numero` VARCHAR(191) NOT NULL,
    `cliente` VARCHAR(191) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'ativa',
    `storeId` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Suite_numero_key`(`numero`),
    INDEX `Suite_numero_idx`(`numero`),
    INDEX `Suite_storeId_idx`(`storeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProductSupplier` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `contact` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `address` JSON NULL,
    `storeId` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProductSupplier_name_idx`(`name`),
    INDEX `ProductSupplier_storeId_idx`(`storeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Order_suite_idx` ON `Order`(`suite`);

-- CreateIndex
CREATE INDEX `Order_trackingCode_idx` ON `Order`(`trackingCode`);

-- CreateIndex
CREATE INDEX `OrderItem_fornecedorId_idx` ON `OrderItem`(`fornecedorId`);

-- CreateIndex
CREATE INDEX `WooCustomer_cpf_idx` ON `WooCustomer`(`cpf`);

-- CreateIndex
CREATE INDEX `WooCustomer_suite_idx` ON `WooCustomer`(`suite`);

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_suiteId_fkey` FOREIGN KEY (`suiteId`) REFERENCES `Suite`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_fornecedorId_fkey` FOREIGN KEY (`fornecedorId`) REFERENCES `ProductSupplier`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Suite` ADD CONSTRAINT `Suite_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `Store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProductSupplier` ADD CONSTRAINT `ProductSupplier_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `Store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WooCustomer` ADD CONSTRAINT `WooCustomer_suiteId_fkey` FOREIGN KEY (`suiteId`) REFERENCES `Suite`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
