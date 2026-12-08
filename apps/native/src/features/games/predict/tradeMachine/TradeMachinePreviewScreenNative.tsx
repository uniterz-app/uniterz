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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MobilePageShell from "../../../profile/mobileScreens/MobilePageShell";
import { useBottomTabBarInsets } from "../../../../navigation/useBottomTabBarInsets";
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
  tradeMachineVerdictMock,
  type NbaTradeMachineCapLinesMock,
  type NbaTradeMachineCashLeg,
  type NbaTradeMachineOutgoingPick,
  type NbaTradeMachineOutgoingPlayer,
  type NbaTradeMachineTeamMock,
} from "../../../../../../../lib/predict/nbaTradeMachinePreviewMocks";
import type { NbaTradeMachineFrontOfficeAction } from "../../../../../../../lib/predict/nbaTradeMachineFrontOffice";
import {
  tradeMachineCashLimit,
  tradeMachineCreatedTpe,
} from "../../../../../../../lib/predict/nbaTradeMachineRules";
import { CURRENT_NBA_SEASON_KEY } from "../../../../../../../lib/rankings/nbaSeason";
import TradeMachineBackdropNative from "./TradeMachineBackdropNative";
import TradeMachineBoardNative from "./TradeMachineBoardNative";
import TradeMachineBuzzListNative from "./TradeMachineBuzzListNative";
import TradeMachineFrontOfficeNative from "./TradeMachineFrontOfficeNative";
import TradeMachinePlayerPickerNative from "./TradeMachinePlayerPickerNative";
import TradeMachineTeamPickerNative from "./TradeMachineTeamPickerNative";
import TradeMachineVerdictBarNative from "./TradeMachineVerdictBarNative";
import { fetchTradeMachineBuzzListNative } from "./fetchTradeMachineLiveKitNative";

type Props = {
  onClose: () => void;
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
    const kept = rows.filter((r) => {
      // 台に乗ったまま送り先未定は残す
      if (!r.toTeamId) return true;
      return aliveSet.has(r.toTeamId) && r.toTeamId !== fromId;
    });
    next[fromId] = kept;
  }
  return next;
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

export default function TradeMachinePreviewScreenNative({ onClose }: Props) {
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const insets = useSafeAreaInsets();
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
  const [frontOfficeByTeam, setFrontOfficeByTeam] = useState<
    Record<string, NbaTradeMachineFrontOfficeAction[]>
  >({});
  const [signAndTrade, setSignAndTrade] = useState(false);
  const [picker, setPicker] = useState<PickerState>(null);
  /** TRADE ページで開いているチーム（null = ボード）。ページ遷移版 */
  const [tradeTeamId, setTradeTeamId] = useState<string | null>(null);
  const [yearsOpen, setYearsOpen] = useState(false);
  const [verdictOpen, setVerdictOpen] = useState(false);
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
      const result = await fetchTradeMachineBuzzListNative();
      if (cancelled) return;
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
        signAndTrade,
      }),
    [teamIds, outgoingByTeam, pickOutByTeam, sides, cap, cashByTeam, signAndTrade]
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
      return pruneOutgoingPlayers(without, remaining);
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
   * 噂選手タップ: そのチームを基準で台に乗せる。
   * 相手未定のあいだは選手を出せないので、出すリストには載せない。
   * 二人目を押すと基準チームが入れ替わる。
   */
  function pickBuzzPlayer(row: NbaTradeMachineBuzzPlayerRow) {
    const teamId = row.teamId;
    void ensureLiveTeam(teamId);

    setSlots([teamId, null]);
    setBuzzPickedByTeam(
      row.playerId ? { [teamId]: row.playerId } : {}
    );
    setOutgoingByTeam({ [teamId]: [] });
    setPickOutByTeam({ [teamId]: [] });
    setFrontOfficeByTeam({});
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
  /** 台にチームが乗ったら NOW ON MARKET ごと消す（空に戻したら再表示） */
  const showBuzzRail = teamIds.length === 0;
  // 全30チーム（東→西）。タップでスロットへ入れる
  const marketTeamIds = useMemo((): string[] => {
    return [...NBA_EAST_TEAM_IDS, ...NBA_WEST_TEAM_IDS];
  }, []);

  function openTradePage(teamId: string) {
    setTradeTeamId(teamId);
  }

  function closeTradePage() {
    setTradeTeamId(null);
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
          { ...prev, [teamId]: prev[teamId] ?? [] },
          alive
        )
      );
      setPickOutByTeam((prev) => ({
        ...prev,
        [teamId]: prev[teamId] ?? [],
      }));
    }
  }

  function toggleOutgoing(
    fromTeamId: string,
    playerId: string,
    toTeamId: string
  ) {
    setOutgoingByTeam((prev) => {
      const cur = prev[fromTeamId] ?? [];
      const idx = cur.findIndex((r) => r.playerId === playerId);
      if (idx >= 0) {
        const existing = cur[idx]!;
        if (existing.toTeamId === toTeamId) {
          return {
            ...prev,
            [fromTeamId]: cur.filter((r) => r.playerId !== playerId),
          };
        }
        const next = [...cur];
        next[idx] = { playerId, toTeamId };
        return { ...prev, [fromTeamId]: next };
      }
      return {
        ...prev,
        [fromTeamId]: [...cur, { playerId, toTeamId }],
      };
    });
  }

  function removeOutgoing(fromTeamId: string, playerId: string) {
    setOutgoingByTeam((prev) => ({
      ...prev,
      [fromTeamId]: (prev[fromTeamId] ?? []).filter(
        (r) => r.playerId !== playerId
      ),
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
        cashLimit={tradeMachineCashLimit(cap.seasonKey)}
        cashBlocked={
          (getTradeMachineTeamMock(tradeTeamId)?.totalSalary ?? 0) >=
          cap.secondApron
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
        signAndTrade={signAndTrade}
        onToggleSignAndTrade={() => setSignAndTrade((v) => !v)}
        createdTpe={tradeMachineCreatedTpe({
          teamSalary:
            getTradeMachineTeamMock(tradeTeamId)?.totalSalary ?? 0,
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
    signAndTrade,
    sides,
  ]);

  if (picker?.kind === "team") {
    return frame(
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
    );
  }

  if (picker?.kind === "frontOffice") {
    const closeFrontOffice = () => {
      if (picker.returnToTrade) {
        openTradePage(picker.teamId);
      }
      setPicker(null);
    };
    return frame(
      "FRONT OFFICE（DEV）",
      closeFrontOffice,
      <TradeMachineFrontOfficeNative
        teamId={picker.teamId}
        seasonKey={cap.seasonKey}
        initialPlayerId={picker.playerId ?? null}
        actions={frontOfficeByTeam[picker.teamId] ?? []}
        onSetAction={(action) => {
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
    );
  }

  if (tradeTeamId && tradePage) {
    const tradeAbbr =
      getTradeMachineTeamMock(tradeTeamId)?.abbr ?? "TRADE";
    return frame(`${tradeAbbr} TRADE`, closeTradePage, tradePage);
  }

  const showVerdict = verdict.kind !== "empty";
  const boardEmpty = teamIds.length === 0;

  return frame(
    "トレードマシン（DEV）",
    onClose,
    <View style={styles.flex}>
      <ScrollView
        contentContainerStyle={[
          styles.pad,
          boardEmpty ? styles.padFill : null,
          {
            paddingBottom: bottomContentReserveY + (showVerdict ? 64 : 16),
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {showBuzzRail ? (
          <TradeMachineBuzzListNative
            rows={buzzRows}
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
          yearsOpen={yearsOpen}
          onToggleYears={() => setYearsOpen((v) => !v)}
          onAddTeam={addTeamSlot}
          canAddTeam={teamIds.length >= 1 && teamIds.length < MAX_TEAMS}
          onOpenTeamPicker={(slotIndex) =>
            setPicker({ kind: "team", slotIndex })
          }
          onOpenTrade={openTradePage}
          onClearTeam={clearTeam}
          marketTeamIds={marketTeamIds}
          onPickMarketTeam={pickMarketTeam}
          marketFillSpace={boardEmpty}
          exampleMode="hidden"
          onExample={() => {}}
        />
      </ScrollView>
      {showVerdict ? (
        <TradeMachineVerdictBarNative
          verdict={verdict}
          bottomInset={Math.max(bottomContentReserveY, insets.bottom, 8)}
          detailOpen={verdictOpen}
          onOpenDetail={() => setVerdictOpen(true)}
          onCloseDetail={() => setVerdictOpen(false)}
        />
      ) : null}
    </View>,
    TRADE_MACHINE_HOW_TO.body
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: 12, paddingTop: 8, gap: 12 },
  padFill: { flexGrow: 1 },
});
