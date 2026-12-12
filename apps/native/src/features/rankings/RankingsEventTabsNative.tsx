/**
 * ランキング EVENT 枝の中身 — NBA CUP / CHRISTMAS / RIVAL WEEK
 * CyberSlantedTab 本体は触らない。
 */

import {
  RANKING_EVENTS,
  RANKING_EVENTS_TAB_THEME,
  type RankingEventId,
} from "../../../../../lib/rankings/rankingEvents";
import {
  CyberSlantedTabBarNative,
  CyberSlantedTabNative,
} from "./CyberSlantedTabNative";

export function RankingsEventTabsNative({
  eventId,
  onChange,
}: {
  eventId: RankingEventId;
  onChange: (next: RankingEventId) => void;
}) {
  return (
    <CyberSlantedTabBarNative fill>
      {RANKING_EVENTS.map((item) => (
        <CyberSlantedTabNative
          key={item.id}
          label={item.tabLabel}
          active={eventId === item.id}
          fill
          compact
          theme={RANKING_EVENTS_TAB_THEME}
          onPress={() => onChange(item.id)}
        />
      ))}
    </CyberSlantedTabBarNative>
  );
}
