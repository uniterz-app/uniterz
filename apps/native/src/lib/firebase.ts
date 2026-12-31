import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, initializeAuth, inMemoryPersistence } from "firebase/auth";
import { getReactNativePersistence } from "@firebase/auth/dist/rn/index.js";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { connectStorageEmulator, getStorage } from "firebase/storage";
import { resolveFirebaseClientConfig } from "@uniterz/shared";

import { demo } from "./networkTarget";

const firebaseConfig = demo?.firebase ?? resolveFirebaseClientConfig({
  NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
});

export const app = getApps().length > 0 ? getApps()[0]! : initializeApp(firebaseConfig);

if (demo && app.options.projectId !== demo.firebase.projectId) {
  throw new Error("開発用 Firebase の接続先が一致しません");
}

export const auth = (() => {
  try {
    return initializeAuth(app, {
      persistence: demo ? inMemoryPersistence : getReactNativePersistence(AsyncStorage),
    });
  } catch {
    return getAuth(app);
  }
})();
export const db = getFirestore(app);
export const storage = getStorage(app);

if (demo) {
  connectAuthEmulator(auth, `http://${demo.host}:${demo.authPort}`);
  connectFirestoreEmulator(db, demo.host, demo.firestorePort);
  connectStorageEmulator(storage, demo.host, demo.storagePort);
}

// 共有コードの認証待ちと同じインターフェース。
export const authInitialization = auth.authStateReady();
