import { createClient, SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

function hasRequiredConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export function getSupabaseBrowserClient() {
  if (!hasRequiredConfig()) {
    return null;
  }

  // Reuse one browser client so realtime subscriptions stay stable across renders.
  browserClient ??= createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );

  return browserClient;
}

/* ── 연결 상태 / 오류 처리 공통 도구 ─────────────────────────────── */

/**
 * connecting: 서버에 접속 시도 중
 * connected : 서버와 연결됨 (실시간 동기화 동작)
 * offline   : Supabase 설정은 있지만 서버에 닿지 않음 → 자동 재시도
 * local     : Supabase 설정이 없어 이 기기(localStorage)에만 저장하는 모드
 */
export type SyncStatus = "connecting" | "connected" | "offline" | "local";

// 오프라인일 때 자동 재시도 간격
export const OFFLINE_RETRY_MS = 30_000;

const NETWORK_ERROR_PATTERNS = ["Failed to fetch", "NetworkError", "Load failed", "fetch failed"];

function rawMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  // supabase-js의 PostgrestError는 Error 인스턴스가 아닌 { message, ... } 객체
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return "";
}

export function isNetworkError(error: unknown): boolean {
  const message = rawMessage(error);
  return NETWORK_ERROR_PATTERNS.some((pattern) => message.includes(pattern));
}

/** 사용자에게 보여줄 수 있는 한국어 Error로 바꾼다. */
export function toFriendlyError(error: unknown): Error {
  if (isNetworkError(error)) {
    return new Error(
      "서버에 연결할 수 없어요. 인터넷 연결이나 Supabase 프로젝트 상태(일시정지 여부)를 확인해 주세요.",
    );
  }
  return new Error(rawMessage(error) || "알 수 없는 오류가 발생했어요.");
}

/* 마지막으로 서버에서 받은 데이터를 보관해 두는 읽기 전용 캐시.
 * 오프라인일 때 화면이 비지 않도록 보여주기만 하고, 쓰기는 하지 않는다.
 * (로컬 모드 저장소 키와 분리해 서버 데이터와 섞이지 않게 한다) */
export function readCache<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : null;
  } catch {
    return null;
  }
}

export function writeCache(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장 공간 부족 등 — 캐시는 없어도 동작에 지장 없음
  }
}
