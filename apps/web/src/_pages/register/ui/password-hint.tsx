import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { Info } from "lucide-react";
import { useCallback, useState, type RefObject } from "react";
import { cn } from "cn";

import { Popover, PopoverTrigger } from "@/shared/ui/popover";

/** Расстояние от подсказки до блока, к которому она привязана. */
const HINT_OFFSET = 8;
/** Отступ подсказки от краёв видимой части окна. */
const VIEWPORT_PADDING = 16;

/** Текст требований к паролю (design.md, решение 6). */
function PasswordRequirements({
  id,
  className,
}: {
  id?: string;
  className?: string;
}) {
  return (
    <div id={id} className={className}>
      <p>Пароль должен содержать:</p>
      <ul className="list-disc pl-5">
        <li>от 8 до 36 символов;</li>
        <li>заглавную и строчную буквы;</li>
        <li>цифру;</li>
        <li>спецсимвол, например ! # - _ (пробел не считается)</li>
      </ul>
    </div>
  );
}

/**
 * Сколько места нужно подсказке под строкой ошибки пароля. 0 — подсказка
 * помещается в видимой части окна над блоком «подпись + поле» или под полем,
 * и место не нужно. `visualViewport` учитывает экранную клавиатуру телефона.
 */
function getLowWindowSpace(popup: HTMLElement, control: HTMLElement | null) {
  if (!control) {
    return 0;
  }

  const needed = popup.offsetHeight + HINT_OFFSET;
  const { top, bottom } = control.getBoundingClientRect();
  const viewportTop = window.visualViewport?.offsetTop ?? 0;
  const viewportBottom =
    viewportTop + (window.visualViewport?.height ?? window.innerHeight);
  const spaceAbove = top - viewportTop - VIEWPORT_PADDING;
  const spaceBelow = viewportBottom - bottom - VIEWPORT_PADDING;

  return needed <= spaceAbove || needed <= spaceBelow ? 0 : needed;
}

export type PasswordHintProps = {
  /** `id` скрытого текста требований: на него всегда ссылается поле пароля. */
  requirementsId: string;
  /** Блок «подпись + поле» пароля. Обычно подсказка над ним или сразу под полем. */
  controlRef: RefObject<HTMLDivElement | null>;
  /** Поле пароля вместе со строкой ошибки. В низком окне подсказка под ним. */
  fieldRef: RefObject<HTMLDivElement | null>;
  /** Сообщает форме, сколько места освободить под подсказку; 0 — не нужно. */
  onLowWindowSpaceChange: (height: number) => void;
};

/**
 * Значок «ⓘ» у подписи «Пароль» и подсказка с требованиями (design.md,
 * решение 5). Подсказка открывается наведением, нажатием, Enter и пробелом,
 * закрывается по Escape, повторному нажатию и нажатию вне неё. Фокус остаётся
 * на значке. Тот же текст всегда лежит рядом в `sr-only`: содержимое подсказки
 * есть на странице, только пока она открыта.
 *
 * Место выбирается при открытии и до закрытия не меняется. Если подсказка
 * не помещается ни над подписью, ни под полем, она открывается под строкой
 * ошибки, а форма освобождает для неё место и сдвигает элементы ниже.
 */
export function PasswordHint({
  requirementsId,
  controlRef,
  fieldRef,
  onLowWindowSpaceChange,
}: PasswordHintProps) {
  const [isLowWindow, setIsLowWindow] = useState(false);

  // Вызывается, когда подсказка появляется на странице и когда исчезает.
  // Функция одна на всё время работы формы (`useCallback`): иначе React
  // вызывал бы её при каждой перерисовке и место выбиралось бы заново.
  const popupRef = useCallback(
    (popup: HTMLDivElement | null) => {
      const space = popup ? getLowWindowSpace(popup, controlRef.current) : 0;

      setIsLowWindow(space > 0);
      onLowWindowSpaceChange(space);
    },
    [controlRef, onLowWindowSpaceChange],
  );

  return (
    <>
      <Popover>
        <PopoverTrigger
          openOnHover
          aria-label="Требования к паролю"
          // Область нажатия 24×24, а строка подписи остаётся высотой 20px.
          className="-mx-1 -my-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid data-popup-open:text-foreground"
        >
          <Info aria-hidden="true" className="size-4" />
        </PopoverTrigger>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Positioner
            anchor={isLowWindow ? fieldRef : controlRef}
            side={isLowWindow ? "bottom" : "top"}
            align="start"
            sideOffset={HINT_OFFSET}
            collisionPadding={VIEWPORT_PADDING}
            collisionAvoidance={
              isLowWindow
                ? { side: "none" }
                : { side: "flip", align: "shift", fallbackAxisSide: "none" }
            }
            className="isolate z-50"
          >
            <PopoverPrimitive.Popup
              ref={popupRef}
              initialFocus={false}
              // Классы скопированы из `PopoverContent` в `shared/ui/popover.tsx`,
              // ширина ограничена окном с отступами 16px.
              className={cn(
                "z-50 flex w-72 origin-(--transform-origin) flex-col gap-2.5 rounded-lg bg-popover p-2.5 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-hidden duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
                "max-w-[calc(100vw-2rem)]",
              )}
            >
              {/* Имя диалога для программ экранного доступа: Base UI связывает
                  его с подсказкой через `aria-labelledby`. Видимый текст
                  подсказки не меняется. */}
              <PopoverPrimitive.Title className="sr-only">
                Требования к паролю
              </PopoverPrimitive.Title>
              <PasswordRequirements />
            </PopoverPrimitive.Popup>
          </PopoverPrimitive.Positioner>
        </PopoverPrimitive.Portal>
      </Popover>
      <PasswordRequirements id={requirementsId} className="sr-only" />
    </>
  );
}
