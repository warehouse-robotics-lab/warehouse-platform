import { Bot, Package, Play, Square } from "lucide-react";
import { useId } from "react";

const desktopObstacles = [
  [243, 51],
  [243, 99],
  [243, 147],
  [243, 195],
  [435, 3],
  [435, 51],
];

const mobileObstacles = [
  [100, 25],
  [125, 25],
  [150, 25],
  [100, 50],
  [125, 50],
  [75, 130],
  [100, 130],
  [125, 130],
  [250, 25],
  [250, 50],
];

export function HowItWorksMap({ step = 1 }: { step?: 1 | 2 | 3 }) {
  const gridId = useId();

  return (
    <div aria-hidden="true">
      {[
        {
          name: "mobile",
          width: 350,
          height: 175,
          cell: 25,
          obstacleSize: 20,
          obstacles:
            step === 1 ? mobileObstacles : mobileObstacles.slice(0, -2),
          className: "block w-full lg:hidden",
        },
        {
          name: "desktop",
          width: 672,
          height: 240,
          cell: 48,
          obstacleSize: 42,
          obstacles:
            step === 1 ? desktopObstacles : [...desktopObstacles, [435, 99]],
          className: "hidden w-full lg:block",
        },
      ].map(
        ({ name, width, height, cell, obstacleSize, obstacles, className }) => {
          const patternId = `${gridId}-${name}`;

          return (
            <svg
              key={name}
              viewBox={`0 0 ${width} ${height}`}
              className={`${className} rounded-xl border border-border bg-background`}
            >
              <defs>
                <pattern
                  id={patternId}
                  width={cell}
                  height={cell}
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d={`M${cell} 0H0V${cell}`}
                    fill="none"
                    stroke="var(--border)"
                  />
                </pattern>
              </defs>
              <rect width={width} height={height} fill={`url(#${patternId})`} />
              <g
                fill="var(--landing-obstacle-fill, #DDE4EC)"
                stroke="var(--landing-obstacle-stroke, #C5CFDB)"
              >
                {obstacles.map(([x, y]) => (
                  <rect
                    key={`${x}:${y}`}
                    x={x}
                    y={y}
                    width={obstacleSize}
                    height={obstacleSize}
                    rx={4}
                  />
                ))}
              </g>
              {step === 3 && (
                <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <path
                    d={
                      name === "mobile"
                        ? "M55 75h120v35"
                        : "M72 120h96V24h192v48"
                    }
                    stroke="var(--landing-route-line, #93C5FD)"
                    strokeWidth={name === "mobile" ? 3 : 4}
                  />
                  <path
                    d={name === "mobile" ? "M175 110v30h135" : "M360 72v96h240"}
                    stroke="#2563EB"
                    strokeWidth={3}
                    strokeDasharray={name === "desktop" ? "10 9" : undefined}
                  />
                </g>
              )}
              {step === 1 && (
                <>
                  <rect
                    x={name === "mobile" ? 200 : 435}
                    y={name === "mobile" ? 68 : 99}
                    width={name === "mobile" ? 22 : 42}
                    height={name === "mobile" ? 22 : 42}
                    rx={4}
                    fill="var(--landing-obstacle-fill, #DBEAFE)"
                    stroke="var(--landing-route-line, var(--primary))"
                    strokeWidth={1.5}
                  />
                  <path
                    d="M1 1v13l3.5-3.5 2.5 5 2-1-2.5-5H12L1 1Z"
                    transform={
                      name === "mobile"
                        ? "translate(211 79)"
                        : "translate(458 120)"
                    }
                    fill="white"
                    stroke="#0F172A"
                    strokeWidth={1.2}
                    strokeLinejoin="round"
                  />
                </>
              )}
              {(name === "mobile"
                ? [
                    { label: "Приёмка", x: 25, y: 60, labelX: 15, labelY: 32 },
                    {
                      label: "Отгрузка",
                      x: 300,
                      y: 110,
                      labelX: 250,
                      labelY: 146,
                    },
                  ]
                : [
                    { label: "Приёмка", x: 50, y: 98, labelX: 36, labelY: 150 },
                    {
                      label: "Отгрузка",
                      x: 578,
                      y: 146,
                      labelX: 570,
                      labelY: 198,
                    },
                  ]
              ).map(({ label, x, y, labelX, labelY }) => {
                const size = name === "mobile" ? 30 : 44;
                const center = size / 2;

                return (
                  <g key={label}>
                    <rect
                      x={x}
                      y={y}
                      width={size}
                      height={size}
                      rx={6}
                      fill="var(--landing-station-fill, #0F172A)"
                    />
                    <path
                      d="M-6 -3 0 -6 6 -3v6L0 6l-6-3zM-6 -3 0 0l6-3M0 0v6"
                      transform={`translate(${x + center} ${y + center})`}
                      fill="none"
                      stroke="var(--landing-station-icon, #FFFFFF)"
                      strokeWidth={1.3}
                      strokeLinejoin="round"
                    />
                    <rect
                      x={labelX}
                      y={labelY}
                      width={name === "mobile" ? 63 : 69}
                      height={name === "mobile" ? 21 : 23}
                      rx={5}
                      fill="var(--card)"
                      stroke="var(--landing-map-label-border, var(--border))"
                    />
                    <text
                      x={labelX + 7}
                      y={labelY + 15}
                      fill="var(--foreground)"
                      fontSize={name === "mobile" ? 11 : 12}
                    >
                      {label}
                    </text>
                  </g>
                );
              })}
              {step === 2 && (
                <g
                  transform={
                    name === "mobile" ? "translate(161 96)" : "translate(100 4)"
                  }
                >
                  {name === "mobile" ? (
                    <>
                      <rect
                        width={28}
                        height={28}
                        rx={8}
                        fill="var(--primary)"
                        stroke="var(--background)"
                      />
                      <Bot x={7} y={7} size={14} color="white" />
                      <rect
                        x={35}
                        y={8}
                        width={96}
                        height={20}
                        rx={5}
                        fill="var(--card)"
                        stroke="var(--landing-map-label-border, var(--border))"
                      />
                      <circle cx={44} cy={18} r={3} fill="var(--primary)" />
                      <text
                        x={51}
                        y={21}
                        fill="var(--foreground)"
                        fontSize={10}
                      >
                        R-01
                      </text>
                      <text
                        x={78}
                        y={21}
                        fill="var(--muted-foreground)"
                        fontSize={10}
                      >
                        свободен
                      </text>
                    </>
                  ) : (
                    <>
                      <rect
                        width={40}
                        height={40}
                        rx={12}
                        fill="var(--card)"
                        stroke="var(--input)"
                      />
                      <Bot
                        x={9}
                        y={9}
                        size={22}
                        color="var(--muted-foreground)"
                      />
                      <rect
                        x={50}
                        y={8}
                        width={118}
                        height={23}
                        rx={6}
                        fill="var(--card)"
                        stroke="var(--landing-map-label-border, var(--border))"
                      />
                      <circle cx={61} cy={19.5} r={4} fill="#94A3B8" />
                      <text
                        x={71}
                        y={24}
                        fill="var(--foreground)"
                        fontSize={12}
                      >
                        R-01
                      </text>
                      <text
                        x={104}
                        y={24}
                        fill="var(--muted-foreground)"
                        fontSize={12}
                      >
                        свободен
                      </text>
                    </>
                  )}
                </g>
              )}
              {step === 2 && (
                <g
                  transform={
                    name === "mobile" ? "translate(196 8)" : "translate(490 12)"
                  }
                >
                  <rect
                    width={name === "mobile" ? 140 : 169}
                    height={name === "mobile" ? 42 : 84}
                    rx={6}
                    fill="var(--card)"
                    stroke="var(--landing-map-label-border, var(--border))"
                  />
                  <text
                    x={name === "mobile" ? 9 : 12}
                    y={name === "mobile" ? 17 : 23}
                    fill="var(--foreground)"
                    fontSize={name === "mobile" ? 10 : 12}
                    fontWeight={600}
                  >
                    Новое задание
                  </text>
                  <text
                    x={name === "mobile" ? 9 : 12}
                    y={name === "mobile" ? 32 : 44}
                    fill="var(--muted-foreground)"
                    fontSize={name === "mobile" ? 10 : 12}
                  >
                    Приёмка → Отгрузка
                  </text>
                  {name === "desktop" && (
                    <>
                      <rect
                        x={12}
                        y={53}
                        width={90}
                        height={21}
                        rx={10.5}
                        fill="var(--landing-obstacle-fill, #F1F5F9)"
                      />
                      <circle cx={23} cy={63.5} r={3} fill="#94A3B8" />
                      <text
                        x={32}
                        y={67}
                        fill="var(--foreground)"
                        fontSize={12}
                        fontWeight={500}
                      >
                        В очереди
                      </text>
                    </>
                  )}
                </g>
              )}
              {step === 3 && (
                <g
                  transform={
                    name === "mobile"
                      ? "translate(161 96)"
                      : "translate(340 52)"
                  }
                >
                  <rect
                    width={name === "mobile" ? 28 : 40}
                    height={name === "mobile" ? 28 : 40}
                    rx={name === "mobile" ? 8 : 12}
                    fill="var(--primary)"
                    stroke="var(--background)"
                  />
                  <Bot
                    x={name === "mobile" ? 7 : 9}
                    y={name === "mobile" ? 7 : 9}
                    size={name === "mobile" ? 14 : 22}
                    color="white"
                  />
                  <rect
                    x={name === "mobile" ? 16 : 25}
                    y={name === "mobile" ? -6 : -7}
                    width={name === "mobile" ? 12 : 18}
                    height={name === "mobile" ? 12 : 18}
                    rx={3}
                    fill="#F59E0B"
                    stroke="var(--background)"
                  />
                </g>
              )}
              {step === 3 &&
                (name === "mobile" ? (
                  <g>
                    <rect
                      x={196}
                      y={8}
                      width={114}
                      height={20}
                      rx={8}
                      fill="var(--card)"
                      stroke="var(--landing-map-label-border, var(--border))"
                    />
                    <Play x={203} y={12} size={11} color="#2563EB" />
                    <text
                      x={220}
                      y={21}
                      fill="var(--foreground)"
                      fontSize={10}
                      fontWeight={600}
                    >
                      Симуляция идёт
                    </text>
                    <rect
                      x={196}
                      y={104}
                      width={100}
                      height={20}
                      rx={5}
                      fill="var(--card)"
                      stroke="var(--landing-map-label-border, var(--border))"
                    />
                    <circle cx={205} cy={114} r={3} fill="#2563EB" />
                    <text
                      x={212}
                      y={117}
                      fill="var(--foreground)"
                      fontSize={10}
                      fontWeight={600}
                    >
                      R-01
                    </text>
                    <text
                      x={239}
                      y={117}
                      fill="var(--muted-foreground)"
                      fontSize={10}
                    >
                      везёт груз
                    </text>
                  </g>
                ) : (
                  <g transform="translate(490 12)">
                    <rect
                      width={152}
                      height={57}
                      rx={10}
                      fill="var(--card)"
                      stroke="var(--landing-map-label-border, var(--border))"
                    />
                    <Play x={12} y={11} size={14} color="#2563EB" />
                    <text
                      x={32}
                      y={22}
                      fill="var(--foreground)"
                      fontSize={13}
                      fontWeight={600}
                    >
                      Симуляция идёт
                    </text>
                    <circle cx={16} cy={39} r={4} fill="#2563EB" />
                    <text
                      x={26}
                      y={43}
                      fill="var(--muted-foreground)"
                      fontSize={12}
                    >
                      R-01 · везёт груз
                    </text>
                  </g>
                ))}
              {step !== 1 ? null : name === "mobile" ? (
                <g>
                  <rect
                    x={8}
                    y={8}
                    width={64}
                    height={20}
                    rx={5}
                    fill="var(--card)"
                    stroke="var(--landing-map-label-border, var(--border))"
                  />
                  <Package x={15} y={12} size={12} />
                  <Square x={34} y={12} size={12} className="text-primary" />
                  <Bot x={53} y={12} size={12} />
                </g>
              ) : (
                <g>
                  <rect
                    x={12}
                    y={9}
                    width={282}
                    height={29}
                    rx={6}
                    fill="var(--card)"
                    stroke="var(--landing-map-label-border, var(--border))"
                  />
                  <rect
                    x={98}
                    y={12}
                    width={111}
                    height={23}
                    rx={4}
                    fill="var(--landing-obstacle-fill, #DBEAFE)"
                  />
                  <Package x={20} y={16} size={14} />
                  <Square x={106} y={16} size={14} className="text-primary" />
                  <Bot x={218} y={16} size={14} />
                  <g fill="var(--foreground)" fontSize={12}>
                    <text x={40} y={28}>
                      Станция
                    </text>
                    <text x={126} y={28}>
                      Препятствие
                    </text>
                    <text x={238} y={28}>
                      Робот
                    </text>
                  </g>
                </g>
              )}
            </svg>
          );
        },
      )}
    </div>
  );
}
