"use client";

import dynamic from "next/dynamic";

const Simulation = dynamic(
  () =>
    import("@/_pages/warehouse-simulation/warehouse-simulation").then(
      (module) => module.WarehouseSimulation,
    ),
  { ssr: false, loading: () => <p role="status">Загрузка карты…</p> },
);

export default function Page() {
  return (
    <div className="md:-m-4">
      <Simulation />
    </div>
  );
}
