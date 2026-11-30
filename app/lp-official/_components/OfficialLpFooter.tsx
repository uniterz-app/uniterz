import { useOfficialLp } from "@/lib/lp/OfficialLpLangContext";

export default function OfficialLpFooter() {
  const { copy } = useOfficialLp();
  const officialSite = copy.site;
  const year = new Date().getFullYear();
  const sns = [officialSite.sns.x, officialSite.sns.instagram];
  const legal = copy.legal;

  return (
    <footer className="olp-footer">
      <div className="olp-wrap">
        <nav aria-label={copy.footerAria}>
          {legal.links.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
          <a href="/lp#contact">{copy.contact.headingJa}</a>
        </nav>

        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-[#8b97ad]">
          {sns.map((item) =>
            item.href ? (
              <a key={item.label} href={item.href} className="text-inherit no-underline">
                {item.label}
              </a>
            ) : (
              <span key={item.label}>
                {item.label}: {copy.snsSoon}
              </span>
            )
          )}
        </div>

        <p className="olp-copy">
          © {year} {officialSite.productName} / {officialSite.company.name}
        </p>
      </div>
    </footer>
  );
}
