"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { cn } from "cn";

import { formInputClassName } from "./form-field";
import { Input } from "./input";

export type PasswordInputProps = Omit<ComponentProps<"input">, "type">;

/**
 * Поле пароля с кнопкой показа справа внутри поля. Кнопка `type="button"`
 * не отправляет форму и работает во время ожидания, когда поле `readOnly`.
 * Состояние передаётся доступным именем кнопки («Показать пароль» /
 * «Скрыть пароль»), без `aria-pressed`, чтобы не озвучивать его дважды.
 * Длина значения не ограничивается атрибутом `maxLength`.
 */
export function PasswordInput({
  className,
  disabled,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        type={visible ? "text" : "password"}
        disabled={disabled}
        // 56px справа — место под кнопку 44px и отступ 12px от края поля.
        className={cn(formInputClassName, "pr-14", className)}
        {...props}
      />
      <button
        type="button"
        disabled={disabled}
        aria-label={visible ? "Скрыть пароль" : "Показать пароль"}
        onClick={(event) => {
          setVisible((value) => !value);
          // Safari на macOS не переводит фокус на кнопку при нажатии мышью.
          // Фокус ставится явно, чтобы он остался на кнопке во всех браузерах.
          event.currentTarget.focus();
        }}
        className="absolute top-0 right-3 flex size-11 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid disabled:pointer-events-none disabled:opacity-50"
      >
        {visible ? (
          <EyeOff aria-hidden="true" className="size-4" />
        ) : (
          <Eye aria-hidden="true" className="size-4" />
        )}
      </button>
    </div>
  );
}
