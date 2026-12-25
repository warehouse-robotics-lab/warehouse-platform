import Link from "next/link";
import type { ReactNode } from "react";
import { buttonVariants } from "@/shared/ui/button";

export function LandingHeader({ themeToggle }: { themeToggle?: ReactNode }) {
  return (
    <header className="h-16 border-b bg-background lg:h-[72px]">
      <div className="flex h-full items-center justify-between gap-4 px-4 min-[390px]:px-5 lg:px-[5%]">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-[15px] font-semibold lg:text-base"
        >
          Warehouse Platform
        </Link>
        <nav
          aria-label="Навигация лендинга"
          className="flex items-center gap-4 lg:gap-8"
        >
          <a
            href="#how"
            className="hidden rounded-sm text-sm text-muted-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring lg:inline-flex"
          >
            Как это работает
          </a>
          <a
            href="#features"
            className="hidden rounded-sm text-sm text-muted-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring lg:inline-flex"
          >
            Возможности
          </a>
          <a
            href="https://github.com/warehouse-robotics-lab/warehouse-platform"
            className="hidden rounded-sm text-sm text-muted-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring lg:inline-flex"
          >
            GitHub
          </a>
          {themeToggle}
          <Link
            href="/login"
            className={buttonVariants({
              variant: "default",
              className: "min-h-11 px-4 lg:min-h-9",
            })}
          >
            Войти
          </Link>
        </nav>
      </div>
    </header>
  );
}
