/**
 * Regular: Season / Weekly / Monthly。
 * EVENT ボード: Cup / Christmas（サイドメニューの「イベント」から入ったときだけ）。
 */

import type { RankingPeriod } from "../../../../../lib/rankings/rankingPeriod";
import { rankingsTexts, type RankingsLanguage } from "./rankingsTexts";
import {
  CyberSlantedTabBarNative,
  CyberSlantedTabNative,
  type CyberSlantedTabThemeNative,
} from "./CyberSlantedTabNative";
import TutorialTargetNative from "../tutorial/TutorialTargetNative";

export function RankingsPeriodTabsNative({
  period,
  onChange,
  language,
  tabTheme,
  mode = "regular",
  showCup = false,
  showChristmas = false,
}: {
  period: RankingPeriod;
  onChange: (next: RankingPeriod) => void;
  language: RankingsLanguage;
  tabTheme?: CyberSlantedTabThemeNative;
  /** regular = Season/Weekly/Monthly。event = Cup/Christmas */
  mode?: "regular" | "event";
  showCup?: boolean;
  showChristmas?: boolean;
}) {
  const t = rankingsTexts(language);
  const items: Array<{ key: RankingPeriod; label: string }> =
    mode === "event"
      ? [
          ...(showCup ? [{ key: "cup" as const, label: t.periodCup }] : []),
          ...(showChristmas
            ? [{ key: "christmas" as const, label: t.periodChristmas }]
            : []),
        ]
      : [
          { key: "season", label: t.periodSeason },
          { key: "weekly", label: t.periodWeekly },
          { key: "monthly", label: t.periodMonthly },
        ];
  if (items.length === 0) return null;
  return (
    <TutorialTargetNative id="rankings-period">
      <CyberSlantedTabBarNative fill>
        {items.map((item) => (
          <CyberSlantedTabNative
            key={item.key}
            label={item.label}
            active={period === item.key}
            fill
            compact
            theme={tabTheme}
            onPress={() => onChange(item.key)}
          />
        ))}
      </CyberSlantedTabBarNative>
    </TutorialTargetNative>
  );
}
