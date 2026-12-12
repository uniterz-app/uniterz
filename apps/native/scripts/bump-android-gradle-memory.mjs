/**
 * EAS の prebuild が android/gradle.properties に Metaspace 512m を書く。
 * この Mac のローカル本番ビルドは KSP / lint で Metaspace が足りず落ちる。
 * eas-build-post-prebuild からだけ呼ぶ。
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const path = join(process.cwd(), "android", "gradle.properties");
if (!existsSync(path)) {
  console.log("[gradle-memory] android/gradle.properties が無いので何もしない");
  process.exit(0);
}
const before = readFileSync(path, "utf8");
const line =
  "org.gradle.jvmargs=-Xmx6g -XX:MaxMetaspaceSize=2g -XX:+HeapDumpOnOutOfMemoryError -Dfile.encoding=UTF-8";
const next = before.includes("org.gradle.jvmargs=")
  ? before.replace(/^org\.gradle\.jvmargs=.*$/m, line)
  : `${before.trimEnd()}\n${line}\n`;
if (next === before) {
  console.log("[gradle-memory] 変更なし");
  process.exit(0);
}
writeFileSync(path, next);
console.log("[gradle-memory] jvmargs を 6g / Metaspace 2g にした");
