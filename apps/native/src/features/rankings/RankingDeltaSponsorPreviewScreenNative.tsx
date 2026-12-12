/**
 * __DEV__ — 順位演出のプレビュー。終わったら本番のランキングへ入る。
 */
import RankAscentConceptsNative from "./RankAscentConceptsNative";

export default function RankingDeltaSponsorPreviewScreenNative({
  onClose,
  onLand,
}: {
  onClose: () => void;
  onLand: () => void;
}) {
  return <RankAscentConceptsNative onClose={onClose} onLand={onLand} />;
}
