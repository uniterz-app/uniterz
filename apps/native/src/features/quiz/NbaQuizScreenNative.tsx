/**
 * __DEV__ NBA 連勝クイズ。
 * 正解→次問 / 不正解 or タイムアップ→終了 / ヒント 3 回 / 1問あたり 60 秒。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import MobilePageShell from "../profile/mobileScreens/MobilePageShell";
import { getUniterzApiBaseUrl } from "../games/submitPredictionApi";
import NbaQuizPlayerAutocompleteNative from "./NbaQuizPlayerAutocompleteNative";
import NbaQuizRankListNative from "./NbaQuizRankListNative";
import NbaQuizCourtBgNative from "./NbaQuizCourtBgNative";
import TeamAbbrBadgeNative from "../games/TeamAbbrBadgeNative";
import { auth } from "../../lib/firebase";
import { useNativeUserPlan } from "../../hooks/useNativeUserPlan";
import { showQuizRunRewardedAdNative } from "../ads/proPickRewardedAdNative";
import { submitNbaQuizStreak } from "../../../../../lib/nba/quiz/fetchNbaQuizStreakBoard";
import {
  MATCH_CARD_DISPLAY_FONT,
  MATCH_CARD_JP_BOLD_FONT,
  MATCH_CARD_METRIC_FONT,
  MATCH_CARD_SCORE_FONT,
  MATCH_CARD_TEAM_NAME_FONT,
} from "../games/matchCardTypography";
import {
  CyberSlantedTabBarNative,
  CyberSlantedTabNative,
} from "../rankings/CyberSlantedTabNative";
import {
  METRIC_FONT,
  rankingNameFont,
  RANK_DISPLAY_FONT,
} from "../rankings/rankingsUiTheme";
import { getTeamPrimaryColor } from "../../../../../lib/team-colors";
import { usePlayerStatLeadersBundle } from "../../../../../lib/nba/usePlayerStatLeadersBundle";
import { useLeagueTeamStatsBundle } from "../../../../../lib/nba/useLeagueTeamStatsBundle";
import {
  createNbaQuizGenerateState,
  nbaQuizGenerateNext,
  type NbaQuizGenerateState,
} from "../../../../../lib/nba/quiz/nbaQuizGenerate";
import {
  NBA_QUIZ_HINTS_PER_RUN,
  type NbaQuizChoice,
  type NbaQuizQuestion,
  type NbaQuizVisual,
} from "../../../../../lib/nba/quiz/nbaQuizTypes";
import type { NbaQuizDifficulty } from "../../../../../lib/nba/quiz/nbaQuizDifficulty";
import { nbaQuizStreakNoteFor } from "../../../../../lib/nba/quiz/nbaQuizStreakNotes";
import type { NbaQuizCareerPathItem } from "../../../../../lib/nba/quiz/nbaQuizCareerPaths";
import type {
  NbaQuizCareerMembership,
  NbaQuizCareerTrail,
} from "../../../../../lib/nba/quiz/nbaQuizCareerKit";
import {
  fetchNbaQuizCareerKit,
  nbaQuizCareerCandidateIds,
} from "../../../../../lib/nba/quiz/fetchNbaQuizCareerPaths";
import { fetchNbaQuizGameKit } from "../../../../../lib/nba/quiz/fetchNbaQuizGameKit";
import type { NbaQuizGameKit } from "../../../../../lib/nba/quiz/fetchNbaQuizGameKit";
import {
  nbaQuizBuildSalaryPool,
  nbaQuizNameMapFromLeaders,
} from "../../../../../lib/nba/quiz/nbaQuizSalaryPool";
import {
  fetchNbaQuizPriorSeasonLeaders,
  type NbaQuizPriorSeasonLeaders,
} from "../../../../../lib/nba/quiz/fetchNbaQuizPriorSeasonLeaders";
import {
  nbaQuizBuildRosterPool,
  type NbaQuizRosterPlayer,
} from "../../../../../lib/nba/quiz/nbaQuizRosterPool";
import { fetchTeamRostersSnapshot } from "../../../../../lib/nba/teamRosters/fetchTeamRostersClient";
import { fetchTeamPayrollsSnapshot } from "../../../../../lib/nba/teamPayroll/fetchTeamPayrollClient";
import type { NbaTeamPayrollsBundle } from "../../../../../lib/nba/teamPayroll/teamPayrollTypes";
import { useNbaLeagueHubNative } from "../games/leagueHub/useNbaLeagueHubNative";
import { useMyNbaFavoritesNative } from "../profile/useMyNbaFavoritesNative";
import {
  NBA_QUIZ_TEAM_DIVISION_ENABLED,
  nbaQuizTeamAbbr,
} from "../../../../../lib/nba/quiz/nbaQuizTeamScope";
import {
  NBA_EAST_TEAM_IDS,
  NBA_WEST_TEAM_IDS,
} from "../../../../../lib/nba/nbaConferenceTeams";
import { getNbaTeamNicknameById } from "../../../../../lib/nba-team-names";
import type { NbaStatsSearchHit } from "../../../../../lib/nba/nbaStatsSearch";

const BEST_KEY_LEAGUE = "nbaQuiz.dev.bestStreak";
const bestKeyTeam = (teamId: string) =>
  `nbaQuiz.dev.bestStreak.team.${teamId}`;
const ACCENT = "#00F5FF";
const GOLD = "#F5C542";
const LIME = "#C8FF3D";
const PINK = "#FF2D78";
/** 1問あたりの制限時間 */
const QUESTION_MS = 60_000;

type Phase = "ready" | "playing" | "ended";
type EndReason = "wrong" | "timeout" | "exhausted" | null;
type Division = "league" | "team";

type Props = {
  onClose: () => void;
};

function difficultyLabel(d: NbaQuizDifficulty): string {
  if (d === "easy") return "EASY";
  if (d === "normal") return "NORMAL";
  return "HARD";
}

function difficultyColor(d: NbaQuizDifficulty): string {
  if (d === "easy") return LIME;
  if (d === "normal") return ACCENT;
  return PINK;
}

/** 終了レビュー用: 正解＋他候補のスタッツ行（年俸・PPG 等は choice.detail） */
function buildQuizReviewRows(q: NbaQuizQuestion): {
  label: string;
  detail?: string;
  teamId?: string;
  correct: boolean;
}[] {
  if (q.kind === "choice" && q.choices && q.choices.length > 0) {
    const rows = q.choices.map((c) => ({
      label: c.label,
      detail: c.detail,
      teamId: c.teamId,
      correct: c.id === q.correctChoiceId,
    }));
    return [
      ...rows.filter((r) => r.correct),
      ...rows.filter((r) => !r.correct),
    ];
  }
  if (
    q.kind === "order" &&
    q.choices &&
    q.correctOrderIds &&
    q.correctOrderIds.length > 0
  ) {
    return q.correctOrderIds.map((id, i) => {
      const c = q.choices!.find((x) => x.id === id);
      return {
        label: `${i + 1}. ${c?.label ?? id}`,
        detail: c?.detail,
        teamId: c?.teamId,
        correct: true,
      };
    });
  }
  if (q.kind === "playerSearch" && q.answerLabel) {
    return [{ label: q.answerLabel, correct: true }];
  }
  return [];
}

function teamAccent(teamId?: string | null): string {
  if (!teamId) return ACCENT;
  try {
    return getTeamPrimaryColor("nba", teamId) || ACCENT;
  } catch {
    return ACCENT;
  }
}

function hexAlpha(hex: string, a: number): string {
  const h = hex.replace("#", "").trim();
  if (h.length !== 6) return `rgba(0,245,255,${a})`;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

function QuizVisual({ visual }: { visual: NbaQuizVisual }) {
  if (visual.kind === "teamColors") {
    return (
      <View style={styles.visualColors}>
        <View
          style={[
            styles.visualSwatch,
            { backgroundColor: visual.primary, flex: 2 },
          ]}
        />
        {visual.secondary ? (
          <View
            style={[
              styles.visualSwatch,
              {
                backgroundColor: visual.secondary,
                flex: 1,
                borderWidth: visual.secondary.toUpperCase() === "#FFFFFF" ? 1 : 0,
                borderColor: "rgba(255,255,255,0.35)",
              },
            ]}
          />
        ) : null}
      </View>
    );
  }
  return (
    <View style={styles.visualBars}>
      {visual.bars.map((b, i) => {
        const ratio =
          typeof b.ratio === "number" && Number.isFinite(b.ratio)
            ? Math.max(0.06, Math.min(1, b.ratio))
            : 0.5;
        return (
          <View key={`${i}:${b.label}`} style={styles.visualBarRow}>
            <Text style={styles.visualBarLabel} numberOfLines={1}>
              {b.label}
            </Text>
            <View style={styles.visualBarTrack}>
              <View
                style={[
                  styles.visualBarFill,
                  {
                    width: `${ratio * 100}%`,
                    backgroundColor: b.color ?? ACCENT,
                  },
                ]}
              />
            </View>
            <Text style={styles.visualBarValue}>
              {Number.isFinite(b.value) ? b.value.toFixed(1) : "—"}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function ChoiceRow({
  choice,
  locked,
  flash,
  onPress,
}: {
  choice: NbaQuizChoice;
  locked: boolean;
  flash: "correct" | "wrong" | null;
  onPress: () => void;
}) {
  const accent = teamAccent(choice.teamId);
  const nameFont = rankingNameFont(choice.label) ?? MATCH_CARD_TEAM_NAME_FONT;
  return (
    <Pressable
      disabled={locked}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        {
          borderColor:
            flash === "correct"
              ? LIME
              : flash === "wrong"
                ? PINK
                : hexAlpha(accent, 0.55),
          backgroundColor:
            flash === "correct"
              ? "rgba(200,255,61,0.1)"
              : flash === "wrong"
                ? "rgba(255,45,120,0.1)"
                : hexAlpha(accent, 0.08),
        },
        pressed && !locked ? styles.choicePressed : null,
      ]}
    >
      {choice.teamId ? (
        <TeamAbbrBadgeNative teamId={choice.teamId} />
      ) : (
        <View style={styles.badgeSpacer} />
      )}
      <Text
        style={[styles.choiceName, { fontFamily: nameFont }]}
        numberOfLines={1}
      >
        {choice.label}
      </Text>
      {flash === "correct" ? (
        <MaterialCommunityIcons name="check-bold" size={22} color={LIME} />
      ) : null}
    </Pressable>
  );
}

export default function NbaQuizScreenNative({ onClose }: Props) {
  const apiBaseUrl = getUniterzApiBaseUrl();
  const players = usePlayerStatLeadersBundle({ apiBaseUrl });
  const teams = useLeagueTeamStatsBundle({ apiBaseUrl });
  const { hub, loading: hubLoading } = useNbaLeagueHubNative();
  const { favorites } = useMyNbaFavoritesNative();
  const reduceMotion = useReducedMotion() ?? false;

  const [division, setDivision] = useState<Division>("league");
  const [scopeTeamId, setScopeTeamId] = useState<string | null>(null);
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("ready");
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [hintsLeft, setHintsLeft] = useState(NBA_QUIZ_HINTS_PER_RUN);
  const [hintShown, setHintShown] = useState(0);
  const [question, setQuestion] = useState<NbaQuizQuestion | null>(null);
  const [lastAnswer, setLastAnswer] = useState<string | null>(null);
  const [lastPrompt, setLastPrompt] = useState<string | null>(null);
  /** 終了時に他候補のスタッツも見せる */
  const [lastReviewRows, setLastReviewRows] = useState<
    readonly {
      label: string;
      detail?: string;
      teamId?: string;
      correct: boolean;
    }[]
  >([]);
  const [endReason, setEndReason] = useState<EndReason>(null);
  const [locked, setLocked] = useState(false);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [flashKind, setFlashKind] = useState<"correct" | "wrong" | null>(null);
  /** order 問題: タップした順の choice id */
  const [orderPicks, setOrderPicks] = useState<string[]>([]);
  const [remainMs, setRemainMs] = useState(QUESTION_MS);
  const [rankOpen, setRankOpen] = useState(false);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [rankSubmitNote, setRankSubmitNote] = useState<string | null>(null);
  const [adBusy, setAdBusy] = useState(false);
  const myUid = auth.currentUser?.uid ?? null;
  const { isPro } = useNativeUserPlan(myUid);

  const genRef = useRef<NbaQuizGenerateState | null>(null);
  const streakRef = useRef(0);
  /** この画面を開いてからの挑戦開始回数（3 の倍数で広告） */
  const runCountRef = useRef(0);
  const deadlineRef = useRef<number | null>(null);
  /** 正解演出中など、タイマー進行を止める */
  const timerPausedRef = useRef(false);
  const pauseLeftRef = useRef<number | null>(null);
  const phaseRef = useRef<Phase>("ready");

  const streakPop = useSharedValue(1);
  const timerPulse = useSharedValue(0);

  const [careerPaths, setCareerPaths] = useState<
    readonly NbaQuizCareerPathItem[]
  >([]);
  const [careerTrails, setCareerTrails] = useState<
    readonly NbaQuizCareerTrail[]
  >([]);
  const [careerMemberships, setCareerMemberships] = useState<
    readonly NbaQuizCareerMembership[]
  >([]);
  const [careerPathsLoading, setCareerPathsLoading] = useState(false);
  const [payrollBundle, setPayrollBundle] =
    useState<NbaTeamPayrollsBundle | null>(null);
  const [payrollLoading, setPayrollLoading] = useState(true);
  const [priorSeasonLeaders, setPriorSeasonLeaders] =
    useState<NbaQuizPriorSeasonLeaders>({});
  const [priorLoading, setPriorLoading] = useState(true);
  const [rosterPlayers, setRosterPlayers] = useState<
    readonly NbaQuizRosterPlayer[]
  >([]);
  const [rosterLoading, setRosterLoading] = useState(true);
  const [gameKit, setGameKit] = useState<NbaQuizGameKit | null>(null);
  const [gameKitLoading, setGameKitLoading] = useState(true);

  const loading =
    players.loading ||
    teams.loading ||
    careerPathsLoading ||
    hubLoading ||
    payrollLoading ||
    priorLoading ||
    rosterLoading ||
    gameKitLoading;
  const loadError = players.error || teams.error;

  const salaryPool = useMemo(() => {
    const nameById = nbaQuizNameMapFromLeaders(players.bundle.season);
    return nbaQuizBuildSalaryPool(payrollBundle, nameById);
  }, [payrollBundle, players.bundle.season]);

  const activeScopeTeamId =
    division === "team" ? scopeTeamId : null;

  const pool = useMemo(
    () => ({
      playerLeaders: players.bundle.season,
      teams: teams.bundle.season,
      careerPaths,
      careerTrails,
      careerMemberships,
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
      scopeTeamId: activeScopeTeamId,
      priorSeasonLeaders,
      rosterPlayers,
      gameKit,
    }),
    [
      players.bundle.season,
      teams.bundle.season,
      careerPaths,
      careerTrails,
      careerMemberships,
      salaryPool.players,
      salaryPool.teams,
      hub,
      activeScopeTeamId,
      priorSeasonLeaders,
      rosterPlayers,
      gameKit,
    ]
  );

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  /** お気に入りチームを TEAM 部門の初期選択に */
  useEffect(() => {
    const fav = favorites.favoriteNbaTeamId
      ? String(favorites.favoriteNbaTeamId)
      : null;
    if (!fav) return;
    setScopeTeamId((prev) => prev ?? fav);
  }, [favorites.favoriteNbaTeamId]);

  useEffect(() => {
    let alive = true;
    const key =
      division === "team" && scopeTeamId
        ? bestKeyTeam(scopeTeamId)
        : BEST_KEY_LEAGUE;
    setBest(0);
    void AsyncStorage.getItem(key).then((v) => {
      if (!alive) return;
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) setBest(Math.floor(n));
    });
    return () => {
      alive = false;
    };
  }, [division, scopeTeamId]);

  /** リーダー表が揃ったらキャリア doc からパス／推移／チームメイトを生成 */
  useEffect(() => {
    if (players.loading || rosterLoading) return;
    const nameByPlayerId = nbaQuizNameMapFromLeaders(players.bundle.season);
    const extraIds: string[] = [];
    for (const r of rosterPlayers) {
      const id = String(r.playerId ?? "").trim();
      const name = String(r.name ?? "").trim();
      if (id && name && !nameByPlayerId.has(id)) nameByPlayerId.set(id, name);
      // 出場多めの選手もキャリア候補に（移籍組を厚くする）
      if (id && r.gp >= 35 && r.ppg >= 8) extraIds.push(id);
    }
    const ids = nbaQuizCareerCandidateIds(players.bundle.season, extraIds);
    if (ids.length === 0) {
      setCareerPaths([]);
      setCareerTrails([]);
      setCareerMemberships([]);
      setCareerPathsLoading(false);
      return;
    }
    const ac = new AbortController();
    setCareerPathsLoading(true);
    void fetchNbaQuizCareerKit({
      apiBaseUrl,
      playerIds: ids,
      nameByPlayerId,
      signal: ac.signal,
    })
      .then((kit) => {
        if (ac.signal.aborted) return;
        setCareerPaths(kit.paths);
        setCareerTrails(kit.trails);
        setCareerMemberships(kit.memberships);
      })
      .catch(() => {
        if (ac.signal.aborted) return;
        setCareerPaths([]);
        setCareerTrails([]);
        setCareerMemberships([]);
      })
      .finally(() => {
        if (ac.signal.aborted) return;
        setCareerPathsLoading(false);
      });
    return () => {
      ac.abort();
    };
  }, [
    apiBaseUrl,
    players.loading,
    players.bundle.season,
    rosterLoading,
    rosterPlayers,
  ]);

  /** 直近試合日の得点王・点差・連勝 */
  useEffect(() => {
    const ac = new AbortController();
    setGameKitLoading(true);
    void fetchNbaQuizGameKit({
      apiBaseUrl,
      signal: ac.signal,
    })
      .then((kit) => {
        if (ac.signal.aborted) return;
        setGameKit(kit);
      })
      .catch(() => {
        if (ac.signal.aborted) return;
        setGameKit(null);
      })
      .finally(() => {
        if (ac.signal.aborted) return;
        setGameKitLoading(false);
      });
    return () => {
      ac.abort();
    };
  }, [apiBaseUrl]);

  /** 今季年俸: チームペイロール 1 本 */
  useEffect(() => {
    const ac = new AbortController();
    setPayrollLoading(true);
    void fetchTeamPayrollsSnapshot({ apiBaseUrl, signal: ac.signal })
      .then((data) => {
        if (ac.signal.aborted) return;
        setPayrollBundle(data.bundle);
      })
      .catch(() => {
        if (ac.signal.aborted) return;
        setPayrollBundle(null);
      })
      .finally(() => {
        if (ac.signal.aborted) return;
        setPayrollLoading(false);
      });
    return () => {
      ac.abort();
    };
  }, [apiBaseUrl]);

  /** 過去季リーダー（得点王など）: 2020-21〜前季 */
  useEffect(() => {
    const ac = new AbortController();
    setPriorLoading(true);
    void fetchNbaQuizPriorSeasonLeaders({
      apiBaseUrl,
      signal: ac.signal,
    })
      .then((data) => {
        if (ac.signal.aborted) return;
        setPriorSeasonLeaders(data);
      })
      .catch(() => {
        if (ac.signal.aborted) return;
        setPriorSeasonLeaders({});
      })
      .finally(() => {
        if (ac.signal.aborted) return;
        setPriorLoading(false);
      });
    return () => {
      ac.abort();
    };
  }, [apiBaseUrl]);

  /** ロスター（背番号・ドラフト・身長） */
  useEffect(() => {
    const ac = new AbortController();
    setRosterLoading(true);
    void fetchTeamRostersSnapshot({ apiBaseUrl, signal: ac.signal })
      .then((data) => {
        if (ac.signal.aborted) return;
        setRosterPlayers(nbaQuizBuildRosterPool(data.bundle));
      })
      .catch(() => {
        if (ac.signal.aborted) return;
        setRosterPlayers([]);
      })
      .finally(() => {
        if (ac.signal.aborted) return;
        setRosterLoading(false);
      });
    return () => {
      ac.abort();
    };
  }, [apiBaseUrl]);

  const persistBest = useCallback(
    async (next: number) => {
      const key =
        division === "team" && scopeTeamId
          ? bestKeyTeam(scopeTeamId)
          : BEST_KEY_LEAGUE;
      setBest((prev) => {
        const m = Math.max(prev, next);
        if (m > prev) void AsyncStorage.setItem(key, String(m));
        return m;
      });
    },
    [division, scopeTeamId]
  );

  const submitStreakToBoard = useCallback(
    async (finalStreak: number) => {
      if (finalStreak < 1) {
        setMyRank(null);
        setRankSubmitNote(null);
        return;
      }
      const user = auth.currentUser;
      if (!user) {
        setMyRank(null);
        setRankSubmitNote("ログイン中のみランキングに載る");
        return;
      }
      try {
        const token = await user.getIdToken();
        const teamId =
          division === "team" ? scopeTeamId?.trim() || null : null;
        const res = await submitNbaQuizStreak({
          apiBaseUrl,
          idToken: token,
          streak: finalStreak,
          teamId,
        });
        if (res.ok) {
          setMyRank(res.myRank);
          setRankSubmitNote(
            division === "team"
              ? "TEAM 部門のランキングに反映"
              : "LEAGUE 部門のランキングに反映"
          );
        } else {
          setMyRank(null);
          if (res.reason === "unavailable") {
            setRankSubmitNote("ランキング API 未公開のため送れなかった");
          } else if (res.reason === "unauthorized") {
            setRankSubmitNote("ログインが切れている");
          } else {
            setRankSubmitNote("ランキングへの送信に失敗");
          }
        }
      } catch {
        setMyRank(null);
        setRankSubmitNote("ランキングへの送信に失敗");
      }
    },
    [apiBaseUrl, division, scopeTeamId]
  );

  const endRun = useCallback(
    (
      reason: EndReason,
      opts?: {
        answerLabel?: string | null;
        prompt?: string | null;
        reviewRows?: readonly {
          label: string;
          detail?: string;
          teamId?: string;
          correct: boolean;
        }[];
      }
    ) => {
      if (phaseRef.current !== "playing") return;
      setLocked(true);
      setPhase("ended");
      setEndReason(reason);
      if (opts?.answerLabel) setLastAnswer(opts.answerLabel);
      if (opts?.prompt) setLastPrompt(opts.prompt);
      setLastReviewRows(opts?.reviewRows ?? []);
      deadlineRef.current = null;
      const finalStreak = streakRef.current;
      void persistBest(finalStreak);
      void submitStreakToBoard(finalStreak);
    },
    [persistBest, submitStreakToBoard]
  );

  const armQuestionTimer = useCallback(() => {
    timerPausedRef.current = false;
    pauseLeftRef.current = null;
    setRemainMs(QUESTION_MS);
    deadlineRef.current = Date.now() + QUESTION_MS;
  }, []);

  const pauseQuestionTimer = useCallback(() => {
    if (timerPausedRef.current) return;
    const dl = deadlineRef.current;
    if (dl == null) return;
    pauseLeftRef.current = Math.max(0, dl - Date.now());
    timerPausedRef.current = true;
    deadlineRef.current = null;
  }, []);

  const pullNext = useCallback(() => {
    if (!genRef.current) genRef.current = createNbaQuizGenerateState();
    const q = nbaQuizGenerateNext(pool, genRef.current);
    setQuestion(q);
    setHintShown(0);
    setLocked(false);
    setFlashId(null);
    setFlashKind(null);
    setOrderPicks([]);
    if (!q) {
      endRun("exhausted", {
        answerLabel: "出題できる問題が尽きました",
        prompt: null,
      });
      return;
    }
    armQuestionTimer();
  }, [armQuestionTimer, endRun, pool]);

  const playCorrectFx = useCallback(() => {
    if (reduceMotion) return;
    streakPop.value = 1;
    streakPop.value = withSequence(
      withTiming(1.06, { duration: 80, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 140, easing: Easing.inOut(Easing.quad) })
    );
  }, [reduceMotion, streakPop]);

  const onCorrect = useCallback(() => {
    pauseQuestionTimer();
    streakRef.current += 1;
    setStreak(streakRef.current);
    setLocked(true);
    playCorrectFx();
    setTimeout(() => {
      if (phaseRef.current !== "playing") return;
      pullNext();
    }, reduceMotion ? 200 : 420);
  }, [pauseQuestionTimer, playCorrectFx, pullNext, reduceMotion]);

  const onWrong = useCallback(
    (answerLabel: string) => {
      pauseQuestionTimer();
      setLocked(true);
      // 不正解はフラッシュなしでそのまま終了
      endRun("wrong", {
        answerLabel,
        prompt: question?.prompt ?? null,
        reviewRows: question ? buildQuizReviewRows(question) : [],
      });
    },
    [endRun, pauseQuestionTimer, question]
  );

  const startRun = useCallback(
    (teamIdOverride?: string | null) => {
      const teamId =
        division === "team"
          ? (teamIdOverride ?? scopeTeamId)?.trim() || null
          : null;
      if (division === "team" && !teamId) return;
      if (teamId) setScopeTeamId(teamId);
      setTeamModalOpen(false);
      genRef.current = createNbaQuizGenerateState();
      streakRef.current = 0;
      setStreak(0);
      setHintsLeft(NBA_QUIZ_HINTS_PER_RUN);
      setHintShown(0);
      setLastAnswer(null);
      setLastPrompt(null);
      setLastReviewRows([]);
      setEndReason(null);
      setMyRank(null);
      setRankSubmitNote(null);
      setLocked(false);
      setFlashId(null);
      setFlashKind(null);
      setOrderPicks([]);
      setPhase("playing");
      const runPool = {
        ...pool,
        scopeTeamId: division === "team" ? teamId : null,
      };
      const q = nbaQuizGenerateNext(runPool, genRef.current);
      setQuestion(q);
      if (!q) {
        endRun("exhausted", {
          answerLabel: "データ不足で出題できません",
          prompt: null,
        });
        return;
      }
      armQuestionTimer();
    },
    [armQuestionTimer, division, endRun, pool, scopeTeamId]
  );

  /** 3・6・9…回目の開始前だけリワード。Pro／広告失敗は止めない。途中閉じは開始しない。 */
  const requestStartRun = useCallback(
    async (teamIdOverride?: string | null) => {
      if (adBusy) return;
      if (division === "team") {
        const tid = (teamIdOverride ?? scopeTeamId)?.trim() || null;
        if (!tid) return;
      }
      const next = runCountRef.current + 1;
      const needsAd = next % 3 === 0;
      if (needsAd && !isPro) {
        const uid = auth.currentUser?.uid;
        if (uid) {
          setAdBusy(true);
          try {
            const result = await showQuizRunRewardedAdNative({ userId: uid });
            if (result === "closed") return;
          } finally {
            setAdBusy(false);
          }
        }
      }
      runCountRef.current = next;
      startRun(teamIdOverride);
    },
    [adBusy, division, isPro, scopeTeamId, startRun]
  );

  const openTeamChallenge = useCallback((teamId: string) => {
    setScopeTeamId(teamId);
    setTeamModalOpen(true);
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;
    const id = setInterval(() => {
      if (timerPausedRef.current) return;
      const dl = deadlineRef.current;
      if (dl == null) return;
      const left = Math.max(0, dl - Date.now());
      setRemainMs(left);
      if (left <= 10_000) {
        timerPulse.value = withTiming(1, { duration: 200 });
      } else {
        timerPulse.value = withTiming(0, { duration: 200 });
      }
      if (left <= 0) {
        endRun("timeout", {
          answerLabel: question?.answerLabel ?? null,
          prompt: question?.prompt ?? null,
          reviewRows: question ? buildQuizReviewRows(question) : [],
        });
      }
    }, 100);
    return () => clearInterval(id);
  }, [endRun, phase, question, timerPulse]);

  const onPickChoice = useCallback(
    (choiceId: string) => {
      if (!question || phase !== "playing" || question.kind !== "choice") return;
      if (locked) return;
      if (choiceId === question.correctChoiceId) {
        setFlashId(choiceId);
        setFlashKind("correct");
        onCorrect();
      } else {
        onWrong(question.answerLabel);
      }
    },
    [locked, onCorrect, onWrong, phase, question]
  );

  const onPickOrder = useCallback(
    (choiceId: string) => {
      if (!question || phase !== "playing" || question.kind !== "order") return;
      if (locked) return;
      // 同じ枠をもう一度タップ → その選択だけ外す
      if (orderPicks.includes(choiceId)) {
        setOrderPicks(orderPicks.filter((id) => id !== choiceId));
        return;
      }
      const next = [...orderPicks, choiceId];
      setOrderPicks(next);
      const need = question.correctOrderIds?.length ?? 0;
      if (need === 0 || next.length < need) return;
      const ok = question.correctOrderIds!.every((id, i) => id === next[i]);
      if (ok) {
        setFlashKind("correct");
        onCorrect();
      } else {
        onWrong(question.answerLabel);
      }
    },
    [locked, onCorrect, onWrong, orderPicks, phase, question]
  );

  const onPickPlayer = useCallback(
    (hit: NbaStatsSearchHit) => {
      if (!question || phase !== "playing" || question.kind !== "playerSearch") {
        return;
      }
      if (locked) return;
      if (question.checkPlayerHit?.(hit)) {
        setFlashId(hit.id);
        setFlashKind("correct");
        onCorrect();
      } else {
        onWrong(question.answerLabel);
      }
    },
    [locked, onCorrect, onWrong, phase, question]
  );

  const onHint = useCallback(() => {
    if (!question || phase !== "playing" || locked) return;
    if (hintsLeft <= 0) return;
    if (hintShown >= question.hints.length) return;
    setHintsLeft((n) => n - 1);
    setHintShown((n) => n + 1);
  }, [hintShown, hintsLeft, locked, phase, question]);

  const seasonLabel = players.season || teams.season;
  const remainSec = Math.ceil(remainMs / 1000);
  const timerPct = Math.max(0, Math.min(1, remainMs / QUESTION_MS));
  const urgent = remainMs <= 10_000;

  const streakStyle = useAnimatedStyle(() => ({
    transform: [{ scale: streakPop.value }],
  }));
  const timerBarStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      timerPulse.value,
      [0, 1],
      [ACCENT, PINK]
    ),
  }));

  return (
    <View style={styles.page}>
      <NbaQuizCourtBgNative />
      <MobilePageShell
        title="NBA QUIZ"
        onClose={onClose}
        eyebrow="DEV"
        backgroundColor="transparent"
        headerTransparent
      >
        <View style={styles.root}>
          <View style={styles.topMeta}>
            <Text style={styles.metaKicker}>SEASON {seasonLabel}</Text>
            <Text style={styles.metaKicker}>BEST {best}</Text>
          </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, styles.contentCenter]}
          keyboardShouldPersistTaps="handled"
        >
          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={ACCENT} />
              <Text style={styles.dim}>LOADING STATS…</Text>
            </View>
          ) : null}

          {!loading && loadError ? (
            <Text style={styles.error}>{loadError}</Text>
          ) : null}

          {phase === "ready" && !loading ? (
            <Animated.View
              entering={FadeIn.duration(280)}
              style={[styles.panel, styles.readyPanel]}
            >
              <Text style={[styles.heroEyebrow, styles.centerText]}>
                STREAK QUIZ
              </Text>
              <Text style={[styles.heroTitleJa, styles.centerText]}>
                NBA連勝クイズ
              </Text>
              <Text style={[styles.body, styles.centerText]}>
                正解で次へ。ミスかタイムアップで終了。{"\n"}
                1問あたり 60 秒 · ヒント 3 回まで。{"\n"}
                リーグ全体のスタッツ・移籍・ドラフトから出題。
              </Text>

              <Pressable
                onPress={() => setRankOpen(true)}
                style={({ pressed }) => [
                  styles.rankEntryBtn,
                  pressed && styles.ctaPressed,
                ]}
              >
                <View style={styles.rankEntryInner}>
                  <MaterialCommunityIcons
                    name="trophy-outline"
                    size={18}
                    color={GOLD}
                  />
                  <Text style={styles.rankEntryText}>ランキングをみる</Text>
                </View>
              </Pressable>

              {NBA_QUIZ_TEAM_DIVISION_ENABLED ? (
                <View style={styles.divTabs}>
                  <CyberSlantedTabBarNative fill>
                    <CyberSlantedTabNative
                      label="LEAGUE"
                      active={division === "league"}
                      onPress={() => setDivision("league")}
                    />
                    <CyberSlantedTabNative
                      label="TEAM"
                      active={division === "team"}
                      onPress={() => setDivision("team")}
                    />
                  </CyberSlantedTabBarNative>
                </View>
              ) : null}

              {NBA_QUIZ_TEAM_DIVISION_ENABLED && division === "team" ? (
                <View style={styles.teamPickWrap}>
                  <Text style={[styles.teamPickLabel, styles.centerText]}>
                    チームを選ぶ
                  </Text>
                  {(
                    [
                      { label: "EAST", ids: NBA_EAST_TEAM_IDS },
                      { label: "WEST", ids: NBA_WEST_TEAM_IDS },
                    ] as const
                  ).map((conf) => {
                    const rows: string[][] = [];
                    for (let i = 0; i < conf.ids.length; i += 2) {
                      rows.push([...conf.ids.slice(i, i + 2)]);
                    }
                    return (
                      <View key={conf.label} style={styles.teamConfBlock}>
                        <Text style={styles.teamConfLabel}>{conf.label}</Text>
                        {rows.map((row) => (
                          <View
                            key={`${conf.label}:${row[0]}`}
                            style={styles.teamGridRow}
                          >
                            {row.map((id) => {
                              const on = scopeTeamId === id && teamModalOpen;
                              const fav =
                                favorites.favoriteNbaTeamId &&
                                String(favorites.favoriteNbaTeamId) === id;
                              const nick =
                                getNbaTeamNicknameById(id) ||
                                nbaQuizTeamAbbr(id);
                              return (
                                <Pressable
                                  key={id}
                                  onPress={() => openTeamChallenge(id)}
                                  style={[
                                    styles.teamCell,
                                    on && styles.teamCellOn,
                                    fav && !on ? styles.teamCellFav : null,
                                  ]}
                                >
                                  <TeamAbbrBadgeNative teamId={id} />
                                  <View style={styles.teamCellCopy}>
                                    <Text
                                      style={[
                                        styles.teamCellAbbr,
                                        on && styles.teamCellTextOn,
                                      ]}
                                      numberOfLines={1}
                                    >
                                      {nbaQuizTeamAbbr(id)}
                                    </Text>
                                    <Text
                                      style={[
                                        styles.teamCellNick,
                                        on && styles.teamCellTextOn,
                                      ]}
                                      numberOfLines={1}
                                    >
                                      {nick}
                                    </Text>
                                  </View>
                                </Pressable>
                              );
                            })}
                            {row.length === 1 ? (
                              <View style={styles.teamCellSpacer} />
                            ) : null}
                          </View>
                        ))}
                      </View>
                    );
                  })}
                </View>
              ) : (
                <>
                  <Text style={[styles.diffLegend, styles.centerText]}>
                    <Text style={{ color: LIME }}>EASY</Text>
                    {"  ·  "}
                    <Text style={{ color: ACCENT }}>NORMAL</Text>
                    {"  ·  "}
                    <Text style={{ color: PINK }}>HARD</Text>
                    {"  が混在"}
                  </Text>
                  <Pressable
                    onPress={() => void requestStartRun()}
                    disabled={adBusy}
                    style={({ pressed }) => [
                      styles.cta,
                      styles.ctaStretch,
                      adBusy && styles.ctaDisabled,
                      pressed && styles.ctaPressed,
                    ]}
                  >
                    <Text style={styles.ctaText}>
                      {adBusy ? "広告…" : "START"}
                    </Text>
                  </Pressable>
                </>
              )}
            </Animated.View>
          ) : null}

          {phase === "playing" && question ? (
            <View style={styles.playWrap}>
              <View style={styles.hud}>
                <Animated.View style={streakStyle}>
                  <Text style={styles.streakLabel}>STREAK</Text>
                  <Text style={styles.streakNum}>{streak}</Text>
                </Animated.View>
                <View style={styles.hudRight}>
                  <View
                    style={[
                      styles.diffChip,
                      { borderColor: difficultyColor(question.difficulty) },
                    ]}
                  >
                    <Text
                      style={[
                        styles.diffChipText,
                        { color: difficultyColor(question.difficulty) },
                      ]}
                    >
                      {difficultyLabel(question.difficulty)}
                    </Text>
                  </View>
                  <Text style={[styles.timerNum, urgent && styles.timerUrgent]}>
                    {remainSec}
                    <Text style={styles.timerUnit}>s</Text>
                  </Text>
                </View>
              </View>

              <View style={styles.timerTrack}>
                <Animated.View
                  style={[
                    styles.timerFill,
                    timerBarStyle,
                    { width: `${timerPct * 100}%` },
                  ]}
                />
              </View>

              <Animated.View
                key={question.id}
                entering={
                  reduceMotion ? undefined : FadeInDown.duration(200)
                }
                style={styles.panel}
              >
                <Text style={styles.prompt}>{question.prompt}</Text>

                {question.visual ? (
                  <QuizVisual visual={question.visual} />
                ) : null}

                {hintShown > 0 ? (
                  <View style={styles.hintBox}>
                    <Text style={styles.hintKicker}>HINT</Text>
                    {question.hints.slice(0, hintShown).map((h, i) => (
                      <Text key={`${i}:${h}`} style={styles.hintLine}>
                        {h}
                      </Text>
                    ))}
                  </View>
                ) : null}

                {question.kind === "choice" ? (
                  <View
                    style={[
                      styles.choices,
                      question.choices?.length === 2
                        ? styles.choicesBinary
                        : null,
                    ]}
                  >
                    {(question.choices ?? []).map((c) => (
                      <ChoiceRow
                        key={c.id}
                        choice={c}
                        locked={locked}
                        flash={
                          flashKind === "correct" &&
                          (flashId === c.id ||
                            c.id === question.correctChoiceId)
                            ? "correct"
                            : null
                        }
                        onPress={() => onPickChoice(c.id)}
                      />
                    ))}
                  </View>
                ) : question.kind === "order" ? (
                  <View style={styles.orderWrap}>
                    <View style={styles.orderSlots}>
                      {(question.correctOrderIds ?? []).map((_, i) => {
                        const pickedId = orderPicks[i];
                        const picked = question.choices?.find(
                          (c) => c.id === pickedId
                        );
                        return (
                          <View key={`slot:${i}`} style={styles.orderSlot}>
                            <Text style={styles.orderSlotNum}>{i + 1}</Text>
                            <Text
                              style={styles.orderSlotLabel}
                              numberOfLines={1}
                            >
                              {picked?.label ?? "—"}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                    <View style={styles.choices}>
                      {(question.choices ?? []).map((c) => {
                        const pickedAt = orderPicks.indexOf(c.id);
                        const used = pickedAt >= 0;
                        return (
                          <Pressable
                            key={c.id}
                            disabled={locked || used}
                            onPress={() => onPickOrder(c.id)}
                            style={({ pressed }) => [
                              styles.choice,
                              {
                                borderColor: used
                                  ? hexAlpha(ACCENT, 0.35)
                                  : hexAlpha(teamAccent(c.teamId), 0.55),
                                backgroundColor: used
                                  ? "rgba(0,245,255,0.08)"
                                  : hexAlpha(teamAccent(c.teamId), 0.08),
                                opacity: used ? 0.45 : 1,
                              },
                              pressed && !locked && !used
                                ? styles.choicePressed
                                : null,
                            ]}
                          >
                            {c.teamId ? (
                              <TeamAbbrBadgeNative teamId={c.teamId} />
                            ) : (
                              <View style={styles.badgeSpacer} />
                            )}
                            <Text
                              style={[
                                styles.choiceName,
                                {
                                  fontFamily:
                                    rankingNameFont(c.label) ??
                                    MATCH_CARD_TEAM_NAME_FONT,
                                },
                              ]}
                              numberOfLines={1}
                            >
                              {c.label}
                            </Text>
                            {used ? (
                              <Text style={styles.orderPickBadge}>
                                {pickedAt + 1}
                              </Text>
                            ) : null}
                          </Pressable>
                        );
                      })}
                    </View>
                    {orderPicks.length > 0 && !locked ? (
                      <Pressable
                        onPress={() => setOrderPicks([])}
                        style={styles.orderUndo}
                      >
                        <Text style={styles.orderUndoText}>やり直す</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : (
                  <View style={styles.searchBlock}>
                    <NbaQuizPlayerAutocompleteNative
                      disabled={locked}
                      onSelect={onPickPlayer}
                    />
                  </View>
                )}

                <Pressable
                  onPress={onHint}
                  disabled={
                    locked ||
                    hintsLeft <= 0 ||
                    hintShown >= question.hints.length
                  }
                  style={({ pressed }) => [
                    styles.hintBtn,
                    (locked ||
                      hintsLeft <= 0 ||
                      hintShown >= question.hints.length) &&
                      styles.hintBtnOff,
                    pressed && styles.ctaPressed,
                  ]}
                >
                  <Text style={styles.hintBtnText}>
                    HINT · LEFT {hintsLeft}
                  </Text>
                </Pressable>

                {flashKind === "correct" ? (
                  <View style={styles.checkOverlay} pointerEvents="none">
                    <MaterialCommunityIcons
                      name="check-bold"
                      size={48}
                      color={LIME}
                    />
                    {streak >= 2 ? (
                      <Text style={styles.checkStreak}>連勝中 · {streak}</Text>
                    ) : null}
                  </View>
                ) : null}
              </Animated.View>
            </View>
          ) : null}

          {phase === "ended" ? (
            <Animated.View
              entering={FadeIn.duration(240)}
              style={[styles.panel, styles.endedPanel]}
            >
              <Text style={[styles.heroEyebrow, styles.centerText]}>
                {endReason === "timeout"
                  ? "TIME UP"
                  : endReason === "wrong"
                    ? "MISS"
                    : "CLEAR"}
              </Text>
              <Text style={styles.streakNumHuge}>{streak}</Text>
              <Text style={styles.dim}>連続正解</Text>
              <Text style={[styles.streakNote, styles.centerText]}>
                {nbaQuizStreakNoteFor(streak)}
              </Text>
              {lastPrompt || lastAnswer || lastReviewRows.length > 0 ? (
                <View style={styles.reviewBox}>
                  <Text style={styles.reviewKicker}>LAST QUESTION</Text>
                  {lastPrompt ? (
                    <Text style={styles.reviewPrompt}>{lastPrompt}</Text>
                  ) : null}
                  {lastReviewRows.length > 0 ? (
                    <View style={styles.reviewRows}>
                      {lastReviewRows.map((row, i) => (
                        <View
                          key={`${i}:${row.label}`}
                          style={[
                            styles.reviewRow,
                            row.correct ? styles.reviewRowCorrect : null,
                          ]}
                        >
                          {row.teamId ? (
                            <TeamAbbrBadgeNative teamId={row.teamId} />
                          ) : (
                            <View style={styles.badgeSpacer} />
                          )}
                          <Text
                            style={[
                              styles.reviewRowName,
                              row.correct ? styles.reviewRowNameCorrect : null,
                            ]}
                            numberOfLines={1}
                          >
                            {row.label}
                          </Text>
                          {row.detail ? (
                            <Text
                              style={[
                                styles.reviewRowDetail,
                                row.correct
                                  ? styles.reviewRowDetailCorrect
                                  : null,
                              ]}
                            >
                              {row.detail}
                            </Text>
                          ) : null}
                          {row.correct ? (
                            <Text style={styles.reviewRowBadge}>正解</Text>
                          ) : null}
                        </View>
                      ))}
                    </View>
                  ) : lastAnswer ? (
                    <Text style={styles.reviewAnswer}>正解 · {lastAnswer}</Text>
                  ) : null}
                </View>
              ) : null}
              {best > 0 ? (
                <Text style={styles.bestLine}>BEST {best}</Text>
              ) : null}
              {myRank != null ? (
                <Text style={styles.myRankLine}>RANK #{myRank}</Text>
              ) : null}
              {rankSubmitNote ? (
                <Text style={styles.rankSubmitNote}>{rankSubmitNote}</Text>
              ) : null}
              <Pressable
                onPress={() => setRankOpen(true)}
                style={({ pressed }) => [
                  styles.rankEntryBtn,
                  styles.ctaStretch,
                  pressed && styles.ctaPressed,
                ]}
              >
                <View style={styles.rankEntryInner}>
                  <MaterialCommunityIcons
                    name="trophy-outline"
                    size={18}
                    color={GOLD}
                  />
                  <Text style={styles.rankEntryText}>ランキング</Text>
                </View>
              </Pressable>
              <Pressable
                onPress={() => void requestStartRun()}
                disabled={adBusy}
                style={({ pressed }) => [
                  styles.cta,
                  styles.ctaStretch,
                  adBusy && styles.ctaDisabled,
                  pressed && styles.ctaPressed,
                ]}
              >
                <Text style={styles.ctaText}>
                  {adBusy ? "広告…" : "もう一度"}
                </Text>
              </Pressable>
              <Pressable
                onPress={onClose}
                style={({ pressed }) => [
                  styles.endQuitBtn,
                  pressed && styles.ctaPressed,
                ]}
              >
                <Text style={styles.endQuitText}>終了する</Text>
              </Pressable>
            </Animated.View>
          ) : null}
        </ScrollView>

        <Modal
          visible={rankOpen}
          animationType="slide"
          onRequestClose={() => setRankOpen(false)}
        >
          <NbaQuizRankListNative
            initialScope={division === "team" ? "team" : "league"}
            initialTeamId={division === "team" ? scopeTeamId : null}
            myUid={myUid}
            onClose={() => setRankOpen(false)}
          />
        </Modal>

        <Modal
          visible={teamModalOpen && Boolean(scopeTeamId)}
          transparent
          animationType="fade"
          onRequestClose={() => setTeamModalOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <Pressable
              style={StyleSheet.absoluteFillObject}
              onPress={() => setTeamModalOpen(false)}
            />
            <View style={styles.modalCard}>
              {scopeTeamId ? (
                <>
                  <TeamAbbrBadgeNative teamId={scopeTeamId} />
                  <Text style={styles.modalEyebrow}>TEAM QUIZ</Text>
                  <Text style={styles.modalTitle}>
                    {getNbaTeamNicknameById(scopeTeamId) ||
                      nbaQuizTeamAbbr(scopeTeamId)}{" "}
                    の連勝クイズに{"\n"}挑戦する
                  </Text>
                  <Text style={styles.modalBody}>
                    そのチームの選手・年俸・ゾーン・成績を問う部門。
                    {"\n"}
                    正解で次へ · ミスかタイムアップで終了。
                  </Text>
                  <Pressable
                    onPress={() => void requestStartRun(scopeTeamId)}
                    disabled={adBusy}
                    style={({ pressed }) => [
                      styles.cta,
                      styles.ctaStretch,
                      adBusy && styles.ctaDisabled,
                      pressed && styles.ctaPressed,
                    ]}
                  >
                    <Text style={styles.ctaText}>
                      {adBusy ? "広告…" : "挑戦する"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setTeamModalOpen(false)}
                    style={({ pressed }) => [
                      styles.modalCancel,
                      pressed && styles.ctaPressed,
                    ]}
                  >
                    <Text style={styles.modalCancelText}>やめる</Text>
                  </Pressable>
                </>
              ) : null}
            </View>
          </View>
        </Modal>
      </View>
    </MobilePageShell>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#080c10",
    overflow: "hidden",
  },
  root: { flex: 1, backgroundColor: "transparent" },
  scroll: { flex: 1, backgroundColor: "transparent" },
  content: {
    paddingHorizontal: 14,
    paddingBottom: 48,
    gap: 12,
  },
  contentCenter: {
    flexGrow: 1,
    justifyContent: "center",
    // 光学的に少し上（下余白を多め）
    paddingBottom: 96,
    paddingTop: 8,
  },
  topMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingTop: 2,
    paddingBottom: 8,
  },
  metaKicker: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.45)",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  center: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 40,
  },
  dim: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.5)",
    fontSize: 12,
    letterSpacing: 1.2,
    textAlign: "center",
  },
  error: {
    fontFamily: METRIC_FONT,
    color: PINK,
    fontSize: 13,
  },
  playWrap: { gap: 10 },
  hud: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  streakLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(0,245,255,0.7)",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
  },
  streakNum: {
    fontFamily: MATCH_CARD_SCORE_FONT,
    color: ACCENT,
    fontSize: 36,
    lineHeight: 40,
    fontStyle: "italic",
  },
  streakNumHuge: {
    fontFamily: MATCH_CARD_SCORE_FONT,
    color: ACCENT,
    fontSize: 72,
    lineHeight: 76,
    textAlign: "center",
    fontStyle: "italic",
  },
  hudRight: { alignItems: "flex-end", gap: 6 },
  diffChip: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  diffChipText: {
    fontFamily: METRIC_FONT,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  timerNum: {
    fontFamily: RANK_DISPLAY_FONT,
    color: "#fff",
    fontSize: 28,
    lineHeight: 30,
    letterSpacing: 1,
  },
  timerUrgent: { color: PINK },
  timerUnit: {
    fontFamily: METRIC_FONT,
    fontSize: 14,
    color: "rgba(255,255,255,0.55)",
  },
  timerTrack: {
    height: 3,
    backgroundColor: "rgba(255,255,255,0.08)",
    overflow: "hidden",
  },
  timerFill: {
    height: "100%",
  },
  panel: {
    position: "relative",
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.45)",
    backgroundColor: "rgba(5,8,8,0.78)",
    padding: 16,
    gap: 14,
    overflow: "visible",
    zIndex: 1,
  },
  readyPanel: {
    alignItems: "stretch",
    backgroundColor: "rgba(5, 8, 12, 0.72)",
  },
  endedPanel: {
    alignItems: "center",
  },
  centerText: {
    textAlign: "center",
    alignSelf: "stretch",
  },
  streakNote: {
    fontFamily: METRIC_FONT,
    color: "rgba(236,254,255,0.88)",
    fontSize: 13,
    lineHeight: 20,
    letterSpacing: 0.2,
  },
  reviewBox: {
    alignSelf: "stretch",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(255,255,255,0.03)",
    padding: 12,
    gap: 6,
  },
  reviewKicker: {
    fontFamily: METRIC_FONT,
    color: "rgba(0,245,255,0.7)",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.6,
  },
  reviewPrompt: {
    fontFamily: MATCH_CARD_METRIC_FONT,
    color: "#fff",
    fontSize: 14,
    lineHeight: 20,
  },
  reviewAnswer: {
    fontFamily: METRIC_FONT,
    color: LIME,
    fontSize: 13,
    fontWeight: "700",
  },
  rankEntryBtn: {
    alignSelf: "center",
    borderWidth: 1,
    borderColor: "rgba(245,197,66,0.55)",
    backgroundColor: "rgba(245,197,66,0.08)",
    paddingVertical: 10,
    paddingHorizontal: 18,
    marginBottom: 4,
    transform: [{ skewX: "-8deg" }],
  },
  rankEntryInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    transform: [{ skewX: "8deg" }],
  },
  rankEntryText: {
    fontFamily: METRIC_FONT,
    color: GOLD,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  myRankLine: {
    fontFamily: METRIC_FONT,
    color: ACCENT,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  rankSubmitNote: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.45)",
    fontSize: 11,
    textAlign: "center",
    marginBottom: 6,
  },
  reviewRows: {
    gap: 6,
    marginTop: 4,
  },
  reviewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(0,0,0,0.2)",
  },
  reviewRowCorrect: {
    borderColor: "rgba(200,255,61,0.55)",
    backgroundColor: "rgba(200,255,61,0.08)",
  },
  reviewRowName: {
    flex: 1,
    fontFamily: MATCH_CARD_TEAM_NAME_FONT,
    color: "rgba(255,255,255,0.82)",
    fontSize: 14,
  },
  reviewRowNameCorrect: {
    color: "#fff",
  },
  reviewRowDetail: {
    flexShrink: 0,
    maxWidth: "42%",
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "right",
  },
  reviewRowDetailCorrect: {
    color: LIME,
  },
  reviewRowBadge: {
    fontFamily: METRIC_FONT,
    color: LIME,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  heroEyebrow: {
    fontFamily: METRIC_FONT,
    color: GOLD,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2.2,
  },
  heroTitle: {
    fontFamily: MATCH_CARD_DISPLAY_FONT,
    color: "#fff",
    fontSize: 34,
    letterSpacing: 1.5,
    lineHeight: 40,
  },
  heroTitleJa: {
    fontFamily: MATCH_CARD_JP_BOLD_FONT,
    color: "#fff",
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: 1.2,
    lineHeight: 36,
  },
  body: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.72)",
    fontSize: 13,
    lineHeight: 20,
  },
  cta: {
    marginTop: 2,
    backgroundColor: ACCENT,
    paddingVertical: 13,
    alignItems: "center",
    transform: [{ skewX: "-8deg" }],
  },
  ctaStretch: {
    alignSelf: "stretch",
  },
  ctaPressed: { opacity: 0.85 },
  ctaDisabled: { opacity: 0.35 },
  ctaText: {
    fontFamily: METRIC_FONT,
    color: "#050508",
    fontWeight: "800",
    fontSize: 14,
    letterSpacing: 2,
    transform: [{ skewX: "8deg" }],
  },
  divTabs: {
    alignSelf: "stretch",
    marginTop: 4,
    marginBottom: 4,
  },
  diffLegend: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.45)",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  teamPickWrap: {
    alignSelf: "stretch",
    gap: 12,
  },
  teamPickLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.85)",
    fontSize: 13,
    fontWeight: "700",
  },
  teamConfBlock: {
    gap: 6,
  },
  teamConfLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(0,245,255,0.65)",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.8,
  },
  teamGridRow: {
    flexDirection: "row",
    gap: 8,
  },
  teamCell: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    paddingVertical: 10,
    paddingHorizontal: 10,
    backgroundColor: "rgba(255,255,255,0.04)",
    minHeight: 48,
  },
  teamCellSpacer: {
    flex: 1,
  },
  teamCellCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  teamCellOn: {
    borderColor: ACCENT,
    backgroundColor: "rgba(0,245,255,0.14)",
  },
  teamCellFav: {
    borderColor: GOLD,
  },
  teamCellAbbr: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.88)",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
  },
  teamCellNick: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 11,
    fontWeight: "600",
  },
  teamCellTextOn: {
    color: ACCENT,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "center",
    paddingHorizontal: 22,
  },
  modalCard: {
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.4)",
    backgroundColor: "rgba(5,8,12,0.96)",
    paddingVertical: 22,
    paddingHorizontal: 18,
    gap: 12,
    alignItems: "center",
  },
  modalEyebrow: {
    fontFamily: METRIC_FONT,
    color: GOLD,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: 4,
  },
  modalTitle: {
    fontFamily: MATCH_CARD_JP_BOLD_FONT,
    color: "#fff",
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
    lineHeight: 32,
    letterSpacing: 0.4,
  },
  modalBody: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.65)",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  modalCancel: {
    paddingVertical: 10,
    alignSelf: "stretch",
    alignItems: "center",
  },
  modalCancelText: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1,
  },
  endQuitBtn: {
    alignSelf: "stretch",
    alignItems: "center",
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
  },
  endQuitText: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.72)",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  prompt: {
    fontFamily: MATCH_CARD_METRIC_FONT,
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 26,
    letterSpacing: 0.2,
    textAlign: "center",
  },
  choices: { gap: 8 },
  choicesBinary: { gap: 10 },
  choice: {
    minHeight: 52,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    overflow: "hidden",
  },
  choicePressed: {
    transform: [{ scale: 0.985 }],
  },
  badgeSpacer: { width: 36 },
  visualColors: {
    flexDirection: "row",
    alignSelf: "stretch",
    height: 56,
    borderRadius: 10,
    overflow: "hidden",
    gap: 0,
  },
  visualSwatch: {
    height: "100%",
  },
  visualBars: {
    alignSelf: "stretch",
    gap: 8,
    paddingVertical: 4,
  },
  visualBarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  visualBarLabel: {
    width: 52,
    color: "rgba(255,255,255,0.72)",
    fontFamily: METRIC_FONT,
    fontSize: 11,
  },
  visualBarTrack: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    backgroundColor: "rgba(255,255,255,0.1)",
    overflow: "hidden",
  },
  visualBarFill: {
    height: "100%",
    borderRadius: 5,
  },
  visualBarValue: {
    width: 40,
    textAlign: "right",
    color: ACCENT,
    fontFamily: MATCH_CARD_METRIC_FONT,
    fontSize: 12,
  },
  orderWrap: { gap: 12, alignSelf: "stretch" },
  orderSlots: { gap: 6 },
  orderSlot: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.28)",
    borderStyle: "dashed",
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: "rgba(0,245,255,0.04)",
  },
  orderSlotNum: {
    fontFamily: METRIC_FONT,
    color: ACCENT,
    fontSize: 12,
    fontWeight: "800",
    width: 16,
  },
  orderSlotLabel: {
    fontFamily: MATCH_CARD_TEAM_NAME_FONT,
    color: "#fff",
    fontSize: 14,
    flex: 1,
  },
  orderPickBadge: {
    fontFamily: METRIC_FONT,
    color: ACCENT,
    fontSize: 14,
    fontWeight: "800",
  },
  orderUndo: {
    alignSelf: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  orderUndoText: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
  },
  choiceName: {
    flex: 1,
    minWidth: 0,
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  searchBlock: {
    zIndex: 40,
    overflow: "visible",
    minHeight: 48,
  },
  hintBtn: {
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.4)",
    paddingVertical: 10,
    alignItems: "center",
  },
  hintBtnOff: { opacity: 0.3 },
  hintBtnText: {
    fontFamily: METRIC_FONT,
    color: ACCENT,
    fontWeight: "800",
    fontSize: 11,
    letterSpacing: 1.6,
  },
  hintBox: {
    backgroundColor: "rgba(0,245,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.22)",
    padding: 10,
    gap: 4,
  },
  hintKicker: {
    fontFamily: METRIC_FONT,
    color: ACCENT,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.6,
    marginBottom: 2,
  },
  hintLine: {
    fontFamily: METRIC_FONT,
    color: "rgba(236,254,255,0.9)",
    fontSize: 12,
    lineHeight: 18,
  },
  checkOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(5,8,8,0.55)",
    gap: 10,
  },
  checkStreak: {
    fontFamily: METRIC_FONT,
    color: LIME,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  bestLine: {
    fontFamily: METRIC_FONT,
    color: GOLD,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.6,
    textAlign: "center",
  },
});
