# Uniterz ローカルテスト

リポジトリ直下から実行する。通常の Expo、Next.js、Functions は起動しない。
既存の development / preview ビルドは本番に接続するため、この検証に使わない。

- `npm run test:regression` は通信不要。Native の送信先と共有コードの Firebase 参照先を検査する。投稿 API の POST 関数を直接呼び、認証と DB をメモリ上の代替にした状態で検証する。Functions の採点関数とアプリの順位ソートを使用する。実際のトリガー、順位スナップショット生成、ルール、同時投稿は検証対象外。
- `npm run test:firebase` は Java 21 とローカルポートを使う。Firebase CLI がない場合は npx が firebase-tools 15.37.0 を取得する。初回はエミュレーターのダウンロードが必要な場合がある。インストール済みの CLI を指定するには FIREBASE_CLI に実行ファイルの絶対パスを設定する。

後者は .tmp 内に専用設定とローカルのルールをコピーし、demo-uniterz の Auth (19099)、Firestore (18080)、Storage (19199) を 127.0.0.1 で一時起動する。実在のユーザーや秘密鍵は不要。テスト後は自動停止する。起動できない場合も通常の Firebase プロジェクトや本番 API に切り替えないこと。

架空の3人で同じ NBA 試合に予想し、完全一致14点、近似9.6点、敗者予想0点を検証する。Firebase 版ではログイン、予想者数、クライアントからの投稿直接作成と他人の画像領域への書き込み拒否も確認する。採点・順位はメモリ上で比較し、公開や再集計は行わない。

## Native の送信処理

`node --require tsx/cjs --test tests/native-submit*.test.cjs` で iOS と Android の設定を別プロセスで検証する。端末情報・認証・通信・DBはテスト用に差し替え、Native の送信関数と API ハンドラーを実行する。実機の画面、決済、Firebase のルールは対象外。

## シミュレーターでの手動検証

1. ポートを開ける Mac のターミナルで `npm run test:firebase` を実行し、終了後に `npm run demo:serve` を起動する。テストごとにデータは破棄される。通常の Next.js サーバーは不要。
2. 別のターミナルで `npm run native:start:dev` を実行し、今回のソースを iOS シミュレーターまたは Android Studio 標準エミュレーターの開発クライアントで開く。以前配布したプレビューの内蔵コードは使わない。実機の LAN 接続は対象外。
3. player1@example.invalid ～ player3@example.invalid のいずれかと、起動時だけ表示される共通の仮パスワードでメールログインする。実在のアカウントは使用しない。
4. 起動1時間後に開始する架空の NBA 試合に予想を1件投稿する。Mac の http://127.0.0.1:13000/demo/ranking で 110–100 を仮定した点数と並びを確認する。終了時は両ターミナルで Ctrl+C を押す。

アプリの開発時は Auth・Firestore・Storage と API のホストを iOS は 127.0.0.1、Android は 10.0.2.2 に固定する。テスト API は games/window、games/doc、games/docs、posts_v2 の新規投稿・一括投稿・個別取得・編集・削除と参考順位に対応する。デモユーザーは無料会員で、一括投稿の成功は自動テスト内でのみPro状態を設定して検証する。未対応の API は 404 を返す。課金・広告・プッシュ通知・外部ログインは使わない。fetch の制限は OS 全体の通信制限ではなく、画像や外部リンクなどを含む全通信の遮断は保証しない。

## 予想投稿のHTTP負荷テスト

- メモリ版は `UNITERZ_LOAD_MEMORY=1 node --require tsx/cjs --test tests/local/load.test.cjs` で実行する。DBの更新は直列化しており、Firestoreの競合や本番性能は測れない。
- エミュレーター版は `node tests/local/run.cjs --load` で実行する。専用の空の環境で起動し、起動失敗時は停止する。

両方とも認証はテスト専用。127.0.0.1 の一時サーバーから投稿APIを呼ぶ。新規100件と同一ユーザーの再送100件を別々に並行送信し、HTTPステータスと応答時間の95パーセンタイルを表示する。最後に投稿者一覧・投稿・勝敗票・点差票を照合する。
