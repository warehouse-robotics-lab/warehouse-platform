import Link from "next/link";

export function LandingFooter() {
  return (
    <footer className="border-t border-border bg-card px-5 py-6 text-foreground lg:flex lg:items-center lg:justify-between lg:gap-8 lg:px-[5%]">
      <div>
        <p className="text-sm font-semibold">Warehouse Platform</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Открытый учебный проект. Симуляция склада — без физических роботов и
          товарного учёта.
        </p>
      </div>

      <nav
        aria-label="Навигация в подвале"
        className="mt-4 flex max-w-[300px] flex-wrap items-center gap-x-6 text-sm lg:mt-0 lg:max-w-none lg:flex-nowrap"
      >
        <a
          href="#how"
          className="inline-flex min-h-11 items-center hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          Как это работает
        </a>
        <a
          href="#features"
          className="inline-flex min-h-11 items-center hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          Возможности
        </a>
        <a
          href="https://github.com/warehouse-robotics-lab/warehouse-platform"
          className="inline-flex min-h-11 items-center hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          GitHub
        </a>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          Войти
        </Link>
      </nav>
    </footer>
  );
}
