/**
 * Web `RankingsDivisionTabs` 相当 — Pick Up / PRO LEAGUE / Events
 * Season / Weekly と同じ CyberSlantedTabNative。
 * PRO LEAGUE 選択色のみ紫。CyberSlantedTab 本体は触らない。
 */

import { useRef } from "react";
import { View } from "react-native";
import type { RankingDivision } from "../../../../../lib/rankings/rankingDivision";
import NbaStatsWindowCoachNative from "../games/stats/NbaStatsWindowCoachNative";
import { RANKING_EVENTS_TAB_THEME } from "../../../../../lib/rankings/rankingEvents";
import { PRO_LEAGUE_DIVISION_TAB_THEME } from "../../../../../lib/rankings/proLeagueAtmosphere";
import { rankingsTexts, type RankingsLanguage } from "./rankingsTexts";
import {
  CyberSlantedTabBarNative,
  CyberSlantedTabNative,
  type CyberSlantedTabThemeNative,
} from "./CyberSlantedTabNative";
import TutorialTargetNative from "../tutorial/TutorialTargetNative";

const groupTabSlot = {
  flexGrow: 1,
  flexShrink: 1,
  flexBasis: 0,
  minWidth: 0,
  overflow: "visible" as const,
};

export type RankingsDivisionTab = RankingDivision | "events" | "groups";

export function RankingsDivisionTabsNative({
  value,
  onChange,
  language,
  eventsVisible = false,
  coachActive = false,
}: {
  value: RankingsDivisionTab;
  onChange: (next: RankingsDivisionTab) => void;
  language: RankingsLanguage;
  eventsVisible?: boolean;
  /** ランキングを開いたとき、GROUP タブを一度だけ光らせる */
  coachActive?: boolean;
}) {
  const t = rankingsTexts(language);
  const groupTabRef = useRef<View>(null);
  const ja = language === "ja";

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
          label="PRO"
          active={value === "open"}
          fill
          compact
          theme={PRO_LEAGUE_DIVISION_TAB_THEME}
          onPress={() => onChange("open")}
        />
        {eventsVisible ? (
          <CyberSlantedTabNative
            label={t.nbaBoardEvents}
            active={value === "events"}
            fill
            compact
            theme={RANKING_EVENTS_TAB_THEME}
            onPress={() => onChange("events")}
          />
        ) : null}
        <View ref={groupTabRef} collapsable={false} style={groupTabSlot}>
          <CyberSlantedTabNative
            label="GROUP"
            active={value === "groups"}
            fill
            compact
            onPress={() => onChange("groups")}
          />
        </View>
      </CyberSlantedTabBarNative>
      <NbaStatsWindowCoachNative
        targetRef={groupTabRef}
        active={coachActive}
        language={language}
        seenId="rankings-groups-moved-coach-2"
        ringColor="#FACC15"
        cardBorderColor="#22C55E"
        centerCard
        title={ja ? "グループは右上に移動しました" : "Groups moved to the top right"}
        body={
          ja
            ? "下のナビにあったグループは、右上の GROUP から開きます。"
            : "Groups from the bottom bar now open from GROUP at the top right."
        }
      />
    </TutorialTargetNative>
  );
}
