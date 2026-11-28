"use client";

import { useEffect, useState } from "react";
import type { Trip } from "@/lib/types";
import { subscribeToTrips, fetchTrips, addTrip, updateTrip, deleteTrip } from "@/lib/trip-store";
import KoreaMap from "./KoreaMap/KoreaMap";
import RecordsPanel from "./RecordsPanel/RecordsPanel";

interface Props {
  roomCode: string;
  // 대시보드의 "다시 시도" 버튼이 누를 때마다 바뀌어 재연결을 트리거
  retryKey?: number;
}

function countUniquePeriods(trips: Trip[]): number {
  const periods = new Set(trips.map((t) => `${t.dateFrom}~${t.dateTo}`));
  return periods.size;
}

export default function TravelMap({ roomCode, retryKey = 0 }: Props) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [error, setError] = useState<string | null>(null);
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

  // 저장 직후 재조회. 실시간 이벤트가 곧 다시 반영하므로 실패해도 저장 자체는 성공으로 본다.
  const refreshTrips = async () => {
    try {
      setTrips(await fetchTrips(roomCode));
    } catch {
      // 무시 — 저장은 이미 끝났고, 연결 상태는 구독 쪽에서 처리
    }
  };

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

  return (
    // 높이는 globals.css에서 반응형으로 처리(PC: 100vh-200px / 모바일: 100dvh-120px)
    // sheet-open: 모바일 바텀시트가 열렸을 때 가려지는 범례를 CSS에서 숨기기 위한 표시
    <div className={`map-wrapper${selectedSigungu ? " sheet-open" : ""}`}>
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
        />
      )}
    </div>
  );
}
