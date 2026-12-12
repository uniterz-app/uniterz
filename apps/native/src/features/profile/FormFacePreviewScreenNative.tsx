/** __DEV__ — ロスターの名前の横に置く調子の顔。 */
import { StyleSheet, Text, View } from "react-native";
import NbaFormFaceNative from "../games/predict/NbaFormFaceNative";
import MobilePageShell from "./mobileScreens/MobilePageShell";

type Props = { onClose: () => void };

const ROWS = [
  { jersey: "34", name: "GIANNIS", pos: "PF", tone: "hot" as const },
  { jersey: "24", name: "POWELL", pos: "SG", tone: "cold" as const },
];

export default function FormFacePreviewScreenNative({ onClose }: Props) {
  return (
    <MobilePageShell title="調子の顔" onClose={onClose} eyebrow="DEV">
      <View style={styles.pair}>
        <NbaFormFaceNative tone="hot" size={64} />
        <NbaFormFaceNative tone="cold" size={64} />
      </View>
      <View style={styles.list}>
        {ROWS.map((row) => (
          <View key={row.name} style={styles.row}>
            <View style={styles.jersey}>
              <Text style={styles.jerseyText}>{row.jersey}</Text>
            </View>
            <Text style={styles.name}>{row.name}</Text>
            <NbaFormFaceNative tone={row.tone} size={22} />
            <Text style={styles.pos}>{row.pos}</Text>
          </View>
        ))}
      </View>
    </MobilePageShell>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: "row", gap: 28, paddingTop: 8, paddingBottom: 28 },
  list: { gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  jersey: {
    width: 28,
    height: 28,
    borderWidth: 1,
    borderColor: "#00F5FF",
    alignItems: "center",
    justifyContent: "center",
  },
  jerseyText: { color: "#00F5FF", fontSize: 12, fontWeight: "800" },
  name: { color: "#F4F7FB", fontSize: 15, fontWeight: "700" },
  pos: { color: "#94A3B8", fontSize: 12, fontWeight: "700" },
});
