"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, GeoJSON, useMap } from "react-leaflet";
import type { GeoJsonObject, Feature } from "geojson";
import L from "leaflet";
import type { Layer, LeafletMouseEvent, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { GeoFeatureProperties } from "@/lib/types";
import { mergeSimpleCityDistricts } from "@/utils/mergeSimpleCities";

const INDIGO_SCALE = ["#FFFFFF", "#E0E7FF", "#A5B4FC", "#818CF8", "#6366F1", "#4F46E5"];

function getVisitColor(count: number): string {
  if (count === 0) return "#FFFFFF";
  return INDIGO_SCALE[Math.min(count, 5)];
}

interface Props {
  getSidoVisitCount: (code: string) => number;
  getSigunguVisitCount: (code: string) => number;
  onSigunguSelect: (sigunguCode: string, sigunguName: string, sidoName: string) => void;
  // 방문 기록이 바뀔 때만 달라지는 값. 바뀌면 GeoJSON 레이어를 다시 만들어
  // 이름표·툴팁·호버 스타일이 최신 방문 횟수를 반영하게 한다.
  visitKey: string;
  // 외부(검색 탭)에서 특정 시·도로 들어가 달라는 일회성 요청. nonce로 같은 코드도 재요청 가능.
  focusSido?: { code: string; nonce: number } | null;
  // 요청을 처리한 뒤 호출 — 이후 수동 "전국 지도로" 리셋이 덮어써지지 않게 한다
  onFocusConsumed?: () => void;
}

function MapResetButton({
  selectedSido,
  onReset,
}: {
  selectedSido: string | null;
  onReset: () => void;
}) {
  if (!selectedSido) return null;
  return (
    <div className="map-reset-button-wrap">
      <button
        onClick={onReset}
        style={{
          display: "flex", alignItems: "center", gap: 8,
          background: "white", border: "1px solid #e5e7eb",
          borderRadius: 8, padding: "8px 12px",
          fontSize: 13, fontWeight: 500, color: "#374151",
          boxShadow: "0 1px 2px rgba(0,0,0,0.05)", cursor: "pointer",
        }}
      >
        ← 전국 지도로
      </button>
    </div>
  );
}

const KOREA_BOUNDS = [
  [30.5, 120.0],
  [42.5, 135.5],
] as [[number, number], [number, number]];

function FitBoundsOnSelect({ feature }: { feature: Feature | null }) {
  const map = useMap();
  useEffect(() => {
    if (!feature) return;
    try {
      const layer = L.geoJSON(feature as GeoJsonObject);
      const bounds = layer.getBounds();
      const koreaBounds = L.latLngBounds(KOREA_BOUNDS[0], KOREA_BOUNDS[1]);
      const clamped = L.latLngBounds(
        [
          Math.max(bounds.getSouth(), koreaBounds.getSouth()),
          Math.max(bounds.getWest(), koreaBounds.getWest()),
        ],
        [
          Math.min(bounds.getNorth(), koreaBounds.getNorth()),
          Math.min(bounds.getEast(), koreaBounds.getEast()),
        ],
      );
      map.fitBounds(clamped, { padding: [30, 30], duration: 0.6 });
    } catch {}
  }, [feature, map]);
  return null;
}

function FitKorea() {
  const map = useMap();
  useEffect(() => {
    map.setView([36.5, 127.8], 7);
  }, [map]);
  return null;
}

function SetMaxBounds({ feature }: { feature: Feature | null }) {
  const map = useMap();
  useEffect(() => {
    if (feature) {
      const layer = L.geoJSON(feature as GeoJsonObject);
      map.setMaxBounds(layer.getBounds().pad(0.4));
    } else {
      map.setMaxBounds(L.latLngBounds(KOREA_BOUNDS[0], KOREA_BOUNDS[1]));
    }
  }, [feature, map]);
  return null;
}

export default function KoreaMapInner({
  getSidoVisitCount,
  getSigunguVisitCount,
  onSigunguSelect,
  visitKey,
  focusSido,
  onFocusConsumed,
}: Props) {
  const [sidoGeoJSON, setSidoGeoJSON] = useState<GeoJsonObject | null>(null);
  const [sigunguGeoJSON, setSigunguGeoJSON] = useState<GeoJsonObject | null>(null);
  const [selectedSido, setSelectedSido] = useState<{
    code: string;
    name: string;
    feature: Feature;
  } | null>(null);
  const [resetFlag, setResetFlag] = useState(false);
  const mapRef = useRef<LeafletMap | null>(null);

  useEffect(() => {
    fetch("/geojson/sido.json")
      .then((r) => r.json())
      .then(setSidoGeoJSON);
    fetch("/geojson/sigungu.json")
      .then((r) => r.json())
      .then((data) => setSigunguGeoJSON(mergeSimpleCityDistricts(data)));
  }, []);

  /*
   * 선택한 시·도의 시·군·구 목록은 state가 아니라 렌더 시점에 계산한다.
   * react-leaflet의 GeoJSON은 onEachFeature(=클릭 핸들러)를 레이어가 처음 생길 때
   * 한 번만 연결하므로, 핸들러 안에서 sigunguGeoJSON을 읽으면 sido.json이 먼저
   * 도착한 경우 영원히 null을 보게 된다(시·도 클릭 시 빈 지도 버그).
   * 여기서 계산하면 sigungu.json이 늦게 와도 도착하는 즉시 다시 그려진다.
   */
  const filteredSigungu = useMemo<GeoJSON.FeatureCollection | null>(() => {
    if (!selectedSido || !sigunguGeoJSON) return null;
    const all = sigunguGeoJSON as GeoJSON.FeatureCollection;
    return {
      type: "FeatureCollection",
      features: all.features.filter((f) =>
        (f.properties as GeoFeatureProperties).code.startsWith(selectedSido.code),
      ),
    };
  }, [selectedSido, sigunguGeoJSON]);

  const handleSidoClick = (feature: Feature) => {
    const props = feature.properties as GeoFeatureProperties;
    setSelectedSido({ code: props.code, name: props.name, feature });
  };

  // 외부 포커스 요청: sido.json 로딩이 끝난 뒤 시·도 클릭과 동일하게 선택
  useEffect(() => {
    if (!focusSido || !sidoGeoJSON) return;
    const found = (sidoGeoJSON as GeoJSON.FeatureCollection).features.find(
      (f) => (f.properties as GeoFeatureProperties).code === focusSido.code,
    );
    if (found) handleSidoClick(found as Feature);
    onFocusConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusSido, sidoGeoJSON]);

  const handleReset = () => {
    setSelectedSido(null);
    setResetFlag((v) => !v);
  };

  const sidoStyle = (feature?: Feature) => {
    const props = feature?.properties as GeoFeatureProperties | undefined;
    const count = props ? getSidoVisitCount(props.code) : 0;
    return {
      fillColor: getVisitColor(count),
      weight: 1.5,
      color: "#94A3B8",
      fillOpacity: count > 0 ? 0.85 : 0.4,
    };
  };

  const sigunguStyle = (feature?: Feature) => {
    const props = feature?.properties as GeoFeatureProperties | undefined;
    const count = props ? getSigunguVisitCount(props.code) : 0;
    return {
      fillColor: getVisitColor(count),
      weight: 1,
      color: "#94A3B8",
      fillOpacity: count > 0 ? 0.85 : 0.3,
    };
  };

  const onEachSido = (feature: Feature, layer: Layer) => {
    const props = feature.properties as GeoFeatureProperties;
    const count = getSidoVisitCount(props.code);
    const textColor = count >= 3 ? "white" : "#1e293b";

    layer.bindTooltip(`<span style="color:${textColor}">${props.name}</span>`, {
      permanent: true,
      direction: "center",
      className: "leaflet-label-sido",
    });

    layer.on({
      mouseover: (e: LeafletMouseEvent) => {
        const l = e.target;
        l.setStyle({ weight: 2.5, color: "#6366F1", fillOpacity: count > 0 ? 0.95 : 0.6 });
        if (count > 0) {
          l.setTooltipContent(
            `<span style="color:${textColor}">${props.name}<br/><small>${count}번 방문</small></span>`,
          );
        }
      },
      mouseout: (e: LeafletMouseEvent) => {
        const l = e.target;
        l.setStyle(sidoStyle(feature));
        l.setTooltipContent(`<span style="color:${textColor}">${props.name}</span>`);
      },
      click: () => handleSidoClick(feature),
    });
  };

  const onEachSigungu = (feature: Feature, layer: Layer) => {
    const props = feature.properties as GeoFeatureProperties;
    const count = getSigunguVisitCount(props.code);
    const textColor = count >= 3 ? "white" : "#1e293b";

    layer.bindTooltip(`<span style="color:${textColor}">${props.name}</span>`, {
      permanent: true,
      direction: "center",
      className: "leaflet-label-sigungu",
    });

    layer.on({
      mouseover: (e: LeafletMouseEvent) => {
        const l = e.target;
        l.setStyle({ weight: 2, color: "#6366F1", fillOpacity: count > 0 ? 0.95 : 0.5 });
        if (count > 0) {
          l.setTooltipContent(
            `<span style="color:${textColor}">${props.name}<br/><small>${count}번 방문</small></span>`,
          );
        }
      },
      mouseout: (e: LeafletMouseEvent) => {
        const l = e.target;
        l.setStyle(sigunguStyle(feature));
        l.setTooltipContent(`<span style="color:${textColor}">${props.name}</span>`);
      },
      click: () => {
        if (selectedSido) {
          onSigunguSelect(props.code, props.name, selectedSido.name);
        }
      },
    });
  };

  return (
    <div className="relative w-full h-full bg-white">
      <MapResetButton selectedSido={selectedSido?.name ?? null} onReset={handleReset} />

      <MapContainer
        center={[36.5, 127.8]}
        zoom={7}
        style={{ height: "100%", width: "100%", background: "#FFFFFF" }}
        zoomControl={true}
        scrollWheelZoom={true}
        minZoom={7}
        maxBounds={KOREA_BOUNDS}
        maxBoundsViscosity={1.0}
        ref={mapRef}
      >
        {resetFlag !== undefined && !selectedSido && <FitKorea />}
        {selectedSido && <FitBoundsOnSelect feature={selectedSido.feature} />}
        <SetMaxBounds feature={selectedSido?.feature ?? null} />

        {!selectedSido && sidoGeoJSON && (
          /*
           * react-leaflet의 GeoJSON은 onEachFeature를 레이어 생성 시 한 번만 실행한다.
           * 그래서 이름표 글자색, "N번 방문" 툴팁, 호버 해제 시 스타일이 처음 값에
           * 고정된다. visitKey를 key에 넣어 방문 기록이 바뀌면 레이어를 새로 만든다.
           */
          <GeoJSON
            key={`sido-${visitKey}`}
            data={sidoGeoJSON}
            style={sidoStyle}
            onEachFeature={onEachSido}
          />
        )}

        {selectedSido && filteredSigungu && (
          <GeoJSON
            key={`sigungu-${selectedSido.code}-${visitKey}`}
            data={filteredSigungu}
            style={sigunguStyle}
            onEachFeature={onEachSigungu}
          />
        )}
      </MapContainer>

      {/* 범례 */}
      <div className="map-legend">
        <p className="map-legend-title">방문 횟수</p>
        <div className="map-legend-list">
          {[
            { label: "미방문", color: "#FFFFFF", border: true },
            { label: "1회", color: "#E0E7FF" },
            { label: "2회", color: "#A5B4FC" },
            { label: "3회", color: "#818CF8" },
            { label: "4회", color: "#6366F1" },
            { label: "5회+", color: "#4F46E5" },
          ].map(({ label, color, border }) => (
            <div key={label} className="map-legend-item">
              <div
                className="map-legend-dot"
                style={{ backgroundColor: color, border: border ? "1px solid #d1d5db" : "none" }}
              />
              <span className="map-legend-label">{label}</span>
            </div>
          ))}
        </div>
      </div>

      {selectedSido && (
        <div className="map-sido-badge">
          {selectedSido.name} — 시·군·구를 클릭하세요
        </div>
      )}
    </div>
  );
}
