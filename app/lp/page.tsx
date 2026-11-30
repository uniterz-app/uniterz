import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { COMPANY_FOUNDED_ISO } from "@/lib/legal/companyInfo";
import { officialSite } from "@/lib/lp/officialSiteContent";
import OfficialLpPage from "@/app/lp-official/_components/OfficialLpPage";
import "@/app/lp-official/official-lp.css";
import { officialLpCopy } from "@/lib/lp/officialLpCopy";
import {
  OFFICIAL_LP_LANG_COOKIE,
  resolveOfficialLpLang,
  type OfficialLpLang,
} from "@/lib/lp/officialLpLang";

export const dynamic = "force-dynamic";

const EN_DESCRIPTION =
  "Uniterz is a free sports prediction app for NBA games. Rank on accuracy. This is not a betting service. You cannot wager cash, or buy or cash out Units.";

type LpSearch = { lang?: string };

async function lpLang(searchParams?: Promise<LpSearch>): Promise<OfficialLpLang> {
  const sp = (await searchParams) ?? {};
  const cookieStore = await cookies();
  const headerStore = await headers();
  const query =
    (typeof sp.lang === "string" ? sp.lang : undefined) ??
    headerStore.get("x-uniterz-lp-lang");
  return resolveOfficialLpLang({
    query,
    cookie: cookieStore.get(OFFICIAL_LP_LANG_COOKIE)?.value,
    acceptLanguage: headerStore.get("accept-language"),
  });
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams?: Promise<LpSearch>;
}): Promise<Metadata> {
  const lang = await lpLang(searchParams);
  const copy = officialLpCopy(lang);
  return {
    title: "Uniterz — Sports Prediction App",
    description: lang === "en" ? EN_DESCRIPTION : copy.hero.lead,
    alternates: {
      languages: {
        ja: "/lp?lang=ja",
        en: "/lp?lang=en",
      },
    },
    openGraph: {
      locale: lang === "en" ? "en_US" : "ja_JP",
      alternateLocale: lang === "en" ? ["ja_JP"] : ["en_US"],
    },
  };
}

export default async function UniterzLPPage({
  searchParams,
}: {
  searchParams?: Promise<LpSearch>;
}) {
  const lang = await lpLang(searchParams);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: officialSite.company.name,
    url: "https://uniterz.app",
    email: officialSite.infoEmail,
    foundingDate: COMPANY_FOUNDED_ISO,
    taxID: officialSite.company.corporateNumber,
    description:
      lang === "en"
        ? "Operator of Uniterz, a sports prediction app. Not a betting service."
        : "スポーツ予想アプリケーション Uniterz の企画・開発・運営。現金を賭けるサービスではありません。",
    makesOffer: {
      "@type": "Offer",
      itemOffered: {
        "@type": "SoftwareApplication",
        name: officialSite.productName,
        applicationCategory: "SportsApplication",
        operatingSystem: "iOS, Android",
      },
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <OfficialLpPage initialLang={lang} />
    </>
  );
}
