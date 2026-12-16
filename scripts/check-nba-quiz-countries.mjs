const API = process.env.UNITERZ_API_BASE_URL?.trim() || "https://www.uniterz.app";
const suspects = [
  // 姓の完全一致寄り（部分一致の誤爆を避ける）
  ["Deandre Ayton", "Bahamas"],
  ["Buddy Hield", "Bahamas"],
  ["Joel Embiid", "Cameroon"],
  ["Nikola Jokic", "Serbia"],
  ["Luka Doncic", "Slovenia"],
  ["Victor Wembanyama", "France"],
  ["Alperen Sengun", ["Turkey", "Türkiye"]],
  ["Franz Wagner", "Germany"],
  ["Pascal Siakam", "Cameroon"],
  ["Shai Gilgeous-Alexander", "Canada"],
  ["Jamal Murray", "Canada"],
  ["Scottie Barnes", "USA"], // フロリダ出身。Raptors ≠ カナダ国籍
  ["Kristaps Porzingis", "Latvia"],
  ["Domantas Sabonis", "Lithuania"],
  ["Jusuf Nurkic", ["Bosnia", "Bosnia and Herzegovina"]],
  ["VJ Edgecombe", "Bahamas"], // 生データは USA 誤り → クイズ側で上書き
  ["Giannis Antetokounmpo", "Greece"],
  ["Rudy Gobert", "France"],
];

const j = await (await fetch(`${API}/api/nba/team-rosters?season=2026-27`)).json();
const rows = [];
for (const [tid, block] of Object.entries(j.bundle?.teams || {})) {
  for (const p of block.players || []) {
    rows.push({
      id: String(p.id),
      name: `${p.firstName || ""} ${p.lastName || ""}`.trim(),
      country: p.country || null,
      team: tid,
    });
  }
}

let miss = 0;
for (const [needle, expect] of suspects) {
  const expects = Array.isArray(expect) ? expect : [expect];
  const hits = rows.filter((r) => {
    const n = r.name.toLowerCase();
    const needleL = String(needle).toLowerCase();
    return n === needleL;
  });
  // Edgecombe は API 生データが USA なので、クイズ override 対象として別表示
  if (needle === "VJ Edgecombe") {
    for (const h of hits) {
      if (h.country !== "Bahamas") {
        console.log(
          `NOTE ${h.name} id=${h.id} rawAPI=${h.country} (quiz override → Bahamas)`
        );
      } else {
        console.log(`ok   ${h.name} = ${h.country}`);
      }
    }
    continue;
  }
  for (const h of hits) {
    const ok = expects.some((e) =>
      String(h.country || "")
        .toLowerCase()
        .includes(String(e).toLowerCase())
    );
    if (!ok) {
      miss += 1;
      console.log(`MISS ${h.name} id=${h.id} got=${h.country} expect~${expects.join("|")}`);
    } else {
      console.log(`ok   ${h.name} = ${h.country}`);
    }
  }
}
console.log(`\nmisses=${miss}`);
if (miss > 0) process.exitCode = 1;
