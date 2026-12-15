import type { ReactNode } from "react";

type SectionIntroProps = {
  eyebrow: string;
  title: string;
  description: string;
  icon: ReactNode;
  action?: ReactNode;
};

export function SectionIntro({ eyebrow, title, description, icon, action }: SectionIntroProps) {
  return <header className="page-intro page-intro-designed">
    <div className="page-intro-copy">
      <span className="page-intro-symbol" aria-hidden="true">{icon}</span>
      <div className="page-intro-text">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </div>
    <div className="page-intro-visual" aria-hidden="true">
      <svg viewBox="0 0 320 180" focusable="false">
        <circle cx="190" cy="90" r="63" />
        <circle cx="190" cy="90" r="47" />
        <circle cx="190" cy="90" r="30" />
        <path d="M18 127c36-24 66-36 104-37m126-3c22-1 40 4 58 15M58 44c21 10 39 15 62 17m122 58c15 8 31 18 46 32" />
        <path d="M133 20v16m0 108v16M83 90H66m248 0h-17" />
        <circle className="page-intro-art-dot" cx="122" cy="62" r="4" />
        <circle className="page-intro-art-dot" cx="248" cy="119" r="3" />
        <circle className="page-intro-art-dot" cx="275" cy="48" r="2.5" />
      </svg>
    </div>
    {action && <div className="page-intro-action">{action}</div>}
  </header>;
}
