# 予想投稿APIの障害通知

## 有効化と停止

1. 運営専用のSlackチャンネルに紐づけたIncoming Webhookを用意する。
2. VercelのProductionにサーバー専用の秘密変数 `PREDICTION_SLACK_WEBHOOK_URL` を登録し、再デプロイする。URLはコード、共有ログ、公開環境変数に入れない。
3. 停止時は変数を削除して再デプロイする。漏えい時はSlack側でもWebhookを失効させる。

`VERCEL_ENV=production` かつ上記変数がある場合のみ送信する。Preview・未設定時も既存の障害ログは残る。接続先はHTTPSの hooks.slack.com/services/ 以下の標準Webhookに限定する。

## 調査手順

- 通知のUTC時刻と操作・処理を使い、サーバーログの `prediction_failure` を検索する。通知数と失敗件数は一致しない。
- 操作は create（単発）、batch（一括）、read（取得）、edit（編集）、delete（削除）。一括の一部失敗はHTTP 200でも記録される。
- auth は認証基盤、kickoff は開始時刻の判定、write は投稿保存、request はその他のリクエスト障害を確認する。
- 投稿と票数は同時に確定する。作成時の集計失敗は write、編集時の予期しないエラーは request に記録する。
- league_flags、referral_day、referral_settle は確定後の処理の障害。投稿自体は成功している場合があるので、再投稿前に保存状況を確認する。
- 通知が届かない場合は環境変数の設定有無と `prediction_alert_failed` を確認する。configuration はURL形式、schedule は応答後処理の登録、transport はタイムアウト等、http は通知先のHTTPステータスを調べる。

## 制限と検証

同じ操作・処理の通知はプロセスごとに5分間抑制する。複数インスタンスや再起動時には重複し得る。通知は応答後に実行し、通信は3秒で打ち切る。失敗後は30秒間、Retry-Afterの秒数指定があれば最長5分間抑制し、次の障害時に改めて送信する。失敗した通知の自動再配信は行わない。API自体が起動できない場合は検知できない。

ローカル検証は `node --require tsx/cjs --test tests/prediction-alert.test.cjs` を実行する。通信を模擬するため、実際のSlack配信は検証対象外。
