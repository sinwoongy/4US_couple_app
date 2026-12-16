import { getSupabaseBrowserClient, toFriendlyError } from "@/lib/supabase";

export const PHOTO_BUCKET = "trip-photos";
export const MAX_PHOTOS_PER_TRIP = 10;
const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.82;

// Supabase가 설정된 경우에만 사진 저장 가능 (localStorage 폴백은 용량 문제로 미지원)
export function isPhotoStorageAvailable(): boolean {
  return getSupabaseBrowserClient() !== null;
}

// 저장된 경로 → 공개 URL
export function getPhotoUrl(path: string): string {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return "";
  return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

// 긴 변 1600px 이하 JPEG로 줄여 업로드 용량 절감
async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
  );
  if (!blob) throw new Error("사진을 처리하지 못했어요.");
  return blob;
}

// 업로드 후 저장 경로 목록 반환. 일부 실패 시 이미 올린 파일은 지우고 오류를 던진다.
export async function uploadPhotos(roomCode: string, files: File[]): Promise<string[]> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase || files.length === 0) return [];

  const uploaded: string[] = [];
  try {
    for (const file of files) {
      const blob = await compressImage(file);
      const path = `${roomCode}/${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage
        .from(PHOTO_BUCKET)
        .upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
      if (error) throw toFriendlyError(error);
      uploaded.push(path);
    }
  } catch (e) {
    await deletePhotos(uploaded);
    throw e;
  }
  return uploaded;
}

export async function deletePhotos(paths: string[]): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase || paths.length === 0) return;
  // 파일 정리 실패는 기록 저장/삭제 자체를 막지 않는다
  const { error } = await supabase.storage.from(PHOTO_BUCKET).remove(paths);
  if (error) console.warn("[photo-store] 사진 삭제 실패:", error);
}
