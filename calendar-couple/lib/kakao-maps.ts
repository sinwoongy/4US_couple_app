// 카카오맵 JavaScript SDK 로더 (클라이언트 전용)
// 키는 NEXT_PUBLIC_KAKAO_MAP_KEY (JavaScript 키). 도메인 제한이 걸리는 공개용 키라 클라이언트에 노출돼도 되지만
// 저장소에는 커밋하지 않고 .env.local / Vercel 환경변수로만 넣는다.

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    kakao?: any;
  }
}

export const KAKAO_MAP_KEY = process.env.NEXT_PUBLIC_KAKAO_MAP_KEY ?? "";

let loadPromise: Promise<any> | null = null;

export function loadKakaoMaps(): Promise<any> {
  if (!KAKAO_MAP_KEY) return Promise.reject(new Error("NO_KEY"));
  if (typeof window === "undefined") return Promise.reject(new Error("SSR"));
  if (window.kakao?.maps?.Map) return Promise.resolve(window.kakao);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    // autoload=false: 스크립트 로드 후 kakao.maps.load()로 초기화. services: 장소 검색(2단계)용.
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_MAP_KEY}&autoload=false&libraries=services`;
    script.async = true;
    script.onload = () => window.kakao.maps.load(() => resolve(window.kakao));
    script.onerror = () => {
      loadPromise = null; // 재시도 가능하게
      script.remove();
      reject(new Error("LOAD_FAILED"));
    };
    document.head.appendChild(script);
  });
  return loadPromise;
}
