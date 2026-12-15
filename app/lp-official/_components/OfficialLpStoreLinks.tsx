/**
 * 公式 LP の App Store / Google Play 導線。
 */
import { officialSite } from "@/lib/lp/officialSiteContent";

type Props = {
  className?: string;
};

export default function OfficialLpStoreLinks({ className }: Props) {
  const stores = [
    {
      key: "appStore",
      kicker: "iOS",
      label: officialSite.appStore.label,
      href: officialSite.appStore.href,
      available: officialSite.appStore.status === "available" && Boolean(officialSite.appStore.href),
    },
    {
      key: "playStore",
      kicker: "Android",
      label: officialSite.playStore.label,
      href: officialSite.playStore.href,
      available: officialSite.playStore.status === "available" && Boolean(officialSite.playStore.href),
    },
  ] as const;

  return (
    <div className={["olp-store-links", className].filter(Boolean).join(" ")}>
      {stores.map((store) =>
        store.available && store.href ? (
          <a
            key={store.key}
            href={store.href}
            className="olp-store-btn"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="olp-store-kicker">{store.kicker}</span>
            <span className="olp-store-label">{store.label}</span>
          </a>
        ) : (
          <span key={store.key} className="olp-store-btn" aria-disabled>
            <span className="olp-store-kicker">{store.kicker}</span>
            <span className="olp-store-label">準備中</span>
          </span>
        )
      )}
    </div>
  );
}
