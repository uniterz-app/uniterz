"use client";

import Link from "next/link";
import AdminGuard from "./_components/AdminGuard";

const Card = ({
  href,
  title,
  desc,
}: { href: string; title: string; desc: string }) => (
  <Link
    href={href}
    className="group block rounded-2xl border border-white/10 bg-white/[0.03] p-5
               hover:bg-white/[0.06] transition
               shadow-[0_0_24px_rgba(0,229,255,0.08)] hover:shadow-[0_0_32px_rgba(0,229,255,0.14)]"
  >
    <div className="text-lg font-semibold">{title}</div>
    <div className="text-sm text-white/60 mt-1">{desc}</div>
    <div className="mt-3 text-xs text-cyan-300 opacity-0 group-hover:opacity-100 transition">
      開く →
    </div>
  </Link>
);

export default function AdminHomePage() {
  return (
    <AdminGuard>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card
          href="/admin/contacts?kind=feature"
          title="機能リクエスト"
          desc="ユーザーからの要望・改善案"
        />
        <Card
          href="/admin/contacts?kind=inbox"
          title="問い合わせ"
          desc="不具合・通報・その他のお問い合わせ"
        />
        <Card
          href="/admin/redemptions"
          title="商品交換申請"
          desc="審査・購入・追跡番号の更新"
        />
        <Card
          href="/admin/referral-partners"
          title="パートナー招待コード"
          desc="YouTuber 用コードの発行・コード別の登録数"
        />
        <Card
          href="/admin/group-battles"
          title="Squad Battle 開催"
          desc="募集・対戦期間を決めて大会作成・フェーズ進行"
        />
        <Card
          href="/admin/nba-fines"
          title="NBA 罰金"
          desc="選手の罰金を手入力（リーグ表・詳細の FINES に反映）"
        />
        <Card
          href="/admin/nba-trade-buzz"
          title="トレード Buzz"
          desc="噂と確定トレード。保存するとアプリにすぐ出る（再ビルド不要）"
        />
        <Card
          href="/admin/nba-trade-machine-ledger"
          title="トレードマシン台帳"
          desc="TPE・今季の送受現金・ハードキャップ。マシンの判定に反映"
        />
        <Card
          href="/admin/challenge-metrics"
          title="12月チャレンジ"
          desc="参加人数・上位・AdMob完了・UNIT・現物原価。お知らせ掲載と YouTube / X 文面"
        />
        <Card
          href="/admin/operation-logs"
          title="管理操作ログ"
          desc="商品交換・紹介コード・大会・台帳の変更履歴"
        />
      </div>
    </AdminGuard>
  );
}
