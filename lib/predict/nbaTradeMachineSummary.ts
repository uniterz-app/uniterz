/**
 * トレードマシン — 確定画面用の中身まとめ。
 */
import { formatSalaryUsd } from "@/lib/predict/nbaPlayerDetailPreviewMocks";
import {
  tradeMachineFrontOfficeModeLabel,
  type NbaTradeMachineFrontOfficeAction,
} from "@/lib/predict/nbaTradeMachineFrontOffice";
import {
  getTradeMachineTeamMock,
  sumYearHitsForOutgoing,
  tradeMachinePlayerBoardName,
  type NbaTradeMachineCashLeg,
  type NbaTradeMachineOutgoingPick,
  type NbaTradeMachineOutgoingPlayer,
  type NbaTradeMachineSideTotals,
} from "@/lib/predict/nbaTradeMachinePreviewMocks";

export type NbaTradeMachineSummaryAsset = {
  kind: "player" | "pick" | "cash" | "frontOffice";
  label: string;
  meta?: string;
};

export type NbaTradeMachineSummaryBlock = {
  fromTeamId: string;
  fromAbbr: string;
  toTeamId: string | null;
  toAbbr: string | null;
  /** 送り先なし（FRONT OFFICE など） */
  assets: NbaTradeMachineSummaryAsset[];
};

export type NbaTradeMachineSummarySide = {
  teamId: string;
  abbr: string;
  outgoing: number;
  incoming: number;
  postTotal: number;
  /** incoming - outgoing */
  net: number;
  outgoingLabel: string;
  incomingLabel: string;
  postLabel: string;
  netLabel: string;
  /** 出す選手の今季・来季・再来季 cap hit 合計 */
  yearOutgoing: readonly [number, number, number];
  yearOutgoingLabels: readonly [string, string, string];
};

/** 受け取る側ごとの中身（表示用） */
export type NbaTradeMachineSummaryReceive = {
  teamId: string;
  abbr: string;
  fromParts: {
    fromAbbr: string;
    assets: NbaTradeMachineSummaryAsset[];
  }[];
};

export type NbaTradeMachineSummary = {
  blocks: NbaTradeMachineSummaryBlock[];
  /** 受け取り側でまとめたもの（2チームなら左右に並べやすい） */
  receives: NbaTradeMachineSummaryReceive[];
  /** FRONT OFFICE だけのブロック */
  frontOffice: NbaTradeMachineSummaryBlock[];
  sides: NbaTradeMachineSummarySide[];
  /** 参加チーム略称（見出し用） */
  teamAbbrs: string[];
};

function findPickLabel(teamId: string, pickId: string): string {
  const team = getTradeMachineTeamMock(teamId);
  const pk = team?.draftPicks.find((p) => p.pickId === pickId);
  return pk?.label ?? pickId;
}

/** 確定シート用。出す選手・指名権・現金・FRONT OFFICE を送り先ごとに並べる */
export function buildNbaTradeMachineSummary(params: {
  teamIds: readonly string[];
  outgoingByTeam: Readonly<
    Record<string, readonly NbaTradeMachineOutgoingPlayer[]>
  >;
  pickOutByTeam: Readonly<
    Record<string, readonly NbaTradeMachineOutgoingPick[]>
  >;
  cashByTeam?: Readonly<Record<string, NbaTradeMachineCashLeg>>;
  frontOfficeByTeam?: Readonly<
    Record<string, readonly NbaTradeMachineFrontOfficeAction[]>
  >;
  sides: readonly NbaTradeMachineSideTotals[];
}): NbaTradeMachineSummary {
  const {
    teamIds,
    outgoingByTeam,
    pickOutByTeam,
    cashByTeam = {},
    frontOfficeByTeam = {},
    sides,
  } = params;

  const blockKey = (fromId: string, toId: string | null) =>
    `${fromId}→${toId ?? ""}`;
  const blockMap = new Map<string, NbaTradeMachineSummaryBlock>();

  function ensureBlock(
    fromId: string,
    toId: string | null
  ): NbaTradeMachineSummaryBlock {
    const key = blockKey(fromId, toId);
    let block = blockMap.get(key);
    if (block) return block;
    block = {
      fromTeamId: fromId,
      fromAbbr: getTradeMachineTeamMock(fromId)?.abbr ?? fromId,
      toTeamId: toId,
      toAbbr: toId ? getTradeMachineTeamMock(toId)?.abbr ?? toId : null,
      assets: [],
    };
    blockMap.set(key, block);
    return block;
  }

  for (const fromId of teamIds) {
    const team = getTradeMachineTeamMock(fromId);
    if (!team) continue;

    for (const row of outgoingByTeam[fromId] ?? []) {
      if (!row.toTeamId) continue;
      const pl = team.players.find((p) => p.playerId === row.playerId);
      if (!pl) continue;
      ensureBlock(fromId, row.toTeamId).assets.push({
        kind: "player",
        label: tradeMachinePlayerBoardName(pl),
        meta: formatSalaryUsd(pl.capHit),
      });
    }

    for (const row of pickOutByTeam[fromId] ?? []) {
      ensureBlock(fromId, row.toTeamId).assets.push({
        kind: "pick",
        label: findPickLabel(fromId, row.pickId),
      });
    }

    const cash = cashByTeam[fromId];
    if (cash && cash.amount > 0 && cash.toTeamId) {
      ensureBlock(fromId, cash.toTeamId).assets.push({
        kind: "cash",
        label: "現金",
        meta: formatSalaryUsd(cash.amount),
      });
    }

    for (const action of frontOfficeByTeam[fromId] ?? []) {
      const pl = team.players.find((p) => p.playerId === action.playerId);
      if (!pl) continue;
      const mode = tradeMachineFrontOfficeModeLabel(action.mode);
      ensureBlock(fromId, null).assets.push({
        kind: "frontOffice",
        label: tradeMachinePlayerBoardName(pl),
        meta:
          action.mode === "buyout" && action.buyoutAmount != null
            ? `${mode} · ${formatSalaryUsd(action.buyoutAmount)}`
            : mode,
      });
    }
  }

  const blocks = [...blockMap.values()].filter((b) => b.assets.length > 0);
  const frontOffice = blocks.filter((b) => !b.toTeamId);
  const tradeBlocks = blocks.filter((b) => !!b.toTeamId);

  const receiveMap = new Map<string, NbaTradeMachineSummaryReceive>();
  for (const id of teamIds) {
    receiveMap.set(id, {
      teamId: id,
      abbr: getTradeMachineTeamMock(id)?.abbr ?? id,
      fromParts: [],
    });
  }
  for (const block of tradeBlocks) {
    const toId = block.toTeamId!;
    const recv = receiveMap.get(toId);
    if (!recv) continue;
    recv.fromParts.push({
      fromAbbr: block.fromAbbr,
      assets: block.assets,
    });
  }
  const receives = [...receiveMap.values()].filter(
    (r) => r.fromParts.length > 0
  );

  const sideRows: NbaTradeMachineSummarySide[] = sides.map((s) => {
    const abbr = getTradeMachineTeamMock(s.teamId)?.abbr ?? s.teamId;
    const net = s.incoming - s.outgoing;
    const netAbs = formatSalaryUsd(Math.abs(net));
    const playerIds = (outgoingByTeam[s.teamId] ?? []).map((r) => r.playerId);
    const y0 = sumYearHitsForOutgoing({
      teamId: s.teamId,
      playerIds,
      yearIndex: 0,
    });
    const y1 = sumYearHitsForOutgoing({
      teamId: s.teamId,
      playerIds,
      yearIndex: 1,
    });
    const y2 = sumYearHitsForOutgoing({
      teamId: s.teamId,
      playerIds,
      yearIndex: 2,
    });
    return {
      teamId: s.teamId,
      abbr,
      outgoing: s.outgoing,
      incoming: s.incoming,
      postTotal: s.postTotal,
      net,
      outgoingLabel: formatSalaryUsd(s.outgoing),
      incomingLabel: formatSalaryUsd(s.incoming),
      postLabel: formatSalaryUsd(s.postTotal),
      netLabel: net === 0 ? "±$0" : net > 0 ? `+${netAbs}` : `−${netAbs}`,
      yearOutgoing: [y0, y1, y2],
      yearOutgoingLabels: [
        formatSalaryUsd(y0),
        formatSalaryUsd(y1),
        formatSalaryUsd(y2),
      ],
    };
  });

  const teamAbbrs = teamIds.map(
    (id) => getTradeMachineTeamMock(id)?.abbr ?? id
  );

  return { blocks, receives, frontOffice, sides: sideRows, teamAbbrs };
}
