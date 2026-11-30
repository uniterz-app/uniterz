"use client";

import { useEffect, useState } from "react";
import { useOfficialLp } from "@/lib/lp/OfficialLpLangContext";

const MOBILE_MAX = 767;

type OfficialLpLoginCtaProps = {
  className?: string;
  onClick?: () => void;
};

function loginHref(width: number, mobile: string, web: string) {
  return width <= MOBILE_MAX ? mobile : web;
}

/** `/mobile/login` と `/web/login` を幅 768px で切り替える */
export default function OfficialLpLoginCta({
  className = "",
  onClick,
}: OfficialLpLoginCtaProps) {
  const officialHero = useOfficialLp().copy.hero;
  const [href, setHref] = useState<string>(officialHero.ctaHrefWeb);

  useEffect(() => {
    const sync = () =>
      setHref(
        loginHref(
          window.innerWidth,
          officialHero.ctaHrefMobile,
          officialHero.ctaHrefWeb
        )
      );
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [officialHero.ctaHrefMobile, officialHero.ctaHrefWeb]);

  return (
    <a
      href={href}
      className={["olp-btn", "olp-btn-solid", className].filter(Boolean).join(" ")}
      onClick={onClick}
    >
      {officialHero.ctaLabel}
    </a>
  );
}
