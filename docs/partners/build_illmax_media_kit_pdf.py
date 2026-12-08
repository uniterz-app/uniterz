#!/usr/bin/env python3
"""
UNITERZ 媒体資料 PDF（全ページ暗い背景）
相手が知りたい3点: 料金体系 / 掲載期間 / 想定インプレッション
"""

from pathlib import Path

from fpdf import FPDF
from fpdf.enums import XPos, YPos
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).with_name("UNITERZ-媒体資料-広告掲載プラン-2026-12.pdf")
LOGO_SRC = ROOT / "public" / "brand" / "uniterz-logo-flat.png"
LOGO_WM = Path("/tmp/uniterz-media-kit-logo-wm.png")
LOGO_FOOTER = Path("/tmp/uniterz-media-kit-logo-footer.png")
FONT_REG = "/System/Library/Fonts/ヒラギノ角ゴシック W3.ttc"
FONT_BOLD = "/System/Library/Fonts/ヒラギノ角ゴシック W6.ttc"

BG = (18, 18, 22)
PANEL = (32, 34, 40)
PANEL_ALT = (40, 42, 50)
TEXT = (236, 238, 242)
MUTED = (150, 156, 166)
RULE = (60, 64, 72)
ACCENT = (0, 180, 200)


def prepare_logos() -> None:
    src = Image.open(LOGO_SRC).convert("RGBA")
    # 背景用: かなり薄い白ロゴ
    alpha = src.split()[3].point(lambda v: int(v * 0.12))
    light = Image.merge(
        "RGBA",
        (
            Image.new("L", src.size, 255),
            Image.new("L", src.size, 255),
            Image.new("L", src.size, 255),
            alpha,
        ),
    )
    light.save(LOGO_WM)
    # フッタ用: やや見える白ロゴ
    alpha_f = src.split()[3].point(lambda v: int(v * 0.55))
    footer = Image.merge(
        "RGBA",
        (
            Image.new("L", src.size, 255),
            Image.new("L", src.size, 255),
            Image.new("L", src.size, 255),
            alpha_f,
        ),
    )
    footer.save(LOGO_FOOTER)


class Kit(FPDF):
    def __init__(self) -> None:
        super().__init__(format="A4", unit="mm")
        self.set_auto_page_break(auto=True, margin=18)
        self.add_font("JP", "", FONT_REG)
        self.add_font("JP", "B", FONT_BOLD)
        self.set_margins(16, 14, 16)

    def header(self) -> None:
        # 毎ページ暗い地＋薄いロゴ
        self.set_fill_color(*BG)
        self.rect(0, 0, 210, 297, "F")
        if LOGO_WM.exists():
            self.image(str(LOGO_WM), x=40, y=200, w=150)

    def footer(self) -> None:
        if LOGO_FOOTER.exists():
            self.image(str(LOGO_FOOTER), x=168, y=282, w=26)
        self.set_y(-11)
        self.set_draw_color(*RULE)
        self.line(16, self.get_y(), 160, self.get_y())
        self.set_y(-9)
        self.set_font("JP", "", 7.5)
        self.set_text_color(*MUTED)
        self.cell(0, 4, f"UNITERZ 媒体資料 ｜ 2026年12月　　{self.page_no()}")

    def ln_cell(self, h: float, text: str) -> None:
        self.cell(0, h, text, new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    def h1(self, text: str) -> None:
        self.set_font("JP", "B", 15)
        self.set_text_color(*TEXT)
        self.ln_cell(8, text)
        self.set_draw_color(*ACCENT)
        self.set_line_width(0.6)
        y = self.get_y()
        self.line(16, y, 48, y)
        self.set_line_width(0.2)
        self.ln(3)

    def h2(self, text: str) -> None:
        self.ln(1)
        self.set_font("JP", "B", 11)
        self.set_text_color(*TEXT)
        self.ln_cell(7, text)

    def p(self, text: str, size: float = 10) -> None:
        self.set_font("JP", "", size)
        self.set_text_color(*TEXT)
        self.multi_cell(0, 5.3, text)
        self.ln(0.8)

    def muted(self, text: str) -> None:
        self.set_font("JP", "", 8.5)
        self.set_text_color(*MUTED)
        self.multi_cell(0, 4.5, text)
        self.ln(1)

    def bullets(self, items: list[str]) -> None:
        self.set_font("JP", "", 10)
        self.set_text_color(*TEXT)
        for item in items:
            self.set_x(18)
            self.multi_cell(176, 5.3, f"・{item}")
        self.ln(0.8)

    def table(self, headers: list[str], rows: list[list[str]], widths: list[float]) -> None:
        self.set_font("JP", "B", 8.5)
        self.set_fill_color(*ACCENT)
        self.set_text_color(*BG)
        for h, w in zip(headers, widths):
            self.cell(w, 8, f" {h}", fill=True)
        self.ln()
        self.set_font("JP", "", 8.5)
        self.set_text_color(*TEXT)
        alt = False
        for row in rows:
            self.set_fill_color(*(PANEL_ALT if alt else PANEL))
            for cell, w in zip(row, widths):
                self.cell(w, 9, f" {cell}", fill=True)
            self.ln()
            alt = not alt
        self.ln(2)

    def metrics(self, items: list[tuple[str, str, str]]) -> None:
        y = self.get_y()
        n = len(items)
        gap = 3
        w = (178 - gap * (n - 1)) / n
        for i, (num, label, note) in enumerate(items):
            x = 16 + i * (w + gap)
            self.set_fill_color(*PANEL)
            self.rect(x, y, w, 34, "F")
            self.set_xy(x + 3, y + 4)
            self.set_font("JP", "B", 16)
            self.set_text_color(*ACCENT)
            self.cell(w - 6, 9, num)
            self.set_xy(x + 3, y + 15)
            self.set_font("JP", "B", 9)
            self.set_text_color(*TEXT)
            self.cell(w - 6, 5, label)
            self.set_xy(x + 3, y + 22)
            self.set_font("JP", "", 7.5)
            self.set_text_color(*MUTED)
            self.cell(w - 6, 5, note)
        self.set_y(y + 38)


def build() -> Path:
    prepare_logos()
    pdf = Kit()

    # 1 表紙
    pdf.add_page()
    # header が既に背景＋ロゴを描いているので、アクセント線と文言だけ
    pdf.set_fill_color(*ACCENT)
    pdf.rect(0, 68, 210, 2, "F")
    pdf.set_xy(20, 36)
    pdf.set_font("JP", "", 10)
    pdf.set_text_color(160, 200, 210)
    pdf.ln_cell(6, "MEDIA GUIDE ｜ 広告媒体資料")
    pdf.set_x(20)
    pdf.set_font("JP", "B", 28)
    pdf.set_text_color(255, 255, 255)
    pdf.multi_cell(170, 12, "UNITERZ")
    pdf.set_x(20)
    pdf.set_font("JP", "B", 14)
    pdf.set_text_color(220, 224, 230)
    pdf.multi_cell(170, 8, "料金・掲載期間・想定インプレッション")
    pdf.set_xy(20, 110)
    pdf.set_font("JP", "", 11)
    pdf.set_text_color(180, 186, 194)
    pdf.multi_cell(170, 6, "NBA予想アプリ\n株式会社Uniterz ／ 2026年12月版")
    pdf.set_xy(20, 248)
    pdf.set_font("JP", "", 8)
    pdf.set_text_color(140, 148, 156)
    pdf.multi_cell(
        170,
        4.5,
        "※NBA・関連団体の公式・公認・提携アプリではありません。\n"
        "※想定impは目安です。数値の保証はいたしません（期間保証）。",
    )

    # 2 規模の根拠
    pdf.add_page()
    pdf.h1("規模の根拠（Google Analytics）")
    pdf.muted("プロパティ: UNITERZ App")
    pdf.metrics(
        [
            ("約1,100", "DAU（目安）", "例: 2026/12/7"),
            ("約2,300", "AU（11/15〜）", "約2週間の累計"),
            ("約36万", "画面表示（11/15〜）", "同期間"),
        ]
    )
    pdf.p(
        "Google Analytics 上、2026年11月15日前後から利用が本格化しています。"
        "そのため「11月のMAU」はまる1ヶ月分ではなく、"
        "11月15日以降（約2週間）のアクティブユーザー約2,300／画面表示約36万として記載しています。"
        "想定impは、直近の1日あたり利用（DAU約1,100・表示約2.4万）をベースに月換算した目安です。"
    )
    pdf.h2("よく見られている画面（直近7日・表示回数）")
    pdf.table(
        ["画面", "表示回数", "掲載との関係"],
        [
            ["予想（Predict）", "約19,000", "試合前の主接触"],
            ["試合一覧（Games）", "約15,000", "バナー掲載の主候補"],
            ["リザルト（Results）", "約4,600", "バナー掲載の候補"],
            ["順位 PICK UP", "約3,900", "継続利用"],
        ],
        [50, 40, 88],
    )

    # 3 料金・期間・想定imp
    pdf.add_page()
    pdf.h1("料金体系・掲載期間・想定インプレッション")
    pdf.p(
        "掲載は固定パッケージ制です。"
        "料金と期間を定め、想定インプレッションは直近のアプリ利用実績から算出した目安です。"
        "想定impの達成は保証しません（期間保証）。"
    )

    pdf.h2("メニュー一覧")
    pdf.table(
        ["メニュー", "掲載期間", "想定imp（目安）", "料金"],
        [
            ["スターター", "1ヶ月", "約4万〜8万", "要お見積"],
            ["スタンダード", "1ヶ月", "約8万〜15万", "要お見積"],
            ["スタンダード", "3ヶ月", "約24万〜45万", "要お見積"],
            ["シーズン", "シーズン※", "期間により算出", "要お見積"],
        ],
        [36, 28, 58, 56],
    )
    pdf.muted(
        "※シーズンの期間は協議のうえ確定（例: レギュラーシーズン相当）。"
        "料金は現時点で未定のため、ご希望メニュー・期間をお伺いしたうえでお見積します（税別）。"
    )

    pdf.h2("各メニューの内容")
    pdf.table(
        ["メニュー", "掲載内容"],
        [
            ["スターター", "固定バナー1枠（試合一覧 or リザルト付近）＋計測URL"],
            ["スタンダード", "バナー＋試合周辺スポンサー枠＋お知らせ/キャンペーン1本"],
            ["シーズン", "スタンダード相当の継続＋クーポン導線＋簡易レポート"],
        ],
        [36, 142],
    )

    pdf.h2("想定インプレッションの考え方")
    pdf.bullets(
        [
            "直近の1日あたり: アクティブユーザー約1,100／画面表示約2.4万（例: 2026/12/7）",
            "バナー想定面（試合一覧・リザルト等）の接触から、月間の表示回数を概算",
            "スタンダードは接触面が増えるため、スターターより想定impを高く設定",
            "試合日程・シーズン進行で変動します。保証値ではありません",
        ]
    )

    pdf.ln(4)
    pdf.h2("お問い合わせ")
    pdf.p("株式会社Uniterz ／ Mail: team@uniterz.app ／ https://www.uniterz.app")
    pdf.muted(
        "想定imp・効果は保証しません（期間保証）。"
        "UNITERZ は NBA 等の公式・公認・提携アプリではありません。"
    )

    # 4 掲載イメージ（IRMAX 参考4種）
    irmax = Path(__file__).with_name("placement-shots") / "irmax-ref"
    irmax_files = [
        (
            "01_IRMAX_04_スリム.jpg",
            "掲載イメージ｜スリムバナー",
            "試合ページ／ランキングのリストあいだに挿入する細帯バナー。",
        ),
        (
            "01_IRMAX_02_インフィード.jpg",
            "掲載イメージ｜インフィード",
            "試合ページ／ランキングのフィード内に差し込む標準バナー。",
        ),
        (
            "01_IRMAX_01_大バナー.jpg",
            "掲載イメージ｜大バナー",
            "試合ページなどで視認性を高める大きめバナー。",
        ),
        (
            "01_IRMAX_03_モーダル.jpg",
            "掲載イメージ｜モーダル",
            "予想確定後などに中央表示するフル面イメージ。",
        ),
    ]
    for fname, title, note in irmax_files:
        path = irmax / fname
        if not path.exists():
            continue
        pdf.add_page()
        pdf.h1(title)
        pdf.muted(note)
        max_h = 232
        max_w = 100
        pdf.image(str(path), x=(210 - max_w) / 2, y=pdf.get_y() + 2, h=max_h)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    pdf.output(str(OUT))
    return OUT


if __name__ == "__main__":
    print(build())
