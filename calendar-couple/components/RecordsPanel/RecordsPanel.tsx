"use client";

import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import type { ReviewAuthor, Trip, TripReview } from "@/lib/types";
import TripCard from "./TripCard";
import AddTripModal from "./AddTripModal";

// 모바일 바텀시트 스냅 지점 (뷰포트 높이 대비 비율)
const SNAP_HALF = 0.58;
const SNAP_FULL = 0.9;
// 이 높이 아래로 끌어내리면 닫는다
const CLOSE_THRESHOLD = 0.25;
// 절반/전체 스냅을 가르는 경계
const FULL_SNAP_BOUNDARY = 0.72;

interface Props {
  sidoCode: string;
  sidoName: string;
  sigunguCode: string;
  sigunguName: string;
  trips: Trip[];
  onAdd: (trip: Omit<Trip, "id" | "createdAt" | "createdBy">) => void;
  onUpdate: (id: string, trip: Omit<Trip, "id" | "createdAt" | "createdBy">) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
  reviews: TripReview[];
  myAuthor: ReviewAuthor | null;
  names: { one: string; two: string };
  onPickMe: (author: ReviewAuthor) => void;
  onSaveReview: (tripId: string, author: ReviewAuthor, payload: { rating: number; content: string }) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
}

export default function RecordsPanel({
  sidoCode,
  sidoName,
  sigunguCode,
  sigunguName,
  trips,
  onAdd,
  onUpdate,
  onDelete,
  onClose,
  reviews,
  myAuthor,
  names,
  onPickMe,
  onSaveReview,
  onDeleteReview,
}: Props) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);

  // 바텀시트 드래그 상태.
  // sheetHeight(px)는 --sheet-h로 내려보내는데, 이 변수는 모바일 미디어쿼리
  // 안에서만 참조되므로 PC 사이드 패널에는 아무 영향이 없다.
  const panelRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef({ y: 0, height: 0 });
  const [sheetHeight, setSheetHeight] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    const height = panelRef.current?.getBoundingClientRect().height ?? 0;
    dragStart.current = { y: e.clientY, height };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDragMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    // 위로 끌면(clientY 감소) 시트가 커진다
    const next = dragStart.current.height - (e.clientY - dragStart.current.y);
    const max = window.innerHeight * SNAP_FULL;
    setSheetHeight(Math.min(Math.max(next, 80), max));
  };

  const handleDragEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    setIsDragging(false);

    const height = sheetHeight ?? dragStart.current.height;
    const vh = window.innerHeight;

    if (height < vh * CLOSE_THRESHOLD) {
      onClose();
      return;
    }
    setSheetHeight(vh * (height > vh * FULL_SNAP_BOUNDARY ? SNAP_FULL : SNAP_HALF));
  };

  const sheetStyle = sheetHeight
    ? ({ "--sheet-h": `${sheetHeight}px` } as CSSProperties)
    : undefined;

  return (
    <>
      <div
        ref={panelRef}
        className={`map-records-panel${isDragging ? " dragging" : ""}`}
        style={sheetStyle}
      >
        {/* 모바일에서만 보이는 드래그 핸들 — 위로 끌면 전체화면, 아래로 끌면 닫힘 */}
        <div
          className="map-sheet-handle"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          role="separator"
          aria-label="기록 패널 크기 조절"
        >
          <span />
        </div>

        <div className="map-records-panel-header">
          <div>
            <p style={{ fontSize: 11, color: "#6366f1", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 4px" }}>
              {sidoName}
            </p>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: "#111827", margin: 0 }}>{sigunguName}</h2>
            <p style={{ fontSize: 13, color: "#9ca3af", marginTop: 4 }}>
              {trips.length > 0 ? `총 ${trips.length}개 기록` : "아직 방문 기록이 없어요"}
            </p>
          </div>
          <button
            onClick={onClose}
            style={{ fontSize: 24, color: "#d1d5db", background: "none", border: "none", cursor: "pointer", lineHeight: 1, padding: 4 }}
          >
            ×
          </button>
        </div>

        <div className="map-records-panel-body">
          {trips.length === 0 ? (
            <div className="map-empty-state">
              <div style={{ fontSize: 48, marginBottom: 12 }}>🗺️</div>
              <p style={{ color: "#6b7280", fontWeight: 500, margin: 0 }}>아직 기록이 없어요</p>
              <p style={{ color: "#9ca3af", fontSize: 13, marginTop: 4 }}>첫 번째 여행을 기록해보세요!</p>
            </div>
          ) : (
            trips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                onEdit={(t) => setEditingTrip(t)}
                onDelete={onDelete}
                reviews={reviews.filter((r) => r.tripId === trip.id)}
                myAuthor={myAuthor}
                names={names}
                onPickMe={onPickMe}
                onSaveReview={onSaveReview}
                onDeleteReview={onDeleteReview}
              />
            ))
          )}
        </div>

        <div className="map-records-panel-footer">
          <button onClick={() => setShowAddModal(true)} className="map-add-button">
            <span style={{ fontSize: 18 }}>+</span>
            <span>이 지역 기록 추가</span>
          </button>
        </div>
      </div>

      {showAddModal && (
        <AddTripModal
          sidoCode={sidoCode}
          sidoName={sidoName}
          sigunguCode={sigunguCode}
          sigunguName={sigunguName}
          onAdd={(trip) => {
            onAdd(trip);
            setShowAddModal(false);
          }}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {editingTrip && (
        <AddTripModal
          sidoCode={sidoCode}
          sidoName={sidoName}
          sigunguCode={sigunguCode}
          sigunguName={sigunguName}
          initialTrip={editingTrip}
          onUpdate={(id, trip) => {
            onUpdate(id, trip);
            setEditingTrip(null);
          }}
          onClose={() => setEditingTrip(null)}
        />
      )}
    </>
  );
}
