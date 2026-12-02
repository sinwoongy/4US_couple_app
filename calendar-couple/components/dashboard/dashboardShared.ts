import type { CSSProperties } from "react";
import { buildHalfHourOptions } from "@/lib/date-utils";
import { isHoliday } from "@/lib/holiday-utils";

export const FIXED_ROOM_CODE = process.env.NEXT_PUBLIC_COUPLE_CODE ?? "4us-minji";
export const DEFAULT_EVENT_COLOR = "#d2644a";
export const TIME_OPTIONS = buildHalfHourOptions();

export type FeedbackTone = "success" | "error" | "info";

export type FeedbackMessage = {
  tone: FeedbackTone;
  text: string;
};

export function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) {
    if (
      error.message.includes("all_day") ||
      error.message.includes("start_time") ||
      error.message.includes("end_time") ||
      error.message.includes("color")
    ) {
      return `${fallback} Supabase 테이블 컬럼이 아직 최신 구조로 반영되지 않았을 수 있어요.`;
    }

    return `${fallback} ${error.message}`;
  }

  return fallback;
}

export function getEventColorStyle(color: string) {
  return {
    "--event-color": color || DEFAULT_EVENT_COLOR,
  } as CSSProperties;
}

export function getDateToneClass(day: Date) {
  const weekday = day.getDay();

  if (isHoliday(day) || weekday === 0) {
    return "sunday";
  }

  if (weekday === 6) {
    return "saturday";
  }

  return "";
}
