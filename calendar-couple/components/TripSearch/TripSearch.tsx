"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Trip } from "@/lib/types";
import { toDateInputValue } from "@/lib/date-utils";
import {
  EMPTY_TRIP_FILTER,
  buildFacets,
  filterTrips,
  isFilterActive,
  sortTrips,
  type TripFilter,
  type TripSortMode,
} from "@/lib/trip-filter";
import TripSearchCalendar from "./TripSearchCalendar";
import TripResultItem from "./TripResultItem";

interface Props {
  trips: Trip[];
  open: boolean;
  onClose: () => void;
  // 필터는 부모가 보관 — 패널을 닫았다 열어도 유지된다
  filter: TripFilter;
  onFilterChange: (f: TripFilter) => void;
  onShowOnMap: (trip: Trip) => void;
}

const dot = (d: string) => d.replace(/-/g, ".");

export default function TripSearch({ trips, open, onClose, filter, onFilterChange, onShowOnMap }: Props) {
  const [sort, setSort] = useState<TripSortMode>("newest");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false); // 상세 필터(태그·별점) 접기
  const [calOpen, setCalOpen] = useState(false);
  const periodRef = useRef<HTMLDivElement>(null);

  // Esc: 달력이 열려 있으면 달력만, 아니면 패널을 닫는다
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (calOpen) setCalOpen(false);
      else onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, calOpen, onClose]);

  // 달력 바깥 클릭 시 닫기
  useEffect(() => {
    if (!calOpen) return;
    const onDown = (e: MouseEvent) => {
      if (periodRef.current && !periodRef.current.contains(e.target as Node)) setCalOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [calOpen]);

  const facets = useMemo(() => buildFacets(trips), [trips]);
  const results = useMemo(
    () => sortTrips(filterTrips(trips, filter), sort),
    [trips, filter, sort],
  );

  const patch = (p: Partial<TripFilter>) => onFilterChange({ ...filter, ...p });
  const reset = () => onFilterChange(EMPTY_TRIP_FILTER);

  const sigunguOptions = filter.sidoCode ? facets.sigunguBySido.get(filter.sidoCode) ?? [] : [];
  const sidoName = facets.sidos.find((s) => s.code === filter.sidoCode)?.name ?? "";
  const sigunguName = sigunguOptions.find((s) => s.code === filter.sigunguCode)?.name ?? "";

  // 활성 필터 칩
  const chips: { key: string; label: string; remove: () => void }[] = [];
  if (filter.from || filter.to) {
    const label =
      filter.from && filter.to
        ? filter.from === filter.to
          ? dot(filter.from)
          : `${dot(filter.from)} ~ ${dot(filter.to)}`
        : filter.from
          ? `${dot(filter.from)} 이후`
          : `${dot(filter.to)} 까지`;
    chips.push({ key: "period", label, remove: () => patch({ from: "", to: "" }) });
  }
  if (filter.sidoCode)
    chips.push({
      key: "sido",
      label: sidoName,
      remove: () => patch({ sidoCode: "", sigunguCode: "" }),
    });
  if (filter.sigunguCode)
    chips.push({ key: "sigungu", label: sigunguName, remove: () => patch({ sigunguCode: "" }) });
  if (filter.keyword.trim())
    chips.push({ key: "kw", label: `"${filter.keyword.trim()}"`, remove: () => patch({ keyword: "" }) });
  filter.tags.forEach((t) =>
    chips.push({
      key: `tag-${t}`,
      label: `#${t}`,
      remove: () => patch({ tags: filter.tags.filter((x) => x !== t) }),
    }),
  );
  if (filter.minRating)
    chips.push({ key: "rating", label: `★${filter.minRating} 이상`, remove: () => patch({ minRating: 0 }) });

  const active = isFilterActive(filter);

  const setPreset = (kind: "all" | "year" | "recent") => {
    const now = new Date();
    setCalOpen(false);
    if (kind === "all") return patch({ from: "", to: "" });
    if (kind === "year")
      return patch({ from: `${now.getFullYear()}-01-01`, to: `${now.getFullYear()}-12-31` });
    const past = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    patch({ from: toDateInputValue(past), to: toDateInputValue(now) });
  };

  const toggleTag = (tag: string) =>
    patch({
      tags: filter.tags.includes(tag) ? filter.tags.filter((t) => t !== tag) : [...filter.tags, tag],
    });

  const periodLabel = !(filter.from || filter.to)
    ? "기간 선택"
    : filter.from === filter.to || !filter.to
      ? dot(filter.from)
      : `${dot(filter.from)} – ${dot(filter.to)}`;
  const detailCount = filter.tags.length + (filter.minRating ? 1 : 0);

  return (
    <aside className={`trip-search-panel${open ? " open" : ""}`} aria-label="여행지 검색" aria-hidden={!open}>
      <div className="trip-search-panel-head">
        <h2>여행지 검색</h2>
        <button type="button" className="trip-search-close" onClick={onClose} aria-label="검색 닫기">
          ×
        </button>
      </div>

      {trips.length === 0 ? (
        <div className="trip-search-empty">
          <div className="trip-search-empty-icon">🧳</div>
          <p>아직 기록된 여행이 없어요.</p>
          <p className="sub">지도에서 지역을 눌러 첫 여행을 기록해 보세요!</p>
        </div>
      ) : (
        <div className="trip-search-body">
          <div className="trip-search-summary">
            <div className="trip-search-summary-count">
              전체 {trips.length}건 · 검색 결과 <strong>{results.length}건</strong>
            </div>
            {active && (
              <div className="trip-search-chips">
                {chips.map((c) => (
                  <button
                    type="button"
                    key={c.key}
                    className="trip-search-chip"
                    onClick={c.remove}
                    aria-label={`${c.label} 필터 해제`}
                  >
                    {c.label} <span aria-hidden="true">×</span>
                  </button>
                ))}
                <button type="button" className="trip-search-reset" onClick={reset}>
                  전체 초기화
                </button>
              </div>
            )}
          </div>

          {/* 기간 선택 */}
          <div className="trip-search-period" ref={periodRef}>
            <div className={`trip-search-period-btn${filter.from ? " set" : ""}`}>
              <button
                type="button"
                className="trip-search-period-main"
                aria-expanded={calOpen}
                onClick={() => setCalOpen((v) => !v)}
              >
                📅 {periodLabel}
              </button>
              {(filter.from || filter.to) && (
                <button
                  type="button"
                  className="trip-search-period-clear"
                  aria-label="기간 해제"
                  onClick={() => patch({ from: "", to: "" })}
                >
                  ×
                </button>
              )}
            </div>
            {calOpen && (
              <div className="trip-search-cal-pop">
                <TripSearchCalendar
                  trips={trips}
                  from={filter.from}
                  to={filter.to}
                  onApply={(from, to) => {
                    patch({ from, to });
                    setCalOpen(false);
                  }}
                  onPreset={setPreset}
                  onCancel={() => setCalOpen(false)}
                />
              </div>
            )}
          </div>

          {/* 여행지 필터 */}
          <div className="trip-search-field-row">
            <label>
              <span>시·도</span>
              <select
                value={filter.sidoCode}
                onChange={(e) => patch({ sidoCode: e.target.value, sigunguCode: "" })}
              >
                <option value="">전체</option>
                {facets.sidos.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name} ({s.count})
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>시·군·구</span>
              <select
                value={filter.sigunguCode}
                disabled={!filter.sidoCode}
                onChange={(e) => patch({ sigunguCode: e.target.value })}
              >
                <option value="">전체</option>
                {sigunguOptions.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name} ({s.count})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="trip-search-keyword">
            <span className="trip-search-sr">키워드</span>
            <input
              type="search"
              value={filter.keyword}
              placeholder="장소·음식·소감·태그 검색"
              onChange={(e) => patch({ keyword: e.target.value })}
            />
          </label>

          <button
            type="button"
            className="trip-search-detail-toggle"
            aria-expanded={detailOpen}
            onClick={() => setDetailOpen((v) => !v)}
          >
            상세 필터 {detailOpen ? "▴" : "▾"}
            {detailCount > 0 && <span className="trip-search-filter-badge">{detailCount}</span>}
          </button>
          {detailOpen && (
            <div className="trip-search-detail-filters">
              {facets.tags.length > 0 && (
                <div className="trip-search-block">
                  <span className="trip-search-label">태그</span>
                  <div className="trip-search-tags">
                    {facets.tags.map((t) => (
                      <button
                        type="button"
                        key={t.tag}
                        className={`trip-search-tag${filter.tags.includes(t.tag) ? " on" : ""}`}
                        aria-pressed={filter.tags.includes(t.tag)}
                        onClick={() => toggleTag(t.tag)}
                      >
                        #{t.tag} <small>{t.count}</small>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="trip-search-block">
                <span className="trip-search-label">최소 별점</span>
                <div className="trip-search-rating-btns">
                  {[
                    [0, "전체"],
                    [3, "★3+"],
                    [4, "★4+"],
                    [5, "★5"],
                  ].map(([v, l]) => (
                    <button
                      type="button"
                      key={v}
                      className={filter.minRating === v ? "on" : ""}
                      aria-pressed={filter.minRating === v}
                      onClick={() => patch({ minRating: v as number })}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 결과 */}
          <div className="trip-search-results-head">
            <label>
              <span className="trip-search-sr">정렬</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as TripSortMode)}>
                <option value="newest">최신순</option>
                <option value="oldest">오래된순</option>
                <option value="rating">별점순</option>
              </select>
            </label>
          </div>
          {results.length === 0 ? (
            <div className="trip-search-empty">
              <div className="trip-search-empty-icon">🔍</div>
              <p>조건에 맞는 여행이 없어요</p>
              <button type="button" className="trip-search-map-btn" onClick={reset}>
                필터 초기화
              </button>
            </div>
          ) : (
            <ul className="trip-search-list">
              {results.map((t) => (
                <TripResultItem
                  key={t.id}
                  trip={t}
                  expanded={expandedId === t.id}
                  onToggle={() => setExpandedId(expandedId === t.id ? null : t.id)}
                  onShowOnMap={onShowOnMap}
                />
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}
