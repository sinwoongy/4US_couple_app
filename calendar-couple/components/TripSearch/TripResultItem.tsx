"use client";

import type { Trip } from "@/lib/types";

interface Props {
  trip: Trip;
  expanded: boolean;
  onToggle: () => void;
  onShowOnMap: (trip: Trip) => void;
}

function dot(d: string) {
  return d.replace(/-/g, ".");
}

export function formatTripPeriod(t: Trip) {
  if (t.dateFrom === t.dateTo) return dot(t.dateFrom);
  const sameYear = t.dateFrom.slice(0, 4) === t.dateTo.slice(0, 4);
  return `${dot(t.dateFrom)} ~ ${sameYear ? dot(t.dateTo).slice(5) : dot(t.dateTo)}`;
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="trip-search-rating" aria-label={`별점 ${rating}점`}>
      ★ {rating}
    </span>
  );
}

export default function TripResultItem({ trip, expanded, onToggle, onShowOnMap }: Props) {
  const shown = trip.places.slice(0, 3);
  const rest = trip.places.length - shown.length;

  return (
    <li className={`trip-search-item${expanded ? " expanded" : ""}`}>
      <button
        type="button"
        className="trip-search-item-head"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <div className="trip-search-item-top">
          <span className="trip-search-item-date">{formatTripPeriod(trip)}</span>
          <Stars rating={trip.rating} />
        </div>
        <div className="trip-search-item-region">
          {trip.sido} {trip.sigungu}
        </div>
        <div className="trip-search-item-places">
          {shown.length > 0 ? shown.join(" · ") : "장소 미입력"}
          {rest > 0 && ` 외 ${rest}곳`}
          {trip.tags.length > 0 && (
            <span className="trip-search-item-tagcount"> · 태그 {trip.tags.length}개</span>
          )}
        </div>
      </button>

      {expanded && (
        <div className="trip-search-detail">
          {trip.places.length > 0 && (
            <div className="trip-search-detail-row">
              <span className="trip-search-detail-label">장소</span>
              <div className="trip-search-place-list">
                {trip.places.map((p) => (
                  <a
                    key={p}
                    className="trip-search-place"
                    href={`https://map.naver.com/v5/search/${encodeURIComponent(p)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    📍 {p}
                  </a>
                ))}
              </div>
            </div>
          )}
          {trip.food && (
            <div className="trip-search-detail-row">
              <span className="trip-search-detail-label">음식</span>
              <span>{trip.food}</span>
            </div>
          )}
          {trip.impression && (
            <div className="trip-search-detail-row">
              <span className="trip-search-detail-label">소감</span>
              <span className="trip-search-impression">{trip.impression}</span>
            </div>
          )}
          {trip.tags.length > 0 && (
            <div className="trip-search-detail-row">
              <span className="trip-search-detail-label">태그</span>
              <div className="trip-search-place-list">
                {trip.tags.map((t) => (
                  <span key={t} className="trip-search-tag-static">#{t}</span>
                ))}
              </div>
            </div>
          )}
          <div className="trip-search-detail-row">
            <span className="trip-search-detail-label">별점</span>
            <Stars rating={trip.rating} />
          </div>
          <button type="button" className="trip-search-map-btn" onClick={() => onShowOnMap(trip)}>
            🗺️ 지도에서 보기
          </button>
        </div>
      )}
    </li>
  );
}
