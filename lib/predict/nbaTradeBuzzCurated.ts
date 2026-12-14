/**
 * トレード Buzz — 手で集めた 2026-11-08〜12-14 の動き（日本時間）。
 * 確度順（rank 1 が最も確度が高い）。手更新。
 *
 * 出典の記者名・媒体は取材メモのまま。記事は二次配信（まとめ・X・転載）のものも含む。
 * `time: null` は時刻が取れなかったもの。`day` が不確かなものは本文に「日付は未確認」と書く。
 */
import type { NbaTradeBuzzItem } from "@/lib/predict/nbaTradeBuzz";

/** 取材の基準時刻（JST の表示用） */
export const NBA_TRADE_BUZZ_AS_OF_JST = "2026-12-14 11:23";

export const NBA_TRADE_BUZZ_CURATED: readonly NbaTradeBuzzItem[] = [
  {
    id: "murray",
    rank: 1,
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
    rank: 2,
    playerId: null,
    playerName: "Kristaps Porzingis",
    fromTeamAbbr: "GSW",
    confidence: "multi",
    headlineJa:
      "Porzingis の年俸を使うトレードでも、何年も残る大型契約は取りたくない、という Fischer。短い契約を優先する見方。",
    events: [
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
    rank: 3,
    playerId: null,
    playerName: "Tre Jones",
    fromTeamAbbr: "CHI",
    confidence: "multi",
    headlineJa:
      "今季すでに複数球団から問い合わせがあり、期限までに動くベテランの中で一番価値が高いかもしれない、という地元紙。放出は見返り次第。",
    events: [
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
    playerName: "Michael Porter Jr. / Julius Randle",
    fromTeamAbbr: "NOP",
    confidence: "official",
    headlineJa:
      "Porter Jr. は Pelicans へ移籍済み。Murphy と Poole は日本時間 12/14 の Celtics 戦でデビュー可能、との後日談。Stein によると Randle ⇔ Sabonis 案は両チーム間でアクティブとは見られていない。",
    events: [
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
    rank: 7,
    playerId: null,
    playerName: "Tyler Herro / Kyle Kuzma / Caris LeVert",
    fromTeamAbbr: "MIL",
    confidence: "single",
    headlineJa:
      "5勝20敗の Bucks は Herro、Kuzma、LeVert をショップする見込み、という ESPN。Herro はまだ延長オファーをもらっていない。",
    events: [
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
    rank: 8,
    playerId: null,
    playerName: "Brook Lopez / Derrick Jones Jr. / Max Strus / Kris Dunn",
    fromTeamAbbr: "LAC",
    confidence: "multi",
    headlineJa:
      "フロントコートを欲しいチームが多く、Clippers は Lopez で1巡目を取り戻せると考えている、という Fischer。確定したオファーではない。",
    events: [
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
    rank: 9,
    playerId: null,
    playerName: "Domantas Sabonis / Zach LaVine / Malik Monk / Keegan Murray",
    fromTeamAbbr: "SAC",
    confidence: "multi",
    headlineJa:
      "Stein によると、Randle ⇔ Sabonis 案は両チーム間でアクティブとは見られていない。Perry は指名権を求めており、Nets は受け入れていない、という内容。",
    events: [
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
    rank: 10,
    playerId: null,
    playerName: "Anthony Davis",
    fromTeamAbbr: "WAS",
    confidence: "single",
    headlineJa:
      "Windhorst は、噂の3チーム以外にも1〜2チームが潜んでいると発言（チーム名なし）。Hawks 行きはタイムラインが合わない、とも。ポールのオプション辞退意向報道は継続。",
    events: [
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
    rank: 11,
    playerId: null,
    playerName: "Herbert Jones",
    fromTeamAbbr: "NOP",
    confidence: "single",
    headlineJa:
      "Porter のトレードのあとも、Herbert Jones はトレード候補のまま、という Fischer。",
    events: [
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
    rank: 12,
    playerId: null,
    playerName: "Anthony Black",
    fromTeamAbbr: "ORL",
    confidence: "single",
    headlineJa:
      "他球団の幹部は放出もあると見ているが、球団に近い関係者はそれを否定している。",
    events: [
      {
        day: "2026-11-13",
        time: null,
        kind: "market",
        textJa:
          "他球団の幹部は放出もあると見ているが、球団に近い関係者はそれを否定している。",
        sourceLabel: "Sam Amick（Bleacher Report）",
        sourceUrl:
          "https://bleacherreport.com/articles/25532919-new-nba-trade-rumors-magics-anthony-black-after-contract-extension-talks-fizzled-out",
      },
    ],
  },
  {
    id: "pacers",
    rank: 13,
    playerId: null,
    playerName: "Pacers (buyers)",
    fromTeamAbbr: "IND",
    confidence: "single",
    headlineJa:
      "ウィングの補強を狙っていて、Murphy や Herbert Jones にも最近連絡した、という Sidery。トップ記者の裏付けはない。",
    events: [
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
    rank: 14,
    playerId: null,
    playerName: "Lakers (backup C)",
    fromTeamAbbr: "LAL",
    confidence: "opinion",
    headlineJa:
      "Pelinka が期限に向けて積極的に動くと発言。スタインは Walker Kessler の控えセンター探しと見る。出せるのは2巡目3本で材料は少ない。",
    events: [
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
    rank: 15,
    playerId: null,
    playerName: "Trey Murphy III",
    fromTeamAbbr: "BKN",
    confidence: "official",
    headlineJa:
      "Nets が Pelicans から獲得済み。日本時間 12/14 の Celtics 戦でデビュー可能、との後日談。",
    events: [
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
    rank: 16,
    playerId: null,
    playerName: "Kyrie Irving",
    fromTeamAbbr: "DAL",
    confidence: "single",
    headlineJa:
      "Jazz は内部検討の報道のあと、現地紙が「本気の関心はない」と訂正。Dallas との交渉は報じられていない。",
    events: [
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
    confidence: "opinion",
    headlineJa:
      "記者の推測。契約最終年の McBride をフロントコート補強の駒に使う可能性を挙げたもので、Knicks が動いているという報道ではない。",
    events: [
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
    rank: 18,
    playerId: null,
    playerName: "Naz Reid",
    fromTeamAbbr: "CHA",
    confidence: "single",
    headlineJa:
      "本人のトレード要求はなく、Sabonis 絡みの意味ある協議もない、という Fischer。期限までには放出可能になる公算が大きく、複数チームが問い合わせ中。",
    events: [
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
      "スタインは、Clayton を本契約にするための枠を空けるため Cisse はいずれ出る見込みと書いている。今季は本人の同意なしには出せない。",
    events: [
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
      "優勝を狙うチームが問い合わせる予定、という単発。相手の名前は出ていない。",
    events: [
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
    rank: 24,
    playerId: null,
    playerName: "Jalen Smith",
    fromTeamAbbr: "CHI",
    confidence: "single",
    headlineJa:
      "76ers が控えセンターの候補に見ている、という単発。給与合わせに Dean Wade が出る可能性。",
    events: [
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
      "トレードの可能性は低い、という ESPN。本人も要求していない。",
    events: [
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
    rank: 22,
    playerId: null,
    playerName: "Jarrett Allen",
    fromTeamAbbr: "CLE",
    confidence: "opinion",
    headlineJa:
      "Warriors か Lakers へ、という話がポッドキャストなどに出ている。どれも憶測で、記者の取材ではない。",
    events: [
      {
        day: "2026-11-25",
        time: null,
        kind: "opinion",
        textJa:
          "Cavaliers の Jarrett Allen を Warriors か Lakers へ、という話がポッドキャストなどに出ている。どれも憶測。",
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
    rank: 8,
    playerId: null,
    playerName: "ベテランビッグマン（相手は未定）",
    fromTeamAbbr: "PHI",
    confidence: "single",
    headlineJa:
      "Sixers は Kevin Love との契約を検討している、という Fischer。トレードではなく FA。焦ってはいない、とも書いている。",
    events: [
      {
        day: "2026-12-07",
        time: "12:13",
        kind: "interest",
        textJa:
          "トレードではなく FA の話。Ariel Hukporti がシーズン絶望になってから前線の層が薄い。Kevin Love との契約を検討しているが、焦ってはいない、という。",
        sourceLabel: "Jake Fischer（The Stein Line）",
        sourceUrl: "https://marcstein.substack.com/",
      },
      {
        day: "2026-12-05",
        time: "17:51",
        kind: "report",
        textJa:
          "Embiid と Adem Bona の後ろを固めるため、ベテランのビッグマンを探している。LeBron がスモールボールのセンターを務める時間を減らし、連戦で Embiid を休ませやすくする狙い、という。",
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
    confidence: "single",
    headlineJa:
      "Porter のトレードのあともトレード候補のまま、という Fischer。売りに出すと決めた話ではない。",
    events: [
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
    rank: 5,
    playerId: null,
    playerName: "Myles Turner",
    fromTeamAbbr: "MIL",
    confidence: "single",
    headlineJa:
      "長く離脱する前、Raptors がセンター補強の候補に名前を挙げていた、という Fischer。Poeltl との交換はありえる形、という見方。",
    events: [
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
    rank: 6,
    playerId: null,
    playerName: "Rui Hachimura",
    fromTeamAbbr: "LAC",
    confidence: "single",
    headlineJa:
      "今夏に Lakers を離れ、7月に Clippers と契約。Sidery はトレード期間中に売りに出すと投稿した。名指しの獲得球団は、信頼できる報道にはない。",
    events: [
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
    rank: 16,
    playerId: null,
    playerName: "Day'Ron Sharpe",
    fromTeamAbbr: "BKN",
    confidence: "single",
    headlineJa:
      "かなりの関心を集めているが、Nets は高い要求額を設定している、という Fischer。",
    events: [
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
    rank: 20,
    playerId: null,
    playerName: "Evan Mobley",
    fromTeamAbbr: "CLE",
    confidence: "single",
    headlineJa:
      "Cavs は複数のオファーを断っていて、Mitchell と Harden も動かす気はない、という ESPN。",
    events: [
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
];
