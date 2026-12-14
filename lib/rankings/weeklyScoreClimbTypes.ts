/** PICK UP 週間スコアの順位演出（クライアント／サーバー共通） */

export type WeeklyScoreClimbPerson = {
  rank: number;
  name: string;
  photo: string | null;
  points: number;
};

export type WeeklyScoreClimb =
  | { play: false; slotKey: string | null }
  | {
      play: true;
      slotKey: string;
      fromRank: number;
      toRank: number;
      me: { name: string; photo: string | null; points: number };
      rows: WeeklyScoreClimbPerson[];
    };

/** 演出用の 1 行（自分を toRank に差し込む） */
export type WeeklyScoreClimbDisplayRow = {
  key: string;
  rank: number;
  name: string;
  photo: string | null;
  points: number;
  isMe: boolean;
};

export function buildWeeklyScoreClimbDisplayRows(
  climb: Extract<WeeklyScoreClimb, { play: true }>
): WeeklyScoreClimbDisplayRow[] {
  const byRank = new Map<number, WeeklyScoreClimbPerson>();
  for (const row of climb.rows) {
    if (row.rank < 1 || byRank.has(row.rank)) continue;
    byRank.set(row.rank, row);
  }
  const lo = Math.max(1, Math.min(climb.fromRank, climb.toRank) - 2);
  const hi = Math.max(climb.fromRank, climb.toRank) + 2;
  const out: WeeklyScoreClimbDisplayRow[] = [];
  for (let rank = lo; rank <= hi; rank += 1) {
    if (rank === climb.toRank) {
      out.push({
        key: `me-${climb.toRank}`,
        rank: climb.toRank,
        name: climb.me.name,
        photo: climb.me.photo,
        points: climb.me.points,
        isMe: true,
      });
      continue;
    }
    const other = byRank.get(rank);
    if (!other) continue;
    out.push({
      key: `r-${other.rank}-${other.name}`,
      rank: other.rank,
      name: other.name,
      photo: other.photo,
      points: other.points,
      isMe: false,
    });
  }
  return out;
}

/** __DEV__ 確認用。本番 API が play:false のときだけ使う */
export function buildWeeklyScoreClimbDevMock(
  slotKey: string
): Extract<WeeklyScoreClimb, { play: true }> {
  const fromRank = 42;
  const toRank = 17;
  const rows: WeeklyScoreClimbPerson[] = [];
  for (let rank = 11; rank <= 48; rank += 1) {
    if (rank === toRank) continue;
    rows.push({
      rank,
      name: `Player ${rank}`,
      photo: null,
      points: Math.max(10, 200 - rank * 2.3),
    });
  }
  return {
    play: true,
    slotKey,
    fromRank,
    toRank,
    me: { name: "YOU", photo: null, points: 148.5 },
    rows,
  };
}
