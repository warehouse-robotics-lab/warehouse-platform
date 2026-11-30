import type { SimulationState, StepResult } from "../types.js";

/**
 * Внутренняя точка проверки нулевого участка (Q4), не экспортируется пакетом.
 * Состояния-фикстуры этого теста не являются входами публичного step.
 * Разбиение реализации можно изменить в #45 вместе с адаптацией этих тестов.
 */
export function computeTransition(state: SimulationState): StepResult {
  void state;
  throw new Error("Not implemented: computeTransition (#45)");
}
