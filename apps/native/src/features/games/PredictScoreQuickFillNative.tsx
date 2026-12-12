import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { L, resolveLocalizedLang } from "../../../../../lib/i18n/localize";
import type { MarginPickBucket, MarginPickSide } from "../../../../../lib/predict/marginPickCounts";
import { matchupTeamUiAccent } from "../../../../../lib/team-colors";
import {
  MATCH_CARD_METRIC_FONT,
  MATCH_CARD_TEAM_NAME_FONT,
} from "./matchCardTypography";

const MARGINS = [1, 3, 6, 10, 15, 20] as const;
/** 勝つ側の点数。負け側はここから点差を引く。 */
const WINNER_SCORE = 112;

function withAlpha(hex: string, alpha: number): string {
  const raw = hex.replace("#", "");
  if (raw.length !== 6) return `rgba(255,255,255,${alpha})`;
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function mixHex(hex: string, toward: "white" | "black", amount: number): string {
  const raw = hex.replace("#", "");
  if (raw.length !== 6) return hex;
  const target = toward === "white" ? 255 : 0;
  const ch = [0, 2, 4].map((i) => {
    const v = Number.parseInt(raw.slice(i, i + 2), 16);
    return Math.round(v + (target - v) * amount);
  });
  return `#${ch.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function inkOn(hex: string): string {
  const raw = hex.replace("#", "");
  if (raw.length !== 6) return "#050508";
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  const y = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return y > 0.62 ? "#050508" : "#ffffff";
}

function ChipFill({ color, active }: { color: string; active: boolean }) {
  if (!active) {
    return (
      <LinearGradient
        colors={[withAlpha(color, 0.2), withAlpha(color, 0.05)]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
    );
  }
  return (
    <>
      <LinearGradient
        colors={[mixHex(color, "white", 0.22), color, mixHex(color, "black", 0.42)]}
        locations={[0, 0.42, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <LinearGradient
        colors={["rgba(255,255,255,0.34)", "rgba(255,255,255,0)"]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.55 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
    </>
  );
}

function filledScores(
  winner: "home" | "away",
  margin: number,
  homePpg: number | null | undefined,
  awayPpg: number | null | undefined
): { home: string; away: string } {
  const baseHome = homePpg != null && homePpg > 0 ? homePpg : WINNER_SCORE;
  const baseAway = awayPpg != null && awayPpg > 0 ? awayPpg : WINNER_SCORE;
  const total = baseHome + baseAway;
  const winnerScore = Math.round((total + margin) / 2);
  const loserScore = winnerScore - margin;
  return winner === "home"
    ? { home: String(winnerScore), away: String(loserScore) }
    : { home: String(loserScore), away: String(winnerScore) };
}

type Props = {
  language: string;
  homeLabel: string;
  awayLabel: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homePpg?: number | null;
  awayPpg?: number | null;
  scoreHome: string;
  scoreAway: string;
  onFill: (home: string, away: string) => void;
  /** Pro だけ。選んでいるチームの6点差。票が無い試合は null */
  marginPercentsBySide?: Partial<
    Record<MarginPickSide, Partial<Record<MarginPickBucket, number>> | null>
  > | null;
};

export default function PredictScoreQuickFillNative({
  language,
  homeLabel,
  awayLabel,
  homeTeamId,
  awayTeamId,
  homePpg,
  awayPpg,
  scoreHome,
  scoreAway,
  onFill,
  marginPercentsBySide = null,
}: Props) {
  const lang = resolveLocalizedLang(language);
  const home = scoreHome.trim();
  const away = scoreAway.trim();

  let selectedWinner: "home" | "away" | null = null;
  let selectedMargin: number | null = null;
  for (const margin of MARGINS) {
    const asHome = filledScores("home", margin, homePpg, awayPpg);
    const asAway = filledScores("away", margin, homePpg, awayPpg);
    if (home === asHome.home && away === asHome.away) {
      selectedWinner = "home";
      selectedMargin = margin;
      break;
    }
    if (home === asAway.home && away === asAway.away) {
      selectedWinner = "away";
      selectedMargin = margin;
      break;
    }
  }

  const homeColor = matchupTeamUiAccent("nba", homeTeamId, homeTeamId, awayTeamId);
  const awayColor = matchupTeamUiAccent("nba", awayTeamId, homeTeamId, awayTeamId);
  const marginColor =
    selectedWinner === "away" ? awayColor : homeColor;

  function pick(winner: "home" | "away", margin: number) {
    const next = filledScores(winner, margin, homePpg, awayPpg);
    onFill(next.home, next.away);
  }

  return (
    <View style={s.block}>
      <Text style={s.label}>
        {L(lang, {
          ja: "勝つチーム",
          en: "Winner",
          ko: "이길 팀",
          zh: "获胜球队",
          es: "Ganador",
          pt: "Vencedor",
          fr: "Vainqueur",
        })}
      </Text>
      <View style={s.row}>
        {(
          [
            { side: "home" as const, label: homeLabel || "HOME", color: homeColor },
            { side: "away" as const, label: awayLabel || "AWAY", color: awayColor },
          ] as const
        ).map(({ side, label, color }) => {
          const active = selectedWinner === side;
          return (
            <Pressable
              key={side}
              onPress={() => pick(side, selectedMargin ?? 6)}
              style={[
                s.chip,
                { borderColor: color },
                active && s.chipOn,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <ChipFill color={color} active={active} />
              <Text
                style={[
                  s.teamText,
                  { color: active ? inkOn(color) : color },
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={s.label}>
        {L(lang, {
          ja: "点差",
          en: "Margin",
          ko: "점수 차",
          zh: "分差",
          es: "Margen",
          pt: "Margem",
          fr: "Écart",
        })}
      </Text>
      <View style={s.row}>
        {MARGINS.map((margin) => {
          const active = selectedMargin === margin;
          const marginPercents =
            marginPercentsBySide?.[selectedWinner ?? "home"] ?? null;
          return (
            <Pressable
              key={margin}
              onPress={() => pick(selectedWinner ?? "home", margin)}
              style={[
                s.marginChip,
                { borderColor: marginColor },
                active && s.chipOn,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <ChipFill color={marginColor} active={active} />
              <Text
                style={[
                  s.marginText,
                  { color: active ? inkOn(marginColor) : marginColor },
                ]}
              >
                {margin}
              </Text>
              {marginPercents ? (
                <Text
                  style={[
                    s.marginPct,
                    { color: active ? inkOn(marginColor) : marginColor },
                  ]}
                >
                  {`${marginPercents[margin] ?? 0}%`}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  block: { gap: 8, marginBottom: 12 },
  label: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  row: { flexDirection: "row", gap: 8 },
  chip: {
    flex: 1,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.28)",
    backgroundColor: "transparent",
    overflow: "hidden",
  },
  chipOn: {
    borderWidth: 1.5,
  },
  marginChip: {
    flex: 1,
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.28)",
    backgroundColor: "transparent",
    overflow: "hidden",
  },
  teamText: {
    fontFamily: MATCH_CARD_TEAM_NAME_FONT,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    transform: [{ skewX: "-8deg" }],
  },
  marginText: {
    fontFamily: MATCH_CARD_METRIC_FONT,
    fontSize: 16,
    fontWeight: "600",
    transform: [{ skewX: "-8deg" }],
  },
  marginPct: {
    fontFamily: MATCH_CARD_METRIC_FONT,
    fontSize: 9,
    fontWeight: "600",
    opacity: 0.85,
    transform: [{ skewX: "-8deg" }],
  },
});
