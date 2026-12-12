import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import CyberSideMenuSectionTitleNative from "../../ui/CyberSideMenuSectionTitleNative";
import SideMenuItemButtonNative from "../../ui/SideMenuItemButtonNative";
import {
  CYBER_SIDE_MENU_BRANCH,
  CYBER_SIDE_MENU_BRANCH_GLOW_COLOR,
  CYBER_SIDE_MENU_BRANCH_JOINT,
  SIDE_MENU_LABEL_FONT,
  sideMenuLabelStyle,
} from "../../ui/cyberSideMenuNative";
import type { NbaRankingBoard } from "../../../../../lib/rankings/rankingDivision";
import { rankingsTexts } from "./rankingsTexts";
import { resolveLocalizedLang } from "../../../../../lib/i18n/localize";

type League = "nba";

type Props = {
  league: League;
  onChange: (league: League) => void;
  language: import("./rankingsTexts").RankingsLanguage;
  nbaBoard?: NbaRankingBoard;
  onSelectNbaRegular?: () => void;
  onSelectNbaPlayoffs?: () => void;
  /** Cup / Christmas イベント期間中だけ出す */
  onSelectNbaEvent?: () => void;
  showNbaEvent?: boolean;
  /** SQUAD BATTLE プレビュー（仮入口） */
  onOpenSquadBattlePreview?: () => void;
};

/** NBA 下の枝分かれ行（├ / └）— ガターに枝線、ボタンは残り幅いっぱい */
function BranchRow({ last, children }: { last?: boolean; children: ReactNode }) {
  return (
    <View style={styles.branchRow}>
      <View style={styles.branchGutter} pointerEvents="none">
        <View style={[styles.vline, last ? styles.vlineLast : null]} />
        <View style={styles.hline} />
        <View style={styles.joint} />
      </View>
      <View style={styles.branchContent}>{children}</View>
    </View>
  );
}

/** Web `RankingsDrawerMenu` 相当 */
export default function RankingsDrawerMenuNative({
  league,
  onChange,
  language,
  nbaBoard = "regular",
  onSelectNbaRegular,
  onSelectNbaPlayoffs,
  onSelectNbaEvent,
  showNbaEvent = false,
  onOpenSquadBattlePreview,
}: Props) {
  const t = rankingsTexts(language);
  const labelStyle = sideMenuLabelStyle(resolveLocalizedLang(language));
  const nbaClusterActive = league === "nba";
  const regularActive =
    league === "nba" && (nbaBoard === "regular" || nbaBoard === "open");
  const playoffsActive = league === "nba" && nbaBoard === "playoffs";
  const eventActive = league === "nba" && nbaBoard === "event";
  const showNbaBranch = Boolean(onSelectNbaRegular && onSelectNbaPlayoffs);
  const showEventBranch = Boolean(showNbaEvent && onSelectNbaEvent);

  return (
    <View style={styles.root}>
      <CyberSideMenuSectionTitleNative first>
        {t.title}
      </CyberSideMenuSectionTitleNative>
      <View style={styles.itemGroup}>
        {showNbaBranch ? (
          <View style={styles.nbaCluster}>
            <SideMenuItemButtonNative
              icon="trophy-outline"
              active={nbaClusterActive}
              labelStyle={labelStyle}
              onPress={() => onSelectNbaRegular?.()}
            >
              NBA
            </SideMenuItemButtonNative>

            <View style={styles.branchList}>
              <View pointerEvents="none" style={styles.trunkFromParent} />

              <BranchRow>
                <SideMenuItemButtonNative
                  icon="calendar-month-outline"
                  dense
                  active={regularActive}
                  labelStyle={{
                    ...SIDE_MENU_LABEL_FONT,
                    textTransform: "uppercase",
                  }}
                  onPress={() => onSelectNbaRegular?.()}
                >
                  {t.nbaBoardRegular}
                </SideMenuItemButtonNative>
              </BranchRow>
              <BranchRow last={!showEventBranch}>
                <SideMenuItemButtonNative
                  icon="trophy-outline"
                  dense
                  active={playoffsActive}
                  labelStyle={{
                    ...SIDE_MENU_LABEL_FONT,
                    textTransform: "uppercase",
                  }}
                  onPress={() => onSelectNbaPlayoffs?.()}
                >
                  {t.nbaBoardPlayoffs}
                </SideMenuItemButtonNative>
              </BranchRow>
              {showEventBranch ? (
                <BranchRow last>
                  <SideMenuItemButtonNative
                    icon="star-outline"
                    dense
                    active={eventActive}
                    labelStyle={{
                      ...SIDE_MENU_LABEL_FONT,
                      textTransform: "uppercase",
                    }}
                    onPress={() => onSelectNbaEvent?.()}
                  >
                    {t.nbaBoardEvent}
                  </SideMenuItemButtonNative>
                </BranchRow>
              ) : null}
            </View>
          </View>
        ) : (
          <SideMenuItemButtonNative
            icon="trophy-outline"
            active={nbaClusterActive}
            labelStyle={labelStyle}
            onPress={() => onChange("nba")}
          >
            NBA Playoffs
          </SideMenuItemButtonNative>
        )}

        {onOpenSquadBattlePreview ? (
          <SideMenuItemButtonNative
            iconSource={require("../../../assets/squad-battle/icon.png")}
            iconSize={20}
            labelStyle={{ ...SIDE_MENU_LABEL_FONT, textTransform: "uppercase" }}
            onPress={onOpenSquadBattlePreview}
          >
            Squad Battle
          </SideMenuItemButtonNative>
        ) : null}
      </View>
    </View>
  );
}

const BRANCH_GUTTER = 22;

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignSelf: "stretch",
    width: "100%",
  },
  itemGroup: {
    gap: 8,
    alignSelf: "stretch",
    width: "100%",
  },
  nbaCluster: {
    gap: 0,
    alignSelf: "stretch",
    width: "100%",
  },
  branchList: {
    marginTop: 4,
    gap: 6,
    position: "relative",
    alignSelf: "stretch",
    width: "100%",
  },
  trunkFromParent: {
    position: "absolute",
    left: 9,
    top: -4,
    width: 2,
    height: 4,
    backgroundColor: CYBER_SIDE_MENU_BRANCH,
    shadowColor: CYBER_SIDE_MENU_BRANCH_GLOW_COLOR,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
  },
  branchRow: {
    flexDirection: "row",
    alignItems: "stretch",
    alignSelf: "stretch",
    width: "100%",
    minHeight: 32,
  },
  branchGutter: {
    width: BRANCH_GUTTER,
    flexShrink: 0,
    position: "relative",
  },
  vline: {
    position: "absolute",
    left: 9,
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: CYBER_SIDE_MENU_BRANCH,
    shadowColor: CYBER_SIDE_MENU_BRANCH_GLOW_COLOR,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
  },
  vlineLast: {
    bottom: undefined,
    height: "50%",
  },
  hline: {
    position: "absolute",
    left: 9,
    top: "50%",
    width: 12,
    height: 2,
    marginTop: -1,
    backgroundColor: CYBER_SIDE_MENU_BRANCH,
    shadowColor: CYBER_SIDE_MENU_BRANCH_GLOW_COLOR,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
  },
  joint: {
    position: "absolute",
    left: 17,
    top: "50%",
    width: 5,
    height: 5,
    marginTop: -2.5,
    transform: [{ rotate: "45deg" }],
    backgroundColor: CYBER_SIDE_MENU_BRANCH_JOINT,
    shadowColor: CYBER_SIDE_MENU_BRANCH_GLOW_COLOR,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
    zIndex: 1,
  },
  branchContent: {
    flex: 1,
    minWidth: 0,
  },
});
