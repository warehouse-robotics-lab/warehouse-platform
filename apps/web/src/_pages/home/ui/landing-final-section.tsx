import { Bot, CircleCheck, PackageCheck } from "lucide-react";
import Link from "next/link";

export function LandingFinalSection() {
  return (
    <section
      data-route-segment="shipping"
      aria-labelledby="landing-final-title"
      className="relative isolate bg-primary px-[20px] py-12 text-primary-foreground lg:flex lg:min-h-[624px] lg:flex-col lg:items-start lg:justify-center lg:px-[5%]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 hidden lg:block"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgb(255 255 255 / 12%) 1px, transparent 1px), linear-gradient(to bottom, rgb(255 255 255 / 12%) 1px, transparent 1px)",
          backgroundSize: "calc(100% / 30) calc(100% / 13)",
        }}
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 624"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 -z-10 hidden h-full w-full lg:block"
      >
        <g fill="white" fillOpacity={0.16} stroke="white" strokeOpacity={0.22}>
          {[
            [915, 51],
            [963, 51],
            [915, 99],
            [963, 99],
            [1155, 291],
            [1203, 291],
            [1155, 339],
            [1203, 339],
            [1155, 387],
            [1203, 387],
            [1155, 435],
            [1203, 435],
            [1347, 291],
            [1395, 291],
            [1347, 339],
            [1395, 339],
            [819, 531],
            [867, 531],
            [915, 531],
            [1299, 531],
            [1347, 531],
            [1299, 579],
            [1347, 579],
          ].map(([x, y]) => (
            <rect key={`${x}:${y}`} x={x} y={y} width={42} height={42} rx={6} />
          ))}
        </g>
        <path
          d="M1320 0V216H1080V408"
          fill="none"
          stroke="white"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <g transform="translate(1080 408)">
          <rect
            x={-22}
            y={-22}
            width={44}
            height={44}
            rx={9}
            fill="var(--landing-station-fill, #0F172A)"
            stroke="white"
            strokeWidth={2}
          />
          <PackageCheck
            x={-11}
            y={-11}
            size={22}
            color="var(--landing-station-icon, #FFFFFF)"
          />
          <rect x={-160} y={-12} width={124} height={24} rx={5} fill="white" />
          <text x={-152} y={4} fill="#0F172A" fontSize={12} fontWeight={600}>
            Отгрузка
          </text>
          <text x={-91} y={4} fill="#5E6E85" fontSize={12}>
            станция
          </text>
        </g>
        <g
          transform="translate(1080 312)"
          className="hidden in-data-[route-mode=static]:block"
        >
          <rect x={-20} y={-20} width={40} height={40} rx={12} fill="white" />
          <Bot x={-11} y={-11} size={22} color="var(--primary)" />
          <rect x={-142} y={-12} width={120} height={24} rx={5} fill="white" />
          <circle cx={-132} cy={0} r={4} fill="#94A3B8" />
          <text x={-122} y={4} fill="#0F172A" fontSize={12} fontWeight={600}>
            R-01
          </text>
          <text x={-90} y={4} fill="#5E6E85" fontSize={12}>
            свободен
          </text>
        </g>
        <rect
          className="hidden in-data-[route-mode=static]:block"
          x={1087}
          y={378}
          width={18}
          height={18}
          rx={4}
          fill="#F59E0B"
          stroke="white"
          strokeWidth={2}
        />
      </svg>
      <p className="inline-flex items-center gap-2 rounded-full bg-white px-2.5 py-1 text-xs leading-4 font-semibold text-[#0F172A] lg:px-3 lg:py-1.5 lg:text-[13px]">
        <CircleCheck
          aria-hidden="true"
          className="size-3.5 shrink-0 text-primary"
        />
        Доставка завершена
      </p>
      <h2
        id="landing-final-title"
        className="mt-5 text-[28px] leading-8 font-extrabold lg:mt-6 lg:text-[clamp(40px,5vw,72px)] lg:leading-none"
      >
        Груз доставлен.
        <br />
        Теперь ваша очередь.
      </h2>
      <p className="mt-4 max-w-[520px] text-[15px] leading-[23px] lg:mt-6 lg:text-lg lg:leading-7">
        Соберите карту, поставьте роботов и отправьте первый груз. Возможности
        появляются постепенно. Войдите в личный кабинет.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3 lg:mt-8 lg:gap-7">
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-white px-5 text-sm font-semibold text-primary hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white lg:min-h-[52px] lg:min-w-[112px] lg:px-8 lg:text-base"
        >
          Войти
        </Link>
        <a
          href="https://github.com/warehouse-robotics-lab/warehouse-platform"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/60 px-4 text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white lg:border-transparent lg:px-0 lg:text-base"
        >
          Код на GitHub <span aria-hidden="true">↗</span>
        </a>
      </div>
      <svg
        aria-hidden="true"
        viewBox="0 0 350 160"
        className="mt-5 block w-full lg:hidden"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgb(255 255 255 / 12%) 1px, transparent 1px), linear-gradient(to bottom, rgb(255 255 255 / 12%) 1px, transparent 1px)",
          backgroundSize: "9.142857% 20%",
        }}
      >
        <g fill="white" fillOpacity={0.16} stroke="white" strokeOpacity={0.22}>
          {[
            [14, 10],
            [44, 10],
            [14, 40],
            [44, 40],
            [306, 106],
            [306, 136],
          ].map(([x, y]) => (
            <rect key={`${x}:${y}`} x={x} y={y} width={23} height={23} rx={4} />
          ))}
        </g>
        <path
          d="M2 136H90V40H270V96"
          fill="none"
          stroke="white"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g transform="translate(270 40)">
          <rect x={-17} y={-17} width={34} height={34} rx={9} fill="white" />
          <Bot x={-9} y={-9} size={18} color="var(--primary)" />
          <rect x={-130} y={-34} width={96} height={20} rx={5} fill="white" />
          <text x={-123} y={-20} fill="#0F172A" fontSize={10} fontWeight={600}>
            R-01
          </text>
          <text x={-96} y={-20} fill="#5E6E85" fontSize={10}>
            свободен
          </text>
        </g>

        <g transform="translate(270 96)">
          <rect
            x={-20}
            y={-20}
            width={40}
            height={40}
            rx={9}
            fill="var(--landing-station-fill, #0F172A)"
            stroke="white"
            strokeWidth={2}
          />
          <PackageCheck
            x={-10}
            y={-10}
            size={20}
            color="var(--landing-station-icon, #FFFFFF)"
          />
          <rect x={-150} y={13} width={114} height={21} rx={5} fill="white" />
          <text x={-143} y={27} fill="#0F172A" fontSize={10} fontWeight={600}>
            Отгрузка
          </text>
          <text x={-92} y={27} fill="#5E6E85" fontSize={10}>
            станция
          </text>
        </g>

        <rect
          x={269}
          y={64}
          width={15}
          height={15}
          rx={4}
          fill="#F59E0B"
          stroke="white"
          strokeWidth={2}
        />
      </svg>
    </section>
  );
}
