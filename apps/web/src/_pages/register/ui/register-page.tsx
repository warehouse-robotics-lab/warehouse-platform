"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { AppHeader } from "@/widgets/app-header";

import {
  createMockSubmitRegistration,
  type SubmitRegistration,
} from "../api/mock-submit-registration";
import { parseRegistrationMockConfig } from "../model/mock-config";
import { RegisterForm } from "./register-form";

const CONFIGURATION_ERROR_TEXT =
  "Ошибка настройки тестового обработчика. Проверьте настройки разработки.";

/**
 * Обработчик на случай ошибки настройки. Форма его не вызывает
 * (design.md, решение 7), но если вызовет, покажет общую ошибку.
 */
const unavailableSubmit: SubmitRegistration = async () => "technical-error";

/**
 * Страница `/register`: шапка, карточка с формой и ссылка на вход.
 * После успеха открывает кабинет, заменяя запись в истории: «Назад»
 * не возвращает на форму (design.md, решение 1).
 */
export function RegisterPage() {
  const router = useRouter();
  // `NEXT_PUBLIC_*` подставляются при сборке: после изменения
  // нужен перезапуск сервера разработки.
  const config = parseRegistrationMockConfig({
    result: process.env.NEXT_PUBLIC_REGISTRATION_MOCK_RESULT,
    delayMs: process.env.NEXT_PUBLIC_REGISTRATION_MOCK_DELAY_MS,
  });

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <AppHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-8">
        {/* Отступы 15/23/31px вместе с рамкой 1px — 16/24/32px, как в макете #70. */}
        <div className="w-full max-w-100 rounded-md border bg-card px-3.75 py-5.75 text-card-foreground md:p-7.75">
          <h1 className="mb-6.5 text-[28px] leading-8 font-semibold">
            Регистрация
          </h1>
          <RegisterForm
            submitRegistration={
              config.ok
                ? createMockSubmitRegistration({
                    result: config.result,
                    delayMs: config.delayMs,
                  })
                : unavailableSubmit
            }
            onSuccess={() => router.replace("/warehouses")}
            configurationError={
              config.ok ? undefined : CONFIGURATION_ERROR_TEXT
            }
          />
          <p className="mt-6.5 text-center text-sm leading-5 text-muted-foreground">
            Уже есть аккаунт?{" "}
            <Link
              href="/login"
              className="inline-block rounded-sm px-1 py-2.5 font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
            >
              Войти
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
