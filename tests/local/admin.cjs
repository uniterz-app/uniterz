const { project, checkTarget } = require("./config.cjs");

exports.openDemo = function openDemo() {
  checkTarget(process.env);
  const admin = require("firebase-admin/app");
  const { getAuth } = require("firebase-admin/auth");
  const { Firestore } = require("firebase-admin/firestore");
  const app = admin.initializeApp({
    projectId: project,
    credential: { getAccessToken: async () => ({ access_token: "owner", expires_in: 3600 }) },
  }, project);
  const db = new Firestore({
    projectId: project, host: process.env.FIRESTORE_EMULATOR_HOST, ssl: false,
  });
  const auth = getAuth(app);
  return { db, auth, close: async () => {
    await db.terminate();
    await admin.deleteApp(app);
  } };
};
