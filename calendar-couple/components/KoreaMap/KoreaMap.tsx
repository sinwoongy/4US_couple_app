"use client";

import dynamic from "next/dynamic";

const KoreaMapInner = dynamic(() => import("./KoreaMapInner"), { ssr: false });

interface Props {
  getSidoVisitCount: (code: string) => number;
  getSigunguVisitCount: (code: string) => number;
  onSigunguSelect: (sigunguCode: string, sigunguName: string, sidoName: string) => void;
  // 방문 기록이 바뀔 때만 달라지는 값. 바뀌면 GeoJSON 레이어를 다시 만들어
  // 이름표·툴팁·호버 스타일이 최신 방문 횟수를 반영하게 한다.
  visitKey: string;
  focusSido?: { code: string; nonce: number } | null;
  onFocusConsumed?: () => void;
}

export default function KoreaMap(props: Props) {
  return <KoreaMapInner {...props} />;
}
