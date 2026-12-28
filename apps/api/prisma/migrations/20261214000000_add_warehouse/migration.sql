-- CreateTable
CREATE TABLE "Warehouse" (
    "uuid" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "map" JSON NOT NULL DEFAULT '{}',
    "ownerUuid" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Warehouse_name_length" CHECK (char_length("name") BETWEEN 1 AND 100),
    CONSTRAINT "Warehouse_pkey" PRIMARY KEY ("uuid")
);

-- CreateIndex
CREATE INDEX "Warehouse_ownerUuid_createdAt_uuid_idx" ON "Warehouse"("ownerUuid", "createdAt" DESC, "uuid" DESC);

-- AddForeignKey
ALTER TABLE "Warehouse" ADD CONSTRAINT "Warehouse_ownerUuid_fkey" FOREIGN KEY ("ownerUuid") REFERENCES "User"("uuid") ON DELETE RESTRICT ON UPDATE CASCADE;
