"use client";

import type { SyncStatus } from "@/lib/supabase";
import { SYNC_STATUS_LABEL } from "./StatusBanners";

export function DashboardHero({
  syncStatus,
  dDayLabel,
  eventCount,
}: {
  syncStatus: SyncStatus;
  dDayLabel: string;
  eventCount: number;
}) {
  return (
    <section className="hero-card">
      <div className="hero-grid">
        <div>
          <p className="eyebrow">Couple Space</p>
          <h1 className="hero-title">COUPLE CALENDAR</h1>
          <p className="hero-description">
            둘만의 일정과 기념일을 한 공간에서 정리하고, 여행 기록을 지도에 남겨요.
          </p>
        </div>

        <div className="hero-stats">
          <div className="stat-card">
            <span>실시간 연결</span>
            <strong className={`sync-status ${syncStatus}`}>
              {SYNC_STATUS_LABEL[syncStatus]}
            </strong>
          </div>
          <div className="stat-card">
            <span>D-Day</span>
            <strong>{dDayLabel}</strong>
          </div>
          <div className="stat-card">
            <span>등록된 일정</span>
            <strong>{eventCount}개</strong>
          </div>
          <div className="stat-card">
            <span>4US</span>
            <strong>♥</strong>
          </div>
        </div>
      </div>
    </section>
  );
}
