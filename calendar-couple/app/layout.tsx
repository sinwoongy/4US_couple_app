import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Couple Calendar",
  description: "Realtime calendar and D-day dashboard for couples.",
};

// 모바일 대응: 기기 폭 기준 렌더링 + 접근성을 위해 확대는 허용(maximumScale 5)
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
