/**
 * 公式 LP 英語。主張は日本語版と同じ範囲（賭けない / Unit は買えない・換金できない）。
 */
import { INFO_EMAIL, SUPPORT_EMAIL } from "@/lib/contact/companyEmails";
import {
  officialFeatures,
  officialHero,
  officialHeroScreens,
  officialPreview,
  officialPro,
  officialSite,
} from "@/lib/lp/officialSiteContent";

export const officialSiteEn = {
  ...officialSite,
  nav: [
    { id: "features", label: "Features" },
    { id: "how", label: "How It Works" },
    { id: "pro", label: "Pro" },
    { id: "faq", label: "FAQ" },
    { id: "contact", label: "Contact" },
  ],
} as const;

export const officialHeroEn = {
  ...officialHero,
  catch: "Compete on prediction skill.",
  lead: "Uniterz is a free sports prediction app for NBA games. Rank on hits, score accuracy, and more. This is not a betting service. You cannot wager cash.",
  ctaLabel: "Log in",
} as const;

export const officialHeroScreensEn = {
  left: { ...officialHeroScreens.left, alt: "Uniterz games list" },
  leftBack: { ...officialHeroScreens.leftBack, alt: "Uniterz prediction screen" },
  right: { ...officialHeroScreens.right, alt: "Uniterz rankings" },
} as const;

export const officialWhatEn = {
  heading: "What is Uniterz",
  headingJa: "Predict. Rank. Repeat.",
  statement: "Predict games and keep your record on the leaderboard.",
  purpose: {
    title: "Purpose",
    lines: [
      "Predict sports results",
      "See accuracy, score margin, and more on the rankings",
      "Exchange Units for items such as jerseys",
    ],
  },
  difference: {
    title: "Not just watching",
    lines: [
      "Watching is not the end",
      "Post a winner and a score, then compete on results",
      "Predictions are free. This is not a place to wager cash",
    ],
  },
} as const;

export const officialHowEn = {
  heading: "How It Works",
  headingJa: "Four steps",
  lead: "Pick a game, post a prediction, climb the rankings, and earn Units when you qualify. Units can be exchanged for items such as NBA jerseys.",
  steps: [
    {
      no: "01",
      icon: "match" as const,
      title: "Pick a game",
      text: "Open a match from the schedule. We start with the NBA.",
      shot: { src: "/lp/games.png", alt: "Uniterz games list" },
    },
    {
      no: "02",
      icon: "predict" as const,
      title: "Predict winner and score",
      text: "Post a winner and a score. You can edit until tip-off.",
      shot: { src: "/lp/prediction.png", alt: "Uniterz prediction screen" },
    },
    {
      no: "03",
      icon: "rank" as const,
      title: "Compete on the rankings",
      text: "Hits and accuracy set your place. Scoring is the same on Free and Pro.",
      shot: { src: "/lp/ranking.png", alt: "Uniterz rankings" },
    },
    {
      no: "04",
      icon: "exchange" as const,
      title: "Exchange Units",
      text: "Qualifiers receive Units at no charge. Exchange them for NBA goods such as jerseys. You cannot buy or cash out Units.",
      shot: { src: "/lp/change.png", alt: "Uniterz item exchange" },
    },
  ],
} as const;

export const officialUnitEn = {
  heading: "What is UNIT",
  headingJa: "In-app reward, not a stake",
  statement: "An in-app reward we grant at no charge when you meet the conditions.",
  lead: "Units are not used to predict. A miss does not reduce them. Grant rules are the same on Free and Pro.",
  when: {
    title: "When you can receive them",
    lines: [
      "When you finish near the top of weekly or monthly rankings",
      "When you complete an invite condition",
      "When your group places in a group battle",
      "When you qualify for an event we announce in advance",
    ],
  },
  can: {
    title: "What you can do",
    lines: [
      "Exchange for NBA goods such as jerseys",
      "Items are new products from authorized retailers",
    ],
  },
  cannot: {
    title: "What you cannot do",
    lines: [
      "Buy Units",
      "Cash out or get a refund",
      "Transfer or resell",
      "Get more Units by joining Pro",
    ],
  },
} as const;

export const officialFeaturesEn = {
  heading: "Features",
  headingJa: "What you can do",
  lead: "The data you need to predict and compete is available on the free plan.",
  primary: [
    {
      id: "prediction",
      name: "Predict",
      text: "Post a winner and a score. Accuracy itself is ranking material.",
    },
    {
      id: "rankings",
      name: "Rankings",
      text: "Compete on period results. Entry rules are the same on Free and Pro.",
    },
  ],
  items: officialFeatures.items.map((item) => {
    const names: Record<string, string> = {
      units: "Unit exchange",
      data: "Team / player data",
      injury: "Injury",
      insight: "Insight",
      report: "Report",
      notify: "Notification",
    };
    const text: Record<string, string> = {
      units:
        "Exchange granted Units for NBA goods such as jerseys that we prepare. You cannot buy or cash out Units.",
      data: "Check team and player stats before a match. Available on the free plan.",
      injury:
        "Out/questionable status and other pre-game info, in one place. Available on the free plan.",
      insight:
        "PRO PICK summarizes information you can already see for free and highlights what to watch. It does not call a winner or recommend a pick.",
      report: "Review your prediction trends by week and month. A Pro feature.",
      notify:
        "Deadline, tip-off, and result alerts. Pro also covers last-minute material changes.",
    };
    return {
      ...item,
      name: names[item.id] ?? item.name,
      text: text[item.id] ?? item.text,
    };
  }),
} as const;

export const officialPreviewEn = {
  heading: "App",
  headingJa: "The live app",
  lead: "Screens from the shipping app.",
  screens: [
    { ...officialPreview.screens[0]!, label: "Result card", alt: "Uniterz result card" },
    { ...officialPreview.screens[1]!, label: "Team stats", alt: "Uniterz team stats" },
    { ...officialPreview.screens[2]!, label: "Player stats", alt: "Uniterz player stats" },
    { ...officialPreview.screens[3]!, label: "Team detail", alt: "Uniterz team detail" },
    { ...officialPreview.screens[4]!, label: "Player detail", alt: "Uniterz player detail" },
    { ...officialPreview.screens[5]!, label: "Standings pick", alt: "Uniterz standings prediction" },
  ],
} as const;

export const officialSportsEn = {
  heading: "Leagues",
  headingJa: "Sports and leagues",
  current: "We start with the NBA.",
  future: "More leagues will follow.",
  disclaimer:
    "NBA, team, and player names and logos belong to their respective owners. Uniterz is not an official service of the NBA or its affiliates.",
} as const;

export const officialProEn = {
  ...officialPro,
  headingJa: "Plans",
  lead: "Game predictions and core rankings are free. Pro is a subscription for prep, review, and cosmetics. It does not add ranking points or extra Units.",
  revenue:
    "Revenue is the Pro subscription (planned). We do not charge to predict, and we do not sell Units.",
  priceNote:
    "Prices below are planned tax-included amounts in Japan (App Store / Google Play). They may differ by region and store. Cancel auto-renewal from the store where you purchased.",
  sameRules:
    "Scoring, ranking entry, Unit grants and amounts, and item-exchange rules are the same on Free and Pro.",
  plans: [
    {
      ...officialPro.plans[0]!,
      period: "Free to play",
      items: [
        "Game predictions",
        "Core rankings",
        "Team / player stats and Injury",
        "Basic alerts",
        "Item exchange with Units",
      ],
    },
    {
      ...officialPro.plans[1]!,
      period: "/ 7 days",
      items: [
        "Everything in Free",
        "PRO PICK",
        "Last-minute material-change alerts",
        "Weekly report",
        "Pro Skin / Pro Badge",
      ],
    },
    {
      ...officialPro.plans[2]!,
      period: "/ month",
      items: [
        "Everything in Weekly",
        "Monthly report",
        "Ability chart and prediction habits",
      ],
    },
    {
      ...officialPro.plans[3]!,
      period: "One-time",
      items: [
        "Everything in Monthly",
        "Until the end of the covered season",
        "No auto-renewal",
      ],
    },
  ],
  features: [
    {
      ...officialPro.features[0]!,
      title: "What to watch before tip-off",
      text: "Summarizes data you can already see for free into 3–5 points for that game. It does not call a winner or recommend a pick. The prediction is yours.",
      points: [
        "Only the material items: matchup, recent change, injury, schedule",
        "Each card includes the numbers behind it",
        "If nothing material exists, we do not invent a card",
      ],
      shots: [{ src: "/lp/pro-insght.png", alt: "Uniterz PRO PICK" }],
    },
    {
      ...officialPro.features[1]!,
      title: "Review your week and month",
      text: "Not only the numbers — where you are strong and where you lean. This is not ranking boost.",
      reports: [
        {
          name: "Weekly report",
          plan: "All Pro plans",
          text: "That week’s results, WIN / SCORER / UPSET splits, rank movement, and next week’s focus, locked on Monday.",
        },
        {
          name: "Monthly report",
          plan: "Monthly / Season Pass",
          text: "Monthly rank, ability chart, habits, team fit, and highlights, locked the next month. Not in Weekly.",
        },
      ],
    },
    {
      ...officialPro.features[2]!,
      title: "Look like a Pro",
      text: "Limited backgrounds on profile and rankings, plus a Pro badge by your name. Achievement badges can sit here too. Cosmetics only — no effect on score or Units.",
      points: [
        "Pro Skin is a background you can wear while subscribed",
        "The Pro badge is the in-plan mark next to your name",
        "Achievement badges can be shown on your profile",
      ],
      shots: [
        { src: "/lp/proskin.png", alt: "Uniterz Pro Skin picker" },
        { src: "/lp/profile-proskin.png", alt: "Profile with Pro Skin and badge" },
      ],
    },
    {
      ...officialPro.features[3]!,
      title: "Only the changes that matter",
      text: "Free still gets deadline and tip-off. Pro also covers status changes on key players and PRO PICK updates. Delivery is not guaranteed in every network condition.",
      points: [
        "Availability changes for key players",
        "Material PRO PICK updates",
        "Re-check on games you already predicted",
      ],
    },
  ],
  rows: [
    { feature: "Game predictions", free: "Yes", pro: "Yes" },
    { feature: "Core rankings", free: "Yes", pro: "Yes" },
    { feature: "Team / player data / Injury", free: "Yes", pro: "Yes" },
    { feature: "PRO PICK", free: "No", pro: "Yes" },
    { feature: "Last-minute alerts", free: "Basic", pro: "Material changes" },
    { feature: "Weekly report", free: "No", pro: "Yes" },
    { feature: "Monthly report", free: "No", pro: "Monthly / Season" },
    { feature: "Pro Skin / Badge", free: "No", pro: "Yes" },
    { feature: "Unit grants / item exchange", free: "Same", pro: "Same" },
  ],
} as const;

export const officialNoGamblingEn = {
  heading: "No Gambling",
  headingJa: "No cash wagers",
  lead: "Uniterz is not a betting service.",
  rules: [
    { no: "01", title: "No cash wagers", text: "You cannot wager cash." },
    { no: "02", title: "Units cannot be bought", text: "You cannot purchase Units." },
    { no: "03", title: "No cash-out", text: "You cannot convert Units to cash." },
    {
      no: "04",
      title: "Predictions are free",
      text: "Predicting game results is free. A miss does not take your money.",
    },
  ],
} as const;

export const officialLegalEn = {
  heading: "Legal",
  headingJa: "How we handle the rules",
  lead: "Copy on this page stays within language reviewed with counsel.",
  items: [
    "We consulted counsel on the service design.",
    "Terms of Use and the Privacy Policy are published after legal review.",
    "We publish the notice required under Japan’s Specified Commercial Transactions Act.",
  ],
  links: [
    { label: "Terms of Use", href: "/mobile/terms" },
    { label: "Privacy Policy", href: "/mobile/privacy" },
    { label: "Specified Commercial Transactions", href: "/lp-official/tokushoho" },
    { label: "Electronic public notice", href: "/web/electronic-notice" },
    { label: "Company", href: "/lp-official/company" },
  ],
} as const;

export const officialFairnessEn = {
  heading: "Fair Play",
  headingJa: "Safety and fairness",
  items: [
    {
      title: "Prediction lock",
      text: "You can post and edit until tip-off. After that, picks lock.",
    },
    {
      title: "Official results",
      text: "After the game, we score from official results.",
    },
    {
      title: "Abuse",
      text: "Conduct that breaks the Terms may lead to investigation and account limits.",
    },
    {
      title: "Fair rankings",
      text: "Scoring, ranking entry, and Unit grants are the same on Free and Pro. Paying does not add points or privileges.",
    },
  ],
} as const;

export const officialFaqEn = {
  heading: "FAQ",
  headingJa: "Common questions",
  items: [
    {
      q: "What is Uniterz?",
      a: "A free sports prediction app for NBA games. Rank on hits and accuracy. This is not a betting service.",
    },
    {
      q: "Is it free?",
      a: "Game predictions, core rankings, team/player data, and Injury info are free. Pro is a paid plan for analysis, alerts, reports, and cosmetics.",
    },
    {
      q: "Do I wager money?",
      a: "No. Predictions are free. A miss does not take your money. This is not a betting service.",
    },
    {
      q: "Until when can I predict?",
      a: "Post and edit until tip-off. After that, picks lock.",
    },
    {
      q: "What is a Unit?",
      a: "An in-app reward we grant at no charge when you meet the conditions. Exchange it for NBA goods such as jerseys.",
    },
    {
      q: "Can I buy or cash out Units?",
      a: "No. You cannot buy, cash out, refund, transfer, or resell Units. They are only for item exchange.",
    },
    {
      q: "What can I exchange Units for?",
      a: "NBA goods such as jerseys that we prepare. New products from authorized retailers only. The catalog is in the app.",
    },
    {
      q: "What is Pro?",
      a: "A paid subscription. It covers PRO PICK, last-minute alerts, weekly/monthly reports, and Pro Skin/Badge. It is not an entry fee and it does not give a competitive edge.",
    },
    {
      q: "Does Pro make me rank higher?",
      a: "No. Scoring, ranking entry, Unit grants and amounts, and item-exchange rules are the same on Free and Pro.",
    },
    {
      q: "What does Pro cost?",
      a: "Planned tax-included prices in Japan: Weekly ¥280 / 7 days, Monthly ¥780 / month, Season Pass ¥5,000 (one-time through the covered season) on the App Store / Google Play. Monthly reports are on Monthly and Season Pass only. Prices may differ by region and store.",
    },
    {
      q: "How do I cancel Pro?",
      a: "From the App Store or Google Play subscription settings where you purchased. Deleting the app does not cancel the subscription. You keep Pro until the paid period ends.",
    },
    {
      q: "Is this an official NBA product?",
      a: "No. NBA, team, and player names and logos belong to their respective owners. Uniterz is not an official service of the NBA or its affiliates.",
    },
    {
      q: "Where do I download?",
      a: "On the App Store (iOS) and Google Play (Android).",
    },
    {
      q: "Which devices?",
      a: "iOS and Android apps. A web version is also available. See each store page for OS details.",
    },
  ],
} as const;

export const officialContactEn = {
  heading: "Contact",
  headingJa: "Get in touch",
  lead: `For company, partnership, and sponsor inquiries: ${INFO_EMAIL}. For app issues, accounts, and refunds: ${SUPPORT_EMAIL}.`,
} as const;
