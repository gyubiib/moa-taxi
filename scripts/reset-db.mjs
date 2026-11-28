// npm run db:reset — 로컬 데모 DB(prisma/dev.db)를 지우고 새로 만든 뒤 데모 데이터를 넣는다.
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dbFile = path.join(root, "prisma", "dev.db");
const run = (cmd) => execSync(cmd, { cwd: root, stdio: "inherit" });

for (const f of [dbFile, `${dbFile}-journal`]) rmSync(f, { force: true });
try {
  run("npx prisma generate");
  run("npx prisma db push --skip-generate");
  run("npx tsx prisma/seed.ts");
} catch {
  rmSync(dbFile, { force: true });
  console.error("❌ 데이터베이스 준비에 실패했어요. 위 오류를 확인해 주세요.");
  process.exit(1);
}
