import {
  Bot,
  CircleCheck,
  ClipboardList,
  Package,
  Eye,
  Settings2,
} from "lucide-react";

export function LandingFeaturesSection() {
  return (
    <section
      id="features"
      data-route-segment="features"
      aria-labelledby="features-title"
      className="relative grid grid-cols-1 items-start gap-7 bg-background px-5 py-14 lg:grid-cols-[minmax(0,9fr)_minmax(0,14fr)] lg:gap-[6.12%] lg:pt-[208px] lg:pr-[13.333%] lg:pb-[136px] lg:pl-[5%]"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 1056"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 hidden h-full w-full text-primary lg:block"
      >
        <path
          d="M120 0V96H1320V1056"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeDasharray="10 9"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[9.090909%] left-[45%] hidden lg:in-data-[route-mode=static]:block"
      >
        <div className="absolute grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-xl border-2 border-background bg-primary text-primary-foreground shadow-sm">
          <Bot size={22} />
        </div>

        <span className="absolute -top-[27px] left-[5px] size-[18px] rounded border border-background bg-amber-500" />

        <span className="absolute top-0 left-9 inline-flex -translate-y-1/2 items-center gap-1.5 rounded-md border border-border bg-card px-2 py-0.5 text-xs whitespace-nowrap">
          <span className="size-2 shrink-0 rounded-full bg-primary" />
          <span className="font-semibold">R-01</span>
          <span className="text-muted-foreground">груз в пути</span>
        </span>
      </div>
      <div className="flex flex-col gap-2.5 lg:gap-6">
        <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase lg:text-[13px]">
          Возможности
        </p>
        <h2
          id="features-title"
          className="text-[28px] leading-[1.12] font-bold lg:text-[44px] lg:leading-[1.09]"
        >
          Видно, куда едет робот — и почему он стоит
        </h2>
        <p className="text-[15px] leading-6 text-muted-foreground lg:text-lg lg:leading-[1.5]">
          Диспетчерская показывает склад целиком: карту, роботов, очередь и
          события. Симуляцию ведёт сервер: закройте вкладку — роботы продолжат
          работу. Вернётесь — увидите, что происходит на складе сейчас.
        </p>
        <p className="text-[13px] leading-[1.55] text-muted-foreground lg:text-sm">
          В планах — создание задания по текстовому описанию и уведомления об
          ошибках в Telegram.
        </p>
      </div>
      <div>
        <div className="border-t border-border py-6 lg:grid lg:grid-cols-[minmax(0,15fr)_minmax(0,11fr)] lg:items-start lg:gap-[7.14%] lg:py-7">
          <div>
            <h3 className="text-lg leading-tight font-semibold lg:text-xl">
              Состояния роботов
            </h3>
            <p className="mt-3 text-sm leading-[22px] text-muted-foreground lg:mt-2 lg:max-w-[360px] lg:text-base lg:leading-6">
              Свободен, выполняет задание, ожидает или неисправен. Если робот
              остановился, причина на виду: ждёт свободного пути, сломан или не
              может добраться до станции.
            </p>
          </div>
          <ul
            role="list"
            className="mt-4 flex list-none flex-wrap gap-2 lg:mt-0"
          >
            {[
              ["Свободен", "bg-slate-400"],
              ["Выполняет задание", "bg-blue-600"],
              ["Ожидает", "bg-amber-500"],
              ["Неисправен", "bg-red-500"],
            ].map(([label, dotColor]) => (
              <li
                key={label}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-2 py-1 text-[13px] leading-4"
              >
                <span
                  aria-hidden="true"
                  className={`size-2 shrink-0 rounded-full ${dotColor}`}
                />
                {label}
              </li>
            ))}
          </ul>
        </div>
        <div className="border-t border-border py-6 lg:grid lg:grid-cols-[minmax(0,15fr)_minmax(0,11fr)] lg:items-start lg:gap-[7.14%] lg:py-7">
          <div>
            <h3 className="text-lg leading-tight font-semibold lg:text-xl">
              Очередь заданий
            </h3>
            <p className="mt-3 text-sm leading-[22px] text-muted-foreground lg:mt-2 lg:max-w-[360px] lg:text-base lg:leading-6">
              Каждое задание — перевозка груза с одной станции на другую.
              Задания встают в общую очередь и автоматически назначаются
              свободным роботам.
            </p>
          </div>
          <ul
            role="list"
            className="mt-4 flex list-none flex-col gap-1.5 lg:mt-0"
          >
            {[
              ["Приёмка", "Отгрузка", "R-01"],
              ["Приёмка", "Хранение", "в очереди"],
              ["Хранение", "Отгрузка", "в очереди"],
            ].map(([from, to, status]) => (
              <li
                key={`${from}-${to}`}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md border border-border bg-card px-2.5 py-1.5 text-[13px] leading-4"
              >
                <span className="font-medium">
                  {from} → {to}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground">
                  <span
                    aria-hidden="true"
                    className={`size-1.5 shrink-0 rounded-full ${
                      status === "R-01" ? "bg-primary" : "bg-slate-400"
                    }`}
                  />
                  {status}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="border-t border-border py-6 lg:grid lg:grid-cols-[minmax(0,15fr)_minmax(0,11fr)] lg:items-start lg:gap-[7.14%] lg:py-7">
          <div>
            <h3 className="text-lg leading-tight font-semibold lg:text-xl">
              Журнал событий
            </h3>
            <p className="mt-3 text-sm leading-[22px] text-muted-foreground lg:mt-2 lg:max-w-[360px] lg:text-base lg:leading-6">
              Основные шаги каждой доставки остаются в журнале — от создания
              задания до завершения или ошибки.
            </p>
          </div>
          <ul
            role="list"
            className="mt-4 flex list-none flex-col gap-2 lg:mt-0"
          >
            {[
              { label: "Задание создано", Icon: ClipboardList },
              { label: "Робот назначен", Icon: Bot },
              { label: "Груз получен", Icon: Package },
              { label: "Доставка завершена", Icon: CircleCheck },
            ].map(({ label, Icon }) => (
              <li
                key={label}
                className="flex items-center gap-2.5 text-[13px] leading-4"
              >
                <Icon
                  aria-hidden="true"
                  className={`size-4 shrink-0 ${
                    label === "Доставка завершена"
                      ? "text-primary"
                      : "text-muted-foreground"
                  }`}
                />
                {label}
              </li>
            ))}
          </ul>
        </div>
        <div className="border-t border-border py-6 lg:grid lg:grid-cols-[minmax(0,15fr)_minmax(0,11fr)] lg:items-start lg:gap-[7.14%] lg:py-7">
          <div>
            <h3 className="text-lg leading-tight font-semibold lg:text-xl">
              Общий склад
            </h3>
            <p className="mt-3 text-sm leading-[22px] text-muted-foreground lg:mt-2 lg:max-w-[360px] lg:text-base lg:leading-6">
              Владелец редактирует карту и управляет симуляцией, наблюдатели
              следят за происходящим. Движение роботов видно всем участникам без
              обновления страницы.
            </p>
          </div>
          <ul
            role="list"
            className="mt-4 flex list-none flex-col gap-3 lg:mt-0"
          >
            <li className="flex items-start gap-2.5">
              <Settings2
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <div>
                <p className="text-[13px] leading-4 font-semibold">Владелец</p>
                <p className="text-xs leading-[13px] text-muted-foreground lg:leading-[15px]">
                  редактирует и управляет
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <Eye aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <div>
                <p className="text-[13px] leading-4 font-semibold">
                  Наблюдатель
                </p>
                <p className="text-xs leading-[13px] text-muted-foreground lg:leading-[15px]">
                  смотрит
                </p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
