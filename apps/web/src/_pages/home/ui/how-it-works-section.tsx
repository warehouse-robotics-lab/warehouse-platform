import { HowItWorksMap } from "./how-it-works-map";

export function HowItWorksSection() {
  return (
    <section
      id="how"
      data-route-segment="how"
      aria-labelledby="how-title"
      className="relative border-t border-border bg-card px-5 py-14 lg:py-[120px] lg:pr-[5%] lg:pl-[calc(8.333333%_+_72px)]"
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -top-px left-[8.333333%] hidden h-full w-[3px] -translate-x-1/2 text-primary lg:block"
      >
        <line
          x1="1.5"
          x2="1.5"
          y1="0"
          y2="100%"
          stroke="currentColor"
          strokeWidth="3"
          strokeDasharray="10 9"
          strokeLinecap="round"
        />
      </svg>
      <div className="mb-8 flex flex-col gap-2.5 lg:mb-[88px] lg:gap-5">
        <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
          Как это работает
        </p>
        <h2
          id="how-title"
          className="text-[28px] leading-[1.1] font-bold lg:text-[56px]"
        >
          От пустой сетки <br className="hidden lg:block" />
          до доставки — три шага
        </h2>
        <p className="max-w-[640px] text-sm leading-relaxed text-muted-foreground lg:text-base">
          Редактор карты и диспетчерская ещё проектируются — шаги ниже
          показывают, каким задуман основной сценарий.
        </p>
      </div>
      <ol role="list" className="flex list-none flex-col gap-8 lg:gap-[72px]">
        <li className="relative grid gap-8 lg:grid-cols-[minmax(0,9fr)_minmax(0,14fr)] lg:items-center lg:gap-[6.12%]">
          <div>
            <p className="flex items-center gap-2.5 text-xs font-semibold tracking-wide text-muted-foreground">
              <span
                aria-hidden="true"
                className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-full border border-primary bg-card text-[var(--landing-accent-text,var(--primary))] lg:absolute lg:top-1/2 lg:-left-24 lg:z-[15] lg:size-12 lg:-translate-y-1/2 lg:text-[18px] lg:font-bold"
              >
                1
              </span>
              Редактор карты
            </p>
            <h3 className="mt-3 text-[22px] leading-tight font-bold lg:text-[32px]">
              Соберите карту
            </h3>
            <p className="mt-3 max-w-[432px] text-[15px] leading-[1.6] text-muted-foreground lg:text-[17px]">
              Сетка — это пол склада. Расставьте на ней станции и препятствия.
              На одной клетке помещается только один объект.
            </p>
          </div>
          <HowItWorksMap />
        </li>
        <li className="relative grid gap-8 lg:grid-cols-[minmax(0,9fr)_minmax(0,14fr)] lg:items-center lg:gap-[6.12%]">
          <div>
            <p className="flex items-center gap-2.5 text-xs font-semibold tracking-wide text-muted-foreground">
              <span
                aria-hidden="true"
                className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-full border border-primary bg-card text-[var(--landing-accent-text,var(--primary))] lg:absolute lg:top-1/2 lg:-left-24 lg:z-[15] lg:size-12 lg:-translate-y-1/2 lg:text-[18px] lg:font-bold"
              >
                2
              </span>
              Роботы и задания
            </p>
            <h3 className="mt-3 text-[22px] leading-tight font-bold lg:text-[32px]">
              Добавьте робота и задание
            </h3>
            <p className="mt-3 max-w-[432px] text-[15px] leading-[1.6] text-muted-foreground lg:text-[17px]">
              Поставьте робота на свободную клетку и создайте задание: с какой
              станции забрать груз и на какую его доставить.
            </p>
          </div>
          <HowItWorksMap step={2} />
        </li>
        <li className="relative grid gap-8 lg:grid-cols-[minmax(0,9fr)_minmax(0,14fr)] lg:items-center lg:gap-[6.12%]">
          <div>
            <p className="flex items-center gap-2.5 text-xs font-semibold tracking-wide text-muted-foreground">
              <span
                aria-hidden="true"
                className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-full border border-primary bg-card text-[var(--landing-accent-text,var(--primary))] lg:absolute lg:top-1/2 lg:-left-24 lg:z-[15] lg:size-12 lg:-translate-y-1/2 lg:text-[18px] lg:font-bold"
              >
                3
              </span>
              Симуляция
            </p>
            <h3 className="mt-3 text-[22px] leading-tight font-bold lg:text-[32px]">
              Запустите и наблюдайте
            </h3>
            <p className="mt-3 max-w-[432px] text-[15px] leading-[1.6] text-muted-foreground lg:text-[17px]">
              Робот сам строит маршрут в обход препятствий, забирает груз и
              везёт его к станции назначения. Каждый его шаг сразу виден на
              карте.
            </p>
          </div>
          <HowItWorksMap step={3} />
        </li>
      </ol>
    </section>
  );
}
