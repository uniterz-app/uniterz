const test = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const { listUserGroups } = require("../lib/communities/listUserGroups");
const { fetchGroupMemberPreviews } = require("../lib/communities/memberPreviews");
const { loadBadgeParticipantCounts } = require("../lib/badges/server/loadBadgeParticipantCounts");

function snapshot(id, value) {
  return { id, exists: value != null, data: () => value };
}

test("コミュニティ：所有グループは再取得せず、ミラー欠損とアーカイブを扱う", async () => {
  const memberPreviews = [{ uid: "me", role: "owner" }];
  const owned = ["a", "b", "c"].map(id =>
    snapshot(id, { ownerUid: "me", name: id, memberPreviews, archivedAt: id === "c" ? 1 : null }));
  const db = {
    collection(name) {
      if (name === "users/me/groups") return { get: async () => ({
        docs: [snapshot("a", { role: "owner" }), snapshot("d", { groupName: "D" })],
      }) };
      assert.equal(name, "groups");
      return { where: () => ({ get: async () => ({ docs: owned }) }) };
    },
    doc: path => path,
    async getAll(...refs) {
      assert.deepEqual(refs, ["groups/d"]);
      return [snapshot("d", { memberPreviews })];
    },
  };
  const rows = await listUserGroups(db, "me");
  assert.deepEqual(rows.map(r => [r.name, r.role]), [["a","owner"], ["b","owner"], ["D","member"]]);
});

test("顔写真：必要な項目だけを取得し、オーナー優先・参加順を維持", async () => {
  const docs = ["a", "b", "me"].map((id, i) =>
    snapshot(id, { joinedAt: Timestamp.fromMillis(10 - i) }));
  const db = {
    collection: () => ({ select(...keys) {
      assert.deepEqual(keys, ["role", "joinedAt"]);
      return { get: async () => ({ docs }) };
    } }),
    doc: path => path,
    async getAll(...refs) {
      assert.deepEqual(refs, ["cumulative_stats/me", "cumulative_stats/b", { fieldMask: ["photoURL"] }]);
      return [snapshot("me", { photoURL: "img" }), snapshot("b")];
    },
  };
  assert.deepEqual(await fetchGroupMemberPreviews(db, "g", "me", 2), [
    { uid: "me", role: "owner", photoURL: "img" },
    { uid: "b", role: "member", photoURL: null },
  ]);
});

test("バッジ：過去分が有効なら現行分を読まず、欠損時だけ現行分を参照", async () => {
  const id = "po_2026_all_total_points_rank1";
  for (const archived of [true, false]) {
    const reads = [];
    const collection = path => ({ doc: key => ({
      path: path + "/" + key, collection: sub => collection(path + "/" + key + "/" + sub),
    }) });
    const db = {
      collection,
      async getAll(...refs) {
        return refs.map(ref => {
          reads.push(ref.path);
          return snapshot(ref.path, ref.path.includes("_archive/")
            ? archived ? { participantCount: 22 } : { count: 0 }
            : { ranks: { a: 1, b: 2 } });
        });
      },
    };
    const counts = await loadBadgeParticipantCounts(db, [id, id, "pickup_" + id]);
    assert.equal(counts.get(id), archived ? 22 : 2);
    assert.equal(counts.get("pickup_" + id), counts.get(id));
    assert.equal(reads.length, archived ? 1 : 2);
  }
});

function stub(path, exports) {
  const id = require.resolve(path);
  assert.ok(!require.cache[id]);
  require.cache[id] = { id, filename: id, loaded: true, exports };
}
test("作成：顔写真を初回バッチに含め、メンバー再読込と追加更新を省く", async () => {
  const writes = [];
  let commits = 0;
  const db = {
    doc: path => path,
    collection(name) {
      assert.equal(name, "groups");
      return {
        where() { return this; }, limit() { return this; },
        get: async () => ({ empty: true }),
        doc: () => ({ id: "new", collection: () => ({ doc: uid => uid }) }),
      };
    },
    async getAll(...args) {
      assert.deepEqual(args, ["cumulative_stats/owner", { fieldMask: ["photoURL"] }]);
      return [snapshot("owner", { photoURL: "owner.png" })];
    },
    batch: () => ({
      set(ref, data) { writes.push(data); },
      async commit() { commits++; },
    }),
  };
  stub("../lib/firebaseAdmin", { adminDb: db });
  stub("../lib/communities/serverAuth", { requireUidFromRequest: async () => "owner" });
  stub("../lib/communities/limits", {
    getEffectivePlan: async () => "free", countActiveOwnedGroups: async () => 0,
    maxOwnedGroupsForPlan: () => 2, pruneStaleGroupMirrors: async () => 0,
  });
  stub("../lib/communities/inviteCode", { generateInviteCode: () => "test", hashInviteCode: () => "hash" });
  const { POST } = require("../app/api/communities/create/route");
  const res = await POST(new Request("https://offline.invalid", {
    method: "POST", body: JSON.stringify({ name: "demo" }),
  }));
  assert.equal(res.status, 200);
  assert.equal(commits, 1);
  assert.equal(writes.length, 3);
  assert.deepEqual(writes[0].memberPreviews, [{ uid: "owner", role: "owner", photoURL: "owner.png" }]);
});
