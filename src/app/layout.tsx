import type { Metadata, Viewport } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { Toaster } from "@/components/ui";

export const metadata: Metadata = {
  title: "MOA TAXI - 관광지 택시 합승",
  description: "같은 방향 여행자와 벤티 한 대로, 택시비는 나눠서",
  appleWebApp: { capable: true, title: "MOA TAXI", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#4f46e5",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>
        {/* 데스크톱에서도 휴대폰 화면 폭으로 보이게 하는 프레임 */}
        <div className="app-frame">{children}</div>
        <Toaster />
      </body>
    </html>
  );
}
