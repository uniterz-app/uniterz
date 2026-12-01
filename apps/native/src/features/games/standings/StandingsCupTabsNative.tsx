/**
 * STANDINGS 画面タブ。
 * 見た目・分岐は STATS の LEAGUE（TEAM/PLAYER/LEAGUE → 下段 TEAM/PLAYER）と同じ。
 * CyberSlantedTab 本体は触らない。
 */
import { useState } from "react";
import {
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import {
  CyberSlantedTabBarNative,
  CyberSlantedTabNative,
} from "../../rankings/CyberSlantedTabNative";
import { CYBER_TAB_CYAN } from "../../../ui/cyberSideMenuNative";
import { SUB_TAB_THEME } from "../leagueHub/LeagueHubBranchTabsNative";

export type StandingsCupTabId = "standings" | "cup" | "groups" | "bracket";

type Props = {
  tab: "standings" | "cup";
  cupSub: "groups" | "bracket";
  onSelect: (id: StandingsCupTabId) => void;
};

/** LeagueHubPanelNative と同じ寸法（compact タブ列） */
const TAB_BAR_H = 42;
const TAB_BAR_PAD = 6;
const TAB_BODY_H = 30;
const LOWER_SCALE = 0.86;
const LOWER_WIDTH_RATIO = 0.72;
const ROW_GAP = 4;
const LINE_COLOR = CYBER_TAB_CYAN;
/** CUP は右列 → 下段は左寄せ、線は右から */
type ParentSide = "left" | "right";
const PARENT_SIDE: ParentSide = "right";

function subRowGeometry(w: number, parent: ParentSide) {
  const visualW = w * LOWER_WIDTH_RATIO;
  const rawW = visualW / LOWER_SCALE;
  const inset = (rawW - visualW) / 2;
  const rawLeft = parent === "right" ? -inset : w - visualW - inset;
  const nearEdge = parent === "right" ? visualW : w - visualW;
  const outerEdge = parent === "right" ? w : 0;
  const lineX = (nearEdge + outerEdge) / 2;
  const lowerMidY = ROW_GAP + (TAB_BAR_PAD + TAB_BODY_H / 2) * LOWER_SCALE;
  return { rawW, rawLeft, nearEdge, lineX, lowerMidY };
}

function ElbowLine({ width, parent }: { width: number; parent: ParentSide }) {
  const g = subRowGeometry(width, parent);
  const x = Math.round(g.lineX);
  const y = Math.round(g.lowerMidY);
  const near = Math.round(g.nearEdge);
  const hLeft = Math.min(near, x);
  const hWidth = Math.abs(x - near) + 1;
  return (
    <View pointerEvents="none" style={styles.branch}>
      <View
        style={[
          styles.line,
          {
            left: x - 0.5,
            top: -TAB_BAR_PAD,
            width: 1,
            height: y + TAB_BAR_PAD + 0.5,
          },
        ]}
      />
      <View
        style={[styles.line, { left: hLeft, top: y - 0.5, width: hWidth, height: 1 }]}
      />
    </View>
  );
}

export default function StandingsCupTabsNative({
  tab,
  cupSub,
  onSelect,
}: Props) {
  const { width: windowWidth } = useWindowDimensions();
  const tabsPadX = 24;
  const [barW, setBarW] = useState(() => Math.max(0, windowWidth - tabsPadX));
  const cupActive = tab === "cup";

  return (
    <View style={styles.root}>
      <CyberSlantedTabBarNative fill>
        <CyberSlantedTabNative
          label="STANDINGS"
          active={tab === "standings"}
          onPress={() => onSelect("standings")}
          compact
        />
        <CyberSlantedTabNative
          label="CUP"
          active={cupActive}
          onPress={() => onSelect("cup")}
          compact
        />
      </CyberSlantedTabBarNative>

      {cupActive ? (
        <View
          style={styles.row}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0 && Math.abs(w - barW) > 0.5) setBarW(w);
          }}
        >
          {barW > 0 ? <ElbowLine width={barW} parent={PARENT_SIDE} /> : null}
          <View style={styles.lowerHost}>
            <View
              style={[
                styles.lowerScale,
                (() => {
                  const g = subRowGeometry(
                    barW > 0 ? barW : Math.max(0, windowWidth - tabsPadX),
                    PARENT_SIDE
                  );
                  return { left: g.rawLeft, width: g.rawW };
                })(),
              ]}
            >
              <CyberSlantedTabBarNative fill>
                <CyberSlantedTabNative
                  label="GROUPS"
                  active={cupSub === "groups"}
                  onPress={() => onSelect("groups")}
                  compact
                  theme={SUB_TAB_THEME}
                />
                <CyberSlantedTabNative
                  label="BRACKET"
                  active={cupSub === "bracket"}
                  onPress={() => onSelect("bracket")}
                  compact
                  theme={SUB_TAB_THEME}
                />
              </CyberSlantedTabBarNative>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: "100%",
    overflow: "visible",
  },
  row: {
    overflow: "visible",
    paddingTop: ROW_GAP,
  },
  lowerHost: {
    height: TAB_BAR_H * LOWER_SCALE,
    overflow: "visible",
  },
  branch: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 3,
    overflow: "visible",
  },
  line: {
    position: "absolute",
    backgroundColor: LINE_COLOR,
  },
  lowerScale: {
    position: "absolute",
    top: -(TAB_BAR_H * (1 - LOWER_SCALE)) / 2,
    height: TAB_BAR_H,
    overflow: "visible",
    transform: [{ scale: LOWER_SCALE }],
  },
});
