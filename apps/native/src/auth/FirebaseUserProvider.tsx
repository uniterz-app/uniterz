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
import { clearGoogleSession } from "./googleAccountNative";
import type { AuthStatus } from "@uniterz/shared";

type FirebaseUserContextValue = {
  fUser: User | null;
  status: AuthStatus;
};

const FirebaseUserContext = createContext<FirebaseUserContextValue | null>(null);

export function FirebaseUserProvider({ children }: { children: ReactNode }) {
  const [fUser, setFUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  useEffect(() => {
    let previous = auth.currentUser;
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user && previous?.providerData.some(p => p.providerId === "google.com")) {
        void clearGoogleSession();
      }
      previous = user;
      setFUser(user);
      setStatus(user ? "ready" : "guest");
    });
    return () => unsub();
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
