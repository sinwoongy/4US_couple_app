import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  getSupabaseBrowserClient,
  OFFLINE_RETRY_MS,
  toFriendlyError,
  type SyncStatus,
} from "@/lib/supabase";
import type { ReviewAuthor, TripReview } from "@/lib/types";

const FALLBACK_KEY = (roomCode: string) => `couple-reviews-fallback:${roomCode}`;
const FALLBACK_SYNC_EVENT = "couple-reviews-sync";
const ME_KEY = (roomCode: string) => `couple-me:${roomCode}`;

type ReviewRow = {
  id: string;
  trip_id: string;
  author: ReviewAuthor;
  rating: number;
  content: string;
  created_at: string;
  updated_at: string;
};

export type ReviewPayload = { rating: number; content: string };

function mapRow(row: ReviewRow): TripReview {
  return {
    id: row.id,
    tripId: row.trip_id,
    author: row.author,
    rating: Number(row.rating),
    content: row.content ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** 이 기기에서 "나"가 누구인지 (로그인이 없어 기기에 저장) */
export function getMyAuthor(roomCode: string): ReviewAuthor | null {
  if (typeof window === "undefined") return null;
  const v = window.localStorage.getItem(ME_KEY(roomCode));
  return v === "one" || v === "two" ? v : null;
}

export function setMyAuthor(roomCode: string, author: ReviewAuthor) {
  window.localStorage.setItem(ME_KEY(roomCode), author);
}

function readFallback(roomCode: string): TripReview[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = window.localStorage.getItem(FALLBACK_KEY(roomCode));
    return saved ? (JSON.parse(saved) as TripReview[]) : [];
  } catch {
    return [];
  }
}

function writeFallback(roomCode: string, reviews: TripReview[]) {
  window.localStorage.setItem(FALLBACK_KEY(roomCode), JSON.stringify(reviews));
  window.dispatchEvent(new CustomEvent(FALLBACK_SYNC_EVENT, { detail: roomCode }));
}

async function getCoupleId(roomCode: string): Promise<string> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase 설정이 없어요.");
  const { data, error } = await supabase
    .from("couples")
    .select("id")
    .eq("invite_code", roomCode)
    .maybeSingle();
  if (error) throw toFriendlyError(error);
  if (!data?.id) throw new Error("커플 ID를 가져올 수 없어요.");
  return data.id;
}

export async function fetchReviews(roomCode: string): Promise<TripReview[]> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return readFallback(roomCode);
  const coupleId = await getCoupleId(roomCode);
  const { data, error } = await supabase
    .from("trip_reviews")
    .select("*")
    .eq("couple_id", coupleId);
  if (error) throw toFriendlyError(error);
  return (data ?? []).map(mapRow);
}

export function subscribeToReviews(
  roomCode: string,
  onChange: (reviews: TripReview[]) => void,
  onStatus: (status: SyncStatus) => void = () => {},
): () => void {
  const supabase = getSupabaseBrowserClient();

  if (!supabase) {
    onStatus("local");
    onChange(readFallback(roomCode));
    const storageListener = (e: StorageEvent) => {
      if (e.key === FALLBACK_KEY(roomCode)) onChange(readFallback(roomCode));
    };
    const customListener = (e: Event) => {
      if ((e as CustomEvent<string>).detail === roomCode) onChange(readFallback(roomCode));
    };
    window.addEventListener("storage", storageListener);
    window.addEventListener(FALLBACK_SYNC_EVENT, customListener);
    return () => {
      window.removeEventListener("storage", storageListener);
      window.removeEventListener(FALLBACK_SYNC_EVENT, customListener);
    };
  }

  let channel: RealtimeChannel | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let active = true;

  const sync = async () => {
    try {
      const reviews = await fetchReviews(roomCode);
      if (active) {
        onChange(reviews);
        onStatus("connected");
      }
    } catch (error) {
      // 후기 테이블이 아직 없거나 연결 실패: 빈 목록으로 두고 재시도
      console.warn("[review-store] 후기 불러오기 실패:", error);
      if (!active) return;
      onStatus("offline");
      retryTimer ??= setTimeout(() => {
        retryTimer = null;
        void connect();
      }, OFFLINE_RETRY_MS);
    }
  };

  const connect = async () => {
    if (!active) return;
    try {
      const coupleId = await getCoupleId(roomCode);
      if (!active) return;
      await sync();
      channel ??= supabase
        .channel(`couple-room:${roomCode}:trip_reviews`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "trip_reviews", filter: `couple_id=eq.${coupleId}` },
          sync,
        )
        .subscribe();
    } catch (error) {
      console.warn("[review-store] 연결 실패:", error);
      retryTimer ??= setTimeout(() => {
        retryTimer = null;
        void connect();
      }, OFFLINE_RETRY_MS);
    }
  };

  void connect();

  return () => {
    active = false;
    if (retryTimer) clearTimeout(retryTimer);
    if (channel) void supabase.removeChannel(channel);
  };
}

/** 내 후기 저장 (없으면 만들고, 있으면 덮어씀) */
export async function saveReview(
  roomCode: string,
  tripId: string,
  author: ReviewAuthor,
  payload: ReviewPayload,
): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const now = new Date().toISOString();

  if (!supabase) {
    const all = readFallback(roomCode);
    const existing = all.find((r) => r.tripId === tripId && r.author === author);
    writeFallback(
      roomCode,
      existing
        ? all.map((r) => (r.id === existing.id ? { ...r, ...payload, updatedAt: now } : r))
        : [...all, { id: crypto.randomUUID(), tripId, author, ...payload, createdAt: now, updatedAt: now }],
    );
    return;
  }

  const coupleId = await getCoupleId(roomCode);
  const { error } = await supabase.from("trip_reviews").upsert(
    {
      couple_id: coupleId,
      trip_id: tripId,
      author,
      rating: payload.rating,
      content: payload.content,
      updated_at: now,
    },
    { onConflict: "trip_id,author" },
  );
  if (error) throw toFriendlyError(error);
}

export async function deleteReview(roomCode: string, reviewId: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    writeFallback(
      roomCode,
      readFallback(roomCode).filter((r) => r.id !== reviewId),
    );
    return;
  }
  const coupleId = await getCoupleId(roomCode);
  const { error } = await supabase
    .from("trip_reviews")
    .delete()
    .eq("id", reviewId)
    .eq("couple_id", coupleId);
  if (error) throw toFriendlyError(error);
}
