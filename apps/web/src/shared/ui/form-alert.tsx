import { CircleAlert } from "lucide-react";
import { cn } from "cn";

export type FormAlertProps = {
  /** Текст общей ошибки. Без него область пустая. */
  message?: string;
  className?: string;
};

/**
 * Область общей ошибки формы высотой не меньше 64px: две строки текста
 * помещаются без сдвига кнопки. Область есть на странице и без сообщения:
 * экранный диктор объявляет изменения только в области, которая уже была
 * на странице. Более длинный текст увеличивает область, а не выходит за рамку.
 *
 * Отступ 11px: вместе с рамкой 1px это 12px от края, как в макете #70.
 */
export function FormAlert({ message, className }: FormAlertProps) {
  return (
    <div aria-live="polite" className={cn("flex min-h-16 flex-col", className)}>
      {message && (
        <div className="flex min-h-16 items-center rounded-md border border-destructive p-2.75">
          <p className="flex items-start gap-2 text-sm leading-5 text-foreground">
            <CircleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-destructive"
            />
            <span>{message}</span>
          </p>
        </div>
      )}
    </div>
  );
}
