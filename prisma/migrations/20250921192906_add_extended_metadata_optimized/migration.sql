/*
  Warnings:

  - You are about to drop the column `metadata` on the `Order` table. All the data in the column will be lost.
  - You are about to alter the column `totalWeight` on the `Order` table. The data in that column could be lost. The data in that column will be cast from `Decimal(8,3)` to `Double`.

*/
-- AlterTable
ALTER TABLE `Order` DROP COLUMN `metadata`,
    ADD COLUMN `extendedMetadata` JSON NULL,
    MODIFY `totalWeight` DOUBLE NULL;
