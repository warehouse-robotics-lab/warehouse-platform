import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "cn";

import { Button } from "./button";

export type SubmitButtonProps = Omit<
  ComponentProps<typeof Button>,
  "type" | "children" | "focusableWhenDisabled"
> & {
  /** Подпись кнопки. Во время ожидания остаётся доступным именем. */
  children: string;
  /** Форма ждёт результата отправки. */
  pending?: boolean;
};

/**
 * Кнопка отправки формы с ожиданием.
 *
 * Во время ожидания кнопка заблокирована через `aria-disabled`, а не через
 * `disabled`: так она остаётся в фокусе и в порядке Tab. Нажатие отменяет
 * Base UI (`focusableWhenDisabled`). На экране только спиннер, подпись
 * остаётся для вспомогательных технологий, размер кнопки не меняется.
 *
 * `disabled` — обычная блокировка, например пока форма не готова к работе.
 */
export function SubmitButton({
  children,
  pending = false,
  disabled = false,
  className,
  ...props
}: SubmitButtonProps) {
  return (
    <Button
      type="submit"
      disabled={disabled || pending}
      focusableWhenDisabled={!disabled}
      aria-busy={pending || undefined}
      className={cn(
        // Фон и под прозрачной рамкой `Button`: кнопка залита до краёв, как в макете.
        "h-11 w-full rounded-md bg-clip-border hover:bg-blue-700",
        "focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid",
        // Стили `disabled:` из `button.tsx` на `aria-disabled` не срабатывают.
        "aria-disabled:cursor-not-allowed aria-disabled:border-border aria-disabled:bg-muted aria-disabled:text-muted-foreground aria-disabled:hover:bg-muted",
        className,
      )}
      {...props}
    >
      {pending && (
        <LoaderCircle
          aria-hidden="true"
          data-testid="submit-button-spinner"
          className="size-4 animate-spin"
        />
      )}
      <span className={pending ? "sr-only" : undefined}>{children}</span>
    </Button>
  );
}
