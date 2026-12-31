# Uniterz StoreKit 検証

Xcode で UniterzCheck.xcodeproj を開く。検証専用の SwiftUI アプリで、React Native の購入画面、API、Firebase、会員権限には接続しない。Debug ビルド専用。

## 01 Local StoreKit

iPhone シミュレーターを選んで Run。Uniterz.storekit の商品IDと参考価格を使用。Appleアカウントは不要。画面の「Xcode ローカル」と決済画面の「Xcode」「For testing purposes only」を確認する。履歴は Xcode の Manage StoreKit Transactions で確認できる。

2026-12-27 に iPhone 18 Pro シミュレーターで3件取得、未購入時の復元0件、月額の模擬購入、同期後1件、再起動後の取得済み表示を確認。シーズンパスの購入画面では確定前にアプリを停止した。キャンセル通知の検証は未完了。

## 02 iPhone Sandbox

実機専用。ローカルの商品設定を使わず、開発署名と App Store Connect の商品を使用する。実機向けのコンパイルのみ確認済み。

- 本番と同じアプリ識別子 com.uniterz.app を使用する。普段の Uniterz を上書きする可能性があるため、既存アプリのないテスト端末を使う。
- Xcode で署名チームと実行先を確認し、デベロッパモードを有効にしたテスト端末で実行する。Sandbox のサインインには作成済みのテスターを使用する。パスワードをソースやログに記録しない。
- 「Apple Sandbox」と商品情報を確認する。検証環境が一致しないときは購入を有効にしない。テスト環境を確認できない場合は決済を中止する。
- 復元は AppStore.sync の後に現在の取引を再取得する。シーズンパスは非消耗型として購入履歴を表示し、Uniterz 側のシーズン期限やPro付与は検証しない。
