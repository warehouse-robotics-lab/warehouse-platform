import { zodResolver } from "@hookform/resolvers/zod";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type SubmitEvent,
} from "react";
import { flushSync } from "react-dom";
import { useForm, type FieldError } from "react-hook-form";

import { FormAlert } from "@/shared/ui/form-alert";
import { FormField, formInputClassName } from "@/shared/ui/form-field";
import { Input } from "@/shared/ui/input";
import { PasswordInput } from "@/shared/ui/password-input";
import { SubmitButton } from "@/shared/ui/submit-button";

import type {
  RegistrationData,
  RegistrationResult,
  SubmitRegistration,
} from "../api/mock-submit-registration";
import { getFieldErrorText } from "../model/field-error-texts";
import {
  registrationSchema,
  type FieldErrorCodes,
  type RegistrationField,
} from "../model/registration-schema";
import { PasswordHint } from "./password-hint";

const TECHNICAL_ERROR_TEXT = "Не удалось создать аккаунт. Попробуйте ещё раз.";

/** Брейкпоинт `md`: от 768px форма ставит начальный фокус в «Имя». */
const WIDE_SCREEN_QUERY = "(min-width: 48rem)";

const FIELD_IDS = {
  name: "registration-name",
  email: "registration-email",
  password: "registration-password",
} as const;
const PASSWORD_REQUIREMENTS_ID = "registration-password-requirements";

// Готовность к работе, как во входе (#66): на сервере и во время гидратации
// `false`, в браузере после неё — `true`. Подписка не нужна, значение
// меняется один раз.
const subscribeToReadiness = () => () => {};

/**
 * Текст ошибки поля. Схема и `setError` кладут в `message` код нарушения
 * из #61, а текст для него берётся из таблицы (design.md, решение 6).
 */
function getErrorText<Field extends RegistrationField>(
  field: Field,
  error: FieldError | undefined,
) {
  return error?.message
    ? getFieldErrorText(field, error.message as FieldErrorCodes[Field])
    : undefined;
}

export type RegisterFormProps = {
  submitRegistration: SubmitRegistration;
  onSuccess: () => void;
  configurationError?: string;
};

export function RegisterForm({
  submitRegistration,
  onSuccess,
  configurationError,
}: RegisterFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registrationSchema),
    defaultValues: { name: "", email: "", password: "" },
    // До первой отправки ошибок нет, после неё поле проверяется при вводе.
    mode: "onSubmit",
    reValidateMode: "onChange",
    // Фокус переносится только в поле почты при занятой почте (решение 4).
    shouldFocusError: false,
  });
  const isReady = useSyncExternalStore(
    subscribeToReadiness,
    () => true,
    () => false,
  );
  const [isPending, setIsPending] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  // Занятая почта объявлена через скрытую область (см. разметку под полем почты).
  const [isEmailTakenAnnounced, setIsEmailTakenAnnounced] = useState(false);
  const [passwordHintSpace, setPasswordHintSpace] = useState(0);
  // Флаг в ref виден сразу, без перерисовки: вторая отправка до обновления
  // экрана (двойной клик, два Enter) уже его видит (решение 4).
  const submitLockRef = useRef(false);
  const isMountedRef = useRef(false);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const passwordControlRef = useRef<HTMLDivElement>(null);
  const passwordFieldRef = useRef<HTMLDivElement>(null);
  const emailField = register("email");

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Начальный фокус — после готовности формы: до неё поля `disabled`.
  // Только на широком экране и если пользователь ещё никуда не перевёл фокус.
  useEffect(() => {
    if (
      isReady &&
      document.activeElement === document.body &&
      window.matchMedia(WIDE_SCREEN_QUERY).matches
    ) {
      setFocus("name");
    }
  }, [isReady, setFocus]);

  /** Поля прошли проверку: вызывает обработчик и показывает результат. */
  async function submitValidValues(values: RegistrationData) {
    // Ошибка настройки видна с открытия формы, обработчик не вызывается.
    if (configurationError) {
      submitLockRef.current = false;
      return;
    }

    setSubmitError(undefined);
    setIsEmailTakenAnnounced(false);
    setIsPending(true);

    let result: RegistrationResult | "exception";

    try {
      result = await submitRegistration(values);
    } catch {
      result = "exception";
    }

    // Пользователь ушёл со страницы до результата.
    if (!isMountedRef.current) {
      return;
    }

    if (result === "success") {
      // Ожидание и защита от повторной отправки остаются до перехода.
      onSuccess();
      return;
    }

    submitLockRef.current = false;

    if (result === "email-taken") {
      // React обновляет страницу сразу, до перевода фокуса: в момент фокуса
      // сообщение уже связано с полем через `aria-describedby`, а поле
      // снова редактируется. Иначе программа экранного доступа прочитала бы
      // поле без ошибки.
      flushSync(() => {
        setIsPending(false);
        setError("email", { type: "server", message: "EMAIL_ALREADY_TAKEN" });
      });
      // Не `setFocus` из react-hook-form: он переводит фокус только после
      // `setTimeout`. Если фокус уже в поле (отправка клавишей Enter
      // из «Почты»), `focus()` ничего не делает.
      emailInputRef.current?.focus();
      // VoiceOver не произносит `aria-describedby` вместе с полем, а читает
      // его позже как подсказку, и та легко теряется. Поэтому сообщение
      // ещё и объявляется через скрытую область. Текст появляется после
      // перевода фокуса: сначала звучит поле, затем сообщение.
      setIsEmailTakenAnnounced(true);
    } else {
      setIsPending(false);
      setSubmitError(TECHNICAL_ERROR_TEXT);
    }
  }

  function handleFormSubmit(event: SubmitEvent<HTMLFormElement>) {
    if (submitLockRef.current) {
      // Отправка уже идёт: отменяем только обычную отправку браузером.
      event.preventDefault();
      return;
    }

    submitLockRef.current = true;

    // `handleSubmit` сразу отменяет обычную отправку (`preventDefault`),
    // затем проверяет поля. Поэтому событие передаётся обязательно.
    void handleSubmit(submitValidValues, () => {
      submitLockRef.current = false;
    })(event);
  }

  return (
    <form
      noValidate
      onSubmit={handleFormSubmit}
      className="flex w-full flex-col"
    >
      <div className="flex flex-col gap-3">
        <FormField
          id={FIELD_IDS.name}
          label="Имя"
          error={getErrorText("name", errors.name)}
        >
          {(control) => (
            <Input
              {...control}
              {...register("name")}
              autoComplete="name"
              disabled={!isReady}
              readOnly={isPending}
              className={formInputClassName}
            />
          )}
        </FormField>
        <FormField
          id={FIELD_IDS.email}
          label="Почта"
          error={getErrorText("email", errors.email)}
        >
          {(control) => (
            <Input
              {...control}
              {...emailField}
              // Элемент нужен и react-hook-form, и форме для фокуса.
              ref={(element) => {
                emailField.ref(element);
                emailInputRef.current = element;
              }}
              type="email"
              autoComplete="username"
              disabled={!isReady}
              readOnly={isPending}
              className={formInputClassName}
            />
          )}
        </FormField>
        {/* Область объявления занятой почты. `role="status"` — вежливая
            область, как `aria-live="polite"`. Она есть на странице и пустая:
            экранный диктор объявляет только изменения в области, которая уже
            была на странице. Текст убирается, когда сообщение под полем почты
            исчезает. */}
        <div role="status" className="sr-only">
          {isEmailTakenAnnounced && errors.email?.type === "server"
            ? getFieldErrorText("email", "EMAIL_ALREADY_TAKEN")
            : null}
        </div>
        <FormField
          id={FIELD_IDS.password}
          label="Пароль"
          ref={passwordFieldRef}
          controlRef={passwordControlRef}
          describedBy={PASSWORD_REQUIREMENTS_ID}
          labelAddon={
            <PasswordHint
              requirementsId={PASSWORD_REQUIREMENTS_ID}
              controlRef={passwordControlRef}
              fieldRef={passwordFieldRef}
              onLowWindowSpaceChange={setPasswordHintSpace}
            />
          }
          error={getErrorText("password", errors.password)}
        >
          {(control) => (
            <PasswordInput
              {...control}
              {...register("password")}
              autoComplete="new-password"
              disabled={!isReady}
              readOnly={isPending}
            />
          )}
        </FormField>
      </div>
      {passwordHintSpace > 0 && (
        // Место под подсказку в низком окне: сдвигает общую ошибку и кнопку.
        <div aria-hidden="true" style={{ height: passwordHintSpace }} />
      )}
      <FormAlert message={configurationError ?? submitError} className="mt-2" />
      <SubmitButton pending={isPending} disabled={!isReady} className="mt-3">
        Создать аккаунт
      </SubmitButton>
    </form>
  );
}
