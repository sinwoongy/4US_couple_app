// 여행 검색용 순수 필터/정렬/집계 로직 (React 의존 없음)
import type { Trip } from "@/lib/types";
import { toDateInputValue } from "@/lib/date-utils";

export type TripFilter = {
  from: string;
  to: string;
  sidoCode: string;
  sigunguCode: string;
  keyword: string;
  tags: string[];
  minRating: number;
};

export const EMPTY_TRIP_FILTER: TripFilter = {
  from: "",
  to: "",
  sidoCode: "",
  sigunguCode: "",
  keyword: "",
  tags: [],
  minRating: 0,
};

export type TripSortMode = "newest" | "oldest" | "rating";

// 기간 겹침 판정 (YYYY-MM-DD 문자열 비교)
export function tripOverlapsPeriod(trip: Trip, from: string, to: string): boolean {
  if (from && to) return trip.dateFrom <= to && trip.dateTo >= from;
  if (from) return trip.dateTo >= from;
  if (to) return trip.dateFrom <= to;
  return true;
}

export function isFilterActive(f: TripFilter): boolean {
  return Boolean(
    f.from || f.to || f.sidoCode || f.sigunguCode || f.keyword.trim() || f.tags.length || f.minRating,
  );
}

// 활성 필터 개수 (기간/시·도/시·군·구/키워드/태그 각각/별점)
export function countActiveFilters(f: TripFilter): number {
  return (
    (f.from || f.to ? 1 : 0) +
    (f.sidoCode ? 1 : 0) +
    (f.sigunguCode ? 1 : 0) +
    (f.keyword.trim() ? 1 : 0) +
    f.tags.length +
    (f.minRating ? 1 : 0)
  );
}

export function filterTrips(trips: Trip[], filter: TripFilter): Trip[] {
  const kw = filter.keyword.trim().toLowerCase();
  return trips.filter((t) => {
    if (!tripOverlapsPeriod(t, filter.from, filter.to)) return false;
    if (filter.sidoCode && t.sidoCode !== filter.sidoCode) return false;
    if (filter.sigunguCode && t.sigunguCode !== filter.sigunguCode) return false;
    if (filter.minRating && t.rating < filter.minRating) return false;
    if (filter.tags.length && !filter.tags.some((tag) => t.tags.includes(tag))) return false;
    if (kw) {
      const hay = [t.sido, t.sigungu, ...t.places, t.food, t.impression, ...t.tags];
      if (!hay.some((s) => (s ?? "").toLowerCase().includes(kw))) return false;
    }
    return true;
  });
}

export type RegionOption = { code: string; name: string; count: number };
export type TagOption = { tag: string; count: number };

export type TripFacets = {
  sidos: RegionOption[];
  sigunguBySido: Map<string, RegionOption[]>;
  tags: TagOption[];
};

function byCountThenName(a: { count: number; name: string }, b: { count: number; name: string }) {
  return b.count - a.count || a.name.localeCompare(b.name, "ko");
}

export function buildFacets(trips: Trip[]): TripFacets {
  const sidoMap = new Map<string, RegionOption>();
  const sigunguMap = new Map<string, Map<string, RegionOption>>();
  const tagMap = new Map<string, number>();

  for (const t of trips) {
    const s = sidoMap.get(t.sidoCode) ?? { code: t.sidoCode, name: t.sido, count: 0 };
    s.count += 1;
    sidoMap.set(t.sidoCode, s);

    const inner = sigunguMap.get(t.sidoCode) ?? new Map<string, RegionOption>();
    const g = inner.get(t.sigunguCode) ?? { code: t.sigunguCode, name: t.sigungu, count: 0 };
    g.count += 1;
    inner.set(t.sigunguCode, g);
    sigunguMap.set(t.sidoCode, inner);

    for (const tag of new Set(t.tags)) tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
  }

  const sigunguBySido = new Map<string, RegionOption[]>();
  sigunguMap.forEach((inner, sidoCode) => {
    sigunguBySido.set(sidoCode, Array.from(inner.values()).sort(byCountThenName));
  });

  return {
    sidos: Array.from(sidoMap.values()).sort(byCountThenName),
    sigunguBySido,
    tags: Array.from(tagMap, ([tag, count]) => ({ tag, count })).sort(
      (a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "ko"),
    ),
  };
}

export function sortTrips(trips: Trip[], mode: TripSortMode): Trip[] {
  const arr = [...trips];
  const newest = (a: Trip, b: Trip) =>
    b.dateFrom.localeCompare(a.dateFrom) || (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
  if (mode === "newest") return arr.sort(newest);
  if (mode === "oldest") return arr.sort((a, b) => -newest(a, b));
  return arr.sort((a, b) => b.rating - a.rating || newest(a, b));
}

const MAX_TRIP_DAYS = 366;

// 해당 월의 날짜별 여행 수 (여러 날 여행은 하루씩 펼침, 로컬 날짜 계산)
export function tripDatesInMonth(trips: Trip[], year: number, month0: number): Map<string, number> {
  const result = new Map<string, number>();
  const monthStart = toDateInputValue(new Date(year, month0, 1));
  const monthEnd = toDateInputValue(new Date(year, month0 + 1, 0));

  for (const t of trips) {
    if (t.dateTo < monthStart || t.dateFrom > monthEnd) continue;
    const [fy, fm, fd] = t.dateFrom.split("-").map(Number);
    const [ty, tm, td] = t.dateTo.split("-").map(Number);
    const start = new Date(fy, fm - 1, fd);
    const end = new Date(ty, tm - 1, td);
    if ((end.getTime() - start.getTime()) / 86400000 > MAX_TRIP_DAYS) continue;
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      if (d.getFullYear() !== year || d.getMonth() !== month0) continue;
      const key = toDateInputValue(d);
      result.set(key, (result.get(key) ?? 0) + 1);
    }
  }
  return result;
}
