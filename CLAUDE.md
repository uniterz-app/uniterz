@AGENTS.md

# Claude Code 向け補足

`AGENTS.md` にないことだけを書く。詳しい正は `.cursor/rules/*.mdc`(Cursor と共用。Claude は自動で読まないので、該当する作業の前に開く)。

## 返答

- ユーザーへの説明・途中経過・質問はすべて日本語。

## 構成

- `apps/native/` — Expo 54 / React Native。`lib/` は `@/lib/...`、`packages/` は `@uniterz/shared` などで参照。
- `app/api/*` — Next.js 16 の API。Vercel(`hnd1`)で動く。管理・取り込み系は `app/api/admin/*`。
- `functions/` — Firebase Functions v2(Node 22、`asia-northeast1`)。試合確定(`onGameFinalV2`)、ランキング集計、通知、cron。NBA の cron は Next の `app/api/admin/nba-*` を呼ぶ。
- `lib/` — Native と API の共有ロジック。**Functions からは `@/lib` を import できない。** 必要なものは `functions/src` にコピーがあり、片方を直したらもう片方も合わせる。
  - 先頭が `// synced from lib/...` のファイルは生成物。`lib/` 側を直す(`functions` の build 前に `scripts/sync-*.mjs` が上書きする)。
  - 手で同期しているコピーもある(例: `rankings/eventLocalStreakPoints.ts`)。
- `firestore.rules`・`firestore.indexes.json`・`storage.rules` — Firebase の規則とインデックス。
- `scripts/` — 取り込み・補填・付与などの単発スクリプト(`tsx`)。多くは `.env.local` の Admin 資格情報で **Firestore を直接読み書きする**。ユーザーの指示なしに実行しない。`:dry` や `--dry-run` があれば先にそれを使う。
- UI 文言は 9 言語(ja / en / zh / ko / es / de / fr / ar / pt)。ja と en は必須、ほかは en に落ちる(`lib/i18n/ui.ts`)。

## コマンド(ルートで実行)

| 目的 | コマンド |
|---|---|
| API / Web 開発サーバー | `npm run dev` |
| Native 開発 | `npm run native:start:dev`、`npm run native:ios`、`npm run native:android` |
| 型チェック: Native + `lib` | `npm run native:typecheck` |
| 型チェック: API / Web + `lib` | `npx tsc --noEmit --incremental false` |
| 型チェック: Functions | `cd functions && npx tsc --noEmit` |
| 本番ビルド確認 | `npm run build` |

- 自動テストの仕組みと lint 設定はない。確認は型チェックと実機 / シミュレータで行う。
- 型エラーは以前から残っている(2026-12-26 時点の作業ツリーで Native 45 件、API / Web 15 件、Functions 0 件)。変更前後を比べ、増やさない。
- `lib/` を変えたら Native と API / Web の両方を型チェックする。

## ブランチとデプロイ

- 日常の作業は `develop`。`main` が本番。両者は分岐しているので、`develop` を丸ごと `main` に入れない。
- 本番の API / Web: `main` から `deploy/<内容>` を切り、必要な変更だけ載せて `main` へ PR → マージで Vercel が本番に出す。ほかのブランチの push は Preview になる。
- GitHub Actions は Native の型チェックだけで、デプロイはしない。
- Functions・Firestore の規則とインデックスは Vercel では出ない。Firebase へ別にデプロイする(Functions は `npm --prefix functions run deploy`)。変更が両方にまたがるときは、両方必要だと必ず伝える。
- Native: ユーザーが Mac でストアビルドを作る。**OTA は提案も実行もしない**(明示指示があるときだけ `native-ota-production.mdc` の手順。`eas update` の直接実行は禁止)。
- コミット、push、デプロイ、本番データの書き込みは、ユーザーの指示があるときだけ。

## 作業ツリー

- ほかの作業の未コミット変更があることが多い。自分が触っていない変更を戻さない・stash しない・コミットに混ぜない。
- `.worktrees/` は別作業のチェックアウト。検索から外し、変更しない。
- `.env*` や鍵ファイルの中身は読まない・出さない。
- 一時ファイルは `.tmp/`(gitignore 済み)に置く。

## 破ってはいけないルール

- **CyberSlantedTab(選択タブ)は凍結。** 対象を名指しした指示がない限り、本体・素材・周辺の寸法を変えない → `cyber-slanted-tab-locked.mdc`
- **NBA スタッツは BDL → 取り込み → Firestore → 公開 API。** 公開 API やアプリから BDL を直接呼ばない → `nba-stats-data-pipeline.mdc`
  - 公開 `/api/nba/*` は `getNbaPublicReadDb()` で読む。取り込みで書いたら `revalidateNbaDocCache()` を呼ぶ。
  - Firestore の転送量が費用の大半。`games` は必要な項目だけ読む。アプリから `games` を一覧クエリせず `/api/games/window` を使う。
- **NBA Cup を変えたら、デプロイ後に standings → bracket の取り込みが要る。** 必ず伝える → `nba-cup-deploy-ingest.mdc`
- **スタッツ画面とスクワッドバトルは、ユーザーが指定した段だけ進める。** 先回りしない → `nba-stats-work-order.mdc`、`squad-battle-work-order.mdc`
- **ストア URL を直書きしない。** `lib/share/shareAppUrls.ts` を使う。順位・リザルトカードの共有は PNG だけ → `app-store-share-url.mdc`
- 動画の字幕・テロップはこのリポジトリで作らない。

## 作業別に先に読むもの

| 作業 | 資料 |
|---|---|
| UI・デザイン | `PRODUCT.md` |
| Pro Insight / PRO PICK | `.cursor/rules/pro-insight.mdc`、`docs/pro-insight-design.md` |
| 採点・予想 | `docs/prediction-and-scoring.md` |
| ランキング | `docs/ranking-design.md` |
| Unit(報酬・交換) | `docs/unit-reward-design.md`、`docs/unit-redemption-design.md` |
