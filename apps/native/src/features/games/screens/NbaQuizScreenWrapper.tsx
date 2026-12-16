/** Games 右レール QUIZ → 連勝クイズ */
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { GamesStackParamList } from "../../../navigation/types";
import NbaQuizScreenNative from "../../quiz/NbaQuizScreenNative";

export default function NbaQuizScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<GamesStackParamList>>();
  return <NbaQuizScreenNative onClose={() => navigation.goBack()} />;
}
