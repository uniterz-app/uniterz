// See docs/admin-revocation.md. No credentials are loaded from disk by this script.
import { parseRevocation, revokeAdmin } from "../lib/admin/revokeAdmin";
import { getAdminAuth } from "../lib/firebaseAdmin";

async function main() {
  const project = process.env.FIREBASE_PROJECT_ID;
  const plan = parseRevocation(process.argv.slice(2), project);
  if (!process.env.FIREBASE_CLIENT_EMAIL?.endsWith("@" + project + ".iam.gserviceaccount.com")
      || process.env.FIREBASE_AUTH_EMULATOR_HOST)
    throw Error("check-project-and-credentials");
  const result = await revokeAdmin(getAdminAuth(), plan);
  console.log(result === "dry-run" ? "事前確認成功。変更なし。" : "管理者権限を解除し、更新トークンを失効しました。");
}

main().catch((error: unknown) => {
  const reason = error instanceof Error ? error.message : "";
  // Never print raw SDK errors, account data or credentials.
  const known = [
    "invalid-project", "two-distinct-uids-required", "invalid-confirmation",
    "protected-target", "unlisted-remaining-admin", "remaining-admin-not-active",
    "target-not-admin", "check-project-and-credentials", "claims-written-check-session-and-claims",
  ];
  console.error(known.includes(reason) ? reason : "Firebase処理に失敗。変更状況を確認してください。");
  process.exitCode = 1;
});
