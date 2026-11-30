"use client";

import { useEffect, useState } from "react";
import { useOfficialLp } from "@/lib/lp/OfficialLpLangContext";
import OfficialLpLogo from "./OfficialLpLogo";
import OfficialLpLoginCta from "./OfficialLpLoginCta";

export default function OfficialLpHeader() {
  const { lang, copy, setLang } = useOfficialLp();
  const officialSite = copy.site;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="olp-header">
      <div className="olp-wrap olp-header-inner">
        <a href="#top" className="olp-logo">
          <OfficialLpLogo priority />
        </a>

        <nav className="olp-nav olp-metric" aria-label={copy.navAria}>
          {officialSite.nav.map((item) => (
            <a key={item.id} href={`#${item.id}`}>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="olp-header-actions">
          <div className="olp-lang" role="group" aria-label={copy.langAria}>
            <button
              type="button"
              className={lang === "ja" ? "is-on" : undefined}
              onClick={() => setLang("ja")}
            >
              {copy.langJa}
            </button>
            <button
              type="button"
              className={lang === "en" ? "is-on" : undefined}
              onClick={() => setLang("en")}
            >
              {copy.langEn}
            </button>
          </div>
          <OfficialLpLoginCta className="olp-header-login" />
          <button
            type="button"
            className="olp-btn olp-btn-ghost olp-menu-btn lg:hidden"
            aria-expanded={open}
            aria-controls="olp-mobile-nav"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? copy.menuClose : copy.menuOpen}
          </button>
        </div>
      </div>

      {open ? (
        <div id="olp-mobile-nav" className="olp-mobile-nav lg:hidden">
          <nav className="olp-wrap flex flex-col py-2" aria-label={copy.mobileNavAria}>
            {officialSite.nav.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
