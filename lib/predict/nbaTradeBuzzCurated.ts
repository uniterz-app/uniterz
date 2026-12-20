/**
 * トレード Buzz — 手で集めた 2026-11-08〜12-20 の動き（日本時間）。
 * 確度順（rank 1 が最も確度が高い）。手更新。
 *
 * 出典の記者名・媒体は取材メモのまま。記事は二次配信（まとめ・X・転載）のものも含む。
 * `time: null` は時刻が取れなかったもの。`day` が不確かなものは本文に「日付は未確認」と書く。
 * 確定トレード一覧は球団・リーグ公式発表のみ（`nbaTradeConfirmed`）。合意報道はここ。
 */
import type { NbaTradeBuzzItem } from "@/lib/predict/nbaTradeBuzz";

/** 取材の基準時刻（JST の表示用） */
export const NBA_TRADE_BUZZ_AS_OF_JST = "2026-12-20 15:35";

export const NBA_TRADE_BUZZ_CURATED: readonly NbaTradeBuzzItem[] = [
  {
    id: "bucks-penalty",
    rank: 1,
    playerId: null,
    playerName: "Bucks / Gary Trent Jr. / Jon Horst",
    fromTeamAbbr: "MIL",
    confidence: "official",
    headlineJa:
      "NBA が公式発表。バックスは 2031年と2032年の自前1巡目を没収、罰金1,500万ドル。ホーストは 2027年8月31日まで出場停止。トレントの契約は今季だけの1年に変更され、バックスはトレードも再獲得もできない。",
    events: [
      {
        day: "2026-12-20",
        time: "12:40",
        kind: "report",
        textJa:
          "Windhorst（ESPN、Hoops Rumors まとめ）によると、ホーストの出場停止を受け、戦略・分析担当のセイマー・ジャッサーの役割が広がる可能性が高い。テイラー・ジェンキンス HC も 2/11 の期限までのトレードで意見を求められる見込み、とのこと。",
        sourceLabel: "Brian Windhorst（ESPN・Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/12/bucks-evaluating-future-of-general-manager-jon-horst.html",
      },
      {
        day: "2026-12-20",
        time: "12:00",
        kind: "report",
        textJa:
          "Marc Stein（The Stein Line）によると、オーナー陣は1週間以内に暫定 GM を固める見込み。バスケ部門のトップは HC とは別に置くべきだ、という考えが強い、とのこと。",
        sourceLabel: "Marc Stein（The Stein Line・Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/12/bucks-evaluating-future-of-general-manager-jon-horst.html",
      },
      {
        day: "2026-12-20",
        time: "11:17",
        kind: "report",
        textJa:
          "Chris Haynes によると、オーナー陣は来週、球団関係者と会って今季残りの暫定 GM を決める予定。トレントは FA になれば他球団と契約できる、とのこと。",
        sourceLabel: "Chris Haynes（HoopsHype）",
        sourceUrl:
          "https://www.hoopshype.com/story/sports/nba/rumors/2026/12/19/bucks-to-decide-who-will-be-interim-gm-next-week/93316061007/",
      },
      {
        day: "2026-12-20",
        time: "11:13",
        kind: "report",
        textJa:
          "Jake Fischer（The Stein Line）によると、バイアウトでも今季終了後でも、トレントは FA になればすぐ新チームと契約できる。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-20",
        time: "11:05",
        kind: "statement",
        textJa:
          "NBA 公式発表。バックス、ゲイリー・トレント Jr.、Klutch Sports がサラリーキャップ回避で処分。バックスは 2031年と2032年の1巡目指名権を没収され、罰金1,500万ドル。GM ジョン・ホーストは 2027年8月31日まで無給の出場停止。トレントの4年契約は 2026-27 の1年に変更。元の契約額は 2029-30 までバックスのキャップに残る。バックスは変更後の契約をトレードできず、再契約・再獲得もできない。トレント本人は FA になれば他球団と契約できる。代理人ルーカス・ニュートンは 2027年6月30日まで資格停止、Klutch は選手会から75万ドルの罰金。NBA と選手会の合意で最終かつ拘束力がある。2031年のヒート由来1巡目は対象外。",
        sourceLabel: "NBA 公式",
        sourceUrl: "https://www.nba.com/news/nba-announces-penalties-milwaukee-bucks",
      },
      {
        day: "2026-12-20",
        time: "10:48",
        kind: "report",
        textJa:
          "Shams Charania（ESPN）によると、トレントとバックスは、トレントが新天地を見つけられるよう近く別れる方向で話し合う見込み。変更後の1年契約はトレードできず、再契約・再獲得もできない。トレードでの放出ではない。",
        sourceLabel: "Shams Charania（ESPN・Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/12/bucks-found-guilty-of-salary-cap-circumvention.html",
      },
      {
        day: "2026-12-20",
        time: "10:43",
        kind: "report",
        textJa:
          "Shams によると、バックスは調査に協力して違反を認め、暫定トップを決めるにあたってホーストの去就を含めバスケ部門の指導体制を見直している。",
        sourceLabel: "Shams Charania（ESPN・Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/12/bucks-evaluating-future-of-general-manager-jon-horst.html",
      },
    ],
  },
  {
    id: "nuggets-gordon",
    rank: 1,
    playerId: null,
    playerName: "Aaron Gordon / Rui Hachimura / Derrick Jones Jr. / Kris Dunn",
    fromTeamAbbr: "LAC",
    confidence: "official",
    headlineJa:
      "球団が公式発表。Nuggets が Gordon・Nnaji・2031年1巡目・2032年2巡目を出し、Clippers から八村・Derrick Jones Jr.・Kris Dunn を獲得。Gordon は期限までの再トレードにも注目。",
    events: [
      {
        day: "2026-12-20",
        time: "07:22",
        kind: "report",
        textJa:
          "Shams Charania（ESPN『NBA Today』、Hoops Rumors まとめ）は、ヨキッチがトレードされる、または 2027年 FA で退団する可能性は非常に低い、と見ている。八村・ジョーンズ Jr.・ダンの獲得は今季の大きな勝負手で、仮に今後逆方向へ動くならこの3人を再放出する可能性がある、とのこと。トレードの報道ではない。",
        sourceLabel: "Shams Charania（ESPN・Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/12/trade-rumors-ad-jokic-warriors-d-jones-embiid-rollins.html",
      },
      {
        day: "2026-12-17",
        time: "12:26",
        kind: "statement",
        textJa:
          "Nuggets と Clippers が公式発表。Nuggets は Rui Hachimura、Derrick Jones Jr.、Kris Dunn を獲得し、Aaron Gordon、Zeke Nnaji、2031年1巡目（CLE 経由）、2032年2巡目（SAC 経由）を出す。ESPN も球団発表として伝えている。合意報道の段階は終わった。",
        sourceLabel: "Denver Nuggets / LA Clippers 公式・ESPN",
        sourceUrl:
          "https://nuggets.com/news/nuggets-acquire-rui-hachimura-derrick-jones-jr-and-kris-dunn",
      },
      {
        day: "2026-12-17",
        time: null,
        kind: "interest",
        textJa:
          "Brett Siegel（ClutchPoints）によると、Clippers は Gordon の再トレードも選択肢として残している。Portland と Sacramento が関心を示す可能性がある、とのこと。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-17",
        time: null,
        kind: "opinion",
        textJa:
          "Brian Windhorst（ESPN）は、Gordon は Denver から移籍したばかりだが、2/11 の期限までの再トレードに注目するよう話している。確定した再移籍の報道ではない。",
        sourceLabel: "Brian Windhorst（ESPN）",
        sourceUrl: "https://www.espn.com/",
      },
      {
        day: "2026-12-17",
        time: "12:48",
        kind: "report",
        textJa:
          "Brett Siegel（ClutchPoints）によると、Clippers はまだトレードを終えておらず、Brook Lopez と Max Strus への関心には引き続き応じる。2人とも期限までに移籍するとみられる。Strus は Nuggets との初期の協議で話題に出たが、DEN は Jones Jr. と Dunn にこだわっていた。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-17",
        time: "12:40",
        kind: "interest",
        textJa:
          "Siegel の記事更新によると、Gordon には複数チームが関心を持つ見込みで、Trail Blazers と Kings の名前が挙がっている。Jones Jr. が Nuggets との交渉の中心だった、とのこと。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-17",
        time: "12:34",
        kind: "report",
        textJa:
          "Jake Fischer（The Stein Line）によると、交渉では最初から Gordon とキャバリアーズの 2031年1巡目（プロテクトなし）が中心だった。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-17",
        time: "12:30",
        kind: "opinion",
        textJa:
          "Marc Stein は、Nuggets は第2エプロンを脱し戦力も厚くなった一方で、2023年優勝チームの柱だった Gordon を放出した「一つの時代の終わり」の夜でもある、と書いた。",
        sourceLabel: "Marc Stein（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-17",
        time: "12:29",
        kind: "report",
        textJa:
          "Bobby Marks（ESPN）によると、Dunn と Jones Jr. は延長契約が可能で、獲得した5選手とも 2/11 の期限までに他の選手とまとめて再トレードできる。八村の契約は今季1400万ドル、来季1400万ドル（チームオプション）。",
        sourceLabel: "Bobby Marks（ESPN）",
        sourceUrl: "https://www.espn.com/",
      },
      {
        day: "2026-12-17",
        time: "12:23",
        kind: "report",
        textJa:
          "Marks によると、Nuggets はリーグで唯一の第2エプロンから外れ、税額は約7530万ドルから約2900万ドルに減る見込み。",
        sourceLabel: "Bobby Marks（ESPN）",
        sourceUrl: "https://www.espn.com/",
      },
      {
        day: "2026-12-17",
        time: "12:21",
        kind: "report",
        textJa:
          "Fischer によると、1巡目はキャバリアーズの 2031年（プロテクトなし）、2巡目はキングスの 2032年。Hoops Rumors も条件合意としてまとめている。球団からの正式発表は、この時点では確認できていない。",
        sourceLabel: "Jake Fischer / Hoops Rumors",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/12/nuggets-to-trade-aaron-gordon-to-clippers-in-five-player-deal.html",
      },
      {
        day: "2026-12-17",
        time: "12:16",
        kind: "report",
        textJa:
          "Shams Charania（ESPN）: Nuggets が Aaron Gordon、Zeke Nnaji、CLE の 2031年1巡目、2巡目1本を出し、Clippers から Rui Hachimura、Derrick Jones Jr.、Kris Dunn を獲得する条件で合意、と速報。Brett Siegel、Michael Scotto、Sam Amick、Marc Stein、The Athletic 公式も裏付け。",
        sourceLabel: "Shams Charania（ESPN）",
        sourceUrl:
          "https://www.espn.com/nba/story/_/id/50805584/sources-nuggets-trading-gordon-clippers-three-players",
      },
      {
        day: "2026-12-17",
        time: "11:14",
        kind: "report",
        textJa:
          "Stein によると、Clippers と Nuggets の取引を3チームに広げ、Gordon が Charlotte へ、Naz Reid が Denver へ行く案も話し合われていた。",
        sourceLabel: "Marc Stein（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-17",
        time: "09:37",
        kind: "report",
        textJa:
          "Fischer によると、Clippers と Nuggets は今夜まで複数の枠組みを協議。Clippers から2人、場合によっては3人が Nuggets へ行く形が考えられていた。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-17",
        time: "07:08",
        kind: "interest",
        textJa:
          "Fischer によると、Nuggets は Derrick Jones Jr. について念入りに下調べをしていて、昨夏から関心を持ち続けている。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-17",
        time: "06:44",
        kind: "market",
        textJa:
          "Fischer によると、Clippers には契約最終年のベテランについての問い合わせが増えている。Stein も Jones Jr.、Max Strus、Kris Dunn、Brook Lopez は全員が契約最終年だと指摘し、今週特に動いているチームとして Clippers と Nuggets を挙げた。",
        sourceLabel: "Jake Fischer / Marc Stein（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-16",
        time: "05:00",
        kind: "report",
        textJa:
          "Shams Charania（ESPN「NBA Today」）によると、Nuggets のロスターで「アンタッチャブル」なのは Nikola Jokic だけ。現実的な候補は Aaron Gordon と Cameron Johnson。ぜいたく税の第2エプロンの下に収めることが優先、という見方だった（合意前）。",
        sourceLabel: "Shams Charania（ESPN・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-15",
        time: "22:32",
        kind: "interest",
        textJa:
          "Marc Stein によると、Kings はパワーフォワード補強で Julius Randle や Naz Reid に続き Aaron Gordon にも興味を示していた。",
        sourceLabel: "Marc Stein（The Stein Line・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
    ],
  },
  {
    id: "murray",
    rank: 2,
    playerId: null,
    playerName: "Dejounte Murray",
    fromTeamAbbr: "PHX",
    confidence: "official",
    headlineJa:
      "Suns が Pelicans から獲得。対価は Jalen Green、2033年の2巡目、2032年2巡目のスワップ。Pelicans には現金300万ドルも入る。球団が発表済み。",
    events: [
      {
        day: "2026-12-04",
        time: "05:38",
        kind: "statement",
        textJa:
          "Pelicans が公式に発表。Suns は Dejounte Murray、2033年の2巡目、2032年2巡目のスワップを受け取り、Jalen Green と現金300万ドルを出す。Murray のデビューは最短で日本時間12/7の Rockets 戦、という地元記者の見立て。",
        sourceLabel: "New Orleans Pelicans 公式（Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-03",
        time: "14:15",
        kind: "report",
        textJa:
          "指名の中身は 2033年の2巡目と、2032年2巡目の入れ替え権。Brett Siegel（ClutchPoints）も確認している。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-03",
        time: "14:00",
        kind: "report",
        textJa:
          "Suns は Jalen Green を Pelicans に出し、Dejounte Murray と 2巡目指名権、2巡目のスワップを受け取る。Pelicans には現金300万ドルも入る。Murray は Booker とバックコートを組む想定。Green はシューティングガードに戻る想定。指名権が何年のものかは、この記事には書かれていない。",
        sourceLabel: "Shams Charania（ESPN）",
        sourceUrl:
          "https://www.espn.com/nba/story/_/id/50670615/sources-suns-trading-jalen-green-pels-dejounte-murray",
      },
      {
        day: "2026-11-25",
        time: "06:14",
        kind: "report",
        textJa:
          "番組で関係者情報として伝えたところでは、Pelicans は積極的に移籍先を探していて、動いているのは代理人のリッチ・ポール。ポールは「ほかの数チームと並んで Warriors にも連絡した」と、ある関係者から聞いたという。Warriors は興味がない。今季の年俸約3270万ドルは多くのチームが引き受けにくく、Murray は宙ぶらりんの状態だと話している。昨日までは話している相手は実質 Suns だけだった。ほかのチームは慎重なまま、という内容。大きな成立やシャムス級の速報ではない。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://x.com/ClutchPoints/status/2125337218281566598",
      },
      {
        day: "2026-11-23",
        time: "00:17",
        kind: "report",
        textJa:
          "地元紙の関係者情報。Pelicans は Suns と「継続的に協議している」一方、ほかに Murray について連絡してきたチームはあまりなく、急いで出すつもりもない。来季も約3200万ドルが残る。トレード要求後、Smoothie King Center には一度も来ておらず、アリーナ映像からも姿が消されている。",
        sourceLabel: "Rod Walker（Times-Picayune）・HoopsHype 要約",
        sourceUrl:
          "https://www.nola.com/sports/rod-walker-dejounte-murray-s-trade-request-a-disappointing-final-chapter-for-his-time-with/article_5ee2efe9-e3fd-45ff-b19b-2494eed8bfc8.html",
      },
      {
        day: "2026-11-20",
        time: "23:44",
        kind: "report",
        textJa:
          "両チーム関係者によると、Green と Murray を交換する話し合いは最近あったが約5分で終わり、まったく進んでいない。Pelicans は Murray に指名権を付けてまで出すつもりがない。",
        sourceLabel: "Sam Amick（The Athletic）",
        sourceUrl:
          "https://www.nytimes.com/athletic/7796299/2026/11/20/jalen-green-suns-wizards-kings-jazz/",
      },
      {
        day: "2026-11-20",
        time: "22:01",
        kind: "opinion",
        textJa:
          "この件はたぶんトレード期限（2/11）までもつれる、という見方。12/15 を過ぎてすぐ動くとは考えていない。Suns は指名権も欲し、Pelicans は指名権を付けたくないので差が埋まらない。",
        sourceLabel: "Jake Fischer（The Stein Line・Hoops Rumors 要約）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/11/southwest-notes-murray-pelicans-grant-lopez-risacher.html",
      },
      {
        day: "2026-11-20",
        time: "01:46",
        kind: "report",
        textJa:
          "Murray 側は Suns 行きを魅力的に見ている。ただし Suns はドラフト補償の上乗せがなければ真剣に検討しない構え。Mark Williams の手術もあり、Suns の最優先は PG ではなくセンター周りのサイズ補強とされる。Heat とはまだ意味のある接触はない。",
        sourceLabel: "Jake Fischer（The Stein Line・Hoops Rumors 要約）",
        sourceUrl: "https://marcstein.substack.com/p/nba-trade-talk-latest",
      },
      {
        day: "2026-11-19",
        time: "06:47",
        kind: "opinion",
        textJa:
          "Jalen Green との交換は、指名権が付かないと難しいと見る。",
        sourceLabel: "Michael Scotto（HoopsHype）",
        sourceUrl: "https://x.com/SiriusXMNBA/status/2123171173382967361",
      },
      {
        day: "2026-11-19",
        time: "00:45",
        kind: "report",
        textJa:
          "代理人事務所（クラッチ・スポーツ）が Heat に関心を問い合わせる予定。",
        sourceLabel: "Jake Fischer",
        sourceUrl:
          "https://www.talkbasket.net/228942-klutch-sports-to-contact-heat-about-dejounte-murray",
      },
      {
        day: "2026-11-17",
        time: null,
        kind: "market",
        textJa:
          "他球団は Murray を「売りにくい資産」と見ていて、引き取るなら1巡目指名権を求めている。",
        sourceLabel: "Chris Mannix（SI）・Brian Windhorst（ESPN）",
        sourceUrl:
          "https://www.talkbasket.net/228776-teams-want-a-first-round-pick-to-take-on-dejounte-murray",
      },
      {
        day: "2026-11-17",
        time: null,
        kind: "interest",
        textJa:
          "関心があるのは実質 Suns だけで、それも「せいぜい少し」程度。",
        sourceLabel: "Marc J. Spears（ESPN）",
        sourceUrl:
          "https://www.hoopshype.com/story/sports/nba/rumors/2026/11/16/spears-suns-only-team-interested-n-dejounte-murray-and-its-mild-interest-at-best/92818544007/",
      },
      {
        day: "2026-11-14",
        time: "07:33",
        kind: "statement",
        textJa: "Pelicans が公式声明で、要求を受けたことを認めた。",
        sourceLabel: "Chris Haynes（X）",
        sourceUrl: "https://x.com/ChrisBHaynes/status/2121371002429227476",
      },
      {
        day: "2026-11-14",
        time: "04:51",
        kind: "interest",
        textJa: "Suns が関心を示している。",
        sourceLabel: "Chris Haynes（X）",
        sourceUrl: "https://x.com/ChrisBHaynes/status/2121330238600921288",
      },
      {
        day: "2026-11-14",
        time: "04:50",
        kind: "report",
        textJa:
          "トレード希望を報道。代理人はリッチ・ポール。本人はちゃんと役割のある場所でプレーしたい。",
        sourceLabel: "Shams Charania（ESPN）",
        sourceUrl:
          "https://www.espn.com/nba/story/_/id/50473732/sources-dejounte-murray-wants-trade-pelicans",
      },
      {
        day: "2026-11-13",
        time: null,
        kind: "interest",
        textJa:
          "Murray 側は Jalen Green との交換を望んでいる。Suns は「まだ協議していない」。",
        sourceLabel: "Sam Amick（The Athletic）",
        sourceUrl:
          "https://www.nytimes.com/athletic/7779741/2026/11/13/dejounte-murray-trade-request-new-orleans-pelicans-suns/",
      },
    ],
  },
  {
    id: "porzingis",
    rank: 1,
    playerId: null,
    playerName: "Kristaps Porzingis",
    fromTeamAbbr: "GSW",
    confidence: "multi",
    headlineJa:
      "Shams は Porzingis の放出先を模索していると報道。Siegel は再アグリゲート期限前に決めようとしていた、と伝えていた。候補に Smith / Powell、Lopez / Strus、Reid。",
    events: [
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "report",
        textJa:
          "Brett Siegel（ClutchPoints）によると、Warriors は Kristaps Porzingis の契約を使ったトレードを急いでいる。米国時間の水曜日（12/16）が、トレードで獲得した選手を期限前に再びまとめて放出（再アグリゲート）できる最終日だから。注目候補は Jalen Smith と Norman Powell（Bulls）、Brook Lopez と Max Strus（Clippers）、Naz Reid（Hornets）。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-15",
        time: null,
        kind: "report",
        textJa:
          "Shams Charania によると、Warriors は Kristaps Porzingis の放出先を模索している。",
        sourceLabel: "Shams Charania（ESPN）",
        sourceUrl: "https://www.espn.com/",
      },
      {
        day: "2026-12-15",
        time: "23:06",
        kind: "interest",
        textJa:
          "Evan Sidery（Forbes）によると、Warriors が Hornets に「Porzingis＋指名権で Naz Reid」という枠組みを打診した、とのこと。中堅記者の単発で、トップ記者の裏付けはまだない。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-07",
        time: "12:13",
        kind: "report",
        textJa:
          "Porzingis の年俸を使うトレードでも、何年も残る大型契約は引き受けたくない。期間の短い契約を優先する、という。来夏の補強に使えるお金を残し、Jimmy Butler と Draymond Green と安く再契約したうえで大物 FA も狙いたい、という狙い。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-06",
        time: null,
        kind: "opinion",
        textJa:
          "Warriors は Porzingis の満了契約をからめた小さなトレードを探っている程度で、大型補強は見込んでいない、というポッドキャストでの話。具体的な交渉相手は出ていない。",
        sourceLabel: "Anthony Slater（ESPN）",
        sourceUrl: null,
      },
      {
        day: "2026-12-02",
        time: "01:21",
        kind: "report",
        textJa:
          "Siegel はチーム関係者から直接聞いた話として、Porzingis と Gafford の交換を最近話したという Sidery の報道を否定した。開幕前には両球団の話し合いがあったが、ここ1か月半はトレードの話が一度も再開していない。Mavericks は Porzingis の契約にこれまで関心を示していない、とのこと。",
        sourceLabel: "Brett Siegel（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-01",
        time: "23:17",
        kind: "report",
        textJa:
          "Sidery によると、Warriors と Mavericks が最近、Porzingis と Daniel Gafford を交換する案について話をした。Warriors はローテーションを強くするため、Porzingis の契約を積極的に売り込んでいる、とのこと。直後に Siegel が「この1か月半は再開していない」と否定している。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-11-30",
        time: null,
        kind: "report",
        textJa:
          "Fischer によると、Warriors は健康上の理由で離脱中の Porzingis（今季年俸約2000万ドル、来季の保証は300万ドルだけ）を出したい。ただしドラフト指名権も追加の年俸も出さず、すぐ戦力になる選手を獲りたい条件だという。話を聞いたほぼ全チームが、試合に出ず引退しそうな選手のために役に立つ選手を渡す理由がない、と言っている、とのこと。報道日は米国時間11月29日。発言の一次ソースは確認できず、まとめサイトの引用。",
        sourceLabel: "Jake Fischer（Fadeaway World / Hoops Wire 経由）",
        sourceUrl:
          "https://fadeawayworld.net/nba-trade-rumors/golden-state-warriors/nba-insider-highlights-major-obstacle-in-warriors-efforts-to-trade-kristaps-porzingis",
      },
      {
        day: "2026-11-28",
        time: null,
        kind: "opinion",
        textJa:
          "Porzingis の契約（今季約2000万ドル、来季の保証は300万ドルだけ。本人はバイアウトに前向きとの話）を使って Magic の Wendell Carter Jr. を獲る、という理屈の解説。Magic は指名権を求めるはずで、実現は簡単ではない、とも話している。交渉があったという報道ではない。",
        sourceLabel: "Marc Stein（Fadeaway World まとめ）",
        sourceUrl:
          "https://fadeawayworld.net/nba-trade-rumors/golden-state-warriors/warriors-could-trade-kristaps-porzingis-for-59-million-magic-center-in-potential-salary-shedding-deal",
      },
      {
        day: "2026-11-08",
        time: null,
        kind: "report",
        textJa:
          "Stein と Fischer によると、Porzingis がバスケットから離れると発表したあと、Warriors は契約を動かす道を探っている。12/16 までに動かしたい。来季の保証が一部であることと、バイアウトを話す意思があることが相手にとっての材料になりうる。条件が高ければ自前でバイアウトする選択肢もある。指名権を付けて出すことは排除していないが、取る選手は選ぶ。Moody はケガ明け後も戦力になると見て、シーズン途中のトレードには入れない見込み。",
        sourceLabel: "Marc Stein / Jake Fischer（The Stein Line・Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/11/steins-latest-warriors-clifford-trade-vincent-porter-sochan-dillingham.html",
      },
    ],
  },
  {
    id: "vincent",
    rank: 3,
    playerId: null,
    playerName: "Gabe Vincent",
    fromTeamAbbr: null,
    confidence: "multi",
    headlineJa:
      "Kings はトレードではなく、FA の Vincent と契約する方向。Acuff Jr. の控え。最低保証額とされる。",
    events: [
      {
        day: "2026-11-23",
        time: "05:10",
        kind: "report",
        textJa:
          "Ben Simmons がアキレス腱断裂で今季絶望になってから、Kings はベテランのガードを探していた。",
        sourceLabel: "Marc Stein（X）",
        sourceUrl: "https://x.com/TheSteinLine/status/2124596510075900078",
      },
      {
        day: "2026-11-23",
        time: "05:01",
        kind: "report",
        textJa:
          "30歳のガード。新人 Darius Acuff Jr. の控えになる見込み。契約は最低保証額とされる。トレードではなく FA 契約の方向。",
        sourceLabel: "Shams Charania（X）",
        sourceUrl: "https://x.com/ShamsCharania/status/2124594228470726755",
      },
    ],
  },
  {
    id: "jones",
    rank: 10,
    playerId: null,
    playerName: "Tre Jones",
    fromTeamAbbr: "CHI",
    confidence: "multi",
    headlineJa:
      "Siegel は、トレード期間に入ると Bulls は積極的に動く見込みで、Tre Jones と Jalen Smith に他球団から問い合わせが来ていると書いている。地元紙も以前から Jones の需要を伝えていた。",
    events: [
      {
        day: "2026-12-15",
        time: "02:46",
        kind: "report",
        textJa:
          "Brett Siegel（ClutchPoints）によると、Bulls はトレード期間に入ると積極的に動く見込みで、Tre Jones と Jalen Smith について他球団から問い合わせが来ている。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-01",
        time: "06:21",
        kind: "report",
        textJa:
          "Poe によると、2月11日の期限までに動きそうな Bulls のベテランの中で、一番価値が高いのは Jones かもしれない。今季すでに複数のトレードの問い合わせがあり、これから話が本格化しそうだという。放出するかどうかは見返り次第。同じ記事で、Bulls は Norman Powell、Buddy Hield、Jalen Smith の価値を上げてドラフト指名権と交換する考えだとも書いている。",
        sourceLabel: "Julia Poe（Chicago Tribune）・Hoops Rumors",
        sourceUrl: null,
      },
      {
        day: "2026-11-20",
        time: "10:47",
        kind: "interest",
        textJa:
          "同じ記事で、Jazz がバックコート強化の標的の一人にしていたと報じられた。Bulls 側は Utah の提示に関心を示さなかったとされる。",
        sourceLabel: "Grant Afseth（Fastbreak Journal）",
        sourceUrl:
          "https://fastbreakjournal.com/jazz-isaiah-collier-trade-talks-tre-jones-bulls/",
      },
      {
        day: "2026-11-20",
        time: "09:08",
        kind: "report",
        textJa:
          "11/19 放送の番組で、すでに複数チームが Bulls にジョーンズの件で問い合わせていると話した（拡散は 11/20 朝）。Bulls が売りに出しているわけではなく、他球団の需要が高い状態。",
        sourceLabel: "Zach Lowe（The Ringer・roundtable 転載）",
        sourceUrl:
          "https://roundtable.io/sports/nba/bulls/news/nba-insider-reveals-trade-intrigue-for-chicago-bulls-guard-tre-jones",
      },
    ],
  },
  {
    id: "nets",
    rank: 4,
    playerId: null,
    playerName: "Julius Randle / Jordan Poole / Trey Murphy III",
    fromTeamAbbr: "BKN",
    confidence: "multi",
    headlineJa:
      "Mannix によると Nets は Murphy 獲得後も大型補強を狙い、Kings と Sabonis–Randle の変形を協議中。Banchero / Wagner の噂は接触の証拠なし。",
    events: [
      {
        day: "2026-12-19",
        time: null,
        kind: "report",
        textJa:
          "Paolo Banchero と Franz Wagner について Nets との噂はあるが、球団間で接触した証拠は確認されていない、というまとめ。",
        sourceLabel: "複数まとめ（接触未確認）",
        sourceUrl: null,
      },
      {
        day: "2026-12-17",
        time: null,
        kind: "report",
        textJa:
          "Chris Mannix によると、Nets は Trey Murphy III 獲得後も期限前に大型補強を狙っている、とリーグ内で見られている。Kings との Sabonis–Randle 協議は継続中だが、合意間近ではない。",
        sourceLabel: "Chris Mannix（Sports Illustrated・Hoops Wire）",
        sourceUrl:
          "https://hoopswire.com/kings-nets-continue-talks-involving-domantas-sabonis-julius-randle/",
      },
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "report",
        textJa:
          "Brett Siegel（ClutchPoints）によると、Nets の Trey Murphy III 獲得は「本命の動きの前の一手」。Jordan Poole と Julius Randle のどちらか、あるいは両方が期限までに動く可能性が非常に高いとのこと。Paolo Banchero（Magic）と Evan Mobley（Cavs）が「夢のターゲット」で、Sabonis 獲得という案も関係者から出ている。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-15",
        time: "23:35",
        kind: "report",
        textJa:
          "Marc Stein の続報（Hoops Rumors）によると、Nets は Trey Murphy III を再建の柱と位置づけている。",
        sourceLabel: "Marc Stein（The Stein Line・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-14",
        time: "00:30",
        kind: "report",
        textJa:
          "Marc Stein（The Stein Line）によると、Julius Randle と Domantas Sabonis を交換する案について、複数の関係者は「両チーム間の協議はアクティブとは見られていない」としている。正式な枠組み提案もまだ交わしていない。Kings の GM Scott Perry はニックス時代の縁で Randle に関心はあるが、Sabonis を出すならドラフト指名権を求めており、Nets 側は今のところ受け入れていない、という内容。過去24時間の大型の新規速報ではなく、既存の噂への見解。",
        sourceLabel: "Marc Stein（The Stein Line・ClutchPoints 引用）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-14",
        time: null,
        kind: "market",
        textJa:
          "NBC Sports などによると、12/15 からオフに契約した選手がトレード可能になる「トレードシーズン」が本格化する、という位置づけ。期限は 2027年2/11。今回の動きはその前哨戦、という見方。",
        sourceLabel: "NBC Sports ほか",
        sourceUrl: null,
      },
      {
        day: "2026-12-14",
        time: null,
        kind: "report",
        textJa:
          "成立済みの Nets⇄Pelicans トレードの後日談。Murphy と Poole は日本時間 12/14 の Celtics 戦でデビュー可能と報じられている。新しい成立の噂ではない。",
        sourceLabel: "Hoops Rumors",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-13",
        time: "06:39",
        kind: "report",
        textJa:
          "Ian Begley によると、このトレードで Nets へ向かう Trey Murphy III と Jordan Poole は手続き待ちで、ボストン戦は questionable。",
        sourceLabel: "Ian Begley",
        sourceUrl: null,
      },
      {
        day: "2026-12-13",
        time: "05:12",
        kind: "report",
        textJa:
          "Jake Fischer（The Stein Line）によると、Pelicans はバン並みの見返りを求めていたが、Porter を高く評価して要求を下げた。Jalen Green と Porter には長期契約を結ぶ見込み。Herbert Jones と Bennedict Mathurin がトレード候補という位置づけは、この取引のあとも変わっていない。各球団幹部は、この時期に電話がこれほど多いのは初めてだと話していて、12/15 を前に動きが増えそうだという。期限は 2/11。",
        sourceLabel: "Jake Fischer（The Stein Line・Hoops Rumors 要約）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-11",
        time: null,
        kind: "statement",
        textJa:
          "米東部時間 12/10 夜の Shams（ESPN）報道のあと、球団が公式発表。Nets が Michael Porter Jr.、Terance Mann、1巡目2つ（ニックスの2027年・上位16位保護、2029年のロケッツ／サンズ／マーベリックスで最も価値の低いもの）、2巡目2つを Pelicans へ。Pelicans からは Trey Murphy III と Jordan Poole が Nets へ。",
        sourceLabel: "Shams Charania（ESPN）・球団発表（Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-02",
        time: "00:01",
        kind: "report",
        textJa:
          "Sidery によると、Nets は Michael Porter Jr.（今季で切れる約4080万ドル）を期限前に動かしてもいいと考えている。行き先としては以前から Pistons が合うと言われている、とのこと。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-11-23",
        time: "13:58",
        kind: "market",
        textJa:
          "スタインのコラム。出だしが悪かった Nets も市場で動く見込みで、Michael Porter Jr. と Julius Randle に関心が集まりそうだとしている。大きな成立やシャムス級の速報ではない。",
        sourceLabel: "Marc Stein（X）・Hoops Rumors まとめ",
        sourceUrl: "https://x.com/TheSteinLine/status/2124729186795630622",
      },
      {
        day: "2026-11-14",
        time: null,
        kind: "report",
        textJa:
          "他球団の幹部の間では、2月11日の期限までにベテランを売るという見方がある。",
        sourceLabel: "Jake Fischer（Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/11/fischers-latest-nets-porter-jr-pacers-clippers-bucks-trade-strategy.html",
      },
      {
        day: "2026-11-13",
        time: null,
        kind: "report",
        textJa:
          "Nets は全員の話を聞く構え。焦点は Porter Jr. と Randle。",
        sourceLabel: "Sam Amick（Bleacher Report）",
        sourceUrl:
          "https://bleacherreport.com/articles/25532869-new-nba-trade-rumors-reveal-nets-will-listen-any-calls-amid-julius-randle-mpj-buzz",
      },
    ],
  },
  {
    id: "green",
    rank: 5,
    playerId: null,
    playerName: "Jalen Green",
    fromTeamAbbr: "NOP",
    confidence: "official",
    headlineJa:
      "Pelicans が Suns から獲得済み。Fischer は、Porter と同じく長期契約を結ぶ見込みだと伝えている。",
    events: [
      {
        day: "2026-12-13",
        time: "05:12",
        kind: "report",
        textJa:
          "Jake Fischer によると、Pelicans は Jalen Green と、Nets から獲得した Michael Porter Jr. に長期契約を結ぶ見込み。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-04",
        time: "05:38",
        kind: "statement",
        textJa:
          "Pelicans が公式に発表。Green は Pelicans へ。対価は Dejounte Murray、2033年の2巡目、2032年2巡目のスワップ。現金300万ドルも Pelicans に入る。",
        sourceLabel: "New Orleans Pelicans 公式（Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-03",
        time: "14:00",
        kind: "report",
        textJa:
          "Pelicans は Jalen Green を受け取り、Dejounte Murray と 2巡目指名権、2巡目のスワップを Suns に出す。現金300万ドルも Pelicans に入る。Green は本来のシューティングガードに戻り、Jeremiah Fears と組む想定。指名権の年は記事に書かれていない。",
        sourceLabel: "Shams Charania（ESPN）",
        sourceUrl:
          "https://www.espn.com/nba/story/_/id/50670615/sources-suns-trading-jalen-green-pels-dejounte-murray",
      },
      {
        day: "2026-11-20",
        time: "23:44",
        kind: "report",
        textJa:
          "両チーム関係者によると、Green と Murray を交換する話し合いは最近あったが約5分で終わり、まったく進んでいない。本人は「トレードの噂はキャリアを通じてある雑音だ」と話した。",
        sourceLabel: "Sam Amick（The Athletic）",
        sourceUrl:
          "https://www.nytimes.com/athletic/7796299/2026/11/20/jalen-green-suns-wizards-kings-jazz/",
      },
      {
        day: "2026-11-18",
        time: null,
        kind: "statement",
        textJa: "本人は「噂なんて気にしない」とコメント。",
        sourceLabel: "AZ Central （本人コメント）",
        sourceUrl:
          "https://www.azcentral.com/story/sports/nba/suns/2026/11/18/i-dont-care-phoenix-suns-guard-jalen-green-addresses-trade-rumors-dejounte-murray/92847351007/",
      },
      {
        day: "2026-11-14",
        time: null,
        kind: "report",
        textJa:
          "Suns は Jalen Green を「出せる選手」にしていると報道。",
        sourceLabel: "Chris Haynes",
        sourceUrl:
          "https://hoopswire.com/suns-make-jalen-green-available-in-trade-seek-help-at-point-guard/",
      },
      {
        day: "2026-11-13",
        time: null,
        kind: "market",
        textJa:
          "取材したチーム関係者は、本格的な協議はシーズン後半まで待つと話す。",
        sourceLabel: "Sam Amick",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/11/amicks-latest-irving-davis-black-h-jones-j-green-more.html",
      },
    ],
  },
  {
    id: "collier",
    rank: 6,
    playerId: null,
    playerName: "Isaiah Collier",
    fromTeamAbbr: "UTA",
    confidence: "single",
    headlineJa:
      "Jazz がコリアーを含むトレードを協議しているとのリーグソース報道。相手候補の一人は Bulls の Tre Jones。単発の報道で、確定ではない。",
    events: [
      {
        day: "2026-11-20",
        time: "10:47",
        kind: "report",
        textJa:
          "バックコート強化を狙う Jazz が、コリアーを含むトレードを協議。Bulls の Tre Jones を標的の一人にしていたが、Bulls 側は Utah の提示に関心を示さなかったとされる。",
        sourceLabel: "Grant Afseth（Fastbreak Journal・リーグソース）",
        sourceUrl:
          "https://fastbreakjournal.com/jazz-isaiah-collier-trade-talks-tre-jones-bulls/",
      },
    ],
  },
  {
    id: "bucks",
    rank: 6,
    playerId: null,
    playerName: "Tyler Herro / Jaime Jaquez Jr. / Kyle Kuzma / Caris LeVert",
    fromTeamAbbr: "MIL",
    confidence: "multi",
    headlineJa:
      "Fischer によると Bucks の Ryan Rollins にかなりのトレード関心。Scotto は Herro と Jaquez Jr. と本格的な延長交渉をしていない、と報道。Herro の具体的なトレード交渉は未確認。処分の公式発表は別カード。",
    events: [
      {
        day: "2026-12-20",
        time: "07:22",
        kind: "interest",
        textJa:
          "Jake Fischer（The Stein Line、Hoops Rumors まとめ）によると、Bucks の Ryan Rollins にかなりのトレード関心が集まっている。Rollins は 2027-28 の400万ドル選手オプションを破棄する見込み、とのこと。獲得した球団はバード権で再契約できる、とまとめられている。合意の報道ではない。",
        sourceLabel: "Jake Fischer（The Stein Line・Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/12/trade-rumors-ad-jokic-warriors-d-jones-embiid-rollins.html",
      },
      {
        day: "2026-12-17",
        time: "09:04",
        kind: "report",
        textJa:
          "Michael Scotto の発言を Brew Hoop が報道。Bucks は Tyler Herro と Jaime Jaquez Jr. と本格的な契約延長交渉を行っていない。Jaquez には Jazz が関心。Herro は今季平均21.2得点、3P成功率41.0%。現時点では Herro の具体的なトレード交渉までは確認されていない。",
        sourceLabel: "Michael Scotto（Brew Hoop）",
        sourceUrl: "https://brewhoop.com/",
      },
      {
        day: "2026-12-15",
        time: "23:35",
        kind: "market",
        textJa:
          "Marc Stein の続報によると、Bucks も今季トレード市場で動く方針で、満了契約が7700万ドル以上ある（Tyler Herro 約3300万ドル、Kyle Kuzma 約2050万ドルなど）。",
        sourceLabel: "Marc Stein（The Stein Line・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-12",
        time: null,
        kind: "market",
        textJa:
          "ESPN によると、5勝20敗の Bucks は Tyler Herro、Kyle Kuzma、Caris LeVert をショップする見込み。Herro はまだ延長オファーをもらっていない。CBS Sports のまとめ経由。",
        sourceLabel: "ESPN（CBS Sports 要約）",
        sourceUrl: null,
      },
      {
        day: "2026-11-13",
        time: null,
        kind: "report",
        textJa:
          "オフシーズンからこの2人を動かそうとしている。Jaime Jaquez Jr. と Ryan Rollins の問い合わせには応じていない。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl:
          "https://www.bballrumors.com/2026/11/two-nba-teams-open-to-trading-anybody.html",
      },
    ],
  },
  {
    id: "clippers",
    rank: 3,
    playerId: null,
    playerName: "Brook Lopez / Max Strus / Gradey Dick",
    fromTeamAbbr: "LAC",
    confidence: "multi",
    headlineJa:
      "Windhorst / MacMahon によると、Lopez・Strus・Gradey Dick は全員契約最終年で市場に出ている。Clippers は指名権の獲得を優先。Lopez は控えCを探す複数チームの上位。",
    events: [
      {
        day: "2026-12-18",
        time: "21:00",
        kind: "report",
        textJa:
          "Brian Windhorst と Tim MacMahon（ESPN）によると、Clippers は Max Strus（約1660万ドル）、Brook Lopez（約920万ドル）、Gradey Dick（約710万ドル）を満了契約としてトレード市場に出している。Lopez は控えセンターを探す複数チームの上位。全員が契約最終年で、Clippers は指名権の獲得を優先。関心が報じられた球団として、Lopez は SAS / PHI / GSW / ATL / TOR / LAL、Strus は UTA / SAC / MIA。Dick の関心球団は現時点で不明。",
        sourceLabel: "Brian Windhorst / Tim MacMahon（ESPN）",
        sourceUrl:
          "https://www.espn.com/nba/story/_/id/50810719/trade-deadline-nuggets-clippers-gordon-cavaliers",
      },
      {
        day: "2026-12-17",
        time: "12:48",
        kind: "report",
        textJa:
          "Siegel によると、Clippers は Gordon 取引後もトレードを終えておらず、Brook Lopez と Max Strus への関心には引き続き応じる。2人とも期限までに移籍するとみられる。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-17",
        time: "11:09",
        kind: "report",
        textJa:
          "Evan Sidery（Forbes）によると、Clippers は Brook Lopez を中心に非常に活発にトレード協議をしていて、多くの上位候補チームがオファーを出しており、近く移籍する可能性がある、とのこと。中堅記者帯。",
        sourceLabel: "Evan Sidery（Forbes）",
        sourceUrl: null,
      },
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "report",
        textJa:
          "Brett Siegel（ClutchPoints）によると、Clippers の Brook Lopez と Max Strus は1か月以内にトレードされる見込みで、少なくとも8球団が問い合わせている。Lopez には Raptors、Spurs、Sixers、Warriors、Hawks、Strus には Jazz、Kings、Heat が興味を示している、とのこと。Warriors は Porzingis の契約を使って Lopez / Strus を候補に挙げている。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-15",
        time: null,
        kind: "market",
        textJa:
          "Evan Sidery の流れで、Clippers が Max Strus を売り込んでいる、という話も出ている。中堅記者帯。",
        sourceLabel: "Evan Sidery 周辺（まとめ）",
        sourceUrl: null,
      },
      {
        day: "2026-12-13",
        time: "05:12",
        kind: "opinion",
        textJa:
          "Jake Fischer によると、フロントコート補強を狙うチームが多く、Clippers は Brook Lopez で1巡目指名権を取り戻せると考えている。確定した対価ではない。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-07",
        time: "12:13",
        kind: "interest",
        textJa:
          "Clippers には Lopez についての問い合わせが来ていて、トレード期限までに獲りたいチームの中に Raptors も入っている、とリーグ関係者の話として伝えている。ここ数年で一番いいシーズンで、契約は今季で切れる約900万ドル。期限前の市場で目玉の一人になりそう、という見方。",
        sourceLabel: "Jake Fischer（The Stein Line・Hoops Rumors まとめ）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-02",
        time: "03:52",
        kind: "report",
        textJa:
          "Sidery によると、Clippers は Derrick Jones Jr.（今季で切れる約1050万ドル）を放出してもいいと考えていて、多くの球団から強い関心を集めそうだ、とのこと。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-11-24",
        time: null,
        kind: "report",
        textJa:
          "Fischer によると、Clippers はまだオファーを受ける段階ではないと静かに主張している。Ingram がラインナップに入る様子を見たい。Lopez と Derrick Jones Jr. にはすでに他球団から電話がある。差し迫ったトレードはない。GM の Redden は動かす権限があるとされるが、Ballmer オーナーと Frank 社長が出場停止中で大きな取引ができるか、他球団の幹部には懐疑的な声もある。",
        sourceLabel: "Jake Fischer（Bleacher Report 経由）",
        sourceUrl:
          "https://bleacherreport.com/articles/25537450-new-nba-rumors-reveal-clippers-stance-trade-market-amid-brook-lopez-max-strus-kris-dunn-buzz",
      },
      {
        day: "2026-11-25",
        time: "02:05",
        kind: "market",
        textJa:
          "Last Word on Sports が Yahoo Sports に載せた記事。スタインが以前伝えた内容の整理が中心で、Clippers がベテランを売りに出す構え、という話。新しい取材ではない。",
        sourceLabel: "Last Word on Sports（Yahoo Sports）",
        sourceUrl:
          "https://sports.yahoo.com/articles/bulls-roster-move-plus-nba-170501710.html",
      },
      {
        day: "2026-11-23",
        time: "13:58",
        kind: "market",
        textJa:
          "スタインのコラム。Clippers は関心を高めるためにベテランだけで先発を組んでいて、リーグ内では「確実な売り手」と見られている。対象は八村塁、Derrick Jones Jr.、Brook Lopez、Max Strus。Strus、Jones、Lopez、Kris Dunn は今季で契約が切れ、八村の契約には来季1400万ドルのチームオプションが付いている。",
        sourceLabel: "Marc Stein（X）・Hoops Rumors まとめ",
        sourceUrl: "https://x.com/TheSteinLine/status/2124729186795630622",
      },
      {
        day: "2026-11-14",
        time: null,
        kind: "report",
        textJa:
          "指名権を取り戻すため、Kris Dunn や場合によっては Brandon Ingram も売りに出るかもしれない。",
        sourceLabel: "Jake Fischer（Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/11/fischers-latest-nets-porter-jr-pacers-clippers-bucks-trade-strategy.html",
      },
      {
        day: "2026-11-13",
        time: null,
        kind: "report",
        textJa: "この3人が動きやすい。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl:
          "https://hoopswire.com/bucks-clippers-expected-to-entertain-offers-several-veterans-draw-trade-attention/",
      },
    ],
  },
  {
    id: "kings",
    rank: 4,
    playerId: null,
    playerName: "Domantas Sabonis / Zach LaVine / Malik Monk / Keegan Murray",
    fromTeamAbbr: "SAC",
    confidence: "multi",
    headlineJa:
      "Mannix によると、Kings と Nets は Sabonis を Brooklyn へ、Randle を Sacramento へ送る変形を協議中。合意は近くない。以前からの売り手報道とも方向は一致。",
    events: [
      {
        day: "2026-12-17",
        time: null,
        kind: "report",
        textJa:
          "Chris Mannix（Sports Illustrated）によると、Kings と Nets は Domantas Sabonis を Brooklyn へ、Julius Randle を Sacramento へ送るトレードの変形を継続的に協議している。現時点で合意が近いわけではない。Hoops Wire が転載。",
        sourceLabel: "Chris Mannix（Sports Illustrated・Hoops Wire）",
        sourceUrl:
          "https://hoopswire.com/kings-nets-continue-talks-involving-domantas-sabonis-julius-randle/",
      },
      {
        day: "2026-12-15",
        time: "22:32",
        kind: "interest",
        textJa:
          "Marc Stein によると、Kings はパワーフォワード補強を探していて、Randle や Naz Reid に続き Aaron Gordon にも興味を示している。",
        sourceLabel: "Marc Stein（The Stein Line・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-16",
        time: "01:52",
        kind: "report",
        textJa:
          "Evan Sidery（Forbes）によると、Sabonis には Hornets、Nets、Raptors が興味。Kings と Sabonis は期限までに新天地を探すことで一致している、とのこと。中堅記者の単発。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-15",
        time: "22:28",
        kind: "market",
        textJa:
          "Evan Sidery によると、Kings は Darius Acuff Jr. 以外のロスター全員について他球団と話している、とのこと。中堅記者の単発。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-15",
        time: null,
        kind: "interest",
        textJa:
          "Sidery 周辺のまとめでは、Kings が De'Andre Hunter への興味に対応中、という話も出ている。",
        sourceLabel: "Evan Sidery 周辺（まとめ）",
        sourceUrl: null,
      },
      {
        day: "2026-12-14",
        time: "08:58",
        kind: "report",
        textJa:
          "Sam Amick（The Athletic）がラジオで話した内容。Kings は Malik Monk、Zach LaVine、Domantas Sabonis について交渉に応じる姿勢を隠していないが、Keegan Murray についても話を聞く可能性があるとのこと。ただし5年約1億4000万ドル契約の1年目なので、市場は限られそうだとしている。",
        sourceLabel: "Sam Amick（The Athletic・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-15",
        time: null,
        kind: "opinion",
        textJa:
          "The Athletic が模擬トレードを出した。Kings の LaVine（＋Dylan Cardwell）を Heat に送り、Andrew Wiggins、Nikola Jović、Pelle Larsson を獲得する案。報道ではなく机上の案。",
        sourceLabel: "The Athletic（模擬トレード）",
        sourceUrl: null,
      },
      {
        day: "2026-12-14",
        time: "00:30",
        kind: "report",
        textJa:
          "Marc Stein によると、Nets の Julius Randle と Kings の Domantas Sabonis を交換する案について、複数の関係者は「協議はアクティブとは見られていない」としている。正式な枠組み提案もまだない。Scott Perry は Randle に関心がある一方、Sabonis を出すならドラフト指名権を求めており、Nets は今のところ受け入れていない、と報じられている。新規の成立報道ではない。",
        sourceLabel: "Marc Stein（The Stein Line・ClutchPoints 引用）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-13",
        time: "05:12",
        kind: "report",
        textJa:
          "Jake Fischer によると、Nets との Julius Randle ⇔ Domantas Sabonis の噂はあるが、具体的な枠組みを話す段階には至っていない。Kings の GM Scott Perry はドラフト指名権の上乗せを狙っていて、Nets はそれを論外としている。Hornets が Sabonis に関心を持ったことはあるが、Naz Reid を絡めた意味のある協議はない。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-08",
        time: "03:25",
        kind: "interest",
        textJa:
          "Sidery によると、Kings と Hornets が最近、Sabonis について探りの話し合いをした。Naz Reid などとの交換という形は、Sidery 本人が考えた枠組みで、交渉の報道ではない。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-08",
        time: null,
        kind: "report",
        textJa:
          "Anthony Slater（ESPN）は、Sabonis、LaVine、Monk の3人とも放出の対象になると報じた。同じ流れで Amick は、本格的な関心はまだ聞いていないと話している。",
        sourceLabel: "Anthony Slater（ESPN・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-06",
        time: "07:24",
        kind: "report",
        textJa:
          "Kings は LaVine、Sabonis、Monk の高額契約を手放したいが、本格的な関心があるという話はまだ聞いていない。LaVine の件はこれから数週間で動くかもしれない、という見方。",
        sourceLabel: "Sam Amick（The Athletic・HoopsHype 要約）",
        sourceUrl: "https://www.hoopshype.com/",
      },
      {
        day: "2026-12-06",
        time: "01:07",
        kind: "report",
        textJa:
          "Kings は LaVine のトレードを探るため、最近 Nuggets と Pistons に連絡した。今季で満了する約4900万ドルの契約を手放そうとしている。引き受ける先がなければバイアウトの可能性が高い、という。トップ記者の裏付けはまだない。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-04",
        time: "05:36",
        kind: "report",
        textJa:
          "Shams も NBA Today で、Sabonis、LaVine、Monk の3人が放出候補だと話した。Monk は米時間11/30の Pelicans 戦で出場を拒否し、少額の罰金を科された、とも伝えている。LaVine がバイアウトになる、という X の投稿にインサイダーの裏付けはない。",
        sourceLabel: "Shams Charania（ESPN・NBA Today）",
        sourceUrl: "https://www.espn.com/",
      },
      {
        day: "2026-12-04",
        time: "02:01",
        kind: "report",
        textJa:
          "2勝19敗を受けて Doug Christie を解任。暫定監督は Mike Woodson。Anthony Slater（ESPN）によると完全な再建モードで、Sabonis、LaVine、Monk は2/11の期限までトレード対象。契約が大きく、今のところ買い手は限られる。",
        sourceLabel: "Shams Charania / Anthony Slater（ESPN）",
        sourceUrl: "https://www.espn.com/",
      },
      {
        day: "2026-11-30",
        time: "22:00",
        kind: "report",
        textJa:
          "LaVine 本人が移籍希望の報道を否定したあとも、スタインによると他球団は「まともなオファーがあれば Kings はかなり手放したがっている」と見ている。年俸が約4890万ドルと高いので、今季で契約が切れるとはいえトレードもバイアウトも簡単ではない、とも書いている。一次は Jake Fischer の有料記事で、要約は Hoops Rumors。",
        sourceLabel: "Marc Stein（The Stein Line）・Hoops Rumors 要約",
        sourceUrl: null,
      },
      {
        day: "2026-11-29",
        time: "06:40",
        kind: "statement",
        textJa:
          "Chicago Sun-Times の Joe Cowley による「LaVine が Kings を出たがっている」という報道を、本人が X で否定した。「自分か代理人から聞いたのでなければデタラメだ」という趣旨。",
        sourceLabel: "Zach LaVine（X）",
        sourceUrl: "https://x.com/ZachLaVine/status/2126793335797088313",
      },
      {
        day: "2026-11-29",
        time: "06:21",
        kind: "report",
        textJa:
          "リーグ関係者の話として、LaVine と Kings の間でバイアウトの話し合いはない。Malik Monk のトレードについて Heat との接触もない、と伝えている。",
        sourceLabel: "Matt George（Sactown 1140・X）",
        sourceUrl: "https://x.com/MattGeorgeSAC/status/2126788631411183909",
      },
      {
        day: "2026-11-13",
        time: null,
        kind: "market",
        textJa:
          "Darius Acuff Jr. 以外なら誰とでも協議に応じる。Sabonis・LaVine・Monk は年俸が高すぎて買い手がつきにくい。",
        sourceLabel: "Sam Amick（Talkbasket）",
        sourceUrl:
          "https://www.talkbasket.net/227973-darius-acuff-jr-untouchable-as-kings-open-trade-talks",
      },
      {
        day: "2026-11-03",
        time: null,
        kind: "report",
        textJa:
          "Sabonis が出たがっているとの報道（11月初め）。",
        sourceLabel: "Tim MacMahon（HoopsHype）",
        sourceUrl:
          "https://www.hoopshype.com/story/sports/nba/rumors/2026/11/03/domantas-sabonis-wants-out-of-sacramento/92581138007/",
      },
    ],
  },
  {
    id: "davis",
    rank: 2,
    playerId: null,
    playerName: "Anthony Davis",
    fromTeamAbbr: "WAS",
    confidence: "multi",
    headlineJa:
      "Fischer によると今週の問い合わせは増えたが話し合いは初期段階で、動くのは2月との見方が多い。Windhorst も期限近くまでもつれると予想。ホークスとウォリアーズは陣営にとって魅力がある、とのこと。",
    events: [
      {
        day: "2026-12-20",
        time: "07:22",
        kind: "report",
        textJa:
          "Jake Fischer（The Stein Line、Hoops Rumors まとめ）によると、ワシントンには今週 Davis への新しいトレード問い合わせが増えたが、話し合いはまだ初期段階。複数の関係者は、動くのは2月になるかもしれないと見ている。ホークスとウォリアーズは Davis 陣営にとって強い魅力があり、ワシントンは本人側と協力して移籍先を探している、とのこと。見返りは人格面で信頼できるベテランとドラフト資産の組み合わせとみられ、来オフのジョージとサーの延長も考慮される。ラプターズはカワイ・レナードの左膝手術を受け、獲得に動く可能性は低くなった。セルティックスは一定の関心があるが、オプション破棄後のオフを好む見込み。ウォリアーズの来夏の理想は Davis、ヨキッチ、タウンズのいずれか、という Fischer の見立てで、今季中の交渉報道ではない。",
        sourceLabel: "Jake Fischer（The Stein Line・Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/12/trade-rumors-ad-jokic-warriors-d-jones-embiid-rollins.html",
      },
      {
        day: "2026-12-20",
        time: "07:22",
        kind: "opinion",
        textJa:
          "Brian Windhorst（ESPN『NBA Today』、Hoops Rumors まとめ）は、Davis の次期契約とウィザーズの要求の両面でハードルが高く、12月に双方が基準を下げるとは思わないため、2/11 の期限近くまでもつれると予想している。",
        sourceLabel: "Brian Windhorst（ESPN・Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/12/trade-rumors-ad-jokic-warriors-d-jones-embiid-rollins.html",
      },
      {
        day: "2026-12-20",
        time: "07:22",
        kind: "opinion",
        textJa:
          "Windhorst はエンビードについて「トレードされる現実的なシナリオは把握していない」と述べ、懐疑的な見方を示している。本人のトレード否定とも方向が一致する。成立や交渉の報道ではない。",
        sourceLabel: "Brian Windhorst（ESPN・Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/12/trade-rumors-ad-jokic-warriors-d-jones-embiid-rollins.html",
      },
      {
        day: "2026-12-18",
        time: null,
        kind: "report",
        textJa:
          "Brian Windhorst（ESPN）によると、Davis のトレードは Wizards への対価だけでなく、本人が希望する次の契約も障害になる。交渉は2月まで長引く可能性がある、とのこと。",
        sourceLabel: "Brian Windhorst（ESPN）",
        sourceUrl: "https://www.espn.com/",
      },
      {
        day: "2026-12-17",
        time: null,
        kind: "report",
        textJa:
          "Chris Mannix（Sports Illustrated）によると、Celtics は Davis について周囲に問い合わせ、情報収集をしている。Wizards は1巡目指名権2本を含む対価を求めている模様。GSW、ATL、TOR も獲得候補。Mannix が出した Paul George＋指名権の枠組みは記者の案で、交渉の報道ではない。",
        sourceLabel: "Chris Mannix（Sports Illustrated）",
        sourceUrl:
          "https://www.si.com/nba/chris-mannix-nba-notebook-celtics-among-teams-interested-anthony-davis-trade",
      },
      {
        day: "2026-12-18",
        time: null,
        kind: "statement",
        textJa:
          "Joel Embiid 本人がトレードを否定。AD との交換についても、球団間の本格的な協議は確認されていない、と ESPN 関連のまとめにある。",
        sourceLabel: "本人発言（ESPN まとめ）",
        sourceUrl: "https://www.espn.com/",
      },
      {
        day: "2026-12-15",
        time: "14:33",
        kind: "interest",
        textJa:
          "Marc Stein によると、リーグ関係者が「Sixers は注目すべき球団だ」と強調している。ただし年俸の釣り合いを考えると Joel Embiid を出す形になる可能性が高い。Wizards が Embiid の契約を引き受けるには「最低でも1巡目指名権2つ」を求めるとみられるが、Sixers が今出せる1巡目は 2033年分だけ。これまでの候補（Warriors、Raptors、Hawks、Blazers、Celtics）に Sixers が加わった形。",
        sourceLabel: "Marc Stein（The Stein Line・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-15",
        time: "03:46",
        kind: "report",
        textJa:
          "Josh Robbins と David Aldridge（The Athletic）によると、Davis は Wizards と延長契約を結ばない見込みで、2/11 のトレード期限までに放出される可能性が高い。これまで名前が挙がっていた Warriors、Raptors、Hawks、Blazers に加えて、Celtics も興味を持っているとのこと。Shams や Sam Amick の過去報道とも方向が一致する、とまとめられている。",
        sourceLabel: "Josh Robbins / David Aldridge（The Athletic・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-15",
        time: "03:46",
        kind: "opinion",
        textJa:
          "「Davis ⇔ Paul George＋1巡目2つ」という案は Chris Mannix（SI）が出したアイデアで、交渉の報道ではない。",
        sourceLabel: "Chris Mannix（SI・Hoops Rumors 注記）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-13",
        time: "20:04",
        kind: "opinion",
        textJa:
          "HoopsHype が再掲した内容。Brian Windhorst（ESPN）が番組 The Hoop Collective（12/10）で、Anthony Davis の市場には噂の3チーム以外にも1〜2チームが潜んでいると発言。チーム名は挙げていない。同じ流れで「ADが Hawks に行くとは思わない。タイムラインが合わない」とも話している。新規の成立報道ではない。",
        sourceLabel: "Brian Windhorst（ESPN）・HoopsHype 再掲",
        sourceUrl: "https://www.hoopshype.com/",
      },
      {
        day: "2026-12-12",
        time: null,
        kind: "report",
        textJa:
          "ESPN によると、代理人のリッチ・ポールが、Davis は約6270万ドルのプレーヤーオプションを辞退して FA になる意向だと各球団に伝えている。獲得するなら延長するか、高額なレンタルになる。Wizards 自体はまだ売り手と決めておらず、9勝15敗でプレーイン圏まで0.5ゲーム差。CBS Sports のまとめ経由。",
        sourceLabel: "ESPN（CBS Sports 要約）",
        sourceUrl: null,
      },
      {
        day: "2026-12-07",
        time: null,
        kind: "report",
        textJa:
          "期限前に Wizards が Davis を出すと見ているチームが多い、と Fischer が書いた。獲得候補として Raptors と Trail Blazers を挙げている。一方 Wizards はオファーを聞いているという話を否定していて、本人もトレードを求めていない。シャムズが伝えた「12月中旬からクリスマスに延長かトレードかを話し合う」から、新しい動きはない。Sidery は Warriors が再挑戦を真剣に検討していると書いているが、Fischer は追うかは不明としていて、2人の報道は食い違っている。",
        sourceLabel: "Jake Fischer（Bleacher Report）",
        sourceUrl: "https://bleacherreport.com/",
      },
      {
        day: "2026-12-02",
        time: "02:33",
        kind: "report",
        textJa:
          "Sidery によると、Davis が Wizards にトレードを求めた場合、Trail Blazers が有力な獲得候補と見られている。ほかに Pistons、Raptors、Warriors も問い合わせると見られている。本人は移籍先でも長期のマックス延長を望んでいる、とのこと。求めたという報道ではない。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-01",
        time: "05:59",
        kind: "report",
        textJa:
          "シャムズが NBA Today で伝えたところでは、Davis 本人と代理人のリッチ・ポール、Wizards の3者は、8月の時点で開幕から25〜30試合ごろに改めて話し合うと決めていた。その時期が12月中旬からクリスマスにあたる。延長かトレードか方向性を話し合うはずで、長期契約がまとまらなければ2月11日の期限までのトレードをリーグ中が考えるだろう、と話している。今季が保証付きの最終年で、来季は約6280万ドルのプレーヤーオプション。書き起こしは Basketnews。",
        sourceLabel: "Shams Charania（ESPN）",
        sourceUrl: null,
      },
      {
        day: "2026-11-30",
        time: null,
        kind: "report",
        textJa:
          "Windhorst は番組 The Hoop Collective で、Davis は今のところトレードを求めて球団に圧力をかけるつもりはない、と聞いていると話した。同じ番組で Tim MacMahon は、延長を約束してくれる行き先がまだ見つかっていないからだろう、と見ている。",
        sourceLabel: "Brian Windhorst / Tim MacMahon（ESPN）・Bleacher Report",
        sourceUrl: null,
      },
      {
        day: "2026-11-27",
        time: "04:31",
        kind: "statement",
        textJa:
          "代理人のリッチ・ポールがマックス・ケラーマンの番組「Game Over」でトレードの噂を打ち消した。「ADは絶好調で、若い選手たちを引っ張る準備はできている」「いまはシーズンに集中している。出回っている話の半分は、本人側から出たものではない」とのこと。同じポールの顧客の Dejounte Murray が Pelicans にトレードを求めているのとは違う態度。アミコは、Davis が4年最大2億7500万ドルの延長を結べる立場にあり、獲得するチームはその先の大きなお金も背負うことになる、という HoopsHype の Michael Scotto の指摘も紹介している。",
        sourceLabel: "Sam Amico（Hoops Wire）",
        sourceUrl:
          "https://hoopswire.com/rich-paul-downplays-anthony-davis-trade-talk-says-focus-is-on-wizards/",
      },
      {
        day: "2026-11-24",
        time: null,
        kind: "report",
        textJa:
          "Fischer によると、Wizards にすぐ Davis を動かす予定はない。2月11日の期限までに変わる可能性はある。Murray と違って本人も移籍を求めていない。代理人は同じ Klutch。候補として Warriors、Hawks、Raptors の名前が出ている。",
        sourceLabel: "Jake Fischer（Bleacher Report 経由）",
        sourceUrl:
          "https://bleacherreport.com/articles/25537454-new-anthony-davis-trade-rumors-updated-landing-spots-wizards-stance-amid-warriors-hawks-buzz",
      },
      {
        day: "2026-11-18",
        time: null,
        kind: "opinion",
        textJa:
          "ESPN の番組で Warriors 行きが議論された。あくまで討論。",
        sourceLabel: "ESPN （番組討論・ClutchPoints）",
        sourceUrl:
          "https://clutchpoints.com/nba/warriors-rumors-espns-anthony-davis-trade-debate-brings-out-draymond-green-jimmy-butler-tease",
      },
      {
        day: "2026-11-18",
        time: null,
        kind: "report",
        textJa:
          "Wizards は20〜30試合ほど様子を見てから延長を考える（Windhorst の報道が再び引用された。初出は今月初めだが日付は未確認）。",
        sourceLabel: "Brian Windhorst（ESPN）",
        sourceUrl:
          "https://bleacherreport.com/articles/25534931-new-anthony-davis-trade-rumors-update-value-wizards-star-amid-contract-buzz",
      },
      {
        day: "2026-11-13",
        time: null,
        kind: "opinion",
        textJa:
          "Trae Young の約2億1290万ドルの延長がある以上、Davis にも大型契約を出すのは難しいと分析。",
        sourceLabel: "Sam Amick（The Athletic）",
        sourceUrl:
          "https://www.nytimes.com/athletic/7778064/2026/11/13/nba-trade-buzz-kyrie-irving-anthony-davis/",
      },
    ],
  },
  {
    id: "herbert",
    rank: 2,
    playerId: null,
    playerName: "Herbert Jones / Yves Missi",
    fromTeamAbbr: "NOP",
    confidence: "multi",
    headlineJa:
      "Jones の市場入り予想は続いているが、12/20 15:35 時点で成立の報はない。Sidery の「今週末にも」は中堅記者の単発。マクナマラの OKC 案は指名権の中身が不明な協議報道。",
    events: [
      {
        day: "2026-12-20",
        time: "15:35",
        kind: "market",
        textJa:
          "この時点で、Herb Jones のトレード成立や合意をトップ記者や球団が伝えた報はない。Sidery、Siegel、McNamara、Marzano の投稿は協議や見立ての段階で、成立間近としては扱わない。",
        sourceLabel: "複数媒体（確認時点の整理）",
        sourceUrl: null,
      },
      {
        day: "2026-12-20",
        time: "10:13",
        kind: "report",
        textJa:
          "Michael McNamara は、ペリカンズと OKC が Jones とジェイリン・ウィリアムズ、ニコラ・トピッチ、指名権を軸にした案を話し合ったと投稿し、のちに OKC よりペリカンズのほうが乗り気に見え、他チームのオファーはこれより悪いようだ、と補足した。指名権の中身は不明。中堅記者の単発で、合意の報道ではない。",
        sourceLabel: "Michael McNamara（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-20",
        time: "05:51",
        kind: "statement",
        textJa:
          "Yves Missi 本人が「言っておくけど、俺は何も言ってない」と投稿。トレードを求めたという受け止めへの否定とみられる。球団の放出方針を変えたという報道ではない。",
        sourceLabel: "Yves Missi（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-20",
        time: "04:24",
        kind: "opinion",
        textJa:
          "Brett Siegel（ClutchPoints）は、ペリカンズのロッカールームの不和に触れた投稿への返信で、「ニューオーリンズでは、もうすぐさらにトレードが行われるだろう」と述べた。相手や選手名はなく、交渉の報道ではない。",
        sourceLabel: "Brett Siegel（ClutchPoints・X）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-20",
        time: "02:20",
        kind: "report",
        textJa:
          "Vince Marzano は、OKC とペリカンズが Jones について初期段階の話し合いをした、と投稿。中堅記者の単発で、トップ記者の裏付けはない。",
        sourceLabel: "Vince Marzano（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-19",
        time: "23:41",
        kind: "report",
        textJa:
          "Evan Sidery（Forbes）によると、ペリカンズは Herb Jones のトレードを真剣に協議していて、今週末にも成立する可能性がある、とのこと。複数の優勝候補と交渉中で、本人も新しい環境を求めている、と伝えている。中堅記者の単発で、この時点で成立の報はない。",
        sourceLabel: "Evan Sidery（Forbes・X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-19",
        time: "04:53",
        kind: "report",
        textJa:
          "Zach Lowe はポッドキャストで、Herb Jones は市場に出ると予想しており、近いうちに移籍しても驚かないと話した。HEAVY が転載。Lakers は引き続き強い関心、Pacers も獲得候補として浮上。本人も環境の変化を歓迎している、とまとめられている。合意や成立の報道ではない。",
        sourceLabel: "Zach Lowe（HEAVY 転載）",
        sourceUrl:
          "https://heavy.com/sports/nba/los-angeles-lakers/exciting-herb-jones-news-trade-package-emerges/",
      },
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "report",
        textJa:
          "Brett Siegel（ClutchPoints）によると、Herbert Jones は「数週間のうちに、早ければ数日で」トレードされるとリーグ内でみられている。Jones と Yves Missi は、トレードされても構わないという意向を周囲に示しているそうだ。Jones には Lakers が強い興味を持っていて、新たに Pacers も候補に。Mathurin にも興味が集まりそうで、Pelicans は Zion、Saddiq Bey、Jeremiah Fears、Derik Queen 以外なら話を聞く姿勢。一部まとめが「トレードを要求」と書いているが、記事にあるのは「歓迎する」までで、正式な要求とは書かれていない。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-15",
        time: "22:28",
        kind: "interest",
        textJa:
          "Evan Sidery（Forbes）によると、Pelicans は Herbert Jones と Mathurin への問い合わせを受けている、とのこと。中堅記者の単発。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-15",
        time: null,
        kind: "interest",
        textJa:
          "Ian Begley によると、Knicks が Yves Missi に関心を持っている、とのこと。Missi は Herb と同じく Pelicans 側で次の候補として名前が挙がっている。",
        sourceLabel: "Ian Begley（SNY）",
        sourceUrl: null,
      },
      {
        day: "2026-12-15",
        time: "02:46",
        kind: "opinion",
        textJa:
          "Brett Siegel（ClutchPoints）のパワーランキング内メモ。Pelicans で次に放出されそうなのは Herbert Jones と Yves Missi、という見立て。確定の交渉報道ではない。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-15",
        time: "02:46",
        kind: "interest",
        textJa:
          "同じ Siegel のメモで、Lakers は Day'Ron Sharpe、Herbert Jones、Jalen Smith を候補として注視している、と書いている。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-13",
        time: "05:12",
        kind: "report",
        textJa:
          "Jake Fischer によると、Michael Porter Jr. のトレードのあとでも、Herbert Jones がトレード候補という位置づけは変わっていない。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-08",
        time: "00:54",
        kind: "interest",
        textJa:
          "Sidery によると、ウィングの補強を狙う Pacers が、Herbert Jones と Trey Murphy III についても最近連絡した。中堅記者の単発で、トップ記者の裏付けはない。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-05",
        time: "03:12",
        kind: "report",
        textJa:
          "Pelicans の要求は、Herbert Jones に1巡目指名権2つ、Trey Murphy III に1巡目指名権3つのまま、という Siegel。Herb は期限までに動くという見方が強まっている。",
        sourceLabel: "Brett Siegel（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-01",
        time: "00:18",
        kind: "report",
        textJa:
          "Sidery によると、Thunder と Pelicans が Herbert Jones についてトレードの話をした。Thunder はけが人が多いので補強を探していて、Pelicans は若手やドラフト指名権が見返りなら放出してもいい考え、とのこと。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-11-13",
        time: null,
        kind: "market",
        textJa:
          "要求額が高く、契約と出場時間の減少もあって他球団は手を出しにくい。",
        sourceLabel: "Sam Amick",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/11/amicks-latest-irving-davis-black-h-jones-j-green-more.html",
      },
    ],
  },
  {
    id: "black",
    rank: 6,
    playerId: null,
    playerName: "Jalen Suggs / Anthony Black",
    fromTeamAbbr: "ORL",
    confidence: "single",
    headlineJa:
      "Brian Lewis（NY Post）によると、Magic の将来のサラリー問題から Suggs 放出か Black 喪失の可能性がリーグ内で見られている。Nets 獲得候補としての提案はあるが、具体的な交渉は未確認。",
    events: [
      {
        day: "2026-12-19",
        time: "15:14",
        kind: "report",
        textJa:
          "Brian Lewis（New York Post）によると、Magic の将来のサラリー問題から、Jalen Suggs を放出するか Anthony Black を失う可能性があるとリーグ内で見られている。Suggs は今季終了後も3年約8310万ドルが残り、Black は今夏に制限付き FA。記者が Nets の獲得候補として挙げているが、球団間の具体的な交渉は確認されていない。",
        sourceLabel: "Brian Lewis（New York Post）",
        sourceUrl: "https://nypost.com/",
      },
      {
        day: "2026-11-13",
        time: null,
        kind: "market",
        textJa:
          "他球団の幹部は Black の放出もあると見ているが、球団に近い関係者はそれを否定している、という当時の報道。",
        sourceLabel: "Sam Amick（Bleacher Report）",
        sourceUrl:
          "https://bleacherreport.com/articles/25532919-new-nba-trade-rumors-magics-anthony-black-after-contract-extension-talks-fizzled-out",
      },
    ],
  },
  {
    id: "pacers",
    rank: 5,
    playerId: null,
    playerName: "Pacers (buyers)",
    fromTeamAbbr: "IND",
    confidence: "multi",
    headlineJa:
      "Stein によると今季は Siakam / Nembhard の申し出は受けない方針が「強く」伝えられた。放出可能は Jarace Walker と Ben Sheppard。Haliburton 故障が長引けば方針変更の余地。Herb Jones にも新たに候補。",
    events: [
      {
        day: "2026-12-15",
        time: "23:35",
        kind: "report",
        textJa:
          "Marc Stein の続報（Hoops Rumors）によると、Pacers は今季、Pascal Siakam と Andrew Nembhard についてトレードの申し出を受けるつもりはない、と「強く」伝えられた。現時点で放出可能とされているのは Jarace Walker と Ben Sheppard で、2人をまとめてプレーオフ経験のあるウイングを獲る案も検討。Haliburton の故障が長引いて順位が上がらなければ方針が変わる可能性はある。",
        sourceLabel: "Marc Stein（The Stein Line・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "interest",
        textJa:
          "Brett Siegel によると、Pacers は Jarace Walker や Ben Sheppard に指名権をつけてベンチを補強したい考え。Obi Toppin や Aaron Nesmith を出す可能性も検討。Herbert Jones の候補にも新たに名前が挙がっている。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-15",
        time: null,
        kind: "market",
        textJa:
          "Sidery 周辺では、Pacers が Warriors を起用せず売り込み中、という話も出ている。中堅記者帯。",
        sourceLabel: "Evan Sidery 周辺（まとめ）",
        sourceUrl: null,
      },
      {
        day: "2026-12-15",
        time: "02:46",
        kind: "market",
        textJa:
          "Brett Siegel（ClutchPoints）によると、Pacers は「大物の買い手」になる姿勢を示している。Haliburton の控えガードを探していることは広く知られていて、ウィングで大きな補強に動く可能性もあるとのこと。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-08",
        time: "00:54",
        kind: "interest",
        textJa:
          "Sidery によると、Pacers はウィングの補強を狙っていて、Trey Murphy III や Herbert Jones についても最近連絡した。中堅記者の単発。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-11-30",
        time: "23:58",
        kind: "interest",
        textJa:
          "Sidery によると、6勝14敗の Pacers がすぐに立て直せなければ、優勝候補チームが Pascal Siakam について問い合わせるつもりだという。いま問い合わせがあるという報道ではない。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-11-29",
        time: "05:58",
        kind: "opinion",
        textJa:
          "Pacers のトレード市場の分析。Jake Fischer が伝えてきた「フロントは補強のトレードを探っている」を紹介しつつ、どちらへ動くかは Tyrese Haliburton の回復しだいとしている。記事中のトレード案は書き手が考えたもの。",
        sourceLabel: "Hoops Rumors（X）",
        sourceUrl: "https://x.com/HoopsRumors/status/2126782747700027402",
      },
      {
        day: "2026-11-21",
        time: "13:22",
        kind: "report",
        textJa:
          "Haliburton 離脱で苦しいため、チーム内には「ウィングを少し補強するだけでなく、もっと大きな動きも考えるべきだ」という声がある。狙っている選手の名前は出ていない。",
        sourceLabel: "Jake Fischer（Hoops Rumors 要約）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/11/eastern-notes-harden-pacers-okongwu-daniels.html",
      },
      {
        day: "2026-11-18",
        time: "01:05",
        kind: "report",
        textJa:
          "Tyrese Haliburton の離脱で5勝9敗。中堅クラスの補強を探している。",
        sourceLabel: "Jake Fischer（X）",
        sourceUrl: "https://x.com/JakeLFischer/status/2122722746060952026",
      },
      {
        day: "2026-11-14",
        time: null,
        kind: "report",
        textJa: "中堅クラスの補強を探していると報道（Fischer）。",
        sourceLabel: "Jake Fischer",
        sourceUrl: null,
      },
    ],
  },
  {
    id: "lakers",
    rank: 5,
    playerId: null,
    playerName: "Lakers (buyers)",
    fromTeamAbbr: "LAL",
    confidence: "multi",
    headlineJa:
      "Siegel によると本命は Jalen Smith、Daniel Gafford、Day'Ron Sharpe。Herb Jones への興味も高いままだが、出せる指名権が少ないのが課題。",
    events: [
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "interest",
        textJa:
          "Brett Siegel（ClutchPoints）によると、Lakers の本命は Jalen Smith、Daniel Gafford、Day'Ron Sharpe。Herbert Jones への興味も高いままだが、出せる指名権が少ないのが課題。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-15",
        time: "02:46",
        kind: "interest",
        textJa:
          "Brett Siegel（ClutchPoints）によると、Lakers は Day'Ron Sharpe、Herbert Jones、Jalen Smith を候補として注視している。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-11-23",
        time: "13:58",
        kind: "opinion",
        textJa:
          "Rob Pelinka 編成本部長が「期限に向けて積極的に動く」と話したことを、スタインは Walker Kessler の控えになる信頼できるセンターを探すサインと見ている。ただし出せるのは2巡目指名権が3本だけで、材料は少ない。",
        sourceLabel: "Marc Stein（X）・Hoops Rumors まとめ",
        sourceUrl: "https://x.com/TheSteinLine/status/2124729186795630622",
      },
    ],
  },
  {
    id: "murphy",
    rank: 8,
    playerId: null,
    playerName: "Trey Murphy III",
    fromTeamAbbr: "BKN",
    confidence: "official",
    headlineJa:
      "Nets 獲得済み。Stein は再建の柱と位置づけ。Siegel は Murphy 獲得を「本命の動きの前の一手」と表現。",
    events: [
      {
        day: "2026-12-15",
        time: "23:35",
        kind: "report",
        textJa:
          "Marc Stein の続報によると、Nets は Trey Murphy III を再建の柱と位置づけている。",
        sourceLabel: "Marc Stein（The Stein Line・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "report",
        textJa:
          "Brett Siegel によると、Murphy 獲得は Nets にとって「本命の動きの前の一手」。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-14",
        time: null,
        kind: "report",
        textJa:
          "成立済みトレードの後日談。Murphy と Jordan Poole は日本時間 12/14 の Celtics 戦でデビュー可能と報じられている。新しい噂ではない。",
        sourceLabel: "Hoops Rumors",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-13",
        time: "06:39",
        kind: "report",
        textJa:
          "Ian Begley によると、Murphy と Jordan Poole はトレードの手続き待ちで、ボストン戦は questionable。",
        sourceLabel: "Ian Begley",
        sourceUrl: null,
      },
      {
        day: "2026-12-11",
        time: null,
        kind: "statement",
        textJa:
          "球団が公式発表。Murphy は Porter Jr.、Mann、指名権との交換で Nets へ。同じ取引で Jordan Poole も Nets へ移る。",
        sourceLabel: "球団発表（Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-08",
        time: "00:54",
        kind: "interest",
        textJa:
          "Sidery によると、ウィングの補強を狙う Pacers が、Trey Murphy III と Herbert Jones についても最近連絡した。中堅記者の単発で、トップ記者の裏付けはない。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-05",
        time: "03:12",
        kind: "report",
        textJa:
          "Pelicans の要求は、Trey Murphy III に1巡目指名権3つ、Herbert Jones に1巡目指名権2つのまま、という Siegel。",
        sourceLabel: "Brett Siegel（X）",
        sourceUrl: null,
      },
      {
        day: "2026-11-28",
        time: "23:29",
        kind: "interest",
        textJa:
          "Warriors が最近、Pelicans に Trey Murphy III について問い合わせた。以前から狙っているが、Pelicans の要求は今も高い。Warriors 側は Kristaps Porzingis、Moses Moody、ドラフト指名権を組み合わせた案なら出せる、という内容。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: "https://x.com/esidery/status/2126685035617034374",
      },
      {
        day: "2026-11-20",
        time: "02:18",
        kind: "report",
        textJa:
          "今夏、1巡目指名権2つ以上を含むオファーを Pelicans が断っていたと報じられた。",
        sourceLabel: "Michael Scotto（X）",
        sourceUrl: "https://x.com/MikeAScotto/status/2123465907276222827",
      },
      {
        day: "2026-11-20",
        time: "01:46",
        kind: "market",
        textJa:
          "本人に移籍希望はなく、球団も放出に消極的とされる（Fischer の記事を Hoops Rumors が要約）。",
        sourceLabel: "Jake Fischer（The Stein Line・Hoops Rumors 要約）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/11/trade-rumors-murray-suns-heat-murphy-mcbride.html",
      },
    ],
  },
  {
    id: "irving",
    rank: 12,
    playerId: null,
    playerName: "Kyrie Irving",
    fromTeamAbbr: "DAL",
    confidence: "single",
    headlineJa:
      "Siegel によると東の球団が Irving について問い合わせたが、Mavericks は話し合いに応じなかった。Jazz の本気興味なし、という過去報道とも方向は一致。",
    events: [
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "report",
        textJa:
          "Brett Siegel（ClutchPoints）によると、東の球団が Kyrie Irving について問い合わせたが、Mavericks は話し合いに応じなかった。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-11-23",
        time: null,
        kind: "report",
        textJa:
          "Salt Lake Tribune が Jazz 関係者複数に確認。カイリー獲得に本気の関心はない、という話。Begley が以前伝えた内部検討は、読みすぎないように、という訂正に沿う。",
        sourceLabel: "Shreyas Laddha（Salt Lake Tribune・Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/11/jazz-notes-trade-rumors-dunn-hardy-mykhauliuk-more.html",
      },
      {
        day: "2026-11-19",
        time: "23:24",
        kind: "statement",
        textJa:
          "Begley 本人が「報道内容は誇張されている」と訂正。Dallas との交渉開始ではない。",
        sourceLabel: "Ian Begley（SNY・X）",
        sourceUrl: "https://x.com/IanBegley/status/2123422256051507246",
      },
      {
        day: "2026-11-19",
        time: "23:17",
        kind: "report",
        textJa:
          "Jazz がカイリーを潜在的なトレード候補として内部で検討していると報道。",
        sourceLabel: "Ian Begley（SNY・X）",
        sourceUrl: "https://x.com/IanBegley/status/2123420400507855161",
      },
      {
        day: "2026-11-13",
        time: null,
        kind: "opinion",
        textJa:
          "名前は出ているが、Dallas は動かす気が薄く残る可能性が高いと見る。",
        sourceLabel: "Sam Amick（The Athletic）",
        sourceUrl:
          "https://www.nytimes.com/athletic/7778064/2026/11/13/nba-trade-buzz-kyrie-irving-anthony-davis/",
      },
    ],
  },
  {
    id: "mcbride",
    rank: 17,
    playerId: null,
    playerName: "Miles McBride",
    fromTeamAbbr: "NYK",
    confidence: "single",
    headlineJa:
      "Stefan Bondy によると延長契約に至らない見込み。以前 Scotto はフロントコート補強の駒に使う可能性を挙げていた（交渉報道ではない）。詳細は Knicks の項も参照。",
    events: [
      {
        day: "2026-12-15",
        time: "00:00",
        kind: "report",
        textJa:
          "Stefan Bondy（NY Post）によると、Miles McBride は延長契約に至らない見込み。Hoops Rumors まとめ。",
        sourceLabel: "Stefan Bondy（NY Post・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-11-20",
        time: "01:55",
        kind: "opinion",
        textJa:
          "ラジオ番組で、Landry Shamet の好調を踏まえ、契約最終年の McBride をフロントコート補強のトレード駒に使う可能性を挙げた。",
        sourceLabel: "Michael Scotto（HoopsHype・ラジオ / X）",
        sourceUrl: "https://x.com/MikeAScotto/status/2123460275395522744",
      },
    ],
  },
  {
    id: "reid",
    rank: 4,
    playerId: null,
    playerName: "Naz Reid",
    fromTeamAbbr: "CHA",
    confidence: "multi",
    headlineJa:
      "本人は AP 取材で残留希望を明言。Fischer によると Hornets は問い合わせを歓迎していない。関心球団の報道は残るが、合意の報はない。",
    events: [
      {
        day: "2026-12-20",
        time: "05:30",
        kind: "report",
        textJa:
          "Jake Fischer（Underdog NBA まとめ）によると、Hornets は Naz Reid への問い合わせを歓迎していない。",
        sourceLabel: "Jake Fischer（Underdog NBA）",
        sourceUrl: null,
      },
      {
        day: "2026-12-19",
        time: "23:26",
        kind: "statement",
        textJa:
          "Naz Reid 本人が AP の Steve Reed 取材で「絶対にここにいたい」と残留希望を述べた。トレード要求ではない。",
        sourceLabel: "Naz Reid（AP・Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/12/naz-reid-definitely-wants-to-stay-in-charlotte.html",
      },
      {
        day: "2026-12-17",
        time: null,
        kind: "interest",
        textJa:
          "Michael Scotto（HoopsHype）によると、Naz Reid に関心があるのは Kings、Nuggets、Raptors、Trail Blazers。",
        sourceLabel: "Michael Scotto（HoopsHype）",
        sourceUrl: "https://www.hoopshype.com/",
      },
      {
        day: "2026-12-17",
        time: null,
        kind: "interest",
        textJa:
          "Chris Mannix（Sports Illustrated）によると、Warriors も Naz Reid に関心。本人はトレードを要求していないが、Hornets は指名権を獲得できるなら放出する可能性がある。",
        sourceLabel: "Chris Mannix（Sports Illustrated）",
        sourceUrl:
          "https://www.si.com/nba/chris-mannix-nba-notebook-celtics-among-teams-interested-anthony-davis-trade",
      },
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "interest",
        textJa:
          "Brett Siegel によると、Warriors が Porzingis の契約を使ったトレードの注目候補に Naz Reid（Hornets）が入っている。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-15",
        time: "23:06",
        kind: "interest",
        textJa:
          "Evan Sidery によると、Warriors が Hornets に「Porzingis＋指名権で Naz Reid」という枠組みを打診した、とのこと。中堅記者の単発。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-15",
        time: "22:32",
        kind: "interest",
        textJa:
          "Marc Stein によると、Kings のパワーフォワード補強候補に Naz Reid も挙がっている。",
        sourceLabel: "Marc Stein（The Stein Line・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-14",
        time: "07:07",
        kind: "report",
        textJa:
          "Michael Scotto（HoopsHype）は、Nuggets を含めて Naz Reid の「移籍は十分あり得る」との見方。トレードを要求したという噂は不正確と報じられている。Hoops Rumors まとめ。",
        sourceLabel: "Michael Scotto（HoopsHype・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-13",
        time: "05:12",
        kind: "report",
        textJa:
          "Jake Fischer によると、Hornets が Sabonis に関心を持ったことはあるが、Naz Reid を絡めた意味のある協議はない。本人のトレード要求もない。ただ期限までに放出可能になる公算は大きく、複数チームが問い合わせ中。Hornets は価値が上がるのを待つかもしれない、という見方。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-11-28",
        time: "06:10",
        kind: "market",
        textJa:
          "ほかのチームの幹部は、Hornets が Naz Reid を売りに出すとみている、という内容。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: "https://x.com/esidery/status/2126423473421787491",
      },
      {
        day: "2026-11-12",
        time: null,
        kind: "opinion",
        textJa:
          "自身のポッドキャストで「またトレードされる可能性はかなり高い」と話す（11/12 頃）。",
        sourceLabel: "Jon Krawczynski（Talkbasket）",
        sourceUrl:
          "https://www.talkbasket.net/227696-naz-reid-trade-chances-are-very-high",
      },
    ],
  },
  {
    id: "sporting-news-list",
    rank: 19,
    playerId: null,
    playerName: "Tyler Herro / Paolo Banchero / Trey Murphy III / Norman Powell ほか",
    fromTeamAbbr: null,
    confidence: "opinion",
    headlineJa:
      "記事の筆者による候補予想。記事自身も「売りに出している兆候はない」と書いている。",
    events: [
      {
        day: "2026-11-18",
        time: null,
        kind: "opinion",
        textJa:
          "2026-27 にトレードされやすい11人の候補を挙げた記事。筆者の予想にすぎない。",
        sourceLabel: "Sporting News",
        sourceUrl:
          "https://www.sportingnews.com/us/nba/news/nba-trade-candidates-anthony-davis-paolo-banchero-among-11-most-likely-get-moved-2026-27-season/021fddb6d6094bb12bc8d15b",
      },
    ],
  },
  {
    id: "cisse",
    rank: 20,
    playerId: null,
    playerName: "Musa Cisse / Walter Clayton",
    fromTeamAbbr: "DAL",
    confidence: "single",
    headlineJa:
      "Siegel は Knicks が Cisse に注目していると書いている。以前 Stein は Clayton 本契約のための枠空けでいずれ出る見込み、としていた。",
    events: [
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "interest",
        textJa:
          "Brett Siegel によると、Knicks は Miles McBride を使った前線補強の本命に Yves Missi と Musa Cisse を挙げている。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-11-30",
        time: "22:00",
        kind: "report",
        textJa:
          "スタインは、Mavericks の Musa Cisse はいずれトレードされる見込みだと書いている。目的は Walter Clayton を本契約にするためのロスター枠を空けること。Cisse は Knicks のオファーシートに Mavs が合わせて残留した経緯があるので、今季は本人の同意なしにトレードできない。",
        sourceLabel: "Marc Stein（The Stein Line）・Hoops Rumors 要約",
        sourceUrl: null,
      },
      {
        day: "2026-11-25",
        time: "02:05",
        kind: "opinion",
        textJa:
          "Last Word on Sports のまとめ。スタインが以前伝えた内容の整理で、Mavs で一番出されそうなのは Musa Cisse、という話。新しい取材ではない。",
        sourceLabel: "Last Word on Sports（Yahoo Sports）",
        sourceUrl:
          "https://sports.yahoo.com/articles/bulls-roster-move-plus-nba-170501710.html",
      },
      {
        day: "2026-11-23",
        time: "13:58",
        kind: "opinion",
        textJa:
          "スタインのコラム。Mavs が最後のロスター枠を Dwight Powell ではなく Musa Cisse に渡した理由の一つが、シーズン後半に Cisse をトレードに使えるという判断。Walter Clayton を2ウェイから本契約に上げる枠を作るため、Cisse が放出される可能性があるとしている。",
        sourceLabel: "Marc Stein（X）・Hoops Rumors まとめ",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/11/steins-latest-grimes-clippers-nets-clayton.html",
      },
    ],
  },
  {
    id: "powell",
    rank: 23,
    playerId: null,
    playerName: "Norman Powell",
    fromTeamAbbr: "CHI",
    confidence: "single",
    headlineJa:
      "Siegel は Warriors の Porzingis トレード候補に Powell も挙げている。以前は相手未定の問い合わせ予定、という単発だった。",
    events: [
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "interest",
        textJa:
          "Brett Siegel によると、Warriors の Porzingis トレード注目候補に Norman Powell（Bulls）が入っている。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-11-28",
        time: "06:38",
        kind: "interest",
        textJa:
          "優勝を狙うチームが、Bulls の Norman Powell について問い合わせる予定、という内容。具体的な交渉先は書かれていない。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: "https://x.com/esidery/status/2126430542916915283",
      },
    ],
  },
  {
    id: "jalen-smith",
    rank: 3,
    playerId: null,
    playerName: "Jalen Smith",
    fromTeamAbbr: "CHI",
    confidence: "multi",
    headlineJa:
      "Zach Lowe によると、Bulls は放出せず延長する可能性も浮上。関心は LAL / NYK / PHI / BOS / TOR / GSW。Stein は放出するなら1巡目以上を求める、と伝えている。今季 12.8得点・7.6リバウンド、年俸約900万ドル。",
    events: [
      {
        day: "2026-12-19",
        time: "08:47",
        kind: "report",
        textJa:
          "Zach Lowe はポッドキャストで、関係者は Jalen Smith が本当に売りに出るかについて「ますます悲観的」で、Bulls は残す、あるいは延長するかもしれない、と話した。HEAVY が転載。関心を示しているチームとして Lakers、Knicks、Sixers、Celtics、Raptors、Warriors の名前が挙がっている。",
        sourceLabel: "Zach Lowe（HEAVY 転載）",
        sourceUrl:
          "https://heavy.com/sports/nba/chicago-bulls/final-jalen-smith-trade-decision-lakers-knicks-interest/",
      },
      {
        day: "2026-12-19",
        time: "18:27",
        kind: "report",
        textJa:
          "Marc Stein は、Bulls はトレードを検討するのと同じかそれ以上に Jalen Smith を延長したい、という噂があると話した。ポーズの可能性もあるが、過去にも同型の契約で延長してきた、とのこと。HoopsHype 転載。",
        sourceLabel: "Marc Stein（HoopsHype）",
        sourceUrl:
          "https://www.hoopshype.com/story/sports/nba/rumors/2026/12/19/bulls-to-extend-jalen-smith/93307823007/",
      },
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "interest",
        textJa:
          "Brett Siegel によると、Warriors の Porzingis トレード注目候補に Jalen Smith と Norman Powell（Bulls）が入っている。Lakers の本命候補にも名前がある。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-15",
        time: "22:55",
        kind: "interest",
        textJa:
          "Evan Sidery によると、Sixers は控えセンターとして Jalen Smith について問い合わせ済み。Bulls は最初、新人 Labaron Philon を含めるよう求めた、とのこと。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-15",
        time: "02:46",
        kind: "interest",
        textJa:
          "Brett Siegel によると、Bulls の Jalen Smith について他球団から問い合わせが来ている。同じメモで Lakers も候補として注視している、と書いている。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-11-28",
        time: "06:48",
        kind: "interest",
        textJa:
          "76ers が控えセンターの補強を考えていて、Bulls の Jalen Smith が候補。給与を合わせるために Dean Wade が出される可能性がある、という内容。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: "https://x.com/esidery/status/2126433109289979943",
      },
    ],
  },
  {
    id: "zion",
    rank: 21,
    playerId: null,
    playerName: "Zion Williamson",
    fromTeamAbbr: "NOP",
    confidence: "single",
    headlineJa:
      "Pelicans は引き続き Zion を中心に編成する方針。トレードの可能性は低い、というこれまでの ESPN とも方向が一致。",
    events: [
      {
        day: "2026-12-15",
        time: null,
        kind: "report",
        textJa:
          "Pelicans は引き続き Zion Williamson を中心としたチーム編成を進める方針、というまとめ。",
        sourceLabel: "複数まとめ",
        sourceUrl: null,
      },
      {
        day: "2026-12-12",
        time: null,
        kind: "report",
        textJa:
          "ESPN によると、Zion Williamson のトレードは可能性が低い。本人も要求していない。CBS Sports のまとめ経由。",
        sourceLabel: "ESPN（CBS Sports 要約）",
        sourceUrl: null,
      },
      {
        day: "2026-12-02",
        time: "01:11",
        kind: "report",
        textJa:
          "Sidery によると、Zion の獲得に強い興味を持ち始めた球団が複数ある。Pelicans はまだ放出に乗り気ではないが、期限前にいいオファーがあれば考えが変わるかもしれない、とのこと。同じ流れで、優勝候補の多くが Zion、Trey Murphy III、Herbert Jones、Dejounte Murray、Jordan Poole に目をつけているとも書いている。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-11-25",
        time: null,
        kind: "opinion",
        textJa:
          "Zion Williamson を Hornets へ、という案。Pelicans が受け取る案は Dennis Schroder、Grant Williams、Tidjane Salaun と、1巡目1本、2巡目2本。元の記事の URL は確認できておらず、記者の取材ではない憶測。",
        sourceLabel: "出所未確認（憶測）",
        sourceUrl: null,
      },
    ],
  },
  {
    id: "williams",
    rank: 25,
    playerId: null,
    playerName: "Patrick Williams",
    fromTeamAbbr: "CHI",
    confidence: "single",
    headlineJa:
      "期限までに出る可能性がある、という地元紙の見方。市場全体はまだ11月の様子見だという。",
    events: [
      {
        day: "2026-11-29",
        time: "10:27",
        kind: "opinion",
        textJa:
          "トレード期限までに Patrick Williams が放出される可能性もある、と書いている。同じ日の Cowley は、ブルズのチーム関係者の話として、今は11月恒例の様子見の情報収集程度だとしている。2027年の1巡目指名権を持つ下位チームは、ロッタリーの確率を下げたくないので早めに主力を出すことに慎重で、トレードは2月11日の期限前に集中しそうだ、という内容。Tre Jones についての新しい報道はない。",
        sourceLabel: "Joe Cowley / Jeff Agrest（Chicago Sun-Times・Hoops Rumors）",
        sourceUrl:
          "https://www.hoopsrumors.com/2026/11/bulls-notes-williams-giddey-swain-trade-market.html",
      },
    ],
  },
  {
    id: "allen",
    rank: 4,
    playerId: null,
    playerName: "Jarrett Allen",
    fromTeamAbbr: "CLE",
    confidence: "multi",
    headlineJa:
      "Windhorst は、Cavs が放出を検討できる選手の中で Allen が最も市場価値が高い可能性があると指摘。Pelicans の関心は報じられているが、具体的な交渉は未確認。Mitchell と Mobley は出さない方針。",
    events: [
      {
        day: "2026-12-20",
        time: "09:24",
        kind: "opinion",
        textJa:
          "「ニックスがジョシュ・ハートと将来の指名権を中心にキャブスのジャレット・アレン獲得で合意」という投稿が出回ったが、記者の裏付けはなく、事実ではない。未確認として扱う。",
        sourceLabel: "出所未確認（偽の成立投稿）",
        sourceUrl: null,
      },
      {
        day: "2026-12-18",
        time: null,
        kind: "report",
        textJa:
          "Brian Windhorst と Tim MacMahon（ESPN）の取材。Windhorst は、Cavs が放出を検討できる選手の中で Jarrett Allen が最も市場価値が高い可能性があると指摘。12/15 には Shams も複数チームが動向を注視していると報じていた。Pelicans が関心を持っているとされるが、具体的な交渉は確認されていない。Donovan Mitchell と Evan Mobley は放出しない方針。",
        sourceLabel: "Brian Windhorst / Tim MacMahon（ESPN）",
        sourceUrl:
          "https://www.espn.com/nba/story/_/id/50810719/trade-deadline-nuggets-clippers-gordon-cavaliers",
      },
      {
        day: "2026-11-25",
        time: null,
        kind: "opinion",
        textJa:
          "当時、Allen を Warriors か Lakers へ、という話がポッドキャストなどに出ていた。どれも憶測で、12/18 の ESPN 取材とは別物。",
        sourceLabel: "ポッドキャスト等（憶測）",
        sourceUrl: null,
      },
    ],
  },
  {
    id: "derozan",
    rank: 16,
    playerId: null,
    playerName: "DeMar DeRozan",
    fromTeamAbbr: "DEN",
    confidence: "single",
    headlineJa:
      "Nuggets は DeRozan のトレードに前向き、という Sidery。契約はベテラン最低保証。トップ記者の裏付けはまだない。",
    events: [
      {
        day: "2026-12-05",
        time: "23:58",
        kind: "report",
        textJa:
          "DeRozan は得点力の補強として入ったが、はまっていない。Nuggets はトレードに前向きだという。契約はベテラン最低保証。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
    ],
  },
  {
    id: "kuzma",
    rank: 17,
    playerId: null,
    playerName: "Kyle Kuzma",
    fromTeamAbbr: "MIL",
    confidence: "single",
    headlineJa:
      "ESPN は、Bucks が Kuzma を Herro、LeVert と一緒にショップする見込みだと伝えている。",
    events: [
      {
        day: "2026-12-12",
        time: null,
        kind: "market",
        textJa:
          "ESPN によると、5勝20敗の Bucks は Kyle Kuzma を Tyler Herro、Caris LeVert と一緒にショップする見込み。CBS Sports のまとめ経由。",
        sourceLabel: "ESPN（CBS Sports 要約）",
        sourceUrl: null,
      },
      {
        day: "2026-12-06",
        time: "00:46",
        kind: "report",
        textJa:
          "Bucks は Kuzma（今季平均13.3得点、5.3リバウンド）をトレードで出そうとしているが、どこからも関心がないという。期限が近づけば、若手の出場時間を増やすために満了契約をバイアウトする可能性もある、とのこと。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
    ],
  },
  {
    id: "sixers-big",
    rank: 3,
    playerId: null,
    playerName: "控えセンター（相手は未定）",
    fromTeamAbbr: "PHI",
    confidence: "multi",
    headlineJa:
      "Sidery によると Sixers は控えセンターとして Jalen Smith と Brook Lopez について問い合わせ済み。Bulls / Clippers は最初に新人 Labaron Philon を含めるよう求めた、とのこと。AD の「注目球団」浮上とも別軸。",
    events: [
      {
        day: "2026-12-15",
        time: "22:55",
        kind: "interest",
        textJa:
          "Evan Sidery によると、Sixers は控えセンターとして Jalen Smith と Brook Lopez について問い合わせ済み。Bulls と Clippers は、最初は新人 Labaron Philon を含めるよう求めた、とのこと。中堅記者の単発。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-15",
        time: "05:32",
        kind: "report",
        textJa:
          "Shams Charania（ESPN「NBA Today」）によると、Sixers は年俸500万〜900万ドル程度の控えビッグマンを探しており、「1巡目指名権も使える。控えセンターは優先事項」とのこと。同じ番組で「控えビッグを探しているのは Sixers だけではない」とも話している。",
        sourceLabel: "Shams Charania（ESPN・HoopsHype）",
        sourceUrl: "https://www.hoopshype.com/",
      },
      {
        day: "2026-12-15",
        time: "05:32",
        kind: "market",
        textJa:
          "同じ番組で ESPN の Bobby Marks は、Ariel Hukporti の満了間近の契約（約340万ドル）と、トレードに出せる2巡目指名権（10本）を組み合わせる形を挙げている。確定の枠組み報道ではない。",
        sourceLabel: "Bobby Marks（ESPN）",
        sourceUrl: "https://www.espn.com/",
      },
      {
        day: "2026-12-07",
        time: "12:13",
        kind: "interest",
        textJa:
          "トレードではなく FA の話として、Kevin Love との契約を検討しているが焦ってはいない、という Fischer。Hukporti 離脱後の前線の薄さを背景にしていた。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-05",
        time: "17:51",
        kind: "report",
        textJa:
          "Embiid と Adem Bona の後ろを固めるため、ベテランのビッグマンを探している。連戦で Embiid を休ませやすくする狙い、という。",
        sourceLabel: "Jake Fischer（SiriusXM NBA Radio・HoopsHype 要約）",
        sourceUrl: "https://www.hoopshype.com/",
      },
    ],
  },
  {
    id: "mathurin",
    rank: 4,
    playerId: null,
    playerName: "Bennedict Mathurin",
    fromTeamAbbr: "NOP",
    confidence: "multi",
    headlineJa:
      "Siegel によると興味が集まりそうで、Pelicans は Zion / Bey / Fears / Queen 以外なら話を聞く姿勢。IND 復帰の可能性も話題だが、成立報道ではない。",
    events: [
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "interest",
        textJa:
          "Brett Siegel によると、Mathurin にも興味が集まりそうで、Pelicans は Zion、Saddiq Bey、Jeremiah Fears、Derik Queen 以外なら話を聞く姿勢。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-15",
        time: null,
        kind: "interest",
        textJa:
          "Brett Siegel の流れで、Bennedict Mathurin の Pacers 復帰の可能性が話題になっている。具体的な合意報道ではない。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-15",
        time: "22:28",
        kind: "interest",
        textJa:
          "Evan Sidery によると、Pelicans は Mathurin への問い合わせを受けている、とのこと。中堅記者の単発。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-15",
        time: "06:09",
        kind: "report",
        textJa:
          "Andscape の Marc J. Spears によると、Joe Dumars はまだトレードを続けるとみられ、「Mathurin も複数球団とのトレード協議で検討されている」（関係者情報）とのこと。HoopsHype が転載。",
        sourceLabel: "Marc J. Spears（Andscape・HoopsHype）",
        sourceUrl: "https://www.hoopshype.com/",
      },
      {
        day: "2026-12-13",
        time: "05:12",
        kind: "report",
        textJa:
          "Jake Fischer によると、Michael Porter Jr. のトレードのあとでも、Bennedict Mathurin がトレード候補という位置づけは変わっていない。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-08",
        time: "01:37",
        kind: "opinion",
        textJa:
          "Jalen Green が加わってプレースタイルが重なるため、Mathurin は 12/15 からトレード期限の 2/11 までの間に有力なトレード候補になりそう、という見通し。売りに出す予定、と言い切る話ではない。",
        sourceLabel: "Jake Fischer（The Stein Line・Hoops Rumors まとめ）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
    ],
  },
  {
    id: "turner",
    rank: 11,
    playerId: null,
    playerName: "Myles Turner",
    fromTeamAbbr: "MIL",
    confidence: "single",
    headlineJa:
      "Bucks は Turner を売り込んでいるが興味を示す球団はゼロ、という Sidery 周辺の話。Siegel も引き受け手なしと伝えていた。",
    events: [
      {
        day: "2026-12-15",
        time: null,
        kind: "market",
        textJa:
          "Sidery 周辺のまとめでは、Bucks は Myles Turner を売り込んでいるが興味を示す球団はゼロ、とのこと。中堅記者帯。",
        sourceLabel: "Evan Sidery 周辺（まとめ）",
        sourceUrl: null,
      },
      {
        day: "2026-12-15",
        time: "02:46",
        kind: "market",
        textJa:
          "Brett Siegel（ClutchPoints）によると、Bucks は Myles Turner の残り契約を引き受ける球団を探しているが、現時点で手を挙げた球団はない。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-07",
        time: "12:13",
        kind: "interest",
        textJa:
          "Turner はけがで少なくともあと5週間欠場する。長く離脱する前、Raptors がセンター補強の候補として名前を挙げていた。Turner と Jakob Poeltl は契約額が近く、どちらもマイナスの価値と見られているので、2人の交換はありえる形だという。Raptors は Kawhi Leonard の復帰に向けてセンターを強化したい、という。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
    ],
  },
  {
    id: "hachimura",
    rank: 1,
    playerId: null,
    playerName: "Rui Hachimura",
    fromTeamAbbr: "DEN",
    confidence: "official",
    headlineJa:
      "球団が公式発表。八村は Derrick Jones Jr.・Kris Dunn とともに Clippers から Nuggets へ。対価は Gordon、Nnaji、2031年1巡目、2032年2巡目。",
    events: [
      {
        day: "2026-12-17",
        time: "14:32",
        kind: "statement",
        textJa:
          "Nuggets が公式発表。八村（背番号8）、Dunn（22）、Jones Jr.（24）を獲得。Clippers 側も同日に発表している。",
        sourceLabel: "Denver Nuggets 公式",
        sourceUrl:
          "https://nuggets.com/news/nuggets-acquire-rui-hachimura-derrick-jones-jr-and-kris-dunn",
      },
      {
        day: "2026-12-17",
        time: "12:16",
        kind: "report",
        textJa:
          "発表前の速報。Shams らによると、八村は Derrick Jones Jr.・Kris Dunn とともに Nuggets へ。対価は Aaron Gordon、Zeke Nnaji、CLE 2031年1巡目、SAC 2032年2巡目。Marks は今季1400万ドル・来季1400万ドルのチームオプションと示している。",
        sourceLabel: "Shams Charania（ESPN）ほか",
        sourceUrl:
          "https://www.espn.com/nba/story/_/id/50805584/sources-nuggets-trading-gordon-clippers-three-players",
      },
      {
        day: "2026-12-08",
        time: "00:17",
        kind: "report",
        textJa:
          "Sidery（Forbes）は、Clippers がトレード期間中に八村を売りに出すと投稿した。本人は LA 残留を望んでいて、夏にもっと良い FA の条件を断った。Clippers は資産集めのモードだ、とも書いている。「本人は残留希望」は Sidery 以外に裏付けがない。契約は2年2800万ドルで今季1400万ドル、2027-28 は1400万ドルのチームオプション。今季は14.3得点、5.9リバウンド、3P成功率41.0%。",
        sourceLabel: "Evan Sidery（Forbes・X）",
        sourceUrl: null,
      },
      {
        day: "2026-11-24",
        time: null,
        kind: "market",
        textJa:
          "Stein は、Clippers がベテランを先発させているのは八村たちのトレード価値を上げるためで、他球団からは確実な売り手と見られていると書いた。関心球団の名指しはない。",
        sourceLabel: "Marc Stein（Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-11-06",
        time: null,
        kind: "market",
        textJa:
          "Tim MacMahon（ESPN）は、複数のスカウトや幹部が Clippers を売り手候補と見ていると話した。名前が挙がったのは Lopez、Kris Dunn、八村、Max Strus、Derrick Jones Jr.。Lakers 復帰は、Jovan Buha がリスナーの質問に「面白いかも」と答えただけで、獲得の報道ではない。",
        sourceLabel: "Tim MacMahon（ESPN）",
        sourceUrl: "https://www.espn.com/",
      },
    ],
  },
  {
    id: "sharpe",
    rank: 18,
    playerId: null,
    playerName: "Day'Ron Sharpe",
    fromTeamAbbr: "BKN",
    confidence: "single",
    headlineJa:
      "Fischer はかなりの関心を集めているが Nets の要求は高いと伝えた。Siegel は Lakers が候補として注視していると書いている。",
    events: [
      {
        day: "2026-12-15",
        time: "02:46",
        kind: "interest",
        textJa:
          "Brett Siegel によると、Lakers は Day'Ron Sharpe を候補として注視している。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-13",
        time: "05:12",
        kind: "interest",
        textJa:
          "Jake Fischer によると、Day'Ron Sharpe はかなりの関心を集めている。Nets は高い要求額を設定している。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
    ],
  },
  {
    id: "mobley",
    rank: 10,
    playerId: null,
    playerName: "Evan Mobley / Jarrett Allen / Donovan Mitchell",
    fromTeamAbbr: "CLE",
    confidence: "multi",
    headlineJa:
      "Windhorst は Mitchell と Mobley は出さない方針、と伝えている。市場価値が高いのは Allen 側、という見方。詳細は Allen の項。",
    events: [
      {
        day: "2026-12-18",
        time: null,
        kind: "report",
        textJa:
          "Brian Windhorst（ESPN）によると、Cavs は Donovan Mitchell と Evan Mobley を放出しない方針。放出を検討しうる中で市場価値が高いのは Jarrett Allen、という指摘。",
        sourceLabel: "Brian Windhorst（ESPN）",
        sourceUrl:
          "https://www.espn.com/nba/story/_/id/50810719/trade-deadline-nuggets-clippers-gordon-cavaliers",
      },
      {
        day: "2026-12-15",
        time: "01:00",
        kind: "report",
        textJa:
          "Chris Fedor（Cleveland.com）によると、他球団との話し合いでは「冷静に現状維持」の姿勢。他球団がまず聞いてくるのは Evan Mobley で、Jarrett Allen への関心もあり、Donovan Mitchell が獲得可能かどうかを探っている球団も複数あるそうだ。James Harden は「放出はほぼ不可能」とのこと。",
        sourceLabel: "Chris Fedor（Cleveland.com・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-12",
        time: null,
        kind: "report",
        textJa:
          "ESPN によると、Cavs は Evan Mobley への複数のオファーを断っている。Donovan Mitchell と James Harden も動かす気はない。CBS Sports のまとめ経由。",
        sourceLabel: "ESPN（CBS Sports 要約）",
        sourceUrl: null,
      },
    ],
  },
  {
    id: "johnson",
    rank: 5,
    playerId: null,
    playerName: "Cameron Johnson",
    fromTeamAbbr: "DEN",
    confidence: "single",
    headlineJa:
      "Mannix によると、Nuggets は Johnson のトレード先を探していた。今季約2300万ドルで契約最終年。Gordon 放出後も、さらなるサラリー削減の可能性がある。",
    events: [
      {
        day: "2026-12-17",
        time: null,
        kind: "report",
        textJa:
          "Chris Mannix（Sports Illustrated）によると、Nuggets は Cameron Johnson のトレード先を探していた。今季年俸は約2300万ドルで契約最終年。Gordon のトレード後も、Denver がさらなるサラリー削減を進める可能性がある。",
        sourceLabel: "Chris Mannix（Sports Illustrated）",
        sourceUrl:
          "https://www.si.com/nba/chris-mannix-nba-notebook-celtics-among-teams-interested-anthony-davis-trade",
      },
      {
        day: "2026-12-16",
        time: "05:00",
        kind: "report",
        textJa:
          "Shams は Gordon 合意前、Nuggets の現実的な放出候補として Aaron Gordon と Cameron Johnson を挙げていた。",
        sourceLabel: "Shams Charania（ESPN・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
    ],
  },
  {
    id: "spurs-big",
    rank: 6,
    playerId: null,
    playerName: "控えセンター（相手は未定）",
    fromTeamAbbr: "SAS",
    confidence: "single",
    headlineJa:
      "Shams によると、Spurs も Wembanyama の後ろを任せられるビッグを補強する可能性がある。2巡目を12本持っており、それを使って動ける立場。Fox はハムストリングで4〜6週間の離脱見込み。",
    events: [
      {
        day: "2026-12-15",
        time: "06:13",
        kind: "report",
        textJa:
          "Shams Charania（ESPN）によると、Spurs は Victor Wembanyama の後ろを任せられるビッグを補強する可能性がある。2巡目指名権を12本持っていて、それを使って動ける立場だという。なお De'Aaron Fox はハムストリングの肉離れで4〜6週間の離脱見込み。HoopsHype まとめ。",
        sourceLabel: "Shams Charania（ESPN・HoopsHype）",
        sourceUrl: "https://www.hoopshype.com/",
      },
    ],
  },
  {
    id: "knicks",
    rank: 5,
    playerId: null,
    playerName: "Karl-Anthony Towns / Mikal Bridges / Miles McBride",
    fromTeamAbbr: "NYK",
    confidence: "multi",
    headlineJa:
      "Haynes によると Brunson と Towns 以外は全員が対象で、控えビッグ、控え PG、得点力のあるウイングを探している。Missi は引き続き候補。Murphy はネッツ移籍前に狙っていた、とのこと。",
    events: [
      {
        day: "2026-12-20",
        time: "00:50",
        kind: "report",
        textJa:
          "Chris Haynes（NBA on Prime、Hoops Rumors まとめ）によると、ニックスは他チームに「ジェイレン・ブルンソンとカール＝アンソニー・タウンズ以外は全員が対象」と伝えており、控えビッグ、控え PG、得点力のあるウイングを探している。イヴ・ミシは今も狙っている、とのこと。トレイ・マーフィー3世は、ペリカンズがネッツへ出す前に獲得を狙っていた、という話で、移籍後も今も狙っている、とは書かれていない。合意の報道ではない。",
        sourceLabel: "Chris Haynes（NBA on Prime・NY Post）",
        sourceUrl:
          "https://nypost.com/2026/12/19/sports/knicks-willing-to-trade-anyone-but-jalen-brunson-karl-anthony-towns-as-doldrums-continue/",
      },
      {
        day: "2026-12-16",
        time: "11:41",
        kind: "report",
        textJa:
          "Ian Begley（SNY）によると、Knicks は最近 Bulls、Pelicans、Clippers とトレードの話をしている。候補は Kris Dunn、Brook Lopez、Jalen Smith、Yves Missi で、狙いはバックコートとセンターの補強。交渉相手の1チームは Knicks を「積極的」と表現している。※その後の複数報道では Dunn は Nuggets へ移籍合意。",
        sourceLabel: "Ian Begley（SNY）",
        sourceUrl: null,
      },
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "interest",
        textJa:
          "Brett Siegel（ClutchPoints）によると、Knicks は Miles McBride を使って前線の補強を狙っていて、本命は Yves Missi（Pelicans）と Musa Cisse（Mavericks）。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-15",
        time: "23:35",
        kind: "report",
        textJa:
          "Marc Stein の続報によると、Knicks で最も動く可能性が高いのは Miles McBride と Pacôme Dadiet。Tyler Kolek は出したくない考え。",
        sourceLabel: "Marc Stein（The Stein Line・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-15",
        time: "00:00",
        kind: "report",
        textJa:
          "James L. Edwards III（The Athletic）によると、Knicks はトレードで最優先するのはビッグマンの補強。Karl-Anthony Towns は延長交渉の行方しだいで「トレードを検討せざるを得なくなる」可能性があるものの、本人は放出を予想していない。OG Anunoby や Josh Hart が動く可能性は低く、むしろ Mikal Bridges のほうが可能性はあるとのこと。Brunson 以外はアンタッチャブルではない、という位置づけ。",
        sourceLabel: "James L. Edwards III（The Athletic・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-15",
        time: "00:00",
        kind: "report",
        textJa:
          "同じまとめ経由で、Miles McBride は延長契約に至らない見込み（NY Post、Stefan Bondy）。",
        sourceLabel: "Stefan Bondy（NY Post・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
    ],
  },
  {
    id: "trade-window",
    rank: 2,
    playerId: null,
    playerName: "トレード市場（12/15 開幕）",
    fromTeamAbbr: null,
    confidence: "multi",
    headlineJa:
      "12/20 15:35 時点で新規の成立トレードはない。最大の動きはバックスへの公式処分。市場の続報は AD、ニックス、Herb Jones。ジョーンズの今週末成立説は未確認。",
    events: [
      {
        day: "2026-12-20",
        time: "15:35",
        kind: "market",
        textJa:
          "12/19 夜〜12/20 15:35 に、トップ記者や球団からの新規トレード成立の発表はない。公式発表はバックスのキャップ違反処分。続報の中心は Davis の初期問い合わせ、ニックスの補強、Herb Jones 周辺。アレンのニックス合意投稿は偽情報。Hoops Wire などのトレード案は報道ではない。",
        sourceLabel: "複数媒体（NBA 公式 / Hoops Rumors / ESPN）",
        sourceUrl: "https://www.nba.com/news/nba-announces-penalties-milwaukee-bucks",
      },
      {
        day: "2026-12-19",
        time: null,
        kind: "market",
        textJa:
          "12/18〜19 の中心は、Herb Jones の市場入り予想、Jalen Smith の延長浮上、Clippers の Lopez / Strus / Dick、Cavs の Allen。Embiid は本人がトレードを否定。",
        sourceLabel: "複数媒体（ESPN / HEAVY / HoopsHype）",
        sourceUrl: "https://www.espn.com/",
      },
      {
        day: "2026-12-15",
        time: null,
        kind: "report",
        textJa:
          "Shams Charania によると、Nuggets でヨキッチ以外は放出不可ではない。Gordon はのちに Clippers へ公式移籍。残る候補として Cameron Johnson の名前も以前から挙がっていた。",
        sourceLabel: "Shams Charania（ESPN・Hoops Rumors）",
        sourceUrl: "https://www.hoopsrumors.com/",
      },
      {
        day: "2026-12-15",
        time: null,
        kind: "interest",
        textJa:
          "Brett Siegel によると、Trail Blazers は大型補強の交換要員として Shaedon Sharpe を検討しうる、とのこと。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-16",
        time: "02:07",
        kind: "market",
        textJa:
          "米国時間 12/16 は、トレードで獲得した選手を期限前に再びまとめて放出（再アグリゲート）できる最終日。Warriors の Porzingis 案件など、この日までに決めようとする動きが出ている。",
        sourceLabel: "Brett Siegel（ClutchPoints）ほか",
        sourceUrl: "https://clutchpoints.com/",
      },
      {
        day: "2026-12-16",
        time: null,
        kind: "opinion",
        textJa:
          "ESPN の Bobby Marks が 30 球団のトレード展望で模擬トレードを出している例:「Porzingis＋2027年1巡目（上位8位保護）⇔ Brook Lopez＋Derrick Jones Jr.（Warriors⇔Clippers）」「Tre Jones ⇔ Isaiah Collier＋1巡目（Bulls⇔Jazz）」など。机上の案。",
        sourceLabel: "Bobby Marks（ESPN・模擬トレード）",
        sourceUrl: "https://www.espn.com/",
      },
      {
        day: "2026-12-16",
        time: "05:25",
        kind: "opinion",
        textJa:
          "Evan Sidery によると、ライバル幹部は Bulls が今季中に Josh Giddey を動かそうとするとみている、とのこと。中堅記者の単発。",
        sourceLabel: "Evan Sidery（X）",
        sourceUrl: null,
      },
      {
        day: "2026-12-15",
        time: null,
        kind: "market",
        textJa:
          "Sidery 周辺のまとめでは、Hawks が Jock Landale の満了契約（約1410万ドル）で補強を模索、という話も出ている。",
        sourceLabel: "Evan Sidery 周辺（まとめ）",
        sourceUrl: null,
      },
      {
        day: "2026-12-15",
        time: "05:00",
        kind: "market",
        textJa:
          "米国時間 12/15 から、オフシーズンに FA 契約した選手の多くがトレード可能になる。期限は 2027年2/11。Shams の Sixers / Spurs 控えセンター話など、前日〜当日朝にかけてリポートが増えた。",
        sourceLabel: "複数媒体（HoopsHype / Hoops Rumors まとめ）",
        sourceUrl: "https://www.hoopshype.com/",
      },
      {
        day: "2026-12-15",
        time: "03:36",
        kind: "opinion",
        textJa:
          "Zach Lowe のポッドキャストで、Devin Booker と Donovan Mitchell の「架空トレード」を議論。交渉の報道ではない。",
        sourceLabel: "Zach Lowe（ポッドキャスト）",
        sourceUrl: null,
      },
      {
        day: "2026-12-15",
        time: null,
        kind: "opinion",
        textJa:
          "「Chris Haynes によると Suns が Dejounte Murray のトレードオファーに耳を傾けている」という投稿が出回っているが、元はパロディアカウント（@TheNBACentel）で、Haynes 本人の投稿や記事は確認できない。未確認として扱う。",
        sourceLabel: "出所未確認（パロディ拡散・未確認）",
        sourceUrl: null,
      },
      {
        day: "2026-12-15",
        time: "02:46",
        kind: "opinion",
        textJa:
          "Brett Siegel は Jazz について、昨季の Isaiah Jackson 獲得のように今季も買い手に回っても不思議ではない、との見立て。",
        sourceLabel: "Brett Siegel（ClutchPoints）",
        sourceUrl: "https://clutchpoints.com/",
      },
    ],
  },
];
