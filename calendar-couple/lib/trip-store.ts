import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  getSupabaseBrowserClient,
  OFFLINE_RETRY_MS,
  readCache,
  toFriendlyError,
  writeCache,
  type SyncStatus,
} from "@/lib/supabase";
import type { Trip } from "@/lib/types";
import { deletePhotos, uploadPhotos } from "@/lib/photo-store";

const FALLBACK_TRIPS_KEY = (roomCode: string) => `couple-trips-fallback:${roomCode}`;
const FALLBACK_SYNC_EVENT = "couple-trips-sync";
// 서버에서 마지막으로 받은 목록 (오프라인 시 읽기 전용으로 표시)
const CACHE_TRIPS_KEY = (roomCode: string) => `couple-trips-cache:${roomCode}`;

type TripRow = {
  id: string;
  couple_id: string;
  sido: string;
  sido_code: string;
  sigungu: string;
  sigungu_code: string;
  date_from: string;
  date_to: string;
  places: string[];
  food: string;
  impression: string;
  rating: number;
  tags: string[];
  photos: string[] | null;
  created_by: string;
  created_at: string;
};

// photos: 유지할 기존 사진 경로, newPhotos: 이번에 새로 올릴 파일
export type TripPayload = Omit<Trip, "id" | "createdAt" | "createdBy"> & { newPhotos?: File[] };

function mapTripRow(row: TripRow): Trip {
  return {
    id: row.id,
    sido: row.sido,
    sidoCode: row.sido_code,
    sigungu: row.sigungu,
    sigunguCode: row.sigungu_code,
    dateFrom: row.date_from,
    dateTo: row.date_to,
    places: row.places ?? [],
    food: row.food ?? "",
    impression: row.impression ?? "",
    rating: Number(row.rating),
    tags: row.tags ?? [],
    photos: row.photos ?? [],
    createdBy: row.created_by ?? "",
    createdAt: row.created_at,
  };
}

function stripNewPhotos({ newPhotos: _ignored, ...rest }: TripPayload): Omit<TripPayload, "newPhotos"> {
  void _ignored;
  return rest;
}

function readFallbackTrips(roomCode: string): Trip[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = window.localStorage.getItem(FALLBACK_TRIPS_KEY(roomCode));
    return saved ? (JSON.parse(saved) as Trip[]) : [];
  } catch {
    return [];
  }
}

function writeFallbackTrips(roomCode: string, trips: Trip[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(FALLBACK_TRIPS_KEY(roomCode), JSON.stringify(trips));
  window.dispatchEvent(new CustomEvent(FALLBACK_SYNC_EVENT, { detail: roomCode }));
}

// couple 행이 없으면 생성 후 id 반환. 서버 오류는 한국어 Error로 던진다.
async function ensureAndGetCoupleId(roomCode: string): Promise<string | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const { data: existing, error: selectError } = await supabase
    .from("couples")
    .select("id")
    .eq("invite_code", roomCode)
    .maybeSingle();

  if (selectError) throw toFriendlyError(selectError);
  if (existing?.id) return existing.id;

  const { data: inserted, error } = await supabase
    .from("couples")
    .insert({ invite_code: roomCode })
    .select("id")
    .single();

  if (error) throw toFriendlyError(error);
  return inserted?.id ?? null;
}

/**
 * trips 목록 직접 조회.
 * 실패 시 빈 배열이 아니라 오류를 던진다 — 빈 배열을 돌려주면
 * 연결이 잠깐 끊겼을 때 지도 색칠이 전부 사라져 보이기 때문.
 */
export async function fetchTrips(roomCode: string): Promise<Trip[]> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return readFallbackTrips(roomCode);

  const coupleId = await ensureAndGetCoupleId(roomCode);
  if (!coupleId) return [];

  const { data, error } = await supabase
    .from("trips")
    .select("*")
    .eq("couple_id", coupleId)
    .order("date_from", { ascending: false });

  if (error) throw toFriendlyError(error);

  const trips = (data ?? []).map(mapTripRow);
  writeCache(CACHE_TRIPS_KEY(roomCode), trips);
  return trips;
}

export function subscribeToTrips(
  roomCode: string,
  onChange: (trips: Trip[]) => void,
  onStatus: (status: SyncStatus) => void = () => {},
): () => void {
  const supabase = getSupabaseBrowserClient();

  if (!supabase) {
    onStatus("local");
    onChange(readFallbackTrips(roomCode));
    const storageListener = (e: StorageEvent) => {
      if (e.key === FALLBACK_TRIPS_KEY(roomCode)) onChange(readFallbackTrips(roomCode));
    };
    const customListener = (e: Event) => {
      if ((e as CustomEvent<string>).detail === roomCode) onChange(readFallbackTrips(roomCode));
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

  // 연결 실패: 캐시를 보여주고 일정 시간 뒤 자동 재시도
  const goOffline = (error: unknown) => {
    if (!active) return;
    console.warn("[trip-store] 서버 연결 실패:", error);

    const cached = readCache<Trip[]>(CACHE_TRIPS_KEY(roomCode));
    if (cached) onChange(cached);

    onStatus("offline");
    if (!retryTimer) {
      retryTimer = setTimeout(() => {
        retryTimer = null;
        void connect();
      }, OFFLINE_RETRY_MS);
    }
  };

  const syncTrips = async () => {
    try {
      const trips = await fetchTrips(roomCode);
      if (active) {
        onChange(trips);
        onStatus("connected");
      }
    } catch (error) {
      goOffline(error);
    }
  };

  const connect = async () => {
    if (!active) return;
    onStatus("connecting");

    try {
      const coupleId = await ensureAndGetCoupleId(roomCode);
      if (!coupleId || !active) return;

      await syncTrips();

      channel ??= supabase
        .channel(`couple-room:${roomCode}:trips`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "trips", filter: `couple_id=eq.${coupleId}` },
          syncTrips,
        )
        .subscribe();
    } catch (error) {
      goOffline(error);
    }
  };

  const handleOnline = () => {
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    void connect();
  };
  window.addEventListener("online", handleOnline);

  void connect();

  return () => {
    active = false;
    window.removeEventListener("online", handleOnline);
    if (retryTimer) clearTimeout(retryTimer);
    if (channel) void supabase.removeChannel(channel);
  };
}

export async function addTrip(roomCode: string, payload: TripPayload): Promise<void> {
  const supabase = getSupabaseBrowserClient();

  if (!supabase) {
    const trips = readFallbackTrips(roomCode);
    writeFallbackTrips(roomCode, [
      { ...stripNewPhotos(payload), id: crypto.randomUUID(), createdBy: "me", createdAt: new Date().toISOString() },
      ...trips,
    ]);
    return;
  }

  const coupleId = await ensureAndGetCoupleId(roomCode);
  if (!coupleId) throw new Error("커플 ID를 가져올 수 없어요.");

  const newPaths = await uploadPhotos(roomCode, payload.newPhotos ?? []);

  const { error } = await supabase.from("trips").insert({
    couple_id: coupleId,
    sido: payload.sido,
    sido_code: payload.sidoCode,
    sigungu: payload.sigungu,
    sigungu_code: payload.sigunguCode,
    date_from: payload.dateFrom,
    date_to: payload.dateTo,
    places: payload.places,
    food: payload.food,
    impression: payload.impression,
    rating: payload.rating,
    tags: payload.tags,
    photos: [...payload.photos, ...newPaths],
    created_by: "me",
  });

  if (error) {
    await deletePhotos(newPaths);
    throw toFriendlyError(error);
  }
}

export async function updateTrip(
  roomCode: string,
  tripId: string,
  payload: TripPayload,
): Promise<void> {
  const supabase = getSupabaseBrowserClient();

  if (!supabase) {
    const trips = readFallbackTrips(roomCode);
    writeFallbackTrips(
      roomCode,
      trips.map((t) => (t.id === tripId ? { ...t, ...stripNewPhotos(payload) } : t)),
    );
    return;
  }

  const coupleId = await ensureAndGetCoupleId(roomCode);
  if (!coupleId) throw new Error("커플 ID를 가져올 수 없어요.");

  const { data: current } = await supabase
    .from("trips")
    .select("photos")
    .eq("id", tripId)
    .eq("couple_id", coupleId)
    .maybeSingle();
  const oldPaths: string[] = current?.photos ?? [];
  const newPaths = await uploadPhotos(roomCode, payload.newPhotos ?? []);

  const { error } = await supabase
    .from("trips")
    .update({
      sido: payload.sido,
      sido_code: payload.sidoCode,
      sigungu: payload.sigungu,
      sigungu_code: payload.sigunguCode,
      date_from: payload.dateFrom,
      date_to: payload.dateTo,
      places: payload.places,
      food: payload.food,
      impression: payload.impression,
      rating: payload.rating,
      tags: payload.tags,
      photos: [...payload.photos, ...newPaths],
    })
    .eq("id", tripId)
    .eq("couple_id", coupleId);

  if (error) {
    await deletePhotos(newPaths);
    throw toFriendlyError(error);
  }
  // 수정에서 제거된 사진 파일 정리
  await deletePhotos(oldPaths.filter((p) => !payload.photos.includes(p)));
}

export async function deleteTrip(roomCode: string, tripId: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();

  if (!supabase) {
    const trips = readFallbackTrips(roomCode);
    writeFallbackTrips(
      roomCode,
      trips.filter((t) => t.id !== tripId),
    );
    return;
  }

  const coupleId = await ensureAndGetCoupleId(roomCode);
  if (!coupleId) throw new Error("커플 ID를 가져올 수 없어요.");

  const { data: current } = await supabase
    .from("trips")
    .select("photos")
    .eq("id", tripId)
    .eq("couple_id", coupleId)
    .maybeSingle();

  const { error } = await supabase
    .from("trips")
    .delete()
    .eq("id", tripId)
    .eq("couple_id", coupleId);

  if (error) throw toFriendlyError(error);
  await deletePhotos(current?.photos ?? []);
}
