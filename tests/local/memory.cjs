const assert = require("node:assert/strict");

// 投稿用の最小実装。権限と実際のロック競合は Emulator で検証する。
const { FieldValue } = require("firebase-admin/firestore");
function memoryDb() {
  const data = new Map();
  let tail = Promise.resolve();
  const doc = path => ({
    get: async () => ({ exists: data.has(path), data: () => data.get(path) }),
    set(value, options) {
      const old = data.get(path) ?? {};
      const row = options?.merge ? { ...old, ...value } : { ...value };
      for (const [key, v] of Object.entries(value)) {
        if (v instanceof FieldValue.increment(1).constructor) row[key] = (old[key] ?? 0) + v.operand;
        if (v instanceof FieldValue.arrayRemove(1).constructor)
          row[key] = (old[key] ?? []).filter(id => !v.elements.includes(id));
        if (v instanceof FieldValue.arrayUnion(1).constructor)
          row[key] = [...new Set([...(old[key] ?? []), ...v.elements])];
      }
      data.set(path, row);
    },
    delete() { data.delete(path); },
    update(value) {
      assert.ok(data.has(path));
      data.set(path, { ...data.get(path), ...value });
    },
    create(value) {
      if (data.has(path)) throw Object.assign(new Error("duplicate"), { code: 6 });
      data.set(path, value);
    },
  });
  return {
    doc,
    getAll: (...refs) => Promise.all(refs.map(ref => ref.get())),
    collection(name) {
      const filters = [];
      return {
        doc: id => doc(name + "/" + id),
        where(key, op, value) { assert.equal(op, "=="); filters.push([key, value]); return this; },
        limit(n) { assert.equal(n, 1); return this; },
        async get() {
          const hits = [...data].filter(([path, row]) => path.startsWith(name + "/") &&
            filters.every(([key, value]) => row[key] === value));
          return { empty: !hits.length, docs: hits.map(([path]) => ({ id: path.split("/")[1], data: () => data.get(path) })) };
        },
      };
    },
    runTransaction(fn) {
      const next = tail.then(async () => {
        const writes = [];
        const result = await fn({
          get: ref => ref.get(),
          delete: ref => writes.push(() => ref.delete()),
          update: (ref, value) => writes.push(() => ref.update(value)),
          create: (ref, value) => writes.push(() => ref.create(value)),
          set: (ref, ...args) => writes.push(() => ref.set(...args)),
        });
        const before = new Map(data);
        try {
          for (const write of writes) write();
        } catch (error) {
          data.clear();
          for (const [key, value] of before) data.set(key, value);
          throw error;
        }
        return result;
      });
      tail = next.then(() => {}, () => {});
      return next;
    },
  };
}

module.exports = { memoryDb };
