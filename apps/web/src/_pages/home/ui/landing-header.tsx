import Link from "next/link";

import { buttonVariants } from "@/shared/ui/button";

export function LandingHeader() {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 md:px-6">
        <Link href="/" className="text-sm font-semibold">
          Warehouse Platform
        </Link>
        <nav
          aria-label="Навигация лендинга"
          className="flex items-center gap-4"
        >
          <a
            href="https://github.com/warehouse-robotics-lab/warehouse-platform"
            className="hidden rounded-sm text-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring lg:inline-flex"
          >
            GitHub
          </a>
          <Link
            href="/login"
            className={buttonVariants({
              variant: "outline",
              className: "max-lg:min-h-11",
            })}
          >
            Войти
          </Link>
        </nav>
      </div>
    </header>
  );
}
