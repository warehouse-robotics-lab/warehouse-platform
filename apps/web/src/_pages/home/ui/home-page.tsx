import { ArrowDown } from "lucide-react";
import Link from "next/link";
import { cn } from "@/shared/lib/utils";
import { buttonVariants } from "@/shared/ui/button";
import { LandingHeader } from "./landing-header";
import { WarehouseIllustration } from "./warehouse-illustration";

export function HomePage() {
  return (
    <>
      <LandingHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-8 min-[390px]:max-lg:px-5 min-[390px]:max-lg:pt-6 lg:relative lg:min-h-[960px] lg:max-w-none lg:px-[5%] lg:pt-16">
        <div className="flex max-w-xl flex-col items-start gap-[18px] lg:relative lg:z-10 lg:max-w-[984px] lg:gap-7">
          <p className="flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-muted-foreground lg:gap-2 lg:px-3 lg:text-[13px]">
            <span
              aria-hidden="true"
              className="size-1.5 shrink-0 rounded-full bg-[#F59E0B] lg:size-2"
            />
            Открытый учебный проект · в разработке
          </p>
          <h1 className="text-[clamp(28px,8.72vw,34px)] leading-[1.06] font-extrabold tracking-[-0.5px] lg:text-[clamp(3.5rem,6.67vw,6rem)] lg:leading-none lg:tracking-[-3.4px]">
            <span className="block">Соберите склад.</span>
            <span className="block">Запустите роботов.</span>
            <span className="block text-primary">Прямо в браузере.</span>
          </h1>
          <p className="text-base leading-[1.55] text-muted-foreground lg:max-w-[568px] lg:text-xl lg:leading-normal">
            Warehouse Platform — симулятор склада с роботами. Расставьте на
            карте станции и роботов, создайте задание на перевозку груза — и
            следите за доставкой в реальном времени. Настоящие роботы не нужны:
            всё происходит внутри приложения.
          </p>
          <div className="flex flex-wrap items-center gap-3 lg:gap-7 lg:pt-1">
            <Link
              href="/login"
              className={cn(
                buttonVariants(),
                "h-11 px-5 text-[15px] font-semibold lg:h-[52px] lg:px-8 lg:text-base",
              )}
            >
              Войти
            </Link>
            <span className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-4 text-[15px] font-medium lg:gap-1.5 lg:border-transparent lg:bg-transparent lg:px-0 lg:text-base">
              Как это работает
              <ArrowDown
                aria-hidden="true"
                className="hidden size-4 lg:block"
              />
            </span>
          </div>
        </div>
        <div className="lg:absolute lg:inset-x-0 lg:top-0">
          <WarehouseIllustration />
        </div>
      </main>
    </>
  );
}
