"use client";

import type { SyncStatus } from "@/lib/supabase";
import type { FeedbackMessage } from "./dashboardShared";

export const SYNC_STATUS_LABEL: Record<SyncStatus, string> = {
  connecting: "연결 중…",
  connected: "연결됨",
  offline: "연결 실패",
  local: "이 기기에만 저장",
};

/** 서버에 닿지 않을 때 상단에 띄우는 안내 + 수동 재시도 */
export function OfflineBanner({ hasData, onRetry }: { hasData: boolean; onRetry: () => void }) {
  return (
    <div role="alert" className="offline-banner">
      <div>
        <strong>서버에 연결할 수 없어요</strong>
        <p>
          {hasData
            ? "마지막으로 불러온 내용을 보여주고 있어요. "
            : ""}
          연결되기 전까지는 새로 저장하거나 수정할 수 없어요. 30초마다 자동으로 다시 시도해요.
        </p>
      </div>
      <button type="button" className="secondary-button" onClick={onRetry}>
        다시 시도
      </button>
    </div>
  );
}

export function FeedbackBanner({
  message,
}: {
  message: FeedbackMessage | null;
}) {
  if (!message) {
    return null;
  }

  return (
    <p aria-live="polite" className={`feedback-banner ${message.tone}`}>
      {message.text}
    </p>
  );
}
