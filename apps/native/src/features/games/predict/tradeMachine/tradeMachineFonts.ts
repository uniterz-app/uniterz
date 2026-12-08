/**
 * トレードマシンの字体 — アプリ本体と同じものだけ使う。
 * 和文は Noto（Oxanium に CJK が無い）。略称・年俸は Oxanium。選手名はリーグ表と同じ。
 */
import { METRIC_FONT, RANK_DISPLAY_FONT } from "../../../rankings/rankingsUiTheme";
import {
  playerNameStyle,
  teamNameStyle,
} from "../../leagueHub/leagueHubUiNative";

/** ラベル・年俸・CAP など（Oxanium Bold） */
export const TRADE_METRIC_FONT = METRIC_FONT;

/** チーム略称タブ。見出しと同じ Bebas Neue */
export const TRADE_TAB_FONT = RANK_DISPLAY_FONT;

/** 日本語 UI（Web `jp` / Discipline と同じ） */
export const TRADE_JA_FONT = "NotoSansJP_700Bold";

/** 日本語の説明文 */
export const TRADE_JA_BODY_FONT = "NotoSansJP_400Regular";

/** 選手名 — リーグ表 `tdPlayer` と同じ */
export const tradePlayerNameFont = playerNameStyle;

/** チームニックネーム — 順位表 `tdTeam` と同じ */
export const tradeTeamNameFont = teamNameStyle;
