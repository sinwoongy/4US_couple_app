"use client";

export type DashboardTab = "calendar" | "map";

/* 탭 네비게이션 — 모바일에서는 상단 고정(sticky), 스타일은 globals.css */
export function DashboardTabs({
  activeTab,
  onChange,
}: {
  activeTab: DashboardTab;
  onChange: (tab: DashboardTab) => void;
}) {
  return (
    <nav className="tab-nav">
      <button
        type="button"
        onClick={() => onChange("calendar")}
        className={`tab-button ${activeTab === "calendar" ? "active" : ""}`}
        aria-pressed={activeTab === "calendar"}
      >
        📅 캘린더
      </button>
      <button
        type="button"
        onClick={() => onChange("map")}
        className={`tab-button ${activeTab === "map" ? "active" : ""}`}
        aria-pressed={activeTab === "map"}
      >
        🗺️ 여행 지도
      </button>
    </nav>
  );
}
