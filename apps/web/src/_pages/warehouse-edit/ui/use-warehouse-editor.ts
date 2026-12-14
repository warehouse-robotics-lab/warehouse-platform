import { useCallback, useEffect, useRef, useState } from "react";
import type { Cell, WarehouseMap } from "@warehouse/warehouse-renderer";
import { createLocalWarehouseApi } from "../api/local-warehouse-api";

export const objectLabels = {
  obstacles: "Препятствие",
  stations: "Станция",
  robots: "Робот",
} as const;
type Group = keyof typeof objectLabels;
export type Tool = Group | "pointer" | "move" | "delete";
type Draft = {
  name: string;
  map: WarehouseMap & { mapId: string; mapVersion: number };
};

function sameCell(a: Cell, b: Cell) {
  return a.x === b.x && a.y === b.y;
}
export function objectAt(map: WarehouseMap, cell: Cell) {
  return (["obstacles", "stations", "robots"] as const).find((group) =>
    map[group].some((item) => sameCell(item, cell)),
  );
}

export function useWarehouseEditor() {
  const [api] = useState(createLocalWarehouseApi);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [tool, setTool] = useState<Tool>("pointer");
  const [selected, setSelected] = useState<Cell | null>(null);
  const [source, setSource] = useState<Cell | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const writing = useRef(false);
  const selectionVersion = useRef(0);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await api.get(api.demoUuid);
        if (result.status !== 200) throw new Error();
        if (active)
          setDraft({
            name: result.warehouse.name,
            map: result.warehouse.map as Draft["map"],
          });
      } catch {
        if (active) setError("Не удалось загрузить карту");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [api]);

  const clearSelection = useCallback(() => {
    selectionVersion.current++;
    setSelected(null);
    setSource(null);
  }, []);

  function choose(next: Tool) {
    clearSelection();
    setError("");
    setTool(next);
  }

  async function select([cell]: Cell[]) {
    if (!draft || !cell || writing.current) return;
    setError("");
    const { map } = draft;
    const group = objectAt(map, cell);
    if (tool === "pointer") {
      setSelected(cell);
      return;
    }
    let next: Draft["map"];
    if (tool === "move") {
      if (!source) {
        if (!group) {
          setError("Сначала выберите объект");
          return;
        }
        setSelected(cell);
        setSource(cell);
        return;
      }
      if (sameCell(source, cell)) return;
      if (group) {
        setError("Клетка занята");
        return;
      }
      const moving = objectAt(map, source);
      if (!moving) return;
      next = {
        ...map,
        [moving]: map[moving].map((item) =>
          sameCell(item, source) ? { ...item, ...cell } : item,
        ),
      };
    } else if (tool === "delete") {
      if (!group) {
        setError("На клетке нет объекта");
        return;
      }
      next = {
        ...map,
        [group]: map[group].filter((item) => !sameCell(item, cell)),
      };
    } else {
      if (group) {
        setError("Клетка занята");
        return;
      }
      const item =
        tool === "obstacles" ? cell : { ...cell, id: crypto.randomUUID() };
      next = { ...map, [tool]: [...map[tool], item] };
    }
    writing.current = true;
    setSaving(true);
    const version = selectionVersion.current;
    try {
      const result = await api.patch(api.demoUuid, { map: next });
      if (result.status !== 200) throw new Error();
      setDraft({
        name: result.warehouse.name,
        map: result.warehouse.map as Draft["map"],
      });
      if (version === selectionVersion.current) {
        setSelected(tool === "delete" ? null : cell);
        setSource(null);
      }
    } catch {
      setError("Не удалось сохранить карту");
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }
  return {
    draft,
    tool,
    selected,
    source,
    error,
    saving,
    choose,
    select,
    clearSelection,
  };
}
