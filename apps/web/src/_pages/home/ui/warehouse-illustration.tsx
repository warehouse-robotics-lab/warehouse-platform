import { Bot, Package, PackageCheck, PackageOpen } from "lucide-react";

export function WarehouseIllustration() {
  return (
    <figure className="mt-[18px] w-full lg:relative lg:mt-0">
      <div
        aria-hidden="true"
        className="relative aspect-[3/2] rounded-[12px] border border-border bg-background max-[390px]:bg-size-[32px_32px] min-[390px]:max-lg:aspect-[10/7] min-[390px]:max-lg:bg-size-[10%_14.285714%] lg:[container-type:inline-size] lg:aspect-auto lg:h-[960px] lg:rounded-none lg:border-0 lg:bg-none!"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
        }}
      >
        <svg
          viewBox="0 0 350 245"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 hidden h-full w-full text-primary min-[390px]:max-lg:block"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <g
            fill="var(--landing-obstacle-fill, #DDE4EC)"
            stroke="var(--landing-obstacle-stroke, #C5CFDB)"
          >
            {[
              [212, 2],
              [247, 2],
              [212, 37],
              [247, 37],
              [2, 107],
              [37, 107],
              [2, 142],
              [37, 142],
              [37, 177],
              [72, 177],
              [317, 107],
              [317, 142],
            ].map(([x, y]) => (
              <rect
                key={`${x}:${y}`}
                x={x}
                y={y}
                width={32}
                height={32}
                rx={4}
              />
            ))}
          </g>
          <path d="M46 60H130" stroke="var(--landing-route-line, #93C5FD)" />
          <path
            d="M130 60v90h145v55"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <svg
          viewBox="0 0 288 192"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full text-primary min-[390px]:hidden"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <g
            fill="var(--landing-obstacle-fill, #DDE4EC)"
            stroke="var(--landing-obstacle-stroke, #C5CFDB)"
          >
            {[
              [162, 2],
              [194, 2],
              [226, 2],
              [162, 34],
              [66, 130],
              [98, 130],
            ].map(([x, y]) => (
              <rect
                key={`${x}:${y}`}
                x={x}
                y={y}
                width={28}
                height={28}
                rx={4}
              />
            ))}
          </g>
          <path d="M52 47h68" stroke="var(--landing-route-line, #93C5FD)" />
          <path
            d="M120 47v73h110v23"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <svg
          viewBox="0 0 1440 960"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 hidden h-full w-full text-primary lg:block"
          style={{
            backgroundImage:
              "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
            backgroundSize: "calc(100cqw / 30) calc(100cqw / 30)",
          }}
          fill="none"
        >
          <g
            fill="var(--landing-obstacle-fill, #DDE4EC)"
            stroke="var(--landing-obstacle-stroke, #C5CFDB)"
          >
            {[
              { columns: [23, 24], rows: [3, 4, 5, 6] },
              { columns: [28, 29], rows: [4, 5, 6] },
              { columns: [23, 24, 25, 26], rows: [14, 15] },
              { columns: [16, 17], rows: [10, 11, 12, 13] },
              { columns: [5, 6, 7, 8], rows: [15, 16] },
              { columns: [12, 13], rows: [15] },
              { columns: [12, 13, 14], rows: [19] },
              { columns: [17, 18], rows: [18, 19] },
            ].map(({ columns, rows }) =>
              columns.map((column) =>
                rows.map((row) => (
                  <rect
                    key={`${column}:${row}`}
                    x={column * 48 + 3}
                    y={row * 48 + 3}
                    width={42}
                    height={42}
                    rx={6}
                    style={{
                      height: "calc(100cqw * 42 / 1440)",
                      transform: `translateY(calc(round(nearest, ${rows[0] * 48}px, 100cqw / 30) + ${row - rows[0]} * 100cqw / 30 + 100cqw / 480 - ${row * 48 + 3}px))`,
                    }}
                  />
                )),
              ),
            )}
          </g>
          <path
            d="M1272 120V408H984V552"
            stroke="var(--landing-route-line, #93C5FD)"
            strokeWidth="4"
            className="in-data-[route-mode=animated]:hidden"
          />
          <path
            d="M1272 120V408H984V552"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray="10 9"
            strokeLinecap="round"
            className="hidden in-data-[route-mode=animated]:block"
          />
          <path
            d="M984 552V840H120V960"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray="10 9"
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute top-[24.49%] left-[37.14%] grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[10px] border-2 border-[color:var(--landing-object-outline,#FFFFFF)] bg-primary text-white shadow-sm max-[389px]:left-[41.67%] lg:hidden">
          <Bot aria-hidden="true" className="size-[18px]" />
          <span
            aria-hidden="true"
            className="absolute -top-2 -right-0.5 size-4 rounded-[4px] border-2 border-[color:var(--landing-object-outline,#FFFFFF)] bg-[#F59E0B]"
          />
        </span>

        <span className="absolute top-[57.5%] left-[68.3333%] hidden size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-xl border-2 border-[color:var(--landing-object-outline,#FFFFFF)] bg-primary text-primary-foreground shadow-sm lg:in-data-[route-mode=static]:grid">
          <Bot aria-hidden="true" className="size-[22px]" />
          <span
            aria-hidden="true"
            className="absolute -top-[7px] -right-[3px] size-[18px] rounded-[5px] border-2 border-[color:var(--landing-object-outline,#FFFFFF)] bg-[#F59E0B]"
          />
        </span>
        <span className="absolute top-[2%] left-[5.71%] rounded-md border border-[color:var(--landing-map-label-border,var(--border))] bg-card px-[7px] py-1 text-[11px] font-semibold whitespace-nowrap lg:hidden">
          Приёмка{" "}
          <span className="font-normal text-muted-foreground">станция</span>
        </span>

        <span className="absolute top-[24.49%] left-[13.14%] grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-lg bg-[color:var(--landing-station-fill,#0F172A)] text-[color:var(--landing-station-icon,#FFFFFF)] lg:hidden">
          <PackageOpen aria-hidden="true" className="size-5" />
        </span>

        <span className="absolute top-[12.5%] left-[88.3333%] hidden -translate-x-[22px] -translate-y-1/2 items-center gap-2 lg:flex">
          <span className="grid size-11 shrink-0 place-items-center rounded-[9px] bg-[color:var(--landing-station-fill,#0F172A)] text-[color:var(--landing-station-icon,#FFFFFF)]">
            <PackageOpen aria-hidden="true" className="size-5" />
          </span>
          <span className="rounded-md border border-[color:var(--landing-map-label-border,var(--border))] bg-card px-2 py-1 text-xs font-medium whitespace-nowrap max-[1340px]:absolute max-[1340px]:right-full max-[1340px]:mr-2">
            Приёмка{" "}
            <span className="font-normal text-muted-foreground">станция</span>
          </span>
        </span>
        <span className="absolute top-[83.67%] right-[calc(21.43%-20px)] flex -translate-y-1/2 items-center gap-2 max-[389px]:top-[74.48%] max-[389px]:right-[calc(20.14%-20px)] lg:hidden">
          <span className="rounded-md border border-[color:var(--landing-map-label-border,var(--border))] bg-card px-[7px] py-1 text-[11px] font-semibold whitespace-nowrap max-[360px]:absolute max-[360px]:top-full max-[360px]:right-0">
            Отгрузка{" "}
            <span className="font-normal text-muted-foreground">станция</span>
          </span>
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[color:var(--landing-station-fill,#0F172A)] text-[color:var(--landing-station-icon,#FFFFFF)]">
            <PackageCheck aria-hidden="true" className="size-5" />
          </span>
        </span>
        <span className="absolute top-[62.5%] right-[3.4722%] hidden -translate-y-1/2 items-center gap-2 lg:flex">
          <span className="rounded-md border border-[color:var(--landing-map-label-border,var(--border))] bg-card px-2 py-1 text-xs font-semibold whitespace-nowrap">
            Хранение{" "}
            <span className="font-normal text-muted-foreground">станция</span>
          </span>
          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-[color:var(--landing-station-fill,#0F172A)] text-[color:var(--landing-station-icon,#FFFFFF)]">
            <Package aria-hidden="true" className="size-[22px]" />
          </span>
        </span>
        <span className="absolute top-[47.5%] right-[3.6111%] hidden -translate-y-1/2 items-center gap-2 lg:flex">
          <span className="flex items-center gap-1.5 rounded-md border border-[color:var(--landing-map-label-border,var(--border))] bg-card px-2 py-[5px] text-xs whitespace-nowrap">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full bg-[#94A3B8]"
            />
            <span className="font-semibold">R-02</span>
            <span className="text-muted-foreground">свободен</span>
          </span>
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border-[1.5px] border-[color:var(--landing-idle-robot-border,var(--input))] bg-card text-muted-foreground shadow-sm">
            <Bot aria-hidden="true" className="size-[22px]" />
          </span>
        </span>
      </div>
      <div className="mt-2.5 rounded-xl border border-[color:var(--landing-map-label-border,var(--border))] bg-card p-3 lg:absolute lg:top-[51%] lg:left-[71%] lg:mt-0">
        <p className="text-[11px] font-medium text-muted-foreground in-data-[route-mode=animated]:hidden lg:text-xs lg:font-normal">
          <span
            aria-hidden="true"
            className="mr-1.5 inline-block size-[7px] rounded-full bg-[#2563EB] align-middle lg:size-2"
          />
          R-01 · выполняет задание
        </p>
        <p className="mt-1 flex items-center gap-2 text-[15px] font-bold text-foreground lg:text-sm lg:font-semibold">
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-[2px] bg-[#F59E0B] lg:size-3 lg:rounded-[3px]"
          />
          <span>Приёмка</span>
          <span className="text-muted-foreground">→</span>
          <span>Отгрузка</span>
        </p>
        <p className="mt-1 text-[11px] leading-[1.45] text-muted-foreground lg:text-xs">
          «Отгрузка» ждёт в конце страницы
        </p>
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-3 gap-y-[5px] rounded-lg border border-[color:var(--landing-map-label-border,var(--border))] bg-card px-2.5 py-[7px] text-[11px] text-muted-foreground max-lg:max-w-[240px] min-[1120px]:flex-nowrap lg:absolute lg:right-[3.33%] lg:bottom-[62px] lg:left-[68.33%] lg:mt-0 lg:justify-between lg:gap-x-1 lg:gap-y-1 lg:px-2 lg:py-1 lg:text-[clamp(10px,0.8333vw,12px)]">
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-[2px] bg-foreground"
          />
          станция
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-[2px] border border-[color:var(--landing-obstacle-stroke,#C5CFDB)] bg-[color:var(--landing-obstacle-fill,#DDE4EC)]"
          />
          препятствие
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-[3px] bg-primary"
          />
          робот
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-[2px] bg-[#F59E0B]"
          />
          груз
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-[3px] w-3.5 shrink-0 rounded-[2px] bg-primary"
          />
          маршрут
        </li>
      </ul>
      <figcaption className="mt-2.5 text-[11px] leading-[1.45] text-muted-foreground lg:absolute lg:right-[3.33%] lg:bottom-7 lg:left-[68.33%] lg:mt-0 lg:text-right lg:text-[clamp(10px,0.8333vw,12px)] lg:leading-4">
        Схемы на странице — иллюстрации, а не снимки экрана
      </figcaption>
    </figure>
  );
}
