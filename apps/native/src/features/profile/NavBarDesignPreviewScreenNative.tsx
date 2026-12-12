/** __DEV__ — ナビバーの並び案。本番のタブは変えない */
import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import NavBarChamferShellNative from "../../navigation/NavBarChamferShellNative";
import ProfileBackEdgeHandleNative from "./ProfileBackEdgeHandleNative";

const RESULT_ICON = require("../../../assets/navbar/result.png") as number;

const CYAN = "#00F5FF";
const MUTED = "rgba(255,255,255,0.45)";

type Item = {
  key: string;
  label: string;
  raised?: boolean;
};

const FIVE: Item[] = [
  { key: "result", label: "リザルト" },
  { key: "rank", label: "順位" },
  { key: "games", label: "試合" },
  { key: "groups", label: "グループ" },
  { key: "profile", label: "自分" },
];

const SIX: Item[] = [
  { key: "result", label: "リザルト" },
  { key: "rank", label: "順位" },
  { key: "games", label: "試合", raised: true },
  { key: "stats", label: "スタッツ" },
  { key: "groups", label: "グループ" },
  { key: "profile", label: "自分" },
];

const FIVE_RAISED: Item[] = FIVE.map((item) =>
  item.key === "games" ? { ...item, raised: true } : item
);

function Icon({ name, color, size }: { name: string; color: string; size: number }) {
  if (name === "result") {
    return (
      <Image
        source={RESULT_ICON}
        style={{ width: size + 8, height: size + 8, tintColor: color }}
        resizeMode="contain"
      />
    );
  }
  if (name === "groups") {
    return <MaterialIcons name="groups" size={size} color={color} />;
  }
  const icon =
    name === "rank"
      ? "trophy-outline"
      : name === "games"
        ? "sword-cross"
        : name === "stats"
          ? "poll"
          : "account-outline";
  return <MaterialCommunityIcons name={icon} size={size} color={color} />;
}

function Bar({ items, scroll }: { items: Item[]; scroll?: boolean }) {
  const row = (
    <NavBarChamferShellNative>
      <View style={[styles.row, scroll ? styles.rowScroll : null]}>
        {items.map((item) => (
          <View key={item.key} style={[styles.slot, scroll ? styles.slotScroll : null]}>
            {item.raised ? (
              <View style={styles.raised}>
                <Icon name={item.key} color="#050508" size={22} />
              </View>
            ) : (
              <Icon name={item.key} color={item.key === "games" ? "#fff" : MUTED} size={22} />
            )}
            <Text style={[styles.slotLabel, item.raised ? styles.slotLabelOn : null]} numberOfLines={1}>
              {item.label}
            </Text>
          </View>
        ))}
      </View>
    </NavBarChamferShellNative>
  );
  if (!scroll) return row;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      {row}
    </ScrollView>
  );
}

export default function NavBarDesignPreviewScreenNative() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const patterns: { title: string; note: string; items: Item[]; scroll?: boolean }[] = [
    { title: "今の5つ", note: "試合は他と同じ大きさ。", items: FIVE },
    {
      title: "試合を浮かせて5つ",
      note: "個数はそのまま。中央の試合だけ上に出す。",
      items: FIVE_RAISED,
    },
    {
      title: "試合を浮かせて6つ",
      note: "中央が試合。その右にスタッツ。",
      items: SIX,
    },
    {
      title: "横スクロール",
      note: "6つを1列にして、はみ出した分は横に送る。",
      items: SIX,
      scroll: true,
    },
  ];
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: 48 }}>
        <Text style={styles.head}>NAV</Text>
        {patterns.map((pattern) => (
          <View key={pattern.title} style={styles.block}>
            <Text style={styles.title}>{pattern.title}</Text>
            <Text style={styles.note}>{pattern.note}</Text>
            <View style={styles.stage}>
              <Bar items={pattern.items} scroll={pattern.scroll} />
            </View>
          </View>
        ))}
      </ScrollView>
      <ProfileBackEdgeHandleNative onPress={() => navigation.goBack()} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#050508" },
  head: {
    marginLeft: 20,
    marginBottom: 8,
    color: CYAN,
    fontFamily: "Oxanium_700Bold",
    fontSize: 13,
    letterSpacing: 2,
  },
  block: { marginBottom: 28 },
  title: {
    marginHorizontal: 20,
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
  },
  note: {
    marginHorizontal: 20,
    marginTop: 4,
    marginBottom: 12,
    color: "rgba(255,255,255,0.55)",
    fontSize: 12,
    lineHeight: 17,
  },
  stage: {
    marginHorizontal: 16,
    paddingTop: 36,
    paddingBottom: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 6,
    paddingTop: 10,
    paddingBottom: 8,
    minHeight: 64,
  },
  rowScroll: { paddingHorizontal: 8 },
  slot: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 3, minHeight: 48 },
  slotScroll: { flex: 0, width: 72 },
  slotLabel: { color: MUTED, fontSize: 9, fontWeight: "700" },
  slotLabelOn: { color: "#fff", marginTop: 18 },
  raised: {
    position: "absolute",
    top: -26,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: CYAN,
    borderWidth: 3,
    borderColor: "#050508",
  },
});
