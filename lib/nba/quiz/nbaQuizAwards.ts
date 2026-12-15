/**
 * アワード／歴史クイズのシード（DEV）。
 * theme で同じ系統（通算1位など）の連発を避ける。
 */

export type NbaQuizAwardTheme =
  | "careerRank" // 通算◯◯1位
  | "awardCount" // MVP 何回など
  | "seasonAward" // 某シーズンの受賞者
  | "rings"
  | "draft"
  | "retired" // 永久欠番
  | "oddHistory" // 史実の仲間外れ
  | "trivia";

export type NbaQuizAwardItem = {
  id: string;
  theme: NbaQuizAwardTheme;
  prompt: string;
  answer: string;
  distractors: readonly string[];
  hints: readonly string[];
  playerIds?: readonly string[];
  aliases?: readonly string[];
};

export const NBA_QUIZ_AWARDS: readonly NbaQuizAwardItem[] = [
  // —— 通算ランク（少数に抑える）——
  {
    id: "scoring-lebron",
    theme: "careerRank",
    prompt: "NBA 通算得点歴代1位は？",
    answer: "LeBron James",
    distractors: ["Kareem Abdul-Jabbar", "Karl Malone", "Kobe Bryant"],
    hints: ["カリームを抜いた", "キング", "現役"],
    playerIds: ["237"],
    aliases: ["lebron james", "lebron", "レブロン"],
  },
  {
    id: "three-curry",
    theme: "careerRank",
    prompt: "通算 3P 成功数が NBA 歴代1位なのは？",
    answer: "Stephen Curry",
    distractors: ["Ray Allen", "James Harden", "Klay Thompson"],
    hints: ["ウォリアーズ", "シェフ", "アレンを抜いた"],
    playerIds: ["115"],
    aliases: ["stephen curry", "curry", "ステフィン・カリー", "カリー"],
  },
  {
    id: "asst-stockton",
    theme: "careerRank",
    prompt: "NBA 通算アシスト歴代1位は？",
    answer: "John Stockton",
    distractors: ["Chris Paul", "Jason Kidd", "Magic Johnson"],
    hints: ["ジャズ", "ストックトン", "マリオンと並ぶ時代"],
    aliases: ["john stockton", "stockton", "ジョン・ストックトン", "ストックトン"],
  },
  {
    id: "steal-stockton",
    theme: "careerRank",
    prompt: "NBA 通算スティール歴代1位は？",
    answer: "John Stockton",
    distractors: ["Chris Paul", "Michael Jordan", "Gary Payton"],
    hints: ["ジャズ", "アシストも1位", "ストックトン"],
  },
  {
    id: "block-abdul",
    theme: "careerRank",
    prompt: "NBA 通算ブロック歴代1位は？",
    answer: "Hakeem Olajuwon",
    distractors: ["Dikembe Mutombo", "Kareem Abdul-Jabbar", "Tim Duncan"],
    hints: ["ロケッツ", "ドリーム", "ナイジェリア"],
  },

  // —— 回数 ——
  {
    id: "mvp-most",
    theme: "awardCount",
    prompt: "レギュラーシーズン MVP 獲得回数が最も多いのは？",
    answer: "Kareem Abdul-Jabbar",
    distractors: ["Michael Jordan", "LeBron James", "Bill Russell"],
    hints: ["6 回", "レイカーズとバックス", "スカイフック"],
  },
  {
    id: "mvp-jordan",
    theme: "awardCount",
    prompt: "Michael Jordan のレギュラーシーズン MVP 獲得回数は？",
    answer: "5",
    distractors: ["3", "4", "6"],
    hints: ["ブルズ王朝", "Kareem より少ない", "奇数"],
  },
  {
    id: "mvp-lebron-count",
    theme: "awardCount",
    prompt: "LeBron James のレギュラーシーズン MVP 獲得回数は？",
    answer: "4",
    distractors: ["2", "3", "5"],
    hints: ["キャブスとヒート", "4", "キング"],
    playerIds: ["237"],
  },
  {
    id: "dpoy-howard",
    theme: "awardCount",
    prompt: "Dwight Howard の DPOY 獲得回数は？",
    answer: "3",
    distractors: ["1", "2", "4"],
    hints: ["マジック時代が中心", "3 年連続", "最多タイ級"],
  },
  {
    id: "dpoy-gobert",
    theme: "awardCount",
    prompt: "Rudy Gobert の DPOY 獲得回数は？",
    answer: "4",
    distractors: ["1", "2", "3"],
    hints: ["ジャズ〜ミネソタ", "最多タイ級", "4"],
  },
  {
    id: "fmvp-jordan",
    theme: "awardCount",
    prompt: "Finals MVP を最も多く取ったのは？",
    answer: "Michael Jordan",
    distractors: ["LeBron James", "Magic Johnson", "Tim Duncan"],
    hints: ["6 回", "ブルズ", "6 連勝の決勝"],
  },

  // —— シーズン受賞 ——
  {
    id: "mvp-2016",
    theme: "seasonAward",
    prompt: "2015-16 シーズンの MVP は誰？",
    answer: "Stephen Curry",
    distractors: ["LeBron James", "Kevin Durant", "Russell Westbrook"],
    hints: ["ウォリアーズ", "満票に近い", "スリーポイント革命"],
    playerIds: ["115"],
  },
  {
    id: "mvp-2017",
    theme: "seasonAward",
    prompt: "2016-17 シーズンの MVP は誰？",
    answer: "Russell Westbrook",
    distractors: ["James Harden", "Kawhi Leonard", "LeBron James"],
    hints: ["OKC", "トリプルダブル平均", "ラス"],
  },
  {
    id: "mvp-2018",
    theme: "seasonAward",
    prompt: "2017-18 シーズンの MVP は誰？",
    answer: "James Harden",
    distractors: ["LeBron James", "Anthony Davis", "Giannis Antetokounmpo"],
    hints: ["ロケッツ", "ヒゲ", "得点王級"],
    playerIds: ["192"],
  },
  {
    id: "mvp-2019",
    theme: "seasonAward",
    prompt: "2018-19 シーズンの MVP は誰？",
    answer: "Giannis Antetokounmpo",
    distractors: ["James Harden", "Paul George", "Nikola Jokic"],
    hints: ["バックス", "ギリシャ・フリーク", "初めての MVP"],
  },
  {
    id: "mvp-2021",
    theme: "seasonAward",
    prompt: "2020-21 シーズンの MVP は誰？",
    answer: "Nikola Jokic",
    distractors: ["Stephen Curry", "Giannis Antetokounmpo", "Joel Embiid"],
    hints: ["ナゲッツ", "ジョーカー", "初 MVP"],
  },
  {
    id: "mvp-2023",
    theme: "seasonAward",
    prompt: "2022-23 シーズンの MVP は誰？",
    answer: "Joel Embiid",
    distractors: ["Nikola Jokic", "Giannis Antetokounmpo", "Luka Doncic"],
    hints: ["シクサーズ", "プロセス", "得点王も"],
  },
  {
    id: "roy-wembanyama",
    theme: "seasonAward",
    prompt: "2023-24 の Rookie of the Year は誰？",
    answer: "Victor Wembanyama",
    distractors: ["Chet Holmgren", "Brandon Miller", "Amen Thompson"],
    hints: ["スパーズ", "フランス", "ウェンビー"],
  },
  {
    id: "dpoy-2024",
    theme: "seasonAward",
    prompt: "2023-24 の DPOY は誰？",
    answer: "Rudy Gobert",
    distractors: ["Bam Adebayo", "Victor Wembanyama", "Anthony Davis"],
    hints: ["ティンバーウルブズ", "4 度目級", "ゴベール"],
  },

  // —— リング ——
  {
    id: "chips-jordan",
    theme: "rings",
    prompt: "Michael Jordan の優勝リングの数は？",
    answer: "6",
    distractors: ["4", "5", "7"],
    hints: ["ブルズ", "2 つのスリーピート", "ファイナル全勝"],
  },
  {
    id: "chips-lebron",
    theme: "rings",
    prompt: "LeBron James の優勝リングの数は？（2024 時点）",
    answer: "4",
    distractors: ["2", "3", "5"],
    hints: ["ヒート2・キャブス1・レイカーズ1", "4", "キング"],
    playerIds: ["237"],
  },
  {
    id: "chips-duncan",
    theme: "rings",
    prompt: "Tim Duncan の優勝リングの数は？",
    answer: "5",
    distractors: ["3", "4", "6"],
    hints: ["スパーズ", "ビッグファンダメンタル", "5"],
  },
  {
    id: "chips-kobe",
    theme: "rings",
    prompt: "Kobe Bryant の優勝リングの数は？",
    answer: "5",
    distractors: ["3", "4", "6"],
    hints: ["レイカーズ", "シャックと3・その後2", "5"],
  },

  // —— ドラフト ——
  {
    id: "draft-lebron",
    theme: "draft",
    prompt: "2003 年ドラフト全体1位は誰？",
    answer: "LeBron James",
    distractors: ["Carmelo Anthony", "Dwyane Wade", "Chris Bosh"],
    hints: ["キャブス", "高校から直接", "キング"],
    playerIds: ["237"],
  },
  {
    id: "draft-wemby",
    theme: "draft",
    prompt: "2023 年ドラフト全体1位は誰？",
    answer: "Victor Wembanyama",
    distractors: ["Brandon Miller", "Scoot Henderson", "Amen Thompson"],
    hints: ["スパーズ", "フランス", "ウェンビー"],
  },
  {
    id: "draft-zion",
    theme: "draft",
    prompt: "2019 年ドラフト全体1位は誰？",
    answer: "Zion Williamson",
    distractors: ["Ja Morant", "RJ Barrett", "Darius Garland"],
    hints: ["ペリカンズ", "デューク", "ザイオン"],
  },
  {
    id: "draft-cade",
    theme: "draft",
    prompt: "2021 年ドラフト全体1位は誰？",
    answer: "Cade Cunningham",
    distractors: ["Jalen Green", "Evan Mobley", "Scottie Barnes"],
    hints: ["ピストンズ", "オクラホマ州立", "ケイド"],
  },

  // —— 永久欠番 ——
  {
    id: "ret-bulls-23",
    theme: "retired",
    prompt: "シカゴ・ブルズが永久欠番にした 23 番は誰の番号？",
    answer: "Michael Jordan",
    distractors: ["Scottie Pippen", "Derrick Rose", "Jerry Sloan"],
    hints: ["6 連覇の顔", "エア・ジョーダン", "ブルズ"],
  },
  {
    id: "ret-lakers-8-24",
    theme: "retired",
    prompt: "レイカーズが 8 と 24 の両方を永久欠番にしたのは誰？",
    answer: "Kobe Bryant",
    distractors: ["Magic Johnson", "Shaquille O'Neal", "Jerry West"],
    hints: ["ブラックマンバ", "5 リング", "ステイプルズ"],
  },
  {
    id: "ret-heat-33",
    theme: "retired",
    prompt: "マイアミ・ヒートの永久欠番 33 番は誰？",
    answer: "Alonzo Mourning",
    distractors: ["Dwyane Wade", "Tim Hardaway", "Shaquille O'Neal"],
    hints: ["センター", "ゾ", "腎臓移植でも復帰"],
  },
  {
    id: "ret-spurs-21",
    theme: "retired",
    prompt: "スパーズの永久欠番 21 番は誰？",
    answer: "Tim Duncan",
    distractors: ["David Robinson", "Manu Ginobili", "Tony Parker"],
    hints: ["ビッグファンダメンタル", "5 リング", "ウェイクフォレスト"],
  },
  {
    id: "ret-celtics-6",
    theme: "retired",
    prompt: "セルティックスの永久欠番 6 番（リーグ全体でも特別扱い）は誰？",
    answer: "Bill Russell",
    distractors: ["Larry Bird", "Kevin Garnett", "Bob Cousy"],
    hints: ["11 リング", "ディフェンスの象徴", "6"],
  },
  {
    id: "ret-rockets-34",
    theme: "retired",
    prompt: "ロケッツの永久欠番 34 番は誰？",
    answer: "Hakeem Olajuwon",
    distractors: ["Yao Ming", "Tracy McGrady", "Clyde Drexler"],
    hints: ["ドリーム", "2 連覇", "ナイジェリア"],
  },

  // —— 史実の仲間外れ ——
  {
    id: "odd-no-mvp",
    theme: "oddHistory",
    prompt: "次のうち、レギュラーシーズン MVP を一度も取っていないのは？",
    answer: "Kobe Bryant",
    distractors: ["LeBron James", "Stephen Curry", "Kevin Durant"],
    hints: ["5 リングでも MVP ゼロ", "マンバ", "レイカーズ"],
  },
  {
    id: "odd-no-chip",
    theme: "oddHistory",
    prompt: "次のうち、NBA 優勝リングが無いのは？",
    answer: "Charles Barkley",
    distractors: ["Kevin Durant", "Dirk Nowitzki", "Kawhi Leonard"],
    hints: ["MVP はある", "サンズ決勝敗退が有名", "サー・チャールズ"],
  },
  {
    id: "odd-no-finals-mvp",
    theme: "oddHistory",
    prompt: "次のうち、Finals MVP が無いのは？",
    answer: "Karl Malone",
    distractors: ["Tim Duncan", "Shaquille O'Neal", "Kawhi Leonard"],
    hints: ["メールマン", "ジャズ", "リング無し"],
  },
  {
    id: "odd-left-hand",
    theme: "oddHistory",
    prompt: "次のうち、利き手が左なのは？",
    answer: "Manu Ginobili",
    distractors: ["Stephen Curry", "Kobe Bryant", "Chris Paul"],
    hints: ["アルゼンチン", "スパーズ", "ユーロステップの元祖級"],
  },

  // —— 追加リング／受賞 ——
  {
    id: "mvp-2024",
    theme: "seasonAward",
    prompt: "2023-24 シーズンの MVP は誰？",
    answer: "Nikola Jokic",
    distractors: ["Shai Gilgeous-Alexander", "Luka Doncic", "Giannis Antetokounmpo"],
    hints: ["ナゲッツ", "3 度目級", "ジョーカー"],
  },
  {
    id: "chips-russell",
    theme: "rings",
    prompt: "Bill Russell の優勝リングの数は？",
    answer: "11",
    distractors: ["6", "8", "10"],
    hints: ["セルティックス王朝", "歴代最多", "11"],
  },
  {
    id: "chips-magic",
    theme: "rings",
    prompt: "Magic Johnson の優勝リングの数は？",
    answer: "5",
    distractors: ["3", "4", "6"],
    hints: ["ショータイム・レイカーズ", "5", "バードとのライバル"],
  },

  // —— トリビア ——
  {
    id: "trivia-bulls-72",
    theme: "trivia",
    prompt: "1995-96 ブルズのレギュラーシーズン勝利数は？",
    answer: "72",
    distractors: ["69", "70", "73"],
    hints: ["当時の最多勝", "ジョーダン復帰後", "72-10"],
  },
  {
    id: "trivia-warriors-73",
    theme: "trivia",
    prompt: "2015-16 ウォリアーズのレギュラーシーズン勝利数は？",
    answer: "73",
    distractors: ["70", "72", "74"],
    hints: ["ブルズを更新", "ファイナルは敗退", "73-9"],
  },
  {
    id: "trivia-height-yao",
    theme: "trivia",
    prompt: "姚明（Yao Ming）の公称身長に近いのは？",
    answer: "229cm（7'6\"）",
    distractors: ["213cm（7'0\"）", "221cm（7'3\"）", "236cm（7'9\"）"],
    hints: ["ロケッツ", "中国", "7フィート6"],
  },
  {
    id: "trivia-muggsy",
    theme: "trivia",
    prompt: "Muggsy Bogues の公称身長に近いのは？",
    answer: "160cm（5'3\"）",
    distractors: ["170cm（5'7\"）", "175cm（5'9\"）", "183cm（6'0\"）"],
    hints: ["NBA 最短級", "ホーネッツ", "5フィート3"],
  },
  {
    id: "trivia-50-40-90",
    theme: "trivia",
    prompt: "50-40-90 クラブで有名なのは誰？（例）",
    answer: "Stephen Curry",
    distractors: ["James Harden", "Russell Westbrook", "Dwyane Wade"],
    hints: ["FG/3P/FT", "ウォリアーズ", "効率の象徴"],
    playerIds: ["115"],
  },
];
