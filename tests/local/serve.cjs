const http = require("node:http");
const { randomUUID } = require("node:crypto");
const { openDemo } = require("./admin.cjs");
const { seedGame, demoHandler } = require("./service.cjs");

async function start() {
  const { db, auth, close } = openDemo();
  const handle = demoHandler(db, auth);
  const password = randomUUID();
  const address = "http://127.0.0.1:13000";
  try {
    await seedGame(db);
    for (const n of [1, 2, 3]) {
      const uid = "demo" + n;
      const displayName = "Demo " + n;
      await auth.createUser({ uid, displayName, email: "player" + n + "@example.invalid", password, emailVerified: true });
      await db.doc("users/" + uid).set({
        displayName, handle: uid, language: "ja", countryCode: "JP",
        preferredLeague: "nba", onboardingCompletedAt: new Date(), counts: { posts: 0 },
      });
    }
    const server = http.createServer(async (req, res) => {
      try {
        if (!["127.0.0.1:13000", "10.0.2.2:13000"].includes(req.headers.host) ||
            req.headers.origin || !/^\/(api|demo)\//.test(req.url)) {
          res.writeHead(403).end();
          return;
        }
        let body = "";
        req.setEncoding("utf8");
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 32768) return res.writeHead(413).end();
        }
        const result = await handle(new Request(address + req.url, {
          method: req.method, headers: req.headers, body: body || undefined,
        }));
        res.writeHead(result.status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        res.end(await result.text());
      } catch {
        res.writeHead(500).end();
      }
    });
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(13000, "127.0.0.1", resolve);
    });
    console.log("Demo only: player1@example.invalid ～ player3@example.invalid");
    console.log("今回だけのデモ用パスワード:", password);
    console.log("110–100 の場合の参考順位:", address + "/demo/ranking");
    await new Promise(resolve => {
      for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => server.close(resolve));
    });
  } finally {
    await close();
  }
}

start().catch(error => { console.error(error.message); process.exitCode = 1; });
