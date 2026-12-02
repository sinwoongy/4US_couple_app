"use client";

import { useEffect, useState } from "react";
import { createEmptyCoupleState, subscribeToCoupleRoom } from "@/lib/couple-store";
import type { SyncStatus } from "@/lib/supabase";
import type { CoupleState } from "@/lib/types";

/** 커플 방 실시간 구독: 상태, 연결 상태, 수동 재시도 */
export function useCoupleRoom(roomCode: string) {
  const [state, setState] = useState<CoupleState>(createEmptyCoupleState());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("connecting");
  // 값이 바뀌면 구독을 새로 만들어 즉시 재연결한다 (다시 시도 버튼)
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!roomCode) {
      setState(createEmptyCoupleState());
      setSyncStatus("connecting");
      return;
    }

    const unsubscribe = subscribeToCoupleRoom(roomCode, setState, setSyncStatus);

    return unsubscribe;
  }, [roomCode, retryKey]);

  const retry = () => setRetryKey((key) => key + 1);

  return { state, syncStatus, retryKey, retry };
}
