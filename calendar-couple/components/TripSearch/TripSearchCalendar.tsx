"use client";

import { useMemo, useState } from "react";
import type { Trip } from "@/lib/types";
import { buildCalendarDays, formatMonthLabel, toDateInputValue } from "@/lib/date-utils";
import { tripDatesInMonth } from "@/lib/trip-filter";

interface Props {
  trips: Trip[];
  from: string;
  to: string;
  // 시작일 → 종료일 선택이 끝났을 때 호출
  onApply: (from: string, to: string) => void;
  onPreset: (kind: "all" | "year" | "recent") => void;
  onCancel: () => void;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const dot = (d: string) => d.replace(/-/g, ".");

export default function TripSearchCalendar({ trips, from, to, onApply, onPreset, onCancel }: Props) {
  // 팝오버가 열릴 때마다 새로 마운트되므로 초기 달은 현재 기간 → 최근 여행 → 오늘 순
  const [month, setMonth] = useState(() => {
    const base =
      from ||
      (trips.length ? trips.reduce((a, b) => (b.dateFrom > a ? b.dateFrom : a), trips[0].dateFrom) : "");
    if (base) {
      const [y, m] = base.split("-").map(Number);
      return new Date(y, m - 1, 1);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [pendingStart, setPendingStart] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  const days = useMemo(() => buildCalendarDays(month), [month]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (let delta = -1; delta <= 1; delta++) {
      const d = new Date(month.getFullYear(), month.getMonth() + delta, 1);
      tripDatesInMonth(trips, d.getFullYear(), d.getMonth()).forEach((v, k) => m.set(k, v));
    }
    return m;
  }, [trips, month]);

  const todayKey = toDateInputValue(new Date());

  const handleClick = (key: string) => {
    if (pendingStart === null) {
      setPendingStart(key);
      return;
    }
    const a = pendingStart < key ? pendingStart : key;
    const b = pendingStart < key ? key : pendingStart;
    onApply(a, b);
  };

  // 표시할 범위: 선택 중이면 시작일(+호버 미리보기), 아니면 확정된 기간
  let rangeA = from;
  let rangeB = to || from;
  if (pendingStart !== null) {
    const other = hover ?? pendingStart;
    rangeA = pendingStart < other ? pendingStart : other;
    rangeB = pendingStart < other ? other : pendingStart;
  }

  const hint =
    pendingStart === null
      ? from
        ? `${dot(from)}${to && to !== from ? ` – ${dot(to)}` : ""} · 다시 선택하려면 시작일을 누르세요`
        : "시작일을 선택하세요"
      : "종료일을 선택하세요";

  const shift = (delta: number) =>
    setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));

  return (
    <div className="trip-search-cal" role="dialog" aria-label="기간 선택">
      <p className="trip-search-cal-hint">{hint}</p>
      <div className="trip-search-cal-head">
        <button type="button" onClick={() => shift(-1)} aria-label="이전 달">‹</button>
        <strong>{formatMonthLabel(month)}</strong>
        <button type="button" onClick={() => shift(1)} aria-label="다음 달">›</button>
      </div>
      <div className="trip-search-cal-grid" onMouseLeave={() => setHover(null)}>
        {WEEKDAYS.map((w, i) => (
          <div key={w} className={`trip-search-cal-weekday${i === 0 ? " sunday" : ""}`}>{w}</div>
        ))}
        {days.map((d) => {
          const key = toDateInputValue(d);
          const inMonth = d.getMonth() === month.getMonth();
          const n = counts.get(key) ?? 0;
          const hasRange = Boolean(rangeA);
          const selected = hasRange && key >= rangeA && key <= rangeB;
          const edge = hasRange && (key === rangeA || key === rangeB);
          const cls = [
            "trip-search-cal-day",
            !inMonth && "outside",
            d.getDay() === 0 && "sunday",
            n > 0 && "has-trip",
            n > 1 && "multi",
            selected && "in-range",
            edge && "edge",
            key === todayKey && "today",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              type="button"
              key={key}
              className={cls}
              aria-pressed={selected}
              aria-label={`${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일${n ? `, 여행 ${n}건` : ""}`}
              onClick={() => handleClick(key)}
              onMouseEnter={() => pendingStart !== null && setHover(key)}
            >
              <span>{d.getDate()}</span>
              {n > 1 && <em className="trip-search-cal-badge">{n}</em>}
            </button>
          );
        })}
      </div>
      <div className="trip-search-presets">
        <button type="button" onClick={() => onPreset("all")}>전체 기간</button>
        <button type="button" onClick={() => onPreset("year")}>올해</button>
        <button type="button" onClick={() => onPreset("recent")}>최근 1년</button>
        <button type="button" className="cancel" onClick={onCancel}>취소</button>
      </div>
    </div>
  );
}
