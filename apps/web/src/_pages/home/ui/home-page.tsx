import { Button } from "@/shared/ui/button";
import { LandingHeader } from "./landing-header";
import { WarehouseIllustration } from "./warehouse-illustration";

export function HomePage() {
  return (
    <>
      <LandingHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 md:px-6 md:py-20 lg:relative lg:min-h-[960px] lg:max-w-none lg:px-[5%]">
        <div className="flex max-w-xl flex-col items-start gap-4 lg:relative lg:z-10 lg:max-w-[984px]">
          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full bg-primary"
            />
            Открытый учебный проект · в разработке
          </p>
          <h1 className="text-3xl font-semibold tracking-tight lg:text-[clamp(3.5rem,6.67vw,6rem)] lg:leading-none">
            <span className="block">Соберите склад.</span>
            <span className="block">Запустите роботов.</span>
            <span className="block">Прямо в браузере.</span>
          </h1>
          <p className="text-muted-foreground lg:max-w-[568px]">
            Warehouse Platform — учебный проект о том, как роботы перевозят
            грузы на складе. Попробуйте демо-редактор карты склада прямо в
            браузере.
          </p>
          <Button type="button" disabled>
            Собрать склад
          </Button>
        </div>
        <div className="lg:absolute lg:inset-x-0 lg:top-0">
          <WarehouseIllustration />
        </div>
      </main>
    </>
  );
}
