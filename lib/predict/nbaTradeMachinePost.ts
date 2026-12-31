/**
 * トレードマシン — みんなの案（投稿）の表示用。
 * 保存・API はまだ。フィードカード用の型と仮データだけ。
 */

export type NbaTradeMachinePostVerdict = "pass" | "fail";

export type NbaTradeMachinePostAsset = {
  label: string;
  meta?: string;
};

export type NbaTradeMachinePostReceive = {
  teamId: string;
  abbr: string;
  fromParts: {
    fromAbbr: string;
    assets: NbaTradeMachinePostAsset[];
  }[];
};

export type NbaTradeMachinePost = {
  id: string;
  /** 投稿者の表示名 */
  authorName: string;
  /** 投稿者アイコン（無いときは頭文字） */
  authorPhotoURL?: string | null;
  createdAtMs: number;
  verdict: NbaTradeMachinePostVerdict;
  verdictTitle: string;
  /** 失敗時の一行理由 */
  failReason?: string;
  teamIds: readonly string[];
  teamAbbrs: readonly string[];
  receives: readonly NbaTradeMachinePostReceive[];
};

/** チーム略称フィルタ（Buzz と同じ） */
export function nbaTradeMachinePostMatchesTeam(
  post: NbaTradeMachinePost,
  teamAbbr: string | null | undefined
): boolean {
  if (!teamAbbr) return true;
  const needle = teamAbbr.trim().toUpperCase();
  if (!needle) return true;
  return post.teamAbbrs.some((a) => a.toUpperCase() === needle);
}

/** フィード用の仮投稿（UI 確認用） */
export const NBA_TRADE_MACHINE_POST_MOCKS: readonly NbaTradeMachinePost[] = [
  {
    id: "mock-pass-1",
    authorName: "kamiya",
    createdAtMs: Date.UTC(2026, 11, 13, 14, 20),
    verdict: "pass",
    verdictTitle: "年俸は収まる",
    teamIds: ["nba-suns", "nba-nets"],
    teamAbbrs: ["PHX", "BKN"],
    receives: [
      {
        teamId: "nba-nets",
        abbr: "BKN",
        fromParts: [
          {
            fromAbbr: "PHX",
            assets: [
              { label: "Kevin Durant", meta: "$54.7M" },
              { label: "2027 2nd" },
            ],
          },
        ],
      },
      {
        teamId: "nba-suns",
        abbr: "PHX",
        fromParts: [
          {
            fromAbbr: "BKN",
            assets: [
              { label: "Mikal Bridges", meta: "$23.3M" },
              { label: "Nic Claxton", meta: "$20.0M" },
              { label: "2028 1st" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "mock-fail-1",
    authorName: "trade_otaku",
    createdAtMs: Date.UTC(2026, 11, 13, 11, 5),
    verdict: "fail",
    verdictTitle: "受け取れる年俸を超えている",
    failReason:
      "BOS：第1エプロン以上は100%。受け取れるのは $42.1M までで、いま $51.2M 入っています。",
    teamIds: ["nba-celtics", "nba-suns"],
    teamAbbrs: ["BOS", "PHX"],
    receives: [
      {
        teamId: "nba-celtics",
        abbr: "BOS",
        fromParts: [
          {
            fromAbbr: "PHX",
            assets: [{ label: "Kevin Durant", meta: "$54.7M" }],
          },
        ],
      },
      {
        teamId: "nba-suns",
        abbr: "PHX",
        fromParts: [
          {
            fromAbbr: "BOS",
            assets: [
              { label: "Jrue Holiday", meta: "$32.4M" },
              { label: "2027 1st" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "mock-pass-2",
    authorName: "west_watcher",
    createdAtMs: Date.UTC(2026, 11, 12, 22, 40),
    verdict: "pass",
    verdictTitle: "指名権の交換は通る",
    teamIds: ["nba-lakers", "nba-mavericks"],
    teamAbbrs: ["LAL", "DAL"],
    receives: [
      {
        teamId: "nba-mavericks",
        abbr: "DAL",
        fromParts: [
          {
            fromAbbr: "LAL",
            assets: [{ label: "2028 1st" }, { label: "2029 2nd" }],
          },
        ],
      },
      {
        teamId: "nba-lakers",
        abbr: "LAL",
        fromParts: [
          {
            fromAbbr: "DAL",
            assets: [{ label: "2027 1st" }],
          },
        ],
      },
    ],
  },
];
