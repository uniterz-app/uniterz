/** SEASON / PLAYOFFS と PER GAME / TOTAL。期間メニューと同じ枠。 */
import { useState } from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { METRIC_FONT } from "../../rankings/rankingsUiTheme";
import { CYBER_TAB_CYAN } from "../../../ui/cyberSideMenuNative";

export default function NbaLeagueStatsSegmentNative<T extends string>({
  options,
  value,
  onChange,
  labelFor,
}: {
  options: readonly T[];
  value: T;
  onChange: (next: T) => void;
  labelFor: (option: T) => string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        style={styles.trigger}
      >
        <Text style={styles.triggerLabel}>{labelFor(value)}</Text>
        <Text style={styles.chev}>▾</Text>
      </TouchableOpacity>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <TouchableOpacity style={styles.backdrop} onPress={() => setOpen(false)}>
          <TouchableOpacity style={styles.sheet}>
            {options.map((option) => {
              const active = option === value;
              return (
                <TouchableOpacity
                  key={option}
                  onPress={() => {
                    onChange(option);
                    setOpen(false);
                  }}
                  style={styles.row}
                >
                  <Text style={[styles.rowLabel, active ? styles.rowLabelOn : null]}>
                    {labelFor(option)}
                  </Text>
                  <Text style={[styles.mark, active ? styles.rowLabelOn : null]}>
                    {active ? "✓" : ""}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: CYBER_TAB_CYAN,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  triggerLabel: {
    fontFamily: METRIC_FONT,
    color: CYBER_TAB_CYAN,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  chev: {
    fontFamily: METRIC_FONT,
    color: CYBER_TAB_CYAN,
    fontSize: 10,
    fontWeight: "700",
  },
  backdrop: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.75)",
    padding: 16,
  },
  sheet: {
    borderWidth: 1,
    borderColor: CYBER_TAB_CYAN,
    backgroundColor: "#0a0a0c",
  },
  row: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  rowLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 15,
    fontWeight: "700",
  },
  rowLabelOn: {
    color: CYBER_TAB_CYAN,
  },
  mark: {
    fontFamily: METRIC_FONT,
    fontSize: 14,
    fontWeight: "800",
  },
});
