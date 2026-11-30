"use client";

import { FormEvent, useState } from "react";
import { useOfficialLp } from "@/lib/lp/OfficialLpLangContext";

export default function OfficialLpContact() {
  const { lang, copy } = useOfficialLp();
  const officialContact = copy.contact;
  const officialSite = copy.site;
  const [sentHint, setSentHint] = useState(false);
  const formCopy =
    lang === "en"
      ? {
          name: "Name",
          email: "Email",
          message: "Message",
          send: "Send email",
          subject: "Uniterz inquiry",
          bodyName: "Name",
          bodyEmail: "Email",
          hint: "Your mail app will open. If it does not, write directly to",
        }
      : {
          name: "お名前",
          email: "メールアドレス",
          message: "内容",
          send: "メールで送る",
          subject: "Uniterz お問い合わせ",
          bodyName: "名前",
          bodyEmail: "メール",
          hint: "メールアプリが開きます。開かない場合は",
        };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "");
    const email = String(data.get("email") ?? "");
    const message = String(data.get("message") ?? "");
    const subject = encodeURIComponent(formCopy.subject);
    const body = encodeURIComponent(
      `${formCopy.bodyName}: ${name}\n${formCopy.bodyEmail}: ${email}\n\n${message}`
    );
    window.location.href = `mailto:${officialSite.infoEmail}?subject=${subject}&body=${body}`;
    setSentHint(true);
  };

  return (
    <section id="contact" className="olp-section">
      <div className="olp-wrap olp-contact-grid">
        <div>
          <p className="olp-h2-en olp-metric">{officialContact.heading}</p>
          <h2 className="olp-h2">{officialContact.headingJa}</h2>
          <p className="olp-lead">{officialContact.lead}</p>
          <a href={`mailto:${officialSite.infoEmail}`} className="olp-mail">
            {officialSite.infoEmail}
          </a>
        </div>

        <form className="olp-form" onSubmit={onSubmit}>
          <label>
            {formCopy.name}
            <input required name="name" autoComplete="name" />
          </label>
          <label>
            {formCopy.email}
            <input required type="email" name="email" autoComplete="email" />
          </label>
          <label>
            {formCopy.message}
            <textarea required name="message" rows={5} />
          </label>
          <button type="submit" className="olp-btn olp-btn-solid w-fit">
            {formCopy.send}
          </button>
          {sentHint ? (
            <p className="m-0 text-[13px] text-[#8b97ad]">
              {formCopy.hint} {officialSite.infoEmail}
              {lang === "en" ? "." : " へ直接ご連絡ください。"}
            </p>
          ) : null}
        </form>
      </div>
    </section>
  );
}
