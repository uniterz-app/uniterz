/**
 * クイズ用選手名の予測変換。
 * 入力すると先頭一致の候補が出る（検索バー UX ではない）。
 * 英字・カタカナ／ひらがな対応。
 */
import { useEffect, useMemo, useState } from "react";
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useNbaStatsSearchBundles } from "../../../../../lib/nba/useNbaStatsSearchBundles";
import { suggestNbaQuizPlayers } from "../../../../../lib/nba/quiz/nbaQuizPlayerSuggest";
import {
  fetchNbaPlayerKanaNamesMap,
  type NbaQuizPlayerKanaMap,
} from "../../../../../lib/nba/quiz/fetchNbaPlayerKanaNamesClient";
import type { NbaStatsSearchHit } from "../../../../../lib/nba/nbaStatsSearch";
import { getUniterzApiBaseUrl } from "../games/submitPredictionApi";
import TeamAbbrBadgeNative from "../games/TeamAbbrBadgeNative";
import { MATCH_CARD_METRIC_FONT } from "../games/matchCardTypography";
import { METRIC_FONT, rankingNameFont } from "../rankings/rankingsUiTheme";

type Props = {
  onSelect: (hit: NbaStatsSearchHit) => void;
  disabled?: boolean;
};

export default function NbaQuizPlayerAutocompleteNative({
  onSelect,
  disabled = false,
}: Props) {
  const [query, setQuery] = useState("");
  const [kanaByPlayerId, setKanaByPlayerId] =
    useState<NbaQuizPlayerKanaMap | null>(null);
  const apiBaseUrl = getUniterzApiBaseUrl();
  const bundles = useNbaStatsSearchBundles({ kind: "player", apiBaseUrl });

  useEffect(() => {
    const ac = new AbortController();
    void fetchNbaPlayerKanaNamesMap({
      apiBaseUrl,
      signal: ac.signal,
    })
      .then((map) => {
        if (ac.signal.aborted) return;
        setKanaByPlayerId(map);
      })
      .catch(() => {
        if (ac.signal.aborted) return;
        setKanaByPlayerId(new Map());
      });
    return () => {
      ac.abort();
    };
  }, [apiBaseUrl]);

  const suggestions = useMemo(
    () => suggestNbaQuizPlayers(query, bundles, 8, kanaByPlayerId),
    [query, bundles, kanaByPlayerId]
  );

  const pickTop = () => {
    const top = suggestions[0];
    if (!top || disabled) return;
    Keyboard.dismiss();
    onSelect(top);
    setQuery("");
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>NAME</Text>
      <TextInput
        value={query}
        onChangeText={setQuery}
        editable={!disabled}
        placeholder="例: シェイ / SGA / ニキール / ウェンビー"
        placeholderTextColor="rgba(255,255,255,0.35)"
        autoCorrect={false}
        autoCapitalize="none"
        autoComplete="off"
        returnKeyType="done"
        blurOnSubmit
        onSubmitEditing={pickTop}
        style={styles.input}
      />
      {query.trim() ? (
        <View style={styles.suggestPanel}>
          {suggestions.length === 0 ? (
            <Text style={styles.empty}>候補なし</Text>
          ) : (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
              style={styles.suggestScroll}
            >
              {suggestions.map((hit) => {
                const nameFont = rankingNameFont(hit.name) ?? METRIC_FONT;
                return (
                  <Pressable
                    key={hit.id}
                    disabled={disabled}
                    onPress={() => {
                      Keyboard.dismiss();
                      onSelect(hit);
                      setQuery("");
                    }}
                    style={({ pressed }) => [
                      styles.row,
                      pressed ? styles.rowPressed : null,
                    ]}
                  >
                    {hit.teamId ? (
                      <TeamAbbrBadgeNative teamId={hit.teamId} />
                    ) : null}
                    <Text
                      style={[styles.name, { fontFamily: nameFont }]}
                      numberOfLines={1}
                    >
                      {hit.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>
      ) : (
        <Text style={styles.hint}>1文字入れると候補が出ます（英字・カナ可）</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    zIndex: 40,
    overflow: "visible",
    gap: 8,
  },
  label: {
    fontFamily: METRIC_FONT,
    color: "rgba(0,245,255,0.75)",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.6,
  },
  input: {
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.35)",
    backgroundColor: "rgba(0,0,0,0.55)",
    color: "#fff",
    fontFamily: MATCH_CARD_METRIC_FONT,
    fontSize: 16,
    fontWeight: "700",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  hint: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.4)",
    fontSize: 11,
    letterSpacing: 0.3,
  },
  suggestPanel: {
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.28)",
    backgroundColor: "#050808",
    maxHeight: 220,
  },
  suggestScroll: {
    maxHeight: 220,
  },
  empty: {
    fontFamily: METRIC_FONT,
    fontSize: 12,
    color: "rgba(255,255,255,0.4)",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  rowPressed: {
    backgroundColor: "rgba(0,245,255,0.08)",
  },
  name: {
    flex: 1,
    minWidth: 0,
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
  },
});
