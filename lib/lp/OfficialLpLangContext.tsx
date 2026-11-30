"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { officialLpCopy, type OfficialLpCopy } from "@/lib/lp/officialLpCopy";
import {
  OFFICIAL_LP_LANG_COOKIE,
  parseOfficialLpLang,
  type OfficialLpLang,
} from "@/lib/lp/officialLpLang";

type Ctx = {
  lang: OfficialLpLang;
  copy: OfficialLpCopy;
  setLang: (next: OfficialLpLang) => void;
};

const OfficialLpLangContext = createContext<Ctx | null>(null);

function persistLang(next: OfficialLpLang) {
  document.cookie = `${OFFICIAL_LP_LANG_COOKIE}=${next};path=/;max-age=31536000;samesite=lax`;
  const url = new URL(window.location.href);
  url.searchParams.set("lang", next);
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  document.documentElement.lang = next === "en" ? "en" : "ja";
}

export function OfficialLpLangProvider({
  initialLang,
  children,
}: {
  initialLang: OfficialLpLang;
  children: ReactNode;
}) {
  const [lang, setLangState] = useState<OfficialLpLang>(initialLang);
  useEffect(() => {
    const fromQuery = parseOfficialLpLang(
      new URLSearchParams(window.location.search).get("lang")
    );
    if (fromQuery) setLangState(fromQuery);
  }, []);
  const setLang = useCallback((next: OfficialLpLang) => {
    setLangState(next);
    persistLang(next);
  }, []);
  const copy = useMemo(() => officialLpCopy(lang), [lang]);
  const value = useMemo(() => ({ lang, copy, setLang }), [copy, lang, setLang]);
  return (
    <OfficialLpLangContext.Provider value={value}>
      {children}
    </OfficialLpLangContext.Provider>
  );
}

export function useOfficialLp(): Ctx {
  const ctx = useContext(OfficialLpLangContext);
  if (!ctx) {
    throw new Error("useOfficialLp must be used inside OfficialLpLangProvider");
  }
  return ctx;
}
