import { useOfficialLp } from "@/lib/lp/OfficialLpLangContext";

export default function OfficialLpLegal() {
  const { copy } = useOfficialLp();
  const officialLegal = copy.legal;
  return (
    <section id="legal" className="olp-section">
      <div className="olp-wrap">
        <p className="olp-h2-en olp-metric">{officialLegal.heading}</p>
        <h2 className="olp-h2">{officialLegal.headingJa}</h2>
        <p className="olp-lead">{officialLegal.lead}</p>
        <ul className="olp-legal-list">
          {officialLegal.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <nav className="olp-legal-links" aria-label={copy.legalNavAria}>
          {officialLegal.links.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </section>
  );
}
