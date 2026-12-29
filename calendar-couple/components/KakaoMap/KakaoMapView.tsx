"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { KAKAO_MAP_KEY, loadKakaoMaps } from "@/lib/kakao-maps";

// 서울 시청 기준 초기 위치
const DEFAULT_CENTER = { lat: 37.5665, lng: 126.978 };

type Status = "loading" | "ready" | "no-key" | "error";

// 카카오 장소 검색 결과 중 화면에 쓰는 필드만
export type PlaceResult = {
  id: string;
  name: string;
  category: string;
  address: string;
  roadAddress: string;
  phone: string;
  url: string;
  lat: number;
  lng: number;
};

export default function KakaoMapView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const kakaoRef = useRef<any>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const infoRef = useRef<any>(null);

  const [status, setStatus] = useState<Status>(KAKAO_MAP_KEY ? "loading" : "no-key");
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searchMsg, setSearchMsg] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!KAKAO_MAP_KEY) return;
    let cancelled = false;
    loadKakaoMaps()
      .then((kakao) => {
        if (cancelled || !containerRef.current) return;
        kakaoRef.current = kakao;
        const map = new kakao.maps.Map(containerRef.current, {
          center: new kakao.maps.LatLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng),
          level: 8,
        });
        map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
        map.addControl(new kakao.maps.MapTypeControl(), kakao.maps.ControlPosition.TOPRIGHT);
        mapRef.current = map;
        infoRef.current = new kakao.maps.InfoWindow({ zIndex: 3 });
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [retry]);

  const clearMarkers = () => {
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];
    infoRef.current?.close();
  };

  // 인포윈도우 내용은 문자열 HTML이라 장소명을 반드시 이스케이프한다
  const escapeHtml = (s: string) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

  const focusPlace = (place: PlaceResult, marker: any) => {
    const kakao = kakaoRef.current;
    const map = mapRef.current;
    if (!kakao || !map) return;
    map.panTo(new kakao.maps.LatLng(place.lat, place.lng));
    infoRef.current.setContent(
      `<div style="padding:6px 10px;font-size:12px;white-space:nowrap">${escapeHtml(place.name)}</div>`,
    );
    infoRef.current.open(map, marker);
    setActiveId(place.id);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const keyword = query.trim();
    const kakao = kakaoRef.current;
    const map = mapRef.current;
    if (!keyword || !kakao || !map) return;

    setSearchMsg("검색 중…");
    setActiveId(null);
    const ps = new kakao.maps.services.Places();
    ps.keywordSearch(keyword, (data: any[], st: string) => {
      clearMarkers();
      if (st === kakao.maps.services.Status.ZERO_RESULT) {
        setResults([]);
        setSearchMsg("검색 결과가 없어요.");
        return;
      }
      if (st !== kakao.maps.services.Status.OK) {
        setResults([]);
        setSearchMsg("검색에 실패했어요. 잠시 후 다시 시도해 주세요.");
        return;
      }
      const places: PlaceResult[] = data.map((d) => ({
        id: d.id,
        name: d.place_name,
        category: d.category_name,
        address: d.address_name,
        roadAddress: d.road_address_name,
        phone: d.phone,
        url: d.place_url,
        lat: Number(d.y),
        lng: Number(d.x),
      }));
      const bounds = new kakao.maps.LatLngBounds();
      markersRef.current = places.map((p) => {
        const pos = new kakao.maps.LatLng(p.lat, p.lng);
        bounds.extend(pos);
        const marker = new kakao.maps.Marker({ map, position: pos });
        kakao.maps.event.addListener(marker, "click", () => focusPlace(p, marker));
        return marker;
      });
      map.setBounds(bounds);
      setResults(places);
      setSearchMsg(null);
    });
  };

  const handlePick = (place: PlaceResult, index: number) => {
    const marker = markersRef.current[index];
    if (marker) focusPlace(place, marker);
  };

  return (
    <div className="kakao-map-box">
      <div ref={containerRef} className="kakao-map-canvas" />

      {status === "ready" && (
        <div className="kakao-search-panel">
          <form onSubmit={handleSearch} className="kakao-search-form">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="장소 검색 (예: 성수 카페)"
              aria-label="장소 검색"
            />
            <button type="submit">검색</button>
          </form>
          {searchMsg && <p className="kakao-search-msg">{searchMsg}</p>}
          {results.length > 0 && (
            <ul className="kakao-search-list">
              {results.map((p, i) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className={p.id === activeId ? "active" : ""}
                    onClick={() => handlePick(p, i)}
                  >
                    <strong>{p.name}</strong>
                    <span>{p.roadAddress || p.address}</span>
                    <em>{p.category.split(" > ").slice(-1)[0]}</em>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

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
              <button
                type="button"
                onClick={() => {
                  setStatus("loading");
                  setRetry((n) => n + 1);
                }}
              >
                다시 시도
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
