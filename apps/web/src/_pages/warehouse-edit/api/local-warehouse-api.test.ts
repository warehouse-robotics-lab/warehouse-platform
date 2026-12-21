import { expect, it } from "vitest";

// Each editor mount owns one instance of the local endpoints.
async function openDraft() {
  const modulePath = "./local-warehouse-api";
  const { createLocalWarehouseApi } = await import(modulePath);
  return createLocalWarehouseApi();
}

it("POST → GET → PATCH → GET addresses the created warehouse by UUID", async () => {
  const api = await openDraft();
  const created = await api.post({ name: "Тестовый склад" });
  expect(created.status).toBe(201);
  const warehouse = created.warehouse;
  expect(warehouse).toMatchObject({ name: "Тестовый склад", map: {} });
  expect(warehouse.uuid).toMatch(/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i);
  expect(await api.get(warehouse.uuid)).toEqual({ status: 200, warehouse });

  for (const map of [{ obstacles: [{ x: 2, y: 1 }] }, { robots: [] }, null]) {
    const saved = await api.patch(warehouse.uuid, { map });
    expect(saved.status).toBe(200);
    expect(saved.warehouse).toMatchObject({
      uuid: warehouse.uuid,
      name: warehouse.name,
      createdAt: warehouse.createdAt,
    });
    expect(saved.warehouse.map).toEqual(map);
    expect(await api.get(warehouse.uuid)).toEqual(saved);
  }
});

it("isolates tabs and restores the original map on reopening", async () => {
  const first = await openDraft();
  const second = await openDraft();
  const initial = await second.get(second.demoUuid);
  expect(initial.warehouse.map).toMatchObject({
    gridWidth: 20,
    gridHeight: 20,
  });
  await first.patch(first.demoUuid, { map: {} });
  expect((await first.get(first.demoUuid)).warehouse.map).toEqual({});
  expect(await second.get(second.demoUuid)).toEqual(initial);
  const reopened = await openDraft();
  expect((await reopened.get(reopened.demoUuid)).warehouse.map).toEqual(
    initial.warehouse.map,
  );
});

it("rejects empty updates and unknown warehouses", async () => {
  const api = await openDraft();
  const { warehouse } = await api.post({ name: "Склад", map: null });
  expect(warehouse.map).toBeNull();
  expect((await api.patch(warehouse.uuid, {})).status).toBe(400);
  const missing = crypto.randomUUID();
  expect((await api.get(missing)).status).toBe(404);
  expect((await api.patch(missing, { map: {} })).status).toBe(404);
});
