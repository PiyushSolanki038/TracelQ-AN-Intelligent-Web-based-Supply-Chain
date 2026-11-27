-- AlterTable
ALTER TABLE "Shipment" ADD COLUMN     "discrepancyNote" TEXT;

-- AlterTable
ALTER TABLE "ShipmentItem" ADD COLUMN     "receivedQuantity" INTEGER;
