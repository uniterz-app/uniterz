/**
 * __DEV__ — 携帯向けトレードマシン。
 * 公開 API の噂選手を並べ、team-detail の実ロスター／年俸で組む。
 * trade 案の自動シードはしない。年俸は 2023 CBA のマッチで見る。
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import MobilePageShell from "../../../profile/mobileScreens/MobilePageShell";
import { useBottomTabBarInsets } from "../../../../navigation/useBottomTabBarInsets";
import {
  buildNbaTradeMachineSummary,
  type NbaTradeMachineSummary,
} from "../../../../../../../lib/predict/nbaTradeMachineSummary";
import { getUniterzApiBaseUrl } from "../../submitPredictionApi";
import { fetchTeamDetailBundle } from "../../../../../../../lib/nba/teamDetail/fetchTeamDetailClient";
import {
  NBA_EAST_TEAM_IDS,
  NBA_WEST_TEAM_IDS,
} from "../../../../../../../lib/nba/nbaConferenceTeams";
import {
  capFromTeamPayroll,
  mapTeamDetailToTradeMachineTeam,
  type NbaTradeMachineBuzzPlayerRow,
} from "../../../../../../../lib/predict/nbaTradeMachineLiveKit";
import {
  TRADE_MACHINE_HOW_TO,
  computeTradeMachineSideTotals,
  getTradeMachineTeamMock,
  setTradeMachineLiveTeams,
  tradeMachineCapLinesMock,
  tradeMachineTeamSalaryForMatch,
  tradeMachineVerdictMock,
  type NbaTradeMachineCapLinesMock,
  type NbaTradeMachineCashLeg,
  type NbaTradeMachineOutgoingPick,
  type NbaTradeMachineOutgoingPlayer,
  type NbaTradeMachineTeamMock,
} from "../../../../../../../lib/predict/nbaTradeMachinePreviewMocks";
import type { NbaTradeMachineFrontOfficeAction } from "../../../../../../../lib/predict/nbaTradeMachineFrontOffice";
import {
  tradeMachineCanUseExistingTpe,
  tradeMachineCashRemaining,
  tradeMachineCreatedTpe,
} from "../../../../../../../lib/predict/nbaTradeMachineRules";
import { CURRENT_NBA_SEASON_KEY } from "../../../../../../../lib/rankings/nbaSeason";
import TradeMachineBackdropNative from "./TradeMachineBackdropNative";
import TradeMachineBoardNative from "./TradeMachineBoardNative";
import TradeMachineBuzzListNative from "./TradeMachineBuzzListNative";
import TradeMachineConfirmSheetNative from "./TradeMachineConfirmSheetNative";
import TradeMachineFrontOfficeNative from "./TradeMachineFrontOfficeNative";
import TradeMachinePlayerPickerNative from "./TradeMachinePlayerPickerNative";
import TradeMachineTeamPickerNative from "./TradeMachineTeamPickerNative";
import TradeMachineVerdictBarNative, {
  TRADE_MACHINE_VERDICT_DOCK_H,
} from "./TradeMachineVerdictBarNative";
import { fetchTradeMachineBuzzListNative } from "./fetchTradeMachineLiveKitNative";
import {
  EMPTY_TRADE_MACHINE_LEDGER_MAPS,
  fetchTradeMachineLedgerNative,
  type TradeMachineLedgerMaps,
} from "./fetchTradeMachineLedgerNative";

type Props = {
  onClose: () => void;
  /** Buzz の「マシン」タブ。見出しは親が持つ */
  embedded?: boolean;
  /**
   * チーム選択・選手・FRONT OFFICE を開いているとき true を返す。
   * 親画面の戻るが先に呼ぶ。
   */
  onRegisterBack?: (handler: (() => boolean) | null) => void;
  /**
   * 選手選択など一段深い画面にいるとき。
   * 親は Buzz タブなどを隠す。
   */
  onDepthChange?: (depth: null | { title: string }) => void;
};

type PickerState =
  | null
  | {
      kind: "team";
      slotIndex: number;
      /** TRADE から送り先追加したあと戻る */
      returnToTradeTeamId?: string;
      assignPlayerId?: string;
      assignPickId?: string;
    }
  | {
      kind: "frontOffice";
      teamId: string;
      playerId?: string;
      /** TRADE 拡張から来たら閉じたあとボードに戻る（拡張は維持） */
      returnToTrade?: boolean;
    };

const MAX_TEAMS = 3;

function pruneOutgoingPlayers(
  prev: Record<string, NbaTradeMachineOutgoingPlayer[]>,
  alive: readonly string[]
): Record<string, NbaTradeMachineOutgoingPlayer[]> {
  const aliveSet = new Set(alive);
  const next: Record<string, NbaTradeMachineOutgoingPlayer[]> = {};
  for (const [fromId, rows] of Object.entries(prev)) {
    if (!aliveSet.has(fromId)) continue;
    // 送り先が台から外れたら選手は残し、未定に戻す（相手差し替えで消えない）
    next[fromId] = rows.map((r) => {
      if (!r.toTeamId) return r;
      if (aliveSet.has(r.toTeamId) && r.toTeamId !== fromId) return r;
      return { ...r, toTeamId: "" };
    });
  }
  return next;
}

/**
 * マーケットで選んだ基準選手が outgoing から欠けていたら戻す。
 * 相手チーム操作・prune のあとに基準選手が消えるのを防ぐ。
 */
function ensureBuzzPickedOutgoing(
  prev: Record<string, NbaTradeMachineOutgoingPlayer[]>,
  buzzPickedByTeam: Readonly<Record<string, string>>,
  alive: readonly string[]
): Record<string, NbaTradeMachineOutgoingPlayer[]> {
  let next = prev;
  let changed = false;
  for (const [teamId, playerId] of Object.entries(buzzPickedByTeam)) {
    if (!playerId || !alive.includes(teamId)) continue;
    const rows = next[teamId] ?? [];
    if (rows.some((r) => r.playerId === playerId)) continue;
    if (!changed) {
      next = { ...prev };
      changed = true;
    }
    const partners = alive.filter((id) => id !== teamId);
    const toTeamId = partners.length === 1 ? partners[0]! : "";
    next[teamId] = [...rows, { playerId, toTeamId }];
  }
  return changed ? next : prev;
}

/** 送り先未定の出す行を、唯一の相手チームへ自動で付ける */
function assignPendingOutgoing(
  prev: Record<string, NbaTradeMachineOutgoingPlayer[]>,
  alive: readonly string[]
): Record<string, NbaTradeMachineOutgoingPlayer[]> {
  if (alive.length < 2) return prev;
  const next: Record<string, NbaTradeMachineOutgoingPlayer[]> = { ...prev };
  for (const fromId of alive) {
    const partners = alive.filter((id) => id !== fromId);
    if (partners.length !== 1) continue;
    const sole = partners[0]!;
    const rows = next[fromId] ?? [];
    if (!rows.some((r) => !r.toTeamId)) continue;
    next[fromId] = rows.map((r) =>
      r.toTeamId ? r : { ...r, toTeamId: sole }
    );
  }
  return next;
}

function pruneOutgoingPicks(
  prev: Record<string, NbaTradeMachineOutgoingPick[]>,
  alive: readonly string[]
): Record<string, NbaTradeMachineOutgoingPick[]> {
  const aliveSet = new Set(alive);
  const next: Record<string, NbaTradeMachineOutgoingPick[]> = {};
  for (const [fromId, rows] of Object.entries(prev)) {
    if (!aliveSet.has(fromId)) continue;
    const kept = rows.filter(
      (r) => aliveSet.has(r.toTeamId) && r.toTeamId !== fromId
    );
    next[fromId] = kept;
  }
  return next;
}

export default function TradeMachinePreviewScreenNative({
  onClose,
  embedded = false,
  onRegisterBack,
  onDepthChange,
}: Props) {
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const [slots, setSlots] = useState<(string | null)[]>([null, null]);
  const [outgoingByTeam, setOutgoingByTeam] = useState<
    Record<string, NbaTradeMachineOutgoingPlayer[]>
  >({});
  const [pickOutByTeam, setPickOutByTeam] = useState<
    Record<string, NbaTradeMachineOutgoingPick[]>
  >({});
  const [cashByTeam, setCashByTeam] = useState<
    Record<string, NbaTradeMachineCashLeg>
  >({});
  /** MORE で上書きした既存 TPE（キーがあるチームだけ台帳より優先） */
  const [existingTpeOverrideByTeam, setExistingTpeOverrideByTeam] = useState<
    Record<string, number>
  >({});
  const [ledgerMaps, setLedgerMaps] = useState<TradeMachineLedgerMaps>(
    EMPTY_TRADE_MACHINE_LEDGER_MAPS
  );
  const [frontOfficeByTeam, setFrontOfficeByTeam] = useState<
    Record<string, NbaTradeMachineFrontOfficeAction[]>
  >({});
  const [signAndTrade, setSignAndTrade] = useState(false);
  const [picker, setPicker] = useState<PickerState>(null);
  /** TRADE ページで開いているチーム（null = ボード）。ページ遷移版 */
  const [tradeTeamId, setTradeTeamId] = useState<string | null>(null);
  const [verdictOpen, setVerdictOpen] = useState(false);
  /** null = 閉 / pending = 確認中 / done = 確定済みの内容表示 */
  const [confirmPhase, setConfirmPhase] = useState<null | "pending" | "done">(
    null
  );
  const [confirmSummary, setConfirmSummary] =
    useState<NbaTradeMachineSummary | null>(null);
  const [confirmVerdictTitle, setConfirmVerdictTitle] = useState("");
  const [confirmVerdictDetail, setConfirmVerdictDetail] = useState("");
  const [confirmPassed, setConfirmPassed] = useState(true);
  const [cap, setCap] = useState<NbaTradeMachineCapLinesMock>(() =>
    tradeMachineCapLinesMock()
  );
  const [buzzRows, setBuzzRows] = useState<NbaTradeMachineBuzzPlayerRow[]>([]);
  const [buzzAsOf, setBuzzAsOf] = useState<string | null>(null);
  const [buzzLoading, setBuzzLoading] = useState(true);
  const [buzzError, setBuzzError] = useState<string | null>(null);
  /** 噂から選んだ選手（チーム → playerId）。最後に押したチームが基準スロット */
  const [buzzPickedByTeam, setBuzzPickedByTeam] = useState<
    Record<string, string>
  >({});
  const liveTeamsRef = useRef<Record<string, NbaTradeMachineTeamMock>>({});
  const [, setLiveTick] = useState(0);

  const publishLiveTeams = useCallback(
    (teams: Record<string, NbaTradeMachineTeamMock>) => {
      liveTeamsRef.current = teams;
      setTradeMachineLiveTeams(
        Object.keys(teams).length > 0 ? { ...teams } : null
      );
      setLiveTick((n) => n + 1);
    },
    []
  );

  const ensureLiveTeam = useCallback(
    async (teamId: string) => {
      if (liveTeamsRef.current[teamId]) return;
      const apiBaseUrl = getUniterzApiBaseUrl();
      if (!apiBaseUrl) return;
      try {
        const detail = await fetchTeamDetailBundle({
          teamId,
          apiBaseUrl,
          season: CURRENT_NBA_SEASON_KEY,
        });
        const mapped = mapTeamDetailToTradeMachineTeam(detail);
        if (!mapped) return;
        publishLiveTeams({
          ...liveTeamsRef.current,
          [teamId]: mapped,
        });
        const nextCap = capFromTeamPayroll(
          detail.payroll,
          CURRENT_NBA_SEASON_KEY
        );
        if (nextCap) setCap(nextCap);
      } catch {
        // モックにフォールバック
      }
    },
    [publishLiveTeams]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setBuzzLoading(true);
      setBuzzError(null);
      const [result, ledger] = await Promise.all([
        fetchTradeMachineBuzzListNative(),
        fetchTradeMachineLedgerNative(),
      ]);
      if (cancelled) return;
      if (ledger.ok) setLedgerMaps(ledger.maps);
      else setLedgerMaps(EMPTY_TRADE_MACHINE_LEDGER_MAPS);
      if (!result.ok) {
        setBuzzRows([]);
        setBuzzAsOf(null);
        setBuzzError(result.error);
        setBuzzLoading(false);
        return;
      }
      setBuzzRows(result.rows);
      setBuzzAsOf(result.asOfJst);
      setBuzzError(null);
      setBuzzLoading(false);
      publishLiveTeams({ ...result.teamsById });
    })();
    return () => {
      cancelled = true;
      setTradeMachineLiveTeams(null);
    };
  }, [publishLiveTeams]);

  /** 判定用: MORE 上書きがあれば1本、なければ台帳の複数本 */
  const existingTpesForVerdict = useMemo(() => {
    const out: Record<string, number[]> = {
      ...ledgerMaps.existingTpesByTeam,
    };
    for (const [teamId, amount] of Object.entries(existingTpeOverrideByTeam)) {
      out[teamId] = amount > 0 ? [amount] : [];
    }
    return out;
  }, [ledgerMaps.existingTpesByTeam, existingTpeOverrideByTeam]);

  const teamIds = useMemo(
    () => slots.filter((id): id is string => !!id),
    [slots]
  );

  const sides = useMemo(
    () =>
      computeTradeMachineSideTotals({
        teamIds,
        outgoingByTeam,
        cap,
        frontOfficeByTeam,
      }),
    [teamIds, outgoingByTeam, cap, frontOfficeByTeam]
  );

  const verdict = useMemo(
    () =>
      tradeMachineVerdictMock({
        teamIds,
        outgoingByTeam,
        pickOutByTeam,
        sides,
        cap,
        cashByTeam,
        existingTpesByTeam: existingTpesForVerdict,
        cashSentByTeam: ledgerMaps.cashSentByTeam,
        cashReceivedByTeam: ledgerMaps.cashReceivedByTeam,
        hardCapByTeam: ledgerMaps.hardCapByTeam,
        frontOfficeByTeam,
        signAndTrade,
      }),
    [
      teamIds,
      outgoingByTeam,
      pickOutByTeam,
      sides,
      cap,
      cashByTeam,
      existingTpesForVerdict,
      ledgerMaps.cashSentByTeam,
      ledgerMaps.cashReceivedByTeam,
      ledgerMaps.hardCapByTeam,
      frontOfficeByTeam,
      signAndTrade,
    ]
  );

  const takenTeamIds = teamIds;

  function setTeamAtSlot(
    slotIndex: number,
    teamId: string,
    opts?: {
      returnToTradeTeamId?: string;
      assignPlayerId?: string;
      assignPickId?: string;
    }
  ) {
    const previousId = slots[slotIndex];
    const nextSlots = [...slots];
    nextSlots[slotIndex] = teamId;
    const alive = nextSlots.filter((id): id is string => !!id);
    setSlots(nextSlots);
    setOutgoingByTeam((prev) => {
      let next = pruneOutgoingPlayers(prev, alive);
      if (previousId && previousId !== teamId) delete next[previousId];
      if (!next[teamId]) next[teamId] = [];
      const fromId = opts?.returnToTradeTeamId;
      const playerId = opts?.assignPlayerId;
      if (fromId && playerId && alive.includes(fromId)) {
        const without = (next[fromId] ?? []).filter(
          (r) => r.playerId !== playerId
        );
        next = {
          ...next,
          [fromId]: [...without, { playerId, toTeamId: teamId }],
        };
      }
      next = assignPendingOutgoing(next, alive);
      next = ensureBuzzPickedOutgoing(next, buzzPickedByTeam, alive);
      return next;
    });
    setPickOutByTeam((prev) => {
      let next = pruneOutgoingPicks(prev, alive);
      if (previousId && previousId !== teamId) delete next[previousId];
      if (!next[teamId]) next[teamId] = [];
      const fromId = opts?.returnToTradeTeamId;
      const pickId = opts?.assignPickId;
      if (fromId && pickId && alive.includes(fromId)) {
        const without = (next[fromId] ?? []).filter((r) => r.pickId !== pickId);
        next = {
          ...next,
          [fromId]: [...without, { pickId, toTeamId: teamId }],
        };
      }
      return next;
    });
    setFrontOfficeByTeam((prev) => {
      const next = { ...prev };
      if (previousId && previousId !== teamId) delete next[previousId];
      const aliveSet = new Set(alive);
      for (const id of Object.keys(next)) {
        if (!aliveSet.has(id)) delete next[id];
      }
      return next;
    });
    setCashByTeam((prev) => {
      const next = { ...prev };
      if (previousId && previousId !== teamId) delete next[previousId];
      const aliveSet = new Set(alive);
      for (const id of Object.keys(next)) {
        if (!aliveSet.has(id)) delete next[id];
      }
      return next;
    });
    setExistingTpeOverrideByTeam((prev) => {
      const next = { ...prev };
      if (previousId && previousId !== teamId) delete next[previousId];
      const aliveSet = new Set(alive);
      for (const id of Object.keys(next)) {
        if (!aliveSet.has(id)) delete next[id];
      }
      return next;
    });
    if (opts?.returnToTradeTeamId) {
      setTradeTeamId(opts.returnToTradeTeamId);
    }
    setPicker(null);
    void ensureLiveTeam(teamId);
  }

  function clearTeam(slotIndex: number) {
    const old = slots[slotIndex];
    if (old) {
      setBuzzPickedByTeam((prev) => {
        const next = { ...prev };
        delete next[old];
        return next;
      });
    }
    const remaining = slots
      .map((id, i) => (i === slotIndex ? null : id))
      .filter((id): id is string => !!id);
    const compacted: (string | null)[] = [...remaining];
    while (compacted.length < 2) compacted.push(null);
    setSlots(compacted.slice(0, Math.max(2, compacted.length)));
    setOutgoingByTeam((prev) => {
      const without = { ...prev };
      if (old) delete without[old];
      let next = pruneOutgoingPlayers(without, remaining);
      next = ensureBuzzPickedOutgoing(next, buzzPickedByTeam, remaining);
      return assignPendingOutgoing(next, remaining);
    });
    setPickOutByTeam((prev) => {
      const without = { ...prev };
      if (old) delete without[old];
      return pruneOutgoingPicks(without, remaining);
    });
    setFrontOfficeByTeam((prev) => {
      if (!old) return prev;
      const without = { ...prev };
      delete without[old];
      return without;
    });
    setCashByTeam((prev) => {
      if (!old) return prev;
      const without = { ...prev };
      delete without[old];
      return without;
    });
    setExistingTpeOverrideByTeam((prev) => {
      if (!old) return prev;
      const without = { ...prev };
      delete without[old];
      return without;
    });
    if (old) {
      setTradeTeamId((cur) => (cur === old ? null : cur));
    }
  }

  function addTeamSlot() {
    const empty = slots.findIndex((id) => id == null);
    if (empty >= 0) {
      setPicker({ kind: "team", slotIndex: empty });
      return;
    }
    if (slots.length >= MAX_TEAMS) return;
    setSlots((prev) => [...prev, null]);
    setPicker({ kind: "team", slotIndex: slots.length });
  }

  /**
   * 噂選手タップ: その選手を基準（先頭）にして TRADE に載せる。
   * 二人目を押したら一人目は外し、台もそのチーム基準に入れ替える。
   */
  function pickBuzzPlayer(row: NbaTradeMachineBuzzPlayerRow) {
    const teamId = row.teamId;
    void ensureLiveTeam(teamId);
    const playerId = row.playerId?.trim() || null;

    const nextSlots: (string | null)[] = [teamId, null];
    setSlots(nextSlots);
    setBuzzPickedByTeam(playerId ? { [teamId]: playerId } : {});
    setOutgoingByTeam(
      playerId
        ? { [teamId]: [{ playerId, toTeamId: "" }] }
        : { [teamId]: [] }
    );
    setPickOutByTeam({ [teamId]: [] });
    setFrontOfficeByTeam({});
    setCashByTeam({});
    setExistingTpeOverrideByTeam({});
    setTradeTeamId(null);
  }

  // スロットから外れたチームの TRADE ページは閉じる
  useEffect(() => {
    const alive = new Set(teamIds);
    setTradeTeamId((cur) => (cur && alive.has(cur) ? cur : null));
  }, [teamIds]);

  const baseTeamId = slots[0] && slots[0].length > 0 ? slots[0] : null;
  const basePlayerId = baseTeamId
    ? buzzPickedByTeam[baseTeamId] ?? null
    : null;
  /** 選んだ選手をレール先頭へ */
  const buzzRowsOrdered = useMemo(() => {
    if (!baseTeamId) return buzzRows;
    const idx = buzzRows.findIndex((r) => {
      if (r.teamId !== baseTeamId) return false;
      if (basePlayerId) return r.playerId === basePlayerId;
      return !r.playerId;
    });
    if (idx <= 0) return buzzRows;
    const picked = buzzRows[idx]!;
    return [picked, ...buzzRows.slice(0, idx), ...buzzRows.slice(idx + 1)];
  }, [buzzRows, baseTeamId, basePlayerId]);
  /** 相手チームが入ったら NOW ON MARKET は消す（基準選手の選定用） */
  const showBuzzRail = teamIds.length < 2;
  // 全30チーム（東→西）。タップでスロットへ入れる
  const marketTeamIds = useMemo((): string[] => {
    return [...NBA_EAST_TEAM_IDS, ...NBA_WEST_TEAM_IDS];
  }, []);

  function openTradePage(teamId: string) {
    setTradeTeamId(teamId);
  }

  function closeTradePage() {
    setTradeTeamId(null);
    // TRADE から戻るときにマーケット基準選手が欠けていたら戻す
    setOutgoingByTeam((prev) =>
      assignPendingOutgoing(
        ensureBuzzPickedOutgoing(prev, buzzPickedByTeam, teamIds),
        teamIds
      )
    );
  }

  /** 噂に出ているチームを空スロットへ（既に居るなら TRADE を開く） */
  function pickMarketTeam(teamId: string) {
    void ensureLiveTeam(teamId);
    if (slots.includes(teamId)) {
      openTradePage(teamId);
      return;
    }
    const empty = slots.findIndex((id) => id == null);
    if (empty >= 0) {
      setTeamAtSlot(empty, teamId);
      return;
    }
    if (slots.length < MAX_TEAMS) {
      const alive = [
        ...slots.filter((id): id is string => !!id),
        teamId,
      ];
      setSlots([...slots, teamId]);
      setOutgoingByTeam((prev) =>
        assignPendingOutgoing(
          ensureBuzzPickedOutgoing(
            { ...prev, [teamId]: prev[teamId] ?? [] },
            buzzPickedByTeam,
            alive
          ),
          alive
        )
      );
      setPickOutByTeam((prev) => ({
        ...prev,
        [teamId]: prev[teamId] ?? [],
      }));
    }
  }

  function clearBuzzPickIfNeeded(fromTeamId: string, playerId: string) {
    if (buzzPickedByTeam[fromTeamId] !== playerId) return;
    setBuzzPickedByTeam((prev) => {
      if (prev[fromTeamId] !== playerId) return prev;
      const next = { ...prev };
      delete next[fromTeamId];
      return next;
    });
  }

  function toggleOutgoing(
    fromTeamId: string,
    playerId: string,
    toTeamId: string
  ) {
    const cur = outgoingByTeam[fromTeamId] ?? [];
    const existing = cur.find((r) => r.playerId === playerId);
    const removing = !!existing && existing.toTeamId === toTeamId;
    if (removing) clearBuzzPickIfNeeded(fromTeamId, playerId);
    setOutgoingByTeam((prev) => {
      const list = prev[fromTeamId] ?? [];
      const idx = list.findIndex((r) => r.playerId === playerId);
      if (idx >= 0) {
        const row = list[idx]!;
        if (row.toTeamId === toTeamId) {
          return {
            ...prev,
            [fromTeamId]: list.filter((r) => r.playerId !== playerId),
          };
        }
        const next = [...list];
        next[idx] = { playerId, toTeamId };
        return { ...prev, [fromTeamId]: next };
      }
      return {
        ...prev,
        [fromTeamId]: [...list, { playerId, toTeamId }],
      };
    });
  }

  function removeOutgoing(fromTeamId: string, playerId: string) {
    clearBuzzPickIfNeeded(fromTeamId, playerId);
    setOutgoingByTeam((prev) => ({
      ...prev,
      [fromTeamId]: (prev[fromTeamId] ?? []).filter(
        (r) => r.playerId !== playerId
      ),
    }));
  }

  function removePickOut(fromTeamId: string, pickId: string) {
    setPickOutByTeam((prev) => ({
      ...prev,
      [fromTeamId]: (prev[fromTeamId] ?? []).filter((r) => r.pickId !== pickId),
    }));
  }

  function togglePick(fromTeamId: string, pickId: string, toTeamId: string) {
    setPickOutByTeam((prev) => {
      const cur = prev[fromTeamId] ?? [];
      const idx = cur.findIndex((r) => r.pickId === pickId);
      if (idx >= 0) {
        const existing = cur[idx]!;
        if (existing.toTeamId === toTeamId) {
          return {
            ...prev,
            [fromTeamId]: cur.filter((r) => r.pickId !== pickId),
          };
        }
        const next = [...cur];
        next[idx] = { pickId, toTeamId };
        return { ...prev, [fromTeamId]: next };
      }
      return {
        ...prev,
        [fromTeamId]: [...cur, { pickId, toTeamId }],
      };
    });
  }

  function frame(
    title: string,
    onBack: () => void,
    body: ReactNode,
    subtitle?: string
  ) {
    if (embedded) {
      return (
        <View style={styles.flex}>
          <TradeMachineBackdropNative />
          {body}
        </View>
      );
    }
    return (
      <View style={styles.flex}>
        <TradeMachineBackdropNative />
        <MobilePageShell
          title={title}
          eyebrow="TRADE MACHINE"
          subtitle={subtitle}
          appBackground
          backgroundColor="transparent"
          onClose={onBack}
          onBack={onBack}
        >
          {body}
        </MobilePageShell>
      </View>
    );
  }

  const popInner = useCallback((): boolean => {
    if (picker?.kind === "team") {
      if (picker.returnToTradeTeamId) {
        setTradeTeamId(picker.returnToTradeTeamId);
      }
      setPicker(null);
      return true;
    }
    if (picker?.kind === "frontOffice") {
      if (picker.returnToTrade) setTradeTeamId(picker.teamId);
      setPicker(null);
      return true;
    }
    if (tradeTeamId) {
      setTradeTeamId(null);
      return true;
    }
    return false;
  }, [picker, tradeTeamId]);

  useEffect(() => {
    if (!embedded || !onRegisterBack) return;
    onRegisterBack(popInner);
    return () => onRegisterBack(null);
  }, [embedded, onRegisterBack, popInner]);

  useEffect(() => {
    if (!embedded || !onDepthChange) return;
    if (picker?.kind === "team") {
      onDepthChange({ title: "チーム選択" });
      return () => onDepthChange(null);
    }
    if (picker?.kind === "frontOffice") {
      onDepthChange({ title: "FRONT OFFICE" });
      return () => onDepthChange(null);
    }
    if (tradeTeamId) {
      const abbr = getTradeMachineTeamMock(tradeTeamId)?.abbr ?? "TRADE";
      onDepthChange({ title: `${abbr} TRADE` });
      return () => onDepthChange(null);
    }
    onDepthChange(null);
    return () => onDepthChange(null);
  }, [embedded, onDepthChange, picker, tradeTeamId]);

  // early return より前にフックを置く（チーム選択画面でも同じ本数）
  const canAddDest =
    slots.length < MAX_TEAMS || slots.some((id) => id == null);

  const tradePage = useMemo((): ReactNode => {
    if (!tradeTeamId) return null;
    const partners = teamIds.filter((id) => id !== tradeTeamId);
    return (
      <TradeMachinePlayerPickerNative
        teamId={tradeTeamId}
        tradeTeamIds={teamIds}
        partnerTeamIds={partners}
        outgoing={outgoingByTeam[tradeTeamId] ?? []}
        pickOut={pickOutByTeam[tradeTeamId] ?? []}
        plateBottomReserve={
          TRADE_MACHINE_VERDICT_DOCK_H + bottomContentReserveY + 8
        }
        seasonKey={cap.seasonKey}
        frontOfficePlayerIds={(frontOfficeByTeam[tradeTeamId] ?? []).map(
          (a) => a.playerId
        )}
        onTogglePlayer={(playerId, toTeamId) => {
          setFrontOfficeByTeam((prev) => {
            const rows = (prev[tradeTeamId] ?? []).filter(
              (r) => r.playerId !== playerId
            );
            if (rows.length === (prev[tradeTeamId] ?? []).length) return prev;
            if (rows.length === 0) {
              const next = { ...prev };
              delete next[tradeTeamId];
              return next;
            }
            return { ...prev, [tradeTeamId]: rows };
          });
          toggleOutgoing(tradeTeamId, playerId, toTeamId);
        }}
        onClearPlayer={(playerId) => {
          removeOutgoing(tradeTeamId, playerId);
        }}
        onTogglePick={(pickId, toTeamId) => {
          togglePick(tradeTeamId, pickId, toTeamId);
        }}
        onSwitchTeam={(nextId) => openTradePage(nextId)}
        canAddDestTeam={canAddDest}
        onAddDestTeam={({ playerId, pickId }) => {
          const empty = slots.findIndex((id) => id == null);
          const slotIndex = empty >= 0 ? empty : slots.length;
          if (slotIndex >= MAX_TEAMS) return;
          if (empty < 0) {
            setSlots((prev) => [...prev, null]);
          }
          setPicker({
            kind: "team",
            slotIndex,
            returnToTradeTeamId: tradeTeamId,
            assignPlayerId: playerId,
            assignPickId: pickId,
          });
        }}
        onSetFrontOfficeAction={(action) => {
          clearBuzzPickIfNeeded(tradeTeamId, action.playerId);
          setFrontOfficeByTeam((prev) => {
            const rows = (prev[tradeTeamId] ?? []).filter(
              (r) => r.playerId !== action.playerId
            );
            return {
              ...prev,
              [tradeTeamId]: [...rows, action],
            };
          });
          setOutgoingByTeam((prev) => {
            const rows = prev[tradeTeamId] ?? [];
            if (!rows.some((r) => r.playerId === action.playerId)) return prev;
            return {
              ...prev,
              [tradeTeamId]: rows.filter(
                (r) => r.playerId !== action.playerId
              ),
            };
          });
        }}
        onClearFrontOfficePlayer={(playerId) => {
          setFrontOfficeByTeam((prev) => {
            const rows = (prev[tradeTeamId] ?? []).filter(
              (r) => r.playerId !== playerId
            );
            if (rows.length === 0) {
              const next = { ...prev };
              delete next[tradeTeamId];
              return next;
            }
            return { ...prev, [tradeTeamId]: rows };
          });
        }}
        onCancel={closeTradePage}
        cashLimit={tradeMachineCashRemaining({
          seasonKey: cap.seasonKey,
          alreadyUsedUsd: ledgerMaps.cashSentByTeam[tradeTeamId] ?? 0,
        })}
        cashBlocked={
          tradeMachineTeamSalaryForMatch({
            teamId: tradeTeamId,
            cap,
            frontOfficeByTeam,
          }) >= cap.secondApron
        }
        cash={cashByTeam[tradeTeamId] ?? null}
        onSetCash={(leg) => {
          setCashByTeam((prev) => {
            const next = { ...prev };
            if (!leg || leg.amount <= 0) delete next[tradeTeamId];
            else next[tradeTeamId] = leg;
            return next;
          });
        }}
        existingTpe={
          existingTpeOverrideByTeam[tradeTeamId] ??
          ledgerMaps.existingTpeSumByTeam[tradeTeamId] ??
          0
        }
        existingTpeFromLedger={
          !(tradeTeamId in existingTpeOverrideByTeam) &&
          (ledgerMaps.existingTpeSumByTeam[tradeTeamId] ?? 0) > 0
        }
        existingTpeBlocked={
          !tradeMachineCanUseExistingTpe({
            teamSalary: tradeMachineTeamSalaryForMatch({
              teamId: tradeTeamId,
              cap,
              frontOfficeByTeam,
            }),
            cap,
          })
        }
        onSetExistingTpe={(amount) => {
          setExistingTpeOverrideByTeam((prev) => ({
            ...prev,
            [tradeTeamId]: Math.max(0, Math.round(amount)),
          }));
        }}
        signAndTrade={signAndTrade}
        onToggleSignAndTrade={() => setSignAndTrade((v) => !v)}
        createdTpe={tradeMachineCreatedTpe({
          teamSalary: tradeMachineTeamSalaryForMatch({
            teamId: tradeTeamId,
            cap,
            frontOfficeByTeam,
          }),
          outgoing:
            sides.find((s) => s.teamId === tradeTeamId)?.outgoing ?? 0,
          incoming:
            sides.find((s) => s.teamId === tradeTeamId)?.incoming ?? 0,
          cap,
        })}
      />
    );
  }, [
    tradeTeamId,
    teamIds,
    outgoingByTeam,
    pickOutByTeam,
    cap,
    frontOfficeByTeam,
    canAddDest,
    slots,
    cashByTeam,
    existingTpeOverrideByTeam,
    ledgerMaps,
    signAndTrade,
    sides,
    buzzPickedByTeam,
    bottomContentReserveY,
  ]);
  const tradeSummary = useMemo(
    () =>
      buildNbaTradeMachineSummary({
        teamIds,
        outgoingByTeam,
        pickOutByTeam,
        cashByTeam,
        frontOfficeByTeam,
        sides,
      }),
    [
      teamIds,
      outgoingByTeam,
      pickOutByTeam,
      cashByTeam,
      frontOfficeByTeam,
      sides,
    ]
  );

  const openConfirmTrade = useCallback(() => {
    const reviewable =
      verdict.kind === "pass" || verdict.kind.startsWith("fail_");
    if (!reviewable) return;
    setVerdictOpen(false);
    setConfirmSummary(tradeSummary);
    setConfirmVerdictTitle(verdict.title);
    setConfirmVerdictDetail(verdict.detail);
    setConfirmPassed(verdict.kind === "pass");
    setConfirmPhase("pending");
  }, [tradeSummary, verdict.detail, verdict.kind, verdict.title]);

  const lockConfirmTrade = useCallback(() => {
    setConfirmPhase("done");
  }, []);

  const finishConfirmTrade = useCallback(() => {
    setConfirmPhase(null);
    setConfirmSummary(null);
    setConfirmVerdictTitle("");
    setConfirmVerdictDetail("");
    setConfirmPassed(true);
    setTradeTeamId(null);
    setPicker(null);
    setVerdictOpen(false);
  }, []);

  /** 出すものが出たら下端に成立／不可（empty は案内だけなので隠す） */
  const showVerdict = verdict.kind !== "empty";
  /**
   * 確定はボード画面だけ。
   * 成立でも不可でも、中身と理由をシートで見る。案内だけのときは出さない。
   */
  const canConfirmTrade =
    !picker &&
    (verdict.kind === "pass" || verdict.kind.startsWith("fail_"));
  const verdictBar = showVerdict ? (
    <TradeMachineVerdictBarNative
      verdict={verdict}
      bottomInset={bottomContentReserveY}
      detailOpen={verdictOpen}
      onOpenDetail={() => setVerdictOpen(true)}
      onCloseDetail={() => setVerdictOpen(false)}
      onConfirmTrade={canConfirmTrade ? openConfirmTrade : undefined}
    />
  ) : null;

  const confirmSheet = (
    <TradeMachineConfirmSheetNative
      visible={confirmPhase != null}
      summary={confirmSummary}
      verdictTitle={confirmVerdictTitle || verdict.title}
      verdictDetail={confirmVerdictDetail || verdict.detail}
      passed={confirmPhase == null ? verdict.kind === "pass" : confirmPassed}
      cap={cap}
      pending={confirmPhase !== "done"}
      onClose={() => {
        setConfirmPhase(null);
        setConfirmSummary(null);
        setConfirmVerdictTitle("");
        setConfirmVerdictDetail("");
        setConfirmPassed(true);
      }}
      onConfirm={lockConfirmTrade}
      onDone={finishConfirmTrade}
    />
  );

  if (picker?.kind === "team") {
    return (
      <>
        {frame(
          "チーム選択（DEV）",
          () => {
            if (picker.returnToTradeTeamId) {
              openTradePage(picker.returnToTradeTeamId);
            }
            setPicker(null);
          },
          <TradeMachineTeamPickerNative
            takenTeamIds={takenTeamIds}
            onPick={(teamId) =>
              setTeamAtSlot(picker.slotIndex, teamId, {
                returnToTradeTeamId: picker.returnToTradeTeamId,
                assignPlayerId: picker.assignPlayerId,
                assignPickId: picker.assignPickId,
              })
            }
            onCancel={() => {
              if (picker.returnToTradeTeamId) {
                openTradePage(picker.returnToTradeTeamId);
              }
              setPicker(null);
            }}
          />
        )}
        {confirmSheet}
      </>
    );
  }

  if (picker?.kind === "frontOffice") {
    const closeFrontOffice = () => {
      if (picker.returnToTrade) {
        openTradePage(picker.teamId);
      }
      setPicker(null);
    };
    return (
      <>
        {frame(
          "FRONT OFFICE（DEV）",
          closeFrontOffice,
          <TradeMachineFrontOfficeNative
            teamId={picker.teamId}
            seasonKey={cap.seasonKey}
            initialPlayerId={picker.playerId ?? null}
            actions={frontOfficeByTeam[picker.teamId] ?? []}
            onSetAction={(action) => {
              clearBuzzPickIfNeeded(picker.teamId, action.playerId);
              setFrontOfficeByTeam((prev) => {
                const rows = (prev[picker.teamId] ?? []).filter(
                  (r) => r.playerId !== action.playerId
                );
                return {
                  ...prev,
                  [picker.teamId]: [...rows, action],
                };
              });
              // TRADE に出していたら外す
              setOutgoingByTeam((prev) => {
                const rows = prev[picker.teamId] ?? [];
                if (!rows.some((r) => r.playerId === action.playerId)) return prev;
                return {
                  ...prev,
                  [picker.teamId]: rows.filter(
                    (r) => r.playerId !== action.playerId
                  ),
                };
              });
            }}
            onRemoveAction={(playerId) => {
              setFrontOfficeByTeam((prev) => {
                const rows = (prev[picker.teamId] ?? []).filter(
                  (r) => r.playerId !== playerId
                );
                if (rows.length === 0) {
                  const next = { ...prev };
                  delete next[picker.teamId];
                  return next;
                }
                return { ...prev, [picker.teamId]: rows };
              });
            }}
            onCancel={closeFrontOffice}
          />
        )}
        {confirmSheet}
      </>
    );
  }

  if (tradeTeamId && tradePage) {
    const tradeAbbr =
      getTradeMachineTeamMock(tradeTeamId)?.abbr ?? "TRADE";
    return (
      <>
        {frame(
          `${tradeAbbr} TRADE`,
          closeTradePage,
          <View style={styles.column}>
            <View style={styles.main}>{tradePage}</View>
            {verdictBar}
          </View>
        )}
        {confirmSheet}
      </>
    );
  }

  const boardEmpty = teamIds.length === 0;

  return (
    <>
      {frame(
    "トレードマシン（DEV）",
    onClose,
    <View style={styles.column}>
      <ScrollView
        style={styles.main}
        contentContainerStyle={[
          styles.pad,
          boardEmpty ? styles.padFill : null,
          {
            paddingBottom:
              (showVerdict ? TRADE_MACHINE_VERDICT_DOCK_H : 0) +
              bottomContentReserveY +
              16,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {showBuzzRail ? (
          <TradeMachineBuzzListNative
            rows={buzzRowsOrdered}
            asOfJst={buzzAsOf}
            loading={buzzLoading}
            error={buzzError}
            baseTeamId={baseTeamId}
            basePlayerId={basePlayerId}
            onPickPlayer={pickBuzzPlayer}
          />
        ) : null}
        <TradeMachineBoardNative
          teamIds={slots}
          outgoingByTeam={outgoingByTeam}
          pickOutByTeam={pickOutByTeam}
          sides={sides}
          cap={cap}
          onAddTeam={addTeamSlot}
          canAddTeam={teamIds.length >= 1 && teamIds.length < MAX_TEAMS}
          onOpenTeamPicker={(slotIndex) =>
            setPicker({ kind: "team", slotIndex })
          }
          onOpenTrade={openTradePage}
          onRemovePlayer={removeOutgoing}
          onRemovePick={removePickOut}
          onClearTeam={clearTeam}
          marketTeamIds={marketTeamIds}
          onPickMarketTeam={pickMarketTeam}
          marketFillSpace={boardEmpty}
          exampleMode="hidden"
          onExample={() => {}}
        />
      </ScrollView>
      {verdictBar}
    </View>,
    TRADE_MACHINE_HOW_TO.body
      )}
      {confirmSheet}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minHeight: 0 },
  column: { flex: 1, minHeight: 0, position: "relative" },
  main: { flex: 1, minHeight: 0 },
  pad: { paddingHorizontal: 12, paddingTop: 8, gap: 12 },
  padFill: { flexGrow: 1 },
});
