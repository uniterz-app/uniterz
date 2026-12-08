import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "../lib/firebase";
import type { AuthStatus } from "@uniterz/shared";

type FirebaseUserContextValue = {
  fUser: User | null;
  status: AuthStatus;
};

const FirebaseUserContext = createContext<FirebaseUserContextValue | null>(null);

/** Google API 不通などで onAuthStateChanged が来ないとき、起動を止めない上限 */
const AUTH_READY_TIMEOUT_MS = 5000;

export function FirebaseUserProvider({ children }: { children: ReactNode }) {
  const [fUser, setFUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  useEffect(() => {
    let settled = false;
    const unsub = onAuthStateChanged(auth, (user) => {
      settled = true;
      setFUser(user);
      setStatus(user ? "ready" : "guest");
    });
    const timeoutId = setTimeout(() => {
      if (settled) return;
      // オフライン・googleapis 遮断時もゲストとして先に UI を出す
      setFUser(null);
      setStatus("guest");
    }, AUTH_READY_TIMEOUT_MS);
    return () => {
      clearTimeout(timeoutId);
      unsub();
    };
  }, []);

  const value = useMemo(() => ({ fUser, status }), [fUser, status]);
  return (
    <FirebaseUserContext.Provider value={value}>
      {children}
    </FirebaseUserContext.Provider>
  );
}

export function useFirebaseUser() {
  const ctx = useContext(FirebaseUserContext);
  if (!ctx) {
    throw new Error("useFirebaseUser は FirebaseUserProvider 内で使用してください。");
  }
  return ctx;
}
