"use client";

import { useEffect, useRef, useState } from "react";
import { KAKAO_MAP_KEY, loadKakaoMaps } from "@/lib/kakao-maps";

// 서울 시청 기준 초기 위치
const DEFAULT_CENTER = { lat: 37.5665, lng: 126.978 };

type Status = "loading" | "ready" | "no-key" | "error";

export default function KakaoMapView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>(KAKAO_MAP_KEY ? "loading" : "no-key");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!KAKAO_MAP_KEY) return;
    let cancelled = false;
    loadKakaoMaps()
      .then((kakao) => {
        if (cancelled || !containerRef.current) return;
        const map = new kakao.maps.Map(containerRef.current, {
          center: new kakao.maps.LatLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng),
          level: 8,
        });
        map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
        map.addControl(new kakao.maps.MapTypeControl(), kakao.maps.ControlPosition.TOPRIGHT);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [retry]);

  return (
    <div className="kakao-map-box">
      <div ref={containerRef} className="kakao-map-canvas" />
      {status !== "ready" && (
        <div className="kakao-map-notice">
          {status === "loading" && <p>카카오맵을 불러오는 중…</p>}
          {status === "no-key" && (
            <>
              <p>카카오맵 키가 설정되지 않았어요.</p>
              <p className="kakao-map-notice-sub">
                <code>.env.local</code>에 <code>NEXT_PUBLIC_KAKAO_MAP_KEY</code>를 넣고 서버를 다시 시작해 주세요.
              </p>
            </>
          )}
          {status === "error" && (
            <>
              <p>카카오맵을 불러오지 못했어요.</p>
              <p className="kakao-map-notice-sub">
                키 종류(JavaScript 키), 카카오맵 활성화, 사이트 도메인 등록을 확인해 주세요.
              </p>
              <button type="button" onClick={() => { setStatus("loading"); setRetry((n) => n + 1); }}>
                다시 시도
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
