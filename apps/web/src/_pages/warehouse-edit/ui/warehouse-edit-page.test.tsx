import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { Cell, WarehouseMap } from "@warehouse/warehouse-renderer";
import { beforeEach, expect, it, vi } from "vitest";
import Page from "@/app/(cabinet)/warehouses/demo/edit/page";

const api = vi.hoisted(() => ({
  demoUuid: "8a19ec85-320c-43e5-b821-c04f793c6e66",
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../api/local-warehouse-api", () => ({
  createLocalWarehouseApi: () => api,
}));

const source = { x: 0, y: 1 };
const target = { x: 5, y: 5 };
const other = { x: 8, y: 2 };
const initial = {
  mapId: "demo",
  mapVersion: 1,
  gridWidth: 20,
  gridHeight: 20,
  robots: [{ ...source, id: "robot-1" }],
  stations: [],
  obstacles: [],
};

type CanvasProps = {
  map?: WarehouseMap;
  selection?: Cell[];
  onSelect?: (cells: Cell[]) => void;
};
function Canvas({ map, selection, onSelect }: CanvasProps) {
  return (
    <section aria-label="Тестовый холст" tabIndex={0}>
      <output data-testid="map">{JSON.stringify(map)}</output>
      <output data-testid="selection">{JSON.stringify(selection)}</output>
      <button>Ось</button>
      {[source, target, other].map((cell) => (
        <button key={cell.x} onClick={() => onSelect?.([cell])}>
          {cell.x},{cell.y}
        </button>
      ))}
    </section>
  );
}
vi.mock("@warehouse/warehouse-renderer", () => ({ WarehouseCanvas: Canvas }));

function response(map: WarehouseMap) {
  return {
    status: 200,
    warehouse: { uuid: api.demoUuid, name: "Тестовый склад", map },
  };
}
beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockResolvedValue(response(structuredClone(initial)));
  api.patch.mockImplementation(async (_uuid, body) => response(body.map));
});
async function open() {
  render(<Page />);
  await screen.findByRole("region", { name: "Тестовый холст" });
}
function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}
function cell({ x, y }: Cell) {
  click(`${x},${y}`);
}
function map(): WarehouseMap {
  return JSON.parse(screen.getByTestId("map").textContent!);
}
function selection() {
  return JSON.parse(screen.getByTestId("selection").textContent!);
}
function background() {
  fireEvent.click(screen.getByRole("heading", { name: "Тестовый склад" }));
}

it("opens the demo through GET with navigation, tools and legend", async () => {
  await open();
  expect(api.get).toHaveBeenCalledWith(api.demoUuid);
  expect(api.post).not.toHaveBeenCalled();
  expect(screen.getByText("Владелец")).toBeVisible();
  expect(screen.getByRole("link", { name: "Мои склады" })).toHaveAttribute(
    "href",
    "/warehouses",
  );
  for (const name of [
    "Указатель",
    "Переместить",
    "Удалить",
    "Отменить",
    "Робот",
    "Станция",
    "Препятствие",
  ])
    expect(screen.getByRole("button", { name })).toBeVisible();
  for (const name of ["Робот", "Станция", "Препятствие"])
    expect(screen.getAllByText(name).length).toBeGreaterThan(1);
  expect(screen.queryByRole("button", { name: /сохранить/i })).toBeNull();
  expect(map()).toMatchObject(initial);
});

it("shows loading and then a read error without writing", async () => {
  const read = Promise.withResolvers<never>();
  api.get.mockReturnValue(read.promise);
  render(<Page />);
  expect(screen.getByText("Загрузка карты")).toBeVisible();
  await act(async () => read.reject(new Error("GET")));
  const mapRegion = screen.getByRole("region", { name: "Карта склада" });
  const error = screen.getByRole("alert");
  expect(mapRegion).toBeVisible();
  expect(error).toHaveTextContent("Не удалось загрузить карту");
  expect(error).toHaveClass("text-destructive");
  expect(mapRegion.nextElementSibling).toBe(error);
  cell(target);
  expect(api.patch).not.toHaveBeenCalled();
});

it("marks exactly one tool active when switching tools or cancelling", async () => {
  await open();
  function expectActive(name: string) {
    expect(screen.getAllByRole("button", { pressed: true })).toEqual([
      screen.getByRole("button", { name }),
    ]);
  }
  expectActive("Указатель");
  click("Станция");
  expectActive("Станция");
  click("Отменить");
  expectActive("Указатель");
});

it("pointer selects one cell and Delete leaves the selected robot intact", async () => {
  await open();
  cell(source);
  expect(selection()).toEqual([source]);
  const canvas = screen.getByRole("region", { name: "Тестовый холст" });
  canvas.focus();
  fireEvent.keyDown(canvas, { key: "Delete" });
  cell(other);
  expect(selection()).toEqual([other]);
  background();
  expect(selection()).toEqual([]);
  expect(map()).toMatchObject(initial);
  expect(api.patch).not.toHaveBeenCalled();
});

it.each([
  ["Станция", "stations"],
  ["Робот", "robots"],
  ["Препятствие", "obstacles"],
] as const)(
  "%s supports repeated placement, two-click move and repeated deletion",
  async (tool, group) => {
    await open();
    click(tool);
    const empty = { x: 0, y: 1 };
    // Free this fixture cell first so all three tools exercise the same sequence.
    click("Удалить");
    cell(empty);
    await waitFor(() => expect(map().robots).toEqual([]));
    click(tool);
    cell(target);
    await waitFor(() => expect(map()[group]).toHaveLength(1));
    cell(other);
    await waitFor(() => expect(map()[group]).toHaveLength(2));
    const placed = map()[group][0];
    click("Переместить");
    cell(target);
    click("Ось");
    cell(target);
    cell(other);
    expect(screen.getByText("Клетка занята")).toBeVisible();
    expect(api.patch).toHaveBeenCalledTimes(3);
    cell(empty);
    await waitFor(() =>
      expect(map()[group]).toContainEqual({ ...placed, ...empty }),
    );
    expect(selection()).toEqual([empty]);
    click("Удалить");
    cell(other);
    await waitFor(() => expect(map()[group]).toHaveLength(1));
    cell(other);
    expect(screen.getByText("На клетке нет объекта")).toBeVisible();
    cell(empty);
    await waitFor(() => expect(map()[group]).toEqual([]));
    expect(api.patch).toHaveBeenCalledTimes(6);
    expect(api.post).not.toHaveBeenCalled();
  },
);

it.each(["фон", "Станция", "Отменить"])(
  "respects deselection during PATCH via %s",
  async (action) => {
    const saving = Promise.withResolvers<ReturnType<typeof response>>();
    api.patch.mockReturnValue(saving.promise);
    await open();
    click("Переместить");
    cell(source);
    cell(target);
    expect(screen.getByText("Сохранение…")).toBeVisible();
    expect(map()).toMatchObject(initial);
    expect(api.patch).toHaveBeenCalledWith(api.demoUuid, {
      map: {
        ...initial,
        robots: [{ ...target, id: "robot-1" }],
      },
    });
    cell(other);
    if (action === "фон") background();
    else click(action);
    expect(selection()).toEqual([]);
    const accepted = {
      ...initial,
      robots: [{ ...target, id: "robot-1" }],
      obstacles: [source],
    };
    await act(async () => saving.resolve(response(accepted)));
    expect(map()).toMatchObject(accepted);
    expect(selection()).toEqual([]);
    expect(screen.queryByText("Сохранение…")).toBeNull();
    expect(api.patch).toHaveBeenCalledTimes(1);
  },
);

it("keeps the confirmed map after failure and replaces or clears one error per action", async () => {
  await open();
  click("Робот");
  api.patch.mockRejectedValueOnce(new Error("PATCH"));
  cell(target);
  expect(await screen.findByText("Не удалось сохранить карту")).toBeVisible();
  expect(map()).toMatchObject(initial);
  cell(source);
  expect(screen.queryByText("Не удалось сохранить карту")).toBeNull();
  background();
  click("Ось");
  expect(screen.getByText("Клетка занята")).toBeVisible();
  click("Переместить");
  expect(screen.queryByText("Клетка занята")).toBeNull();
  cell(target);
  expect(screen.getByText("Сначала выберите объект")).toBeVisible();
  cell(source);
  expect(screen.queryByText("Сначала выберите объект")).toBeNull();
  background();
  cell(target);
  expect(screen.getByText("Сначала выберите объект")).toBeVisible();
  expect(api.patch).toHaveBeenCalledTimes(1);
});

it("reports one-based coordinates and clears object details on empty selection", async () => {
  await open();
  cell(source);
  const details = screen.getByRole("region", { name: /сведения/i });
  expect(details).toHaveTextContent("Робот");
  expect(details).toHaveTextContent(/столбец\s*:?\s*1\b/i);
  expect(details).toHaveTextContent(/строка\s*:?\s*2\b/i);
  cell(other);
  expect(details).not.toHaveTextContent("Робот");
  expect(details).toHaveTextContent(/столбец\s*:?\s*9\b/i);
  expect(details).toHaveTextContent(/строка\s*:?\s*3\b/i);
  expect(api.patch).not.toHaveBeenCalled();
});

it("cancel preserves applied edits and requires a fresh move source", async () => {
  await open();
  click("Станция");
  cell(other);
  await waitFor(() => expect(map().stations).toHaveLength(1));
  click("Переместить");
  cell(source);
  click("Отменить");
  expect(selection()).toEqual([]);
  cell(target);
  expect(selection()).toEqual([target]);
  click("Переместить");
  cell(target);
  expect(screen.getByText("Сначала выберите объект")).toBeVisible();
  expect(map().stations).toHaveLength(1);
  expect(map().robots).toEqual(initial.robots);
  expect(api.patch).toHaveBeenCalledTimes(1);
});

it("switches directly from a pending move source to deletion", async () => {
  await open();
  click("Переместить");
  cell(source);
  click("Удалить");
  expect(selection()).toEqual([]);
  expect(api.patch).not.toHaveBeenCalled();
  cell(source);
  await waitFor(() => expect(map().robots).toEqual([]));
  expect(api.patch).toHaveBeenCalledTimes(1);
});
