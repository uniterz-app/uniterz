/**
 * Pick Up / PRO LEAGUE / EVENTS（公開アプリと同列）。
 * PRO LEAGUE = 紫、EVENTS = 金。
 */

import type { RankingDivision } from "../../../../../lib/rankings/rankingDivision";
import {
  PRO_LEAGUE_ATMOSPHERE,
  PRO_LEAGUE_DIVISION_TAB_THEME,
} from "../../../../../lib/rankings/proLeagueAtmosphere";
import { rawColor } from "../../../../../lib/theme/rawColor";
import { rankingsTexts, type RankingsLanguage } from "./rankingsTexts";
import {
  CyberSlantedTabBarNative,
  CyberSlantedTabNative,
  type CyberSlantedTabThemeNative,
} from "./CyberSlantedTabNative";
import TutorialTargetNative from "../tutorial/TutorialTargetNative";

export type RankingsDivisionTabId = RankingDivision | "event";

const EVENTS_DIVISION_TAB_THEME: CyberSlantedTabThemeNative = {
  accent: rawColor(PRO_LEAGUE_ATMOSPHERE.gold),
  inactiveText: rawColor(PRO_LEAGUE_ATMOSPHERE.gold),
  activeText: rawColor(PRO_LEAGUE_ATMOSPHERE.ink),
  activeShadow:
    "0 0 10px rgba(246,195,68,0.55), 0 0 22px rgba(246,195,68,0.28)",
  inactiveBorder: rawColor(PRO_LEAGUE_ATMOSPHERE.gold),
};

export function RankingsDivisionTabsNative({
  value,
  onChange,
  language,
  showEvent = false,
}: {
  /** Pick Up / PRO LEAGUE / EVENTS */
  value: RankingsDivisionTabId;
  onChange: (next: RankingsDivisionTabId) => void;
  language: RankingsLanguage;
  /** Cup / Christmas 期間中だけ EVENTS を出す */
  showEvent?: boolean;
}) {
  const t = rankingsTexts(language);

  return (
    <TutorialTargetNative id="rankings-division">
      <CyberSlantedTabBarNative fill>
        <CyberSlantedTabNative
          label={t.divisionStandard}
          active={value === "standard"}
          fill
          compact
          onPress={() => onChange("standard")}
        />
        <CyberSlantedTabNative
          label={t.divisionOpen}
          active={value === "open"}
          fill
          compact
          theme={PRO_LEAGUE_DIVISION_TAB_THEME}
          onPress={() => onChange("open")}
        />
        {showEvent ? (
          <CyberSlantedTabNative
            label={t.nbaBoardEvent}
            active={value === "event"}
            fill
            compact
            theme={EVENTS_DIVISION_TAB_THEME}
            onPress={() => onChange("event")}
          />
        ) : null}
      </CyberSlantedTabBarNative>
    </TutorialTargetNative>
  );
}
