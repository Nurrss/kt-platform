import type { Schemas } from "@/lib/api/client";

// Списки значений enum из бэкенда — для выпадающих списков и фильтров.
export const questionTypes = ["single", "multiple", "situational"] as const satisfies readonly Schemas["QuestionType"][];
export const languages = ["kz", "ru", "en"] as const satisfies readonly Schemas["Language"][];
export const difficulties = ["easy", "medium", "hard"] as const satisfies readonly Schemas["Difficulty"][];
export const questionStatuses = ["draft", "approved"] as const satisfies readonly Schemas["QuestionStatus"][];

/** Вопросы с одним верным ответом (радиокнопки), остальные — с несколькими (чекбоксы). */
export function isSingleChoice(type: Schemas["QuestionType"]) {
  return type !== "multiple";
}
