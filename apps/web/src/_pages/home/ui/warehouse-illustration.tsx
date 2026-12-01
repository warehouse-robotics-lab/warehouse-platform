export function WarehouseIllustration() {
  return (
    <figure className="mt-6 w-full lg:relative lg:mt-0">
      <div
        aria-hidden="true"
        className="relative aspect-[3/2] rounded-xl border border-border bg-card lg:aspect-auto lg:h-[960px]"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <div className="absolute top-[28%] right-[20%] bottom-[28%] left-[20%] rounded-tr-lg border-t-2 border-r-2 border-dashed border-primary lg:bottom-0 lg:left-[72%]" />
        <div className="absolute top-[28%] right-[20%] bottom-[45%] left-[72%] hidden rounded-tr-lg border-t-2 border-r-2 border-primary lg:block" />
        <span className="absolute top-[46%] right-[20%] inline-flex translate-x-1/2 items-center gap-1.5 rounded-md bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground lg:top-[55%]">
          <span className="size-2 rounded-sm bg-amber-300" />
          R-01
        </span>
        <span className="absolute top-[20%] left-[8%] rounded-md border border-border bg-card px-2 py-1 text-xs font-medium lg:top-[28%] lg:left-[72%] lg:-translate-y-1/2">
          Приёмка
        </span>
        <div className="absolute bottom-[16%] left-[12%] grid grid-cols-2 gap-1">
          <span className="size-4 rounded-sm bg-muted-foreground/30" />
          <span className="size-4 rounded-sm bg-muted-foreground/30" />
          <span className="size-4 rounded-sm bg-muted-foreground/30" />
          <span className="size-4 rounded-sm bg-muted-foreground/30" />
        </div>
        <div className="absolute top-[13%] left-[70%] hidden grid-cols-2 gap-1 lg:grid">
          <span className="size-6 rounded-sm bg-muted-foreground/30" />
          <span className="size-6 rounded-sm bg-muted-foreground/30" />
          <span className="size-6 rounded-sm bg-muted-foreground/30" />
          <span className="size-6 rounded-sm bg-muted-foreground/30" />
        </div>
        <span className="absolute right-[8%] bottom-[20%] rounded-md border border-border bg-card px-2 py-1 text-xs font-medium lg:hidden">
          Отгрузка
        </span>
        <span className="absolute top-[61%] left-[84%] hidden rounded-md border border-border bg-card px-2 py-1 text-xs font-medium lg:block">
          Хранение
        </span>
        <span className="absolute top-[46%] left-[85%] hidden rounded-md border border-border bg-card px-2 py-1 text-xs font-medium whitespace-nowrap lg:block">
          R-02 · свободен
        </span>
      </div>
      <div className="mt-3 rounded-xl border border-border bg-card p-3 lg:absolute lg:top-[46%] lg:right-[24%] lg:mt-0">
        <p className="text-sm font-semibold">R‑01 · выполняет задание</p>
        <p className="mt-1 text-sm text-muted-foreground">Приёмка → Отгрузка</p>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground lg:absolute lg:right-[22%] lg:bottom-14 lg:mt-0">
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2.5 rounded-sm border border-border bg-card"
          />
          Станция
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2.5 rounded-sm bg-muted-foreground/30"
          />
          Препятствие
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-primary" />
          Робот
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2.5 rounded-sm bg-amber-300"
          />
          Груз
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="w-4 border-t-2 border-dashed border-primary"
          />
          Маршрут
        </li>
      </ul>
      <figcaption className="mt-2 text-sm text-muted-foreground lg:absolute lg:right-[22%] lg:bottom-7 lg:mt-0">
        Схема склада — иллюстрация.
      </figcaption>
    </figure>
  );
}
