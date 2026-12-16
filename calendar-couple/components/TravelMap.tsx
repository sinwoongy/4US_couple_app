"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReviewAuthor, Trip, TripReview } from "@/lib/types";
import { subscribeToTrips, fetchTrips, addTrip, updateTrip, deleteTrip } from "@/lib/trip-store";
import {
  subscribeToReviews,
  saveReview,
  deleteReview,
  fetchReviews,
  getMyAuthor,
  setMyAuthor,
} from "@/lib/review-store";
import KoreaMap from "./KoreaMap/KoreaMap";
import RecordsPanel from "./RecordsPanel/RecordsPanel";
import TripSearch from "./TripSearch/TripSearch";
import { EMPTY_TRIP_FILTER, countActiveFilters, type TripFilter } from "@/lib/trip-filter";

interface Props {
  roomCode: string;
  // 대시보드의 "다시 시도" 버튼이 누를 때마다 바뀌어 재연결을 트리거
  retryKey?: number;
  partnerNames?: { one: string; two: string };
}

function countUniquePeriods(trips: Trip[]): number {
  const periods = new Set(trips.map((t) => `${t.dateFrom}~${t.dateTo}`));
  return periods.size;
}

export default function TravelMap({
  roomCode,
  retryKey = 0,
  partnerNames = { one: "파트너 1", two: "파트너 2" },
}: Props) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [reviews, setReviews] = useState<TripReview[]>([]);
  const [myAuthor, setMyAuthorState] = useState<ReviewAuthor | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [focusSido, setFocusSido] = useState<{ code: string; nonce: number } | null>(null);
  // 검색 패널 열림 여부와 필터는 TravelMap이 쥐고 있어 패널을 닫아도 유지된다
  const [searchOpen, setSearchOpen] = useState(false);
  const [filter, setFilter] = useState<TripFilter>(EMPTY_TRIP_FILTER);
  const [selectedSigungu, setSelectedSigungu] = useState<{
    code: string;
    name: string;
    sidoCode: string;
    sidoName: string;
  } | null>(null);

  useEffect(() => {
    // 연결 상태 안내는 대시보드 상단 배너가 맡으므로 여기선 목록만 받는다
    const unsub = subscribeToTrips(roomCode, setTrips);
    return unsub;
  }, [roomCode, retryKey]);

  useEffect(() => {
    setMyAuthorState(getMyAuthor(roomCode));
    return subscribeToReviews(roomCode, setReviews);
  }, [roomCode, retryKey]);

  const handlePickMe = (author: ReviewAuthor) => {
    setMyAuthor(roomCode, author);
    setMyAuthorState(author);
  };

  const handleSaveReview = async (
    tripId: string,
    author: ReviewAuthor,
    payload: { rating: number; content: string },
  ) => {
    try {
      setError(null);
      await saveReview(roomCode, tripId, author, payload);
      setReviews(await fetchReviews(roomCode));
    } catch (e) {
      setError(e instanceof Error ? e.message : "후기 저장에 실패했어요.");
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    try {
      setError(null);
      await deleteReview(roomCode, reviewId);
      setReviews(await fetchReviews(roomCode));
    } catch (e) {
      setError(e instanceof Error ? e.message : "후기 삭제에 실패했어요.");
    }
  };

  // 저장 직후 재조회. 실시간 이벤트가 곧 다시 반영하므로 실패해도 저장 자체는 성공으로 본다.
  const refreshTrips = async () => {
    try {
      setTrips(await fetchTrips(roomCode));
    } catch {
      // 무시 — 저장은 이미 끝났고, 연결 상태는 구독 쪽에서 처리
    }
  };

  // 방문 횟수에 영향을 주는 값(지역 + 기간)만 모은 지도 갱신용 키.
  // 소감·별점만 수정할 때는 바뀌지 않아 지도를 불필요하게 다시 그리지 않는다.
  const visitKey = useMemo(
    () =>
      trips
        .map((t) => `${t.sigunguCode}:${t.dateFrom}~${t.dateTo}`)
        .sort()
        .join("|"),
    [trips],
  );

  const getSidoVisitCount = (sidoCode: string) =>
    countUniquePeriods(trips.filter((t) => t.sidoCode === sidoCode));

  const getSigunguVisitCount = (sigunguCode: string) =>
    countUniquePeriods(trips.filter((t) => t.sigunguCode === sigunguCode));

  const handleSigunguSelect = (sigunguCode: string, sigunguName: string, sidoName: string) => {
    const sidoCode = sigunguCode.slice(0, 2);
    setSelectedSigungu({ code: sigunguCode, name: sigunguName, sidoCode, sidoName });
  };

  const handleAdd = async (payload: Omit<Trip, "id" | "createdAt" | "createdBy">) => {
    try {
      setError(null);
      await addTrip(roomCode, payload);
      await refreshTrips();
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장에 실패했어요.");
    }
  };

  const handleUpdate = async (
    id: string,
    payload: Omit<Trip, "id" | "createdAt" | "createdBy">,
  ) => {
    try {
      setError(null);
      await updateTrip(roomCode, id, payload);
      await refreshTrips();
    } catch (e) {
      setError(e instanceof Error ? e.message : "수정에 실패했어요.");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      setError(null);
      await deleteTrip(roomCode, id);
      await refreshTrips();
    } catch (e) {
      setError(e instanceof Error ? e.message : "삭제에 실패했어요.");
    }
  };

  const selectedTrips = selectedSigungu
    ? trips.filter((t) => t.sigunguCode === selectedSigungu.code)
    : [];

  // 검색 결과에서 "지도에서 보기" — 해당 지역 패널을 열고 지도를 그 시·도로 이동
  const handleShowOnMap = (trip: Trip) => {
    setSelectedSigungu({
      code: trip.sigunguCode,
      name: trip.sigungu,
      sidoCode: trip.sidoCode,
      sidoName: trip.sido,
    });
    setFocusSido({ code: trip.sidoCode, nonce: Date.now() });
    // 모바일은 검색 패널이 지도를 덮으므로 닫아야 바텀시트가 보인다. PC는 열어 둔다.
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 768px)").matches) {
      setSearchOpen(false);
    }
  };

  const activeCount = countActiveFilters(filter);

  return (
    // 높이는 globals.css에서 반응형으로 처리(PC: 100vh-200px / 모바일: 100dvh-120px)
    // sheet-open: 기록 패널이 열림 / search-open: 검색 패널이 열림 (CSS에서 컨트롤 위치 조정용)
    <div
      className={`map-wrapper${selectedSigungu ? " sheet-open" : ""}${searchOpen ? " search-open" : ""}`}
    >
      {error && (
        <div className="map-error-toast">
          <span>⚠️</span>
          <span>{error}</span>
          <button onClick={() => setError(null)} aria-label="오류 닫기">
            ×
          </button>
        </div>
      )}

      <KoreaMap
        getSidoVisitCount={getSidoVisitCount}
        getSigunguVisitCount={getSigunguVisitCount}
        onSigunguSelect={handleSigunguSelect}
        visitKey={visitKey}
        focusSido={focusSido}
        onFocusConsumed={() => setFocusSido(null)}
      />

      <button
        type="button"
        className="trip-search-fab"
        aria-label="여행지 검색"
        aria-expanded={searchOpen}
        onClick={() => setSearchOpen((v) => !v)}
      >
        <span aria-hidden="true">🔍</span>
        <span className="trip-search-fab-label">여행지 검색</span>
        {activeCount > 0 && <span className="trip-search-fab-badge">{activeCount}</span>}
      </button>

      <TripSearch
        trips={trips}
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        filter={filter}
        onFilterChange={setFilter}
        onShowOnMap={handleShowOnMap}
      />

      {selectedSigungu && (
        <RecordsPanel
          sidoCode={selectedSigungu.sidoCode}
          sidoName={selectedSigungu.sidoName}
          sigunguCode={selectedSigungu.code}
          sigunguName={selectedSigungu.name}
          trips={selectedTrips}
          onAdd={handleAdd}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          onClose={() => setSelectedSigungu(null)}
          reviews={reviews}
          myAuthor={myAuthor}
          names={partnerNames}
          onPickMe={handlePickMe}
          onSaveReview={handleSaveReview}
          onDeleteReview={handleDeleteReview}
        />
      )}
    </div>
  );
}
