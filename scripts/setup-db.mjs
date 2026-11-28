// npm run dev / npm start 직전에 자동 실행된다.
// - Prisma 클라이언트가 없으면 생성
// - DB 파일이 없으면 테이블을 만들고 데모 데이터를 넣음
// - DB가 있으면 스키마 변경(필드 추가 등)을 반영. 지워지는 필드가 있어 반영할 수 없으면 db:reset 안내
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dbFile = path.join(root, "prisma", "dev.db");
const run = (cmd, quiet = false) => execSync(cmd, { cwd: root, stdio: quiet ? "pipe" : "inherit" });

// prisma generate 가 끝나면 node_modules/.prisma/client 안에 schema.prisma 사본이 생긴다
if (!existsSync(path.join(root, "node_modules", ".prisma", "client", "schema.prisma"))) {
  console.log("🔧 Prisma 클라이언트를 생성합니다...");
  run("npx prisma generate");
}

if (!existsSync(dbFile)) {
  console.log("🗄️  데이터베이스가 없어서 새로 만들고 데모 데이터를 넣습니다...");
  run("node scripts/reset-db.mjs");
} else {
  try {
    run("npx prisma db push", true); // 스키마가 바뀌었으면 클라이언트도 다시 생성
  } catch {
    console.error("\n❌ DB 구조가 바뀌어서 기존 데이터베이스를 그대로 쓸 수 없어요.");
    console.error("   npm run db:reset 을 실행하면 데이터베이스를 새로 만들고 데모 데이터를 넣어요.\n");
    process.exit(1);
  }
}
