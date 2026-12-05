import type { NextConfig } from "next";
import os from "node:os";

// 같은 와이파이에 있는 휴대폰에서 http://<내 PC IP>:3000 으로 접속해 시연할 수 있도록
// 이 컴퓨터의 로컬 IPv4 주소를 개발 서버 허용 출처에 추가한다.
const localIps = Object.values(os.networkInterfaces())
  .flat()
  .filter((n) => n && n.family === "IPv4" && !n.internal)
  .map((n) => n!.address);

const nextConfig: NextConfig = {
  // Cloudflare 임시 터널(https://xxx.trycloudflare.com)로 공개 시연할 때도 허용
  allowedDevOrigins: [...localIps, "*.trycloudflare.com"],
  // 시연 중 화면 왼쪽 아래 Next.js 표시가 버튼을 가리지 않도록 숨김 (오류는 그대로 표시됨)
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
