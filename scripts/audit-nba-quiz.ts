/**
 * 連勝クイズの本番前監査。
 * 使い方: npx tsx --tsconfig tsconfig.json scripts/audit-nba-quiz.ts
 */
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import { fetchPlayerStatLeaders } from "@/lib/nba/playerStatLeaders/fetchPlayerStatLeadersClient";
import { fetchLeagueTeamStats } from "@/lib/nba/leagueTeamStats/fetchLeagueTeamStatsClient";
import { fetchNbaLeagueHub } from "@/lib/nba/leagueHub/fetchNbaLeagueHubClient";
import { fetchTeamRostersSnapshot } from "@/lib/nba/teamRosters/fetchTeamRostersClient";
import { fetchTeamPayrollsSnapshot } from "@/lib/nba/teamPayroll/fetchTeamPayrollClient";
import {
  fetchNbaQuizCareerKit,
  nbaQuizCareerCandidateIds,
} from "@/lib/nba/quiz/fetchNbaQuizCareerPaths";
import { fetchNbaQuizGameKit } from "@/lib/nba/quiz/fetchNbaQuizGameKit";
import { fetchNbaQuizPriorSeasonLeaders } from "@/lib/nba/quiz/fetchNbaQuizPriorSeasonLeaders";
import {
  nbaQuizBuildSalaryPool,
  nbaQuizNameMapFromLeaders,
} from "@/lib/nba/quiz/nbaQuizSalaryPool";
import { nbaQuizBuildRosterPool } from "@/lib/nba/quiz/nbaQuizRosterPool";
import { NBA_QUIZ_COUNTRY_OVERRIDES } from "@/lib/nba/quiz/nbaQuizCountryOverrides";
import {
  createNbaQuizGenerateState,
  nbaQuizGenerateNext,
  type NbaQuizGeneratePool,
} from "@/lib/nba/quiz/nbaQuizGenerate";
import type { NbaQuizQuestion } from "@/lib/nba/quiz/nbaQuizTypes";

const API = process.env.UNITERZ_API_BASE_URL?.trim() || "https://www.uniterz.app";
const N = Number(process.env.QUIZ_AUDIT_N ?? 100) || 100;

type Issue = { level: "error" | "warn"; msg: string; q?: string };

function classify(id: string): string {
  const head = id.split(":").slice(0, 2).join(":");
  return head;
}

function needsReviewDetail(q: NbaQuizQuestion): boolean {
  if (q.kind === "order") return true;
  if (q.id.startsWith("ord:")) return true;
  if (q.id.startsWith("sal:")) return true;
  if (q.id.startsWith("odd:")) return true;
  if (q.id.startsWith("gw:statc")) return true;
  if (q.id.startsWith("fr:titles")) return true;
  if (q.id.startsWith("pb:") || q.id.startsWith("ps:") || q.id.startsWith("tb:"))
    return true;
  if (q.id.startsWith("hi:") || q.id.startsWith("cnt:") || q.id.startsWith("gm:"))
    return true;
  if (q.id.startsWith("zn:")) return true;
  return false;
}

type RosterAuditRow = {
  ppg: number;
  gp: number;
  country: string | null;
  name: string;
  teamId: string;
  jerseyNumber: string | null;
};

function auditQuestion(
  q: NbaQuizQuestion,
  rosterById: Map<string, RosterAuditRow>,
  pathPeers: Map<string, string[]>
): Issue[] {
  const issues: Issue[] = [];
  const tag = `#${q.difficulty} ${classify(q.id)}`;

  if (!q.prompt?.trim()) {
    issues.push({ level: "error", msg: `${tag} prompt 空`, q: q.id });
  }
  if (!q.hints || q.hints.length === 0) {
    issues.push({ level: "error", msg: `${tag} hints 空`, q: q.id });
  } else {
    // 問題文の丸写しっぽいヒント
    const promptNorm = q.prompt.replace(/\s+/g, "");
    for (const h of q.hints) {
      const hn = h.replace(/\s+/g, "");
      if (hn.length >= 6 && promptNorm.includes(hn)) {
        issues.push({
          level: "warn",
          msg: `${tag} ヒントが問題文の繰り返し: 「${h}」`,
          q: q.prompt.slice(0, 60),
        });
      }
    }
  }

  if (q.kind === "choice") {
    const choices = q.choices ?? [];
    if (choices.length < 2) {
      issues.push({ level: "error", msg: `${tag} choices < 2`, q: q.id });
    }
    if (!q.correctChoiceId || !choices.some((c) => c.id === q.correctChoiceId)) {
      issues.push({ level: "error", msg: `${tag} correctChoiceId 不正`, q: q.id });
    }
    const ids = new Set(choices.map((c) => c.id));
    if (ids.size !== choices.length) {
      issues.push({ level: "error", msg: `${tag} choice id 重複`, q: q.id });
    }
    const labels = choices.map((c) => c.label.trim().toLowerCase()).filter(Boolean);
    if (new Set(labels).size !== labels.length) {
      issues.push({ level: "error", msg: `${tag} choice 表示名 重複`, q: q.id });
    }
  }

  if (q.kind === "order") {
    const order = q.correctOrderIds ?? [];
    const choices = q.choices ?? [];
    if (order.length < 4 || choices.length < 4) {
      issues.push({ level: "error", msg: `${tag} order 人数不足`, q: q.id });
    }
    for (const id of order) {
      const c = choices.find((x) => x.id === id);
      if (!c) {
        issues.push({ level: "error", msg: `${tag} order id が choices に無い`, q: q.id });
      } else if (!c.detail) {
        issues.push({
          level: "error",
          msg: `${tag} 並び替えレビュー用 detail 欠落: ${c.label}`,
          q: q.prompt.slice(0, 50),
        });
      }
    }
  }

  if (needsReviewDetail(q) && q.kind === "choice") {
    const missing = (q.choices ?? []).filter((c) => !c.detail);
    if (missing.length === (q.choices ?? []).length && (q.choices ?? []).length > 0) {
      // HC / arena は detail 不要
      if (!q.id.startsWith("fr:hc") && !q.id.startsWith("fr:arena") && !q.id.startsWith("vis:")) {
        issues.push({
          level: "warn",
          msg: `${tag} 全 choice に detail なし（レビューで数値が出ない）`,
          q: q.prompt.slice(0, 50),
        });
      }
    }
  }

  // easy: 低知名度チェック（選択肢の選手）
  if (q.difficulty === "easy" && q.choices) {
    for (const c of q.choices) {
      const p = rosterById.get(c.id);
      if (!p) continue;
      if (p.ppg < 12 && p.gp < 25) {
        issues.push({
          level: "warn",
          msg: `${tag} easy に低知名度候補: ${p.name} (${p.ppg.toFixed(1)}ppg / ${p.gp}gp)`,
          q: q.prompt.slice(0, 50),
        });
      }
    }
  }

  // 出身国問題: USA 多数派なのに Bahamas override 選手が USA 扱いされていないか
  if (q.id.startsWith("odd:cty:")) {
    for (const c of q.choices ?? []) {
      const override = NBA_QUIZ_COUNTRY_OVERRIDES[c.id];
      if (!override) continue;
      if (c.detail && c.detail !== override) {
        issues.push({
          level: "error",
          msg: `${tag} 国籍 override 未反映: ${c.label} detail=${c.detail} want=${override}`,
          q: q.id,
        });
      }
      const p = rosterById.get(c.id);
      if (p && p.country !== override) {
        issues.push({
          level: "error",
          msg: `${tag} roster country 未上書き: ${p.name}=${p.country}`,
          q: q.id,
        });
      }
    }
  }

  // 背番号: 「X で背番号 N」なのに他チーム選手が紛れていないか
  if (q.id.startsWith("gw:jer:") && q.kind === "choice") {
    const m = /^gw:jer:([^:]+):(.+)$/.exec(q.id);
    const teamId = m?.[1] ?? "";
    const jersey = m?.[2] ?? "";
    const rows = (q.choices ?? [])
      .map((c) => rosterById.get(c.id))
      .filter((p): p is RosterAuditRow => Boolean(p));
    const sameTeam = rows.filter((p) => p.teamId === teamId);
    const sameNumber = rows.filter((p) => p.jerseyNumber === jersey);
    const foreignWrongNumber = rows.filter(
      (p) => p.teamId !== teamId && p.jerseyNumber !== jersey
    );
    if (foreignWrongNumber.length > 0) {
      issues.push({
        level: "error",
        msg: `${tag} 背番号に他チーム・別番号: ${foreignWrongNumber
          .map((p) => `${p.name}@${p.teamId}#${p.jerseyNumber}`)
          .join(", ")}`,
        q: q.prompt.slice(0, 60),
      });
    }
    // 同チームモード想定: 全員同チームなら OK。同番号モード: 全員同番号なら OK
    if (
      sameTeam.length !== rows.length &&
      sameNumber.length !== rows.length &&
      foreignWrongNumber.length === 0
    ) {
      issues.push({
        level: "warn",
        msg: `${tag} 背番号 choices が同チームでも同番号でもない混在`,
        q: q.prompt.slice(0, 60),
      });
    }
  }

  // 移籍パス: 同じ文字列が複数選手に付くのに、正解ラベルが1人だけ
  if (q.id.startsWith("cp:") && q.kind === "playerSearch") {
    const pathLine = (q.prompt.split("\n")[0] ?? "").trim();
    const pathKey = pathLine
      .split("→")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .join("→");
    const peers = pathPeers.get(pathKey) ?? [];
    if (peers.length >= 2) {
      const label = (q.answerLabel ?? "").toLowerCase();
      const missing = peers.filter((name) => {
        const last = name.split(/\s+/).pop()?.toLowerCase() ?? "";
        return last && !label.includes(last.toLowerCase());
      });
      if (missing.length > 0) {
        issues.push({
          level: "error",
          msg: `${tag} 同じパス ${pathLine} の別選手が正解に含まれない: ${missing.join(", ")}（表示=${q.answerLabel}）`,
          q: q.id,
        });
      } else {
        issues.push({
          level: "warn",
          msg: `${tag} 曖昧パス（${peers.length}人）: ${pathLine} → ${peers.join(" / ")}`,
          q: q.id,
        });
      }
    }
    if (pathLine.split("→").length <= 2) {
      issues.push({
        level: "warn",
        msg: `${tag} 短い移籍パス（2ホップ）: ${pathLine}`,
        q: q.answerLabel,
      });
    }
  }

  // Player 9 / 空名
  if (q.answerLabel && /^player\s*\d+$/i.test(q.answerLabel.trim())) {
    issues.push({
      level: "error",
      msg: `${tag} answerLabel が Player N`,
      q: q.id,
    });
  }
  for (const c of q.choices ?? []) {
    if (/^player\s*\d+$/i.test(c.label.trim())) {
      issues.push({
        level: "error",
        msg: `${tag} choice が Player N: ${c.label}`,
        q: q.id,
      });
    }
  }

  return issues;
}

async function main() {
  console.error(`API=${API} season=${CURRENT_NBA_SEASON_KEY} N=${N}`);
  const [playersPayload, teamsPayload, hubPayload, rosters, payroll, prior, gameKit] =
    await Promise.all([
      fetchPlayerStatLeaders({ apiBaseUrl: API }),
      fetchLeagueTeamStats({ apiBaseUrl: API, season: null }),
      fetchNbaLeagueHub({ apiBaseUrl: API }),
      fetchTeamRostersSnapshot({
        apiBaseUrl: API,
        season: CURRENT_NBA_SEASON_KEY,
      }),
      fetchTeamPayrollsSnapshot({
        apiBaseUrl: API,
        season: CURRENT_NBA_SEASON_KEY,
      }),
      fetchNbaQuizPriorSeasonLeaders({ apiBaseUrl: API }),
      fetchNbaQuizGameKit({ apiBaseUrl: API }),
    ]);

  const playerBoard = playersPayload.bundle.season;
  const teams = teamsPayload.bundle.season;
  const hub = hubPayload.hub;
  const nameById = nbaQuizNameMapFromLeaders(playerBoard);
  const salaryPool = nbaQuizBuildSalaryPool(payroll.bundle, nameById);
  const rosterPlayers = nbaQuizBuildRosterPool(rosters.bundle);
  const extraIds = rosterPlayers
    .filter((p) => p.gp >= 35 && p.ppg >= 8)
    .map((p) => p.playerId);
  for (const r of rosterPlayers) {
    if (!nameById.has(r.playerId)) nameById.set(r.playerId, r.name);
  }

  console.error("career kit…");
  const careerIds = nbaQuizCareerCandidateIds(playerBoard, extraIds);
  const careerKit = await fetchNbaQuizCareerKit({
    apiBaseUrl: API,
    playerIds: careerIds,
    nameByPlayerId: nameById,
  });

  const pool: NbaQuizGeneratePool = {
    playerLeaders: playerBoard,
    teams,
    careerPaths: careerKit.paths,
    careerTrails: careerKit.trails,
    careerMemberships: careerKit.memberships,
    salaryPlayers: salaryPool.players,
    teamPayrolls: salaryPool.teams,
    zones: hub?.zones ?? [],
    value: hub?.value ?? null,
    highs: hub?.highs,
    streaks: hub?.streaks ?? null,
    counts: hub?.counts ?? null,
    hot: hub?.hot ?? [],
    cold: hub?.cold ?? [],
    ptsDelta: hub?.ptsDelta ?? null,
    milestones: hub?.milestones ?? null,
    hubPlayers: hub?.players ?? [],
    priorSeasonLeaders: prior,
    rosterPlayers,
    gameKit,
  };

  const rosterById = new Map(
    rosterPlayers.map((p) => [
      p.playerId,
      {
        ppg: p.ppg,
        gp: p.gp,
        country: p.country,
        name: p.name,
        teamId: p.teamId,
        jerseyNumber: p.jerseyNumber,
      },
    ])
  );

  // 同じ移籍パス文字列 → 選手名（生の career kit + ロスター末尾は generate 側で補正）
  const pathPeers = new Map<string, string[]>();
  for (const p of careerKit.paths) {
    const key = p.path
      .split("→")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .join("→");
    if (!key) continue;
    const list = pathPeers.get(key) ?? [];
    list.push(p.aliases[0] ?? p.id);
    pathPeers.set(key, list);
  }
  const ambiguousPaths = [...pathPeers.entries()].filter(([, names]) => names.length >= 2);

  // データ健全性
  const dataIssues: Issue[] = [];
  if (rosterPlayers.length < 300) {
    dataIssues.push({
      level: "error",
      msg: `roster が薄い: ${rosterPlayers.length}`,
    });
  }
  if (careerKit.paths.length < 10) {
    dataIssues.push({
      level: "warn",
      msg: `career paths 少ない: ${careerKit.paths.length}`,
    });
  }
  if (careerKit.trails.length < 10) {
    dataIssues.push({
      level: "warn",
      msg: `career trails 少ない: ${careerKit.trails.length}`,
    });
  }
  for (const [id, country] of Object.entries(NBA_QUIZ_COUNTRY_OVERRIDES)) {
    const p = rosterById.get(id);
    if (!p) {
      dataIssues.push({
        level: "warn",
        msg: `override 対象がロスターにいない: ${id}→${country}`,
      });
    } else if (p.country !== country) {
      dataIssues.push({
        level: "error",
        msg: `override 未適用: ${p.name} country=${p.country} want=${country}`,
      });
    } else {
      console.error(`ok override ${p.name}=${p.country}`);
    }
  }

  // 疑わしい USA（バハマ系など名前ヒントは難しいので、override 漏れだけ見る）
  const edge = rosterPlayers.find((p) =>
    p.name.toLowerCase().includes("edgecombe")
  );
  if (edge && edge.country !== "Bahamas") {
    dataIssues.push({
      level: "error",
      msg: `Edgecombe country=${edge.country}`,
    });
  }

  const state = createNbaQuizGenerateState(Math.random);
  const byDiff: Record<string, number> = {};
  const byType: Record<string, number> = {};
  const issues: Issue[] = [...dataIssues];
  let generated = 0;
  let nulls = 0;

  for (let i = 0; i < N; i += 1) {
    const q = nbaQuizGenerateNext(pool, state);
    if (!q) {
      nulls += 1;
      if (nulls >= 3) break;
      continue;
    }
    generated += 1;
    byDiff[q.difficulty] = (byDiff[q.difficulty] ?? 0) + 1;
    const t = classify(q.id);
    byType[t] = (byType[t] ?? 0) + 1;
    issues.push(...auditQuestion(q, rosterById, pathPeers));
  }

  const errors = issues.filter((x) => x.level === "error");
  const warns = issues.filter((x) => x.level === "warn");

  console.log("\n=== プール ===");
  console.log(
    `roster=${rosterPlayers.length} salary=${salaryPool.players.length} paths=${careerKit.paths.length} trails=${careerKit.trails.length} memberships=${careerKit.memberships.length} teams=${teams.length}`
  );
  console.log(`ambiguous career paths (同一文字列≥2人): ${ambiguousPaths.length}`);
  for (const [path, names] of ambiguousPaths
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 25)) {
    console.log(`  ${names.length}  ${path}  ← ${names.join(" / ")}`);
  }
  console.log("\n=== 生成 ===");
  console.log(`ok=${generated} null=${nulls}`);
  console.log("difficulty", byDiff);
  console.log("\n=== タイプ Top ===");
  for (const [k, v] of Object.entries(byType).sort((a, b) => b[1] - a[1]).slice(0, 25)) {
    console.log(`${v}\t${k}`);
  }
  console.log(`\n=== ERROR ${errors.length} ===`);
  for (const e of errors.slice(0, 50)) {
    console.log(`- ${e.msg}${e.q ? ` | ${e.q}` : ""}`);
  }
  console.log(`\n=== WARN ${warns.length} ===`);
  // 同じ文言はまとめる
  const warnCounts = new Map<string, number>();
  for (const e of warns) {
    const head = e.msg.split(":")[0] ?? e.msg;
    const key = e.msg.includes("短い移籍パス")
      ? "短い移籍パス"
      : e.msg.includes("曖昧パス")
        ? "曖昧パス"
        : e.msg.includes("easy に低知名度")
          ? "easy 低知名度"
          : e.msg.includes("ヒントが問題文")
            ? "ヒント繰り返し"
            : e.msg;
    warnCounts.set(key, (warnCounts.get(key) ?? 0) + 1);
  }
  for (const [k, v] of [...warnCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30)) {
    console.log(`- (${v}) ${k}`);
  }
  console.log("\n=== WARN サンプル（最大20） ===");
  for (const e of warns.slice(0, 20)) {
    console.log(`- ${e.msg}${e.q ? ` | ${e.q}` : ""}`);
  }

  // 本番不安の要約
  console.log("\n=== 本番前の判断材料 ===");
  const blockers: string[] = [];
  if (errors.length > 0) blockers.push(`error ${errors.length} 件あり`);
  if (careerKit.paths.length < 15) blockers.push("キャリアパスがまだ薄い");
  if ((byType["ord:salary"] ?? 0) > 0) {
    // salary order が出たとき detail 必須は上で見てる
  }
  if (generated < N * 0.9) blockers.push("生成失敗が多い");
  if (blockers.length === 0) {
    console.log("自動検査の blocker はなし。ただし TEAM 部門品質・広告実機・国籍データ全件は人手確認が必要。");
  } else {
    console.log("blocker:");
    for (const b of blockers) console.log(`- ${b}`);
  }

  if (errors.length > 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
