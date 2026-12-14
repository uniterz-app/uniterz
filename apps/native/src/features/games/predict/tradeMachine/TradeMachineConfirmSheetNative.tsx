/**
 * トレードマシン — 確定前の内容確認 / 確定後の表示。
 * カードは誰が来るかだけ。数字の出入りと取引後は下にまとめる。
 */
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { formatSalaryUsd } from "../../../../../../../lib/predict/nbaPlayerDetailPreviewMocks";
import {
  TRADE_MACHINE_YEAR_LABELS,
  nearestCapLabel,
  type NbaTradeMachineCapLinesMock,
} from "../../../../../../../lib/predict/nbaTradeMachinePreviewMocks";
import type {
  NbaTradeMachineSummary,
  NbaTradeMachineSummaryReceive,
  NbaTradeMachineSummarySide,
} from "../../../../../../../lib/predict/nbaTradeMachineSummary";
import { teamColorRgba } from "../../../../../../../lib/team-colors";
import {
  tradeMachineGlowStyle,
  tradeMachineMark,
  tradeMachineReadOnDark,
} from "./tradeMachineColors";
import {
  TRADE_JA_BODY_FONT,
  TRADE_JA_FONT,
  TRADE_METRIC_FONT,
  TRADE_TAB_FONT,
} from "./tradeMachineFonts";

type Props = {
  visible: boolean;
  summary: NbaTradeMachineSummary | null;
  verdictTitle: string;
  /** 成立理由、または通らない理由 */
  verdictDetail: string;
  /** false = ルール上は通らない */
  passed: boolean;
  cap: NbaTradeMachineCapLinesMock;
  /** まだ確定していない */
  pending: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onDone: () => void;
};

const PASS = "#3DFF9A";
const FAIL = "#FF5C7A";

function ReceiveCard({ recv }: { recv: NbaTradeMachineSummaryReceive }) {
  const mark = tradeMachineMark(recv.teamId);
  const accent = tradeMachineReadOnDark(mark);

  return (
    <View
      style={[
        styles.recvCard,
        tradeMachineGlowStyle(accent, "soft"),
        {
          borderColor: teamColorRgba(accent, 0.55),
          backgroundColor: teamColorRgba(accent, 0.08),
        },
      ]}
    >
      {recv.fromParts.map((part) => (
        <View key={`${recv.teamId}:${part.fromAbbr}`} style={styles.fromPart}>
          <View style={styles.recvHead}>
            <Text style={[styles.recvGets, { color: accent }]}>GETS</Text>
            <Text style={[styles.recvAbbr, { color: accent }]}>
              {recv.abbr}
            </Text>
            <Text style={styles.fromTag}>from {part.fromAbbr}</Text>
          </View>
          {part.assets.map((asset, i) => (
            <View
              key={`${asset.kind}:${asset.label}:${i}`}
              style={styles.assetRow}
            >
              <View style={[styles.assetRail, { backgroundColor: accent }]} />
              <View style={styles.assetCopy}>
                <Text style={styles.assetLabel}>{asset.label}</Text>
                {asset.meta ? (
                  <Text style={styles.assetMeta}>{asset.meta}</Text>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function NetSummary({ sides }: { sides: readonly NbaTradeMachineSummarySide[] }) {
  return (
    <View style={styles.netBlock}>
      <Text style={styles.sectionHead}>年俸の出入り</Text>
      {sides.map((s) => {
        const accent = tradeMachineReadOnDark(tradeMachineMark(s.teamId));
        const netUp = s.net > 0;
        const netDown = s.net < 0;
        const netColor = netUp
          ? PASS
          : netDown
            ? "#FF7A90"
            : "rgba(244,246,248,0.55)";
        return (
          <View key={s.teamId} style={styles.netRow}>
            <Text style={[styles.netAbbr, { color: accent }]}>{s.abbr}</Text>
            <Text style={styles.netDetail}>
              IN {s.incomingLabel} · OUT {s.outgoingLabel}
            </Text>
            <Text style={[styles.netVal, { color: netColor }]}>
              {s.netLabel}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function PostCapBars({
  sides,
  cap,
}: {
  sides: readonly NbaTradeMachineSummarySide[];
  cap: NbaTradeMachineCapLinesMock;
}) {
  const max = cap.secondApron * 1.05;
  const marks = [
    { at: (cap.salaryCap / max) * 100, key: "cap" },
    { at: (cap.taxLine / max) * 100, key: "tax" },
    { at: (cap.firstApron / max) * 100, key: "1st" },
    { at: (cap.secondApron / max) * 100, key: "2nd" },
  ];

  return (
    <View style={styles.postBlock}>
      <Text style={styles.sectionHead}>取引後の総年俸</Text>
      {sides.map((s) => {
        const accent = tradeMachineReadOnDark(tradeMachineMark(s.teamId));
        const pct = Math.min(100, Math.max(0, (s.postTotal / max) * 100));
        const near = nearestCapLabel({ postTotal: s.postTotal, cap });
        const nearAmt = formatSalaryUsd(Math.abs(near.space));
        return (
          <View key={s.teamId} style={styles.postTeam}>
            <View style={styles.postTop}>
              <Text style={[styles.postAbbr, { color: accent }]}>{s.abbr}</Text>
              <Text style={styles.postVal}>{s.postLabel}</Text>
            </View>
            <View style={styles.postTrack}>
              {marks.map((m) => (
                <View
                  key={m.key}
                  style={[styles.postMark, { left: `${m.at}%` }]}
                />
              ))}
              <View
                style={[
                  styles.postFill,
                  {
                    width: `${pct}%`,
                    backgroundColor: teamColorRgba(accent, 0.55),
                  },
                ]}
              />
            </View>
            <Text style={styles.postNear}>
              {near.label} {nearAmt}
            </Text>
          </View>
        );
      })}
      <Text style={styles.postLegend}>印は CAP / TAX / 1ST / 2ND</Text>
    </View>
  );
}

export default function TradeMachineConfirmSheetNative({
  visible,
  summary,
  verdictTitle,
  verdictDetail,
  passed,
  cap,
  pending,
  onClose,
  onConfirm,
  onDone,
}: Props) {
  const abbrs = summary?.teamAbbrs ?? [];
  const dual = (summary?.receives.length ?? 0) === 2;
  const sides = summary?.sides ?? [];
  const accent = passed ? PASS : FAIL;
  const { height: winH } = useWindowDimensions();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={pending ? onClose : onDone}
    >
      <Pressable
        style={styles.backdrop}
        onPress={pending ? onClose : onDone}
      >
        <View
          style={[
            styles.sheet,
            {
              borderColor: `${accent}73`,
              maxHeight: Math.round(winH * 0.9),
            },
            tradeMachineGlowStyle(accent, "mid"),
          ]}
          onStartShouldSetResponder={() => true}
        >
          <View style={styles.head}>
            {abbrs.length >= 2 ? (
              <View style={styles.matchup}>
                {abbrs.map((abbr, i) => (
                  <View key={`${abbr}:${i}`} style={styles.matchupPart}>
                    {i > 0 ? (
                      <Text style={styles.matchupSwap}>⇄</Text>
                    ) : null}
                    <Text style={styles.matchupAbbr}>{abbr}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <Text style={[styles.verdict, { color: accent }]}>
              {verdictTitle}
            </Text>
            {!passed && verdictDetail ? (
              <Text style={styles.reason}>{verdictDetail}</Text>
            ) : null}
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollPad}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
          >
            {summary && summary.receives.length > 0 ? (
              <View style={dual ? styles.recvRow : styles.recvStack}>
                {summary.receives.map((recv) => (
                  <View
                    key={recv.teamId}
                    style={dual ? styles.recvHalf : undefined}
                  >
                    <ReceiveCard recv={recv} />
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.empty}>出すものがありません</Text>
            )}

            {summary && summary.frontOffice.length > 0
              ? summary.frontOffice.map((block) => (
                  <View key={`fo:${block.fromTeamId}`} style={styles.foBlock}>
                    <Text style={styles.foHead}>
                      {block.fromAbbr} · FRONT OFFICE
                    </Text>
                    {block.assets.map((asset, i) => (
                      <View
                        key={`${asset.label}:${i}`}
                        style={styles.assetRow}
                      >
                        <Text style={styles.assetLabel} numberOfLines={1}>
                          {asset.label}
                        </Text>
                        {asset.meta ? (
                          <Text style={styles.assetMeta}>{asset.meta}</Text>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ))
              : null}

            {sides.length > 0 ? <NetSummary sides={sides} /> : null}

            {sides.some((s) => s.yearOutgoing.some((n) => n > 0)) ? (
              <View style={styles.yearsBlock}>
                <Text style={styles.sectionHead}>この先3年（出す年俸）</Text>
                <View style={styles.yearHeadRow}>
                  <Text style={styles.yearLab} />
                  {sides.map((s) => {
                    const accent = tradeMachineReadOnDark(
                      tradeMachineMark(s.teamId)
                    );
                    return (
                      <Text
                        key={`yh:${s.teamId}`}
                        style={[styles.yearColAbbr, { color: accent }]}
                      >
                        {s.abbr}
                      </Text>
                    );
                  })}
                </View>
                {TRADE_MACHINE_YEAR_LABELS.map((label, yi) => (
                  <View key={label} style={styles.yearRow}>
                    <Text style={styles.yearLab}>{label}</Text>
                    {sides.map((s) => (
                      <Text key={`${s.teamId}:${yi}`} style={styles.yearColAmt}>
                        {s.yearOutgoingLabels[yi as 0 | 1 | 2]}
                      </Text>
                    ))}
                  </View>
                ))}
              </View>
            ) : null}

            {sides.length > 0 ? <PostCapBars sides={sides} cap={cap} /> : null}
          </ScrollView>

          <View style={styles.actions}>
            {pending ? (
              <>
                <Pressable
                  onPress={onClose}
                  style={styles.secondaryBtn}
                  accessibilityRole="button"
                >
                  <Text style={styles.secondaryText}>閉じる</Text>
                </Pressable>
                <Pressable
                  onPress={onConfirm}
                  style={[
                    styles.primaryBtn,
                    {
                      borderColor: `${accent}B3`,
                      backgroundColor: `${accent}2E`,
                    },
                    tradeMachineGlowStyle(accent, "mid"),
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.primaryText, { color: accent }]}>
                    確定する
                  </Text>
                </Pressable>
              </>
            ) : (
              <Pressable
                onPress={onDone}
                style={[
                  styles.primaryBtnWide,
                  {
                    borderColor: `${accent}B3`,
                    backgroundColor: `${accent}2E`,
                  },
                  tradeMachineGlowStyle(accent, "mid"),
                ]}
                accessibilityRole="button"
              >
                <Text style={[styles.primaryText, { color: accent }]}>
                  ボードに戻る
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.82)",
    justifyContent: "center",
    alignItems: "center",
    padding: 14,
  },
  sheet: {
    width: "100%",
    maxWidth: 440,
    flexShrink: 1,
    borderWidth: 1,
    borderColor: "rgba(61,255,154,0.45)",
    backgroundColor: "#06080e",
    borderRadius: 2,
    overflow: "hidden",
  },
  head: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(61,255,154,0.2)",
    gap: 6,
  },
  matchup: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  matchupPart: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  matchupAbbr: {
    fontFamily: TRADE_TAB_FONT,
    fontSize: 34,
    letterSpacing: 1.2,
    color: "#F4F6F8",
  },
  matchupSwap: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 18,
    color: PASS,
    marginHorizontal: 6,
  },
  verdict: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 13,
    textAlign: "center",
  },
  reason: {
    fontFamily: TRADE_JA_BODY_FONT,
    fontSize: 13,
    lineHeight: 19,
    color: "rgba(244,246,248,0.78)",
    textAlign: "center",
  },
  scroll: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
  },
  scrollPad: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  sectionHead: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 11,
    color: "rgba(244,246,248,0.45)",
    marginBottom: 2,
  },
  recvRow: {
    flexDirection: "row",
    gap: 6,
    alignItems: "stretch",
  },
  recvStack: {
    gap: 6,
  },
  recvHalf: {
    flex: 1,
    minWidth: 0,
  },
  recvCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  recvHead: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
  recvGets: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  recvAbbr: {
    fontFamily: TRADE_TAB_FONT,
    fontSize: 20,
    letterSpacing: 0.8,
  },
  fromPart: {
    gap: 4,
  },
  fromTag: {
    marginLeft: "auto",
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    letterSpacing: 0.8,
    color: "rgba(244,246,248,0.48)",
    textTransform: "uppercase",
  },
  assetRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  assetRail: {
    width: 2,
    alignSelf: "stretch",
    minHeight: 16,
    marginTop: 3,
  },
  assetCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  assetLabel: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 14,
    letterSpacing: 0.2,
    color: "rgba(244,246,248,0.96)",
  },
  assetMeta: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 12,
    letterSpacing: 0.2,
    color: "rgba(244,246,248,0.72)",
  },
  foBlock: {
    borderWidth: 1,
    borderColor: "rgba(255,200,87,0.35)",
    backgroundColor: "rgba(255,200,87,0.06)",
    padding: 10,
    gap: 4,
  },
  foHead: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    letterSpacing: 1.2,
    color: "#FFC857",
    marginBottom: 2,
  },
  netBlock: {
    gap: 6,
  },
  netRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  netAbbr: {
    width: 36,
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 12,
    letterSpacing: 0.8,
  },
  netDetail: {
    flex: 1,
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    color: "rgba(244,246,248,0.5)",
  },
  netVal: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 13,
    letterSpacing: 0.3,
  },
  yearsBlock: {
    gap: 6,
  },
  yearHeadRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  yearRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  yearLab: {
    width: 44,
    fontFamily: TRADE_JA_FONT,
    fontSize: 11,
    color: "rgba(244,246,248,0.45)",
  },
  yearColAbbr: {
    flex: 1,
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 12,
    letterSpacing: 0.8,
    textAlign: "right",
  },
  yearColAmt: {
    flex: 1,
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 13,
    letterSpacing: 0.2,
    color: "rgba(244,246,248,0.9)",
    textAlign: "right",
  },
  postBlock: {
    gap: 10,
  },
  postTeam: {
    gap: 4,
  },
  postTop: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  postAbbr: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 12,
    letterSpacing: 0.8,
  },
  postTrack: {
    height: 5,
    backgroundColor: "rgba(255,255,255,0.08)",
    overflow: "hidden",
    position: "relative",
  },
  postMark: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(255,255,255,0.35)",
    zIndex: 1,
  },
  postFill: {
    height: "100%",
  },
  postVal: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 12,
    color: "rgba(244,246,248,0.85)",
  },
  postNear: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 10,
    color: "rgba(244,246,248,0.4)",
  },
  postLegend: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 9,
    letterSpacing: 0.6,
    color: "rgba(244,246,248,0.32)",
  },
  empty: {
    fontFamily: TRADE_JA_BODY_FONT,
    fontSize: 13,
    color: "rgba(255,255,255,0.45)",
  },
  actions: {
    flexDirection: "row",
    gap: 8,
    padding: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(61,255,154,0.2)",
  },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    paddingVertical: 13,
    alignItems: "center",
  },
  secondaryText: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 13,
    color: "rgba(255,255,255,0.65)",
  },
  primaryBtn: {
    flex: 1.5,
    borderWidth: 1,
    borderColor: "rgba(61,255,154,0.75)",
    backgroundColor: "rgba(61,255,154,0.2)",
    paddingVertical: 13,
    alignItems: "center",
  },
  primaryBtnWide: {
    flex: 1,
    borderWidth: 1,
    borderColor: "rgba(61,255,154,0.75)",
    backgroundColor: "rgba(61,255,154,0.2)",
    paddingVertical: 13,
    alignItems: "center",
  },
  primaryText: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 15,
    letterSpacing: 1,
    color: PASS,
  },
});
