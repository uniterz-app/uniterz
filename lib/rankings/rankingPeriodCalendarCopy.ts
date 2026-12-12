/**
 * 週次・月次の期間説明（ランキング UI）。
 * 期間時計は US Eastern（全員共通）。
 */
import { L, resolveLocalizedLang } from "@/lib/i18n/localize";

export function rankingPeriodCalendarNote(
  period: "weekly" | "monthly" | "cup" | "christmas",
  language: string | null | undefined
): string {
  const lang = resolveLocalizedLang(language);
  if (period === "cup") {
    return L(lang, {
      ja: "NBAカップ ノックアウトステージのピックアップ試合。",
      en: "NBA Cup knockout Pickup games.",
      ko: "NBA 컵 녹아웃 Pickup 경기.",
      zh: "NBA杯淘汰赛 Pickup 场次。",
      es: "Partidos Pickup del knockout de la NBA Cup.",
      pt: "Jogos Pickup do knockout da NBA Cup.",
      fr: "Matchs Pickup du knockout NBA Cup.",
    });
  }
  if (period === "christmas") {
    return L(lang, {
      ja: "クリスマス試合日（米国東部）のピックアップ。",
      en: "Christmas Day Pickup games (US Eastern).",
      ko: "크리스마스 경기일(미국 동부) Pickup.",
      zh: "圣诞节（美东）Pickup 场次。",
      es: "Pickup del Día de Navidad (Este de EE. UU.).",
      pt: "Pickup do Dia de Natal (Leste dos EUA).",
      fr: "Pickup du jour de Noël (Est US).",
    });
  }
  if (period === "weekly") {
    return L(lang, {
      ja: "週間は米国東部時間基準です。日本の日付とズレます。",
      en: "Weekly periods use US Eastern Time (may differ from your local date).",
      ko: "주간은 미국 동부시간 기준입니다. 현지 날짜와 다를 수 있습니다.",
      zh: "周榜以美国东部时间为准，可能与当地日期不同。",
      es: "La semana usa hora del Este de EE. UU. (puede diferir de tu fecha local).",
      pt: "A semana usa o horário do Leste dos EUA (pode diferir da sua data local).",
      fr: "La semaine suit l'heure de l'Est US (peut différer de votre date locale).",
    });
  }
  return L(lang, {
    ja: "月間は米国東部時間基準です。日本の日付とズレます。",
    en: "Monthly periods use US Eastern Time (may differ from your local date).",
    ko: "월간은 미국 동부시간 기준입니다. 현지 날짜와 다를 수 있습니다.",
    zh: "月榜以美国东部时间为准，可能与当地日期不同。",
    es: "El mes usa hora del Este de EE. UU. (puede diferir de tu fecha local).",
    pt: "O mês usa o horário do Leste dos EUA (pode diferir da sua data local).",
    fr: "Le mois suit l'heure de l'Est US (peut différer de votre date locale).",
  });
}
