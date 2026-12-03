import { CircleAlert } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { cn } from "cn";

/**
 * Вид поля ввода в форме по макету #70: высота 44px, рамка 1px, текст 16px
 * на любой ширине. Фокус — кольцо 2px с отступом 2px, рамка при этом
 * не меняется. Ошибка — красная рамка без свечения. Во время ожидания
 * (`readOnly`) — серый фон и приглушённый текст.
 *
 * Отступ текста 11px: вместе с рамкой 1px это 12px от края поля, как в макете.
 */
export const formInputClassName = cn(
  "h-11 rounded-md border-input px-[11px] text-base md:text-base",
  "focus-visible:border-input focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid",
  "aria-invalid:border-destructive aria-invalid:ring-0",
  "read-only:not-disabled:bg-muted read-only:not-disabled:text-muted-foreground",
);

/** Атрибуты, которые `FormField` передаёт полю ввода. */
export type FormFieldControlProps = {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

export type FormFieldProps = {
  /** `id` поля ввода. От него строится `id` строки ошибки. */
  id: string;
  label: string;
  /** Дополнение справа от подписи, например значок подсказки. */
  labelAddon?: ReactNode;
  /** Текст ошибки. Без него строка ошибки остаётся пустой. */
  error?: string;
  /** Другие описания поля (`id` через пробел), например текст подсказки. */
  describedBy?: string;
  /** Корень вместе со строкой ошибки. */
  ref?: Ref<HTMLDivElement>;
  /** Блок «подпись + поле» без строки ошибки. */
  controlRef?: Ref<HTMLDivElement>;
  className?: string;
  /** Рисует поле ввода с переданными атрибутами. */
  children: (control: FormFieldControlProps) => ReactNode;
};

/**
 * Подпись, поле и строка ошибки под ним. Строка есть всегда, поэтому
 * появление ошибки не сдвигает форму. Длинный текст переносится, и строка
 * растёт. Ошибку поле получает через `aria-describedby`, без `role="alert"`:
 * после первой отправки ошибки пересчитываются при каждом вводе.
 */
export function FormField({
  id,
  label,
  labelAddon,
  error,
  describedBy,
  ref,
  controlRef,
  className,
  children,
}: FormFieldProps) {
  const errorId = `${id}-error`;
  const descriptionIds = [error ? errorId : undefined, describedBy]
    .filter(Boolean)
    .join(" ");

  return (
    <div ref={ref} className={cn("flex flex-col", className)}>
      <div ref={controlRef} className="flex flex-col gap-2">
        <div className="flex h-5 items-center gap-1">
          <label htmlFor={id} className="text-sm leading-5 font-medium">
            {label}
          </label>
          {labelAddon}
        </div>
        {children({
          id,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": descriptionIds || undefined,
        })}
      </div>
      <p
        id={errorId}
        className="mt-1 flex min-h-5 items-start gap-2 text-sm leading-5 text-destructive"
      >
        {error && (
          <>
            <CircleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            <span>{error}</span>
          </>
        )}
      </p>
    </div>
  );
}
