import type { ReactNode } from "react";

type ArtworkScene =
  | "overview"
  | "reservations"
  | "events"
  | "menu"
  | "kitchen"
  | "tickets"
  | "incidents"
  | "operations"
  | "security"
  | "audit"
  | "payments"
  | "shifts"
  | "finance"
  | "scholarships"
  | "credits"
  | "profile"
  | "accessibility"
  | "sessions"
  | "users"
  | "reports"
  | "pricing"
  | "settings"
  | "notifications";

type Artwork = {
  key: string;
  scene: ArtworkScene;
};

const sectionArtworks: Record<string, Artwork> = {
  "/": { key: "overview", scene: "overview" },
  "/reservas": { key: "reservations", scene: "reservations" },
  "/eventos-especiales": { key: "events", scene: "events" },
  "/menu": { key: "menu", scene: "menu" },
  "/cocina": { key: "kitchen", scene: "kitchen" },
  "/tickets": { key: "tickets", scene: "tickets" },
  "/incidentes": { key: "incidents", scene: "incidents" },
  "/operacion": { key: "operations", scene: "operations" },
  "/seguridad": { key: "security", scene: "security" },
  "/defensa": { key: "security", scene: "security" },
  "/auditoria": { key: "audit", scene: "audit" },
  "/pagos": { key: "payments", scene: "payments" },
  "/turnos": { key: "shifts", scene: "shifts" },
  "/finanzas": { key: "finance", scene: "finance" },
  "/becas": { key: "scholarships", scene: "scholarships" },
  "/creditos": { key: "credits", scene: "credits" },
  "/perfil": { key: "profile", scene: "profile" },
  "/accesibilidad": { key: "accessibility", scene: "accessibility" },
  "/sesiones": { key: "sessions", scene: "sessions" },
  "/usuarios": { key: "users", scene: "users" },
  "/informes-usuarios": { key: "user-reports", scene: "reports" },
  "/tarifas": { key: "pricing", scene: "pricing" },
  "/configuracion": { key: "settings", scene: "settings" },
  "/avisos": { key: "notifications", scene: "notifications" }
};

function GlassPanel({
  x,
  y,
  width,
  height,
  children
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  children: ReactNode;
}) {
  return (
    <g filter="url(#art-shadow)">
      <rect x={x} y={y} width={width} height={height} rx="24" fill="url(#art-panel)" stroke="rgba(238,250,255,.62)" strokeWidth="1.5" />
      <path d={`M${x + 25} ${y + 2}h${width - 50}`} stroke="#fff" strokeOpacity=".65" strokeWidth="2" strokeLinecap="round" />
      <path d={`M${x + 18} ${y + 23}v${height - 46}`} stroke="#fff" strokeOpacity=".12" strokeWidth="1" />
      {children}
    </g>
  );
}

function Environment({ scene }: { scene: ArtworkScene }) {
  if (scene === "kitchen") {
    return (
      <g opacity=".34">
        <rect width="900" height="620" fill="url(#art-wall)" />
        <g stroke="rgba(236,248,250,.34)" strokeWidth="1">
          <path d="M0 92h900M0 184h900M0 276h900M0 368h900" />
          <path d="M90 0v92m90 0v92m90-92v92m90-92v92m90-92v92m90-92v92m90-92v92m90-92v92m-720 0v92m90-92v92m90-92v92m90-92v92m90-92v92m90-92v92m90-92v92m90-92v92m-810 0v92m90-92v92m90-92v92m90-92v92m90-92v92m90-92v92m90-92v92m90-92v92" />
        </g>
        <path d="M0 82h900v10H0zM32 98h836v8H32z" fill="url(#art-metal)" />
        <g fill="url(#art-glass)" stroke="rgba(255,255,255,.55)">
          <rect x="52" y="32" width="198" height="44" rx="8" />
          <rect x="278" y="32" width="164" height="44" rx="8" />
          <rect x="685" y="32" width="162" height="44" rx="8" />
        </g>
        <g stroke="#fff" strokeOpacity=".44" strokeLinecap="round">
          <path d="M70 53h144m-144 10h98M296 53h120m-120 10h84M703 53h117m-117 10h78" />
          <path d="M70 110v48m18-48v33m36-33v51m18-51v40m37-40v55m18-55v33" strokeWidth="3" />
        </g>
        <g fill="url(#art-metal)" stroke="rgba(255,255,255,.5)" strokeWidth="2">
          <rect x="35" y="384" width="180" height="118" rx="12" />
          <rect x="685" y="382" width="180" height="120" rx="12" />
        </g>
        <g stroke="rgba(255,255,255,.45)" strokeWidth="2">
          <path d="M48 404h154M48 423h154M48 442h154M48 461h154M48 480h154" />
          <path d="M698 402h154M698 421h154M698 440h154M698 459h154M698 478h154" />
        </g>
        <path d="M0 510h900l-25 34H25z" fill="url(#art-counter)" stroke="rgba(255,255,255,.5)" strokeWidth="2" />
        <path d="M0 547h900v73H0z" fill="url(#art-metal)" opacity=".52" />
        <path d="M0 563h900M0 601h900" stroke="rgba(255,255,255,.28)" strokeWidth="2" />
        <g fill="url(#art-warm)" opacity=".62">
          <circle cx="87" cy="368" r="13" /><circle cx="123" cy="368" r="13" /><circle cx="159" cy="368" r="13" />
          <circle cx="741" cy="365" r="12" /><circle cx="775" cy="365" r="12" /><circle cx="809" cy="365" r="12" />
        </g>
      </g>
    );
  }

  if (scene === "incidents") {
    return (
      <g opacity=".3">
        <rect width="900" height="620" fill="url(#art-wall)" />
        <g fill="rgba(7,25,34,.34)" stroke="rgba(237,249,252,.38)" strokeWidth="2">
          <rect x="28" y="54" width="246" height="196" rx="16" />
          <rect x="296" y="54" width="278" height="196" rx="16" />
          <rect x="596" y="54" width="275" height="196" rx="16" />
          <rect x="28" y="270" width="390" height="185" rx="16" />
          <rect x="440" y="270" width="431" height="185" rx="16" />
        </g>
        <g stroke="rgba(239,249,252,.32)" strokeWidth="1">
          <path d="M47 98h208m-208 37h208m-208 37h208m-208 37h208M313 98h244m-244 37h244m-244 37h244m-244 37h244M613 98h241m-241 37h241m-241 37h241m-241 37h241" />
          <path d="M50 423h345M50 389h345M50 355h345M50 321h345M460 423h390M460 389h390M460 355h390M460 321h390" />
        </g>
        <path d="M55 208 97 174l45 14 48-54 44 24" fill="none" stroke="var(--ui-accent)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m329 205 53-62 48 28 62-53 72 37" fill="none" stroke="var(--section-highlight)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M466 411 513 369l52 14 48-67 54 28 55-55 71 30" fill="none" stroke="var(--ui-accent)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <g fill="var(--ui-accent)" stroke="rgba(255,255,255,.76)" strokeWidth="2">
          <circle cx="97" cy="174" r="6" /><circle cx="190" cy="134" r="6" /><circle cx="430" cy="171" r="6" />
          <circle cx="608" cy="316" r="6" /><circle cx="722" cy="289" r="6" /><circle cx="808" cy="319" r="6" />
        </g>
        <path d="M35 496h830" stroke="rgba(235,248,251,.32)" strokeWidth="2" strokeDasharray="3 11" />
        <g fill="url(#art-warm)">
          <circle cx="83" cy="496" r="8" /><circle cx="271" cy="496" r="8" /><circle cx="515" cy="496" r="8" /><circle cx="799" cy="496" r="8" />
        </g>
      </g>
    );
  }

  if (scene === "settings") {
    return (
      <g opacity=".3">
        <rect width="900" height="620" fill="url(#art-wall)" />
        <g fill="rgba(7,25,34,.34)" stroke="rgba(237,249,252,.42)" strokeWidth="2">
          <rect x="28" y="32" width="174" height="490" rx="18" />
          <rect x="698" y="32" width="174" height="490" rx="18" />
        </g>
        <g fill="rgba(245,251,253,.12)" stroke="rgba(255,255,255,.28)" strokeWidth="1.5">
          <rect x="47" y="52" width="136" height="86" rx="10" />
          <rect x="47" y="152" width="136" height="86" rx="10" />
          <rect x="47" y="252" width="136" height="86" rx="10" />
          <rect x="47" y="352" width="136" height="86" rx="10" />
          <rect x="717" y="52" width="136" height="86" rx="10" />
          <rect x="717" y="152" width="136" height="86" rx="10" />
          <rect x="717" y="252" width="136" height="86" rx="10" />
          <rect x="717" y="352" width="136" height="86" rx="10" />
        </g>
        <g fill="url(#art-highlight)">
          <circle cx="67" cy="77" r="5" /><circle cx="87" cy="77" r="5" /><circle cx="107" cy="77" r="5" />
          <circle cx="737" cy="77" r="5" /><circle cx="757" cy="77" r="5" /><circle cx="777" cy="77" r="5" />
          <circle cx="67" cy="177" r="5" /><circle cx="87" cy="177" r="5" /><circle cx="107" cy="177" r="5" />
          <circle cx="737" cy="177" r="5" /><circle cx="757" cy="177" r="5" /><circle cx="777" cy="177" r="5" />
        </g>
        <g stroke="rgba(239,249,252,.36)" strokeWidth="2">
          <path d="M60 106h108m-108 12h74M60 206h108m-108 12h82M60 306h108m-108 12h64M60 406h108m-108 12h95" />
          <path d="M730 106h108m-108 12h74M730 206h108m-108 12h82M730 306h108m-108 12h64M730 406h108m-108 12h95" />
        </g>
        <g fill="none" stroke="var(--section-highlight)" strokeOpacity=".32" strokeWidth="3">
          <path d="M202 89h115v74h84m-199 26h76v97h115m-191 13h143v92h104m159-389h-91v116h-90m181 52h-95v90h-64m159 48h-127v92h-86" />
          <circle cx="317" cy="89" r="6" fill="var(--ui-accent)" /><circle cx="401" cy="163" r="6" fill="var(--ui-accent)" />
          <circle cx="317" cy="189" r="6" fill="var(--ui-accent)" /><circle cx="336" cy="286" r="6" fill="var(--ui-accent)" />
        </g>
        <path d="M0 548h900" stroke="rgba(255,255,255,.22)" strokeWidth="2" />
        <path d="M0 567h900M0 592h900" stroke="rgba(255,255,255,.12)" strokeWidth="1" />
      </g>
    );
  }

  if (scene === "finance" || scene === "payments" || scene === "pricing" || scene === "credits") {
    return (
      <g opacity=".26">
        <rect width="900" height="620" fill="url(#art-wall)" />
        <g fill="rgba(7,25,34,.32)" stroke="rgba(238,249,252,.38)" strokeWidth="2">
          <rect x="28" y="62" width="250" height="190" rx="16" />
          <rect x="296" y="62" width="278" height="190" rx="16" />
          <rect x="592" y="62" width="280" height="190" rx="16" />
          <rect x="28" y="274" width="844" height="210" rx="16" />
        </g>
        <g stroke="rgba(240,249,252,.3)" strokeWidth="1">
          <path d="M48 111h210m-210 37h210m-210 37h210m-210 37h210M316 111h238m-238 37h238m-238 37h238m-238 37h238M612 111h240m-240 37h240m-240 37h240m-240 37h240" />
          <path d="M49 449h800M49 412h800M49 375h800M49 338h800M49 301h800" />
        </g>
        <path d="M50 225 102 190l54 15 54-66 44 25m27 59 56-46 60 17 51-61 54 28m35 62 47-42 53 18 42-69 58 29" fill="none" stroke="var(--ui-accent)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <g fill="url(#art-highlight)">
          <rect x="77" y="389" width="26" height="60" rx="6" /><rect x="119" y="356" width="26" height="93" rx="6" />
          <rect x="161" y="372" width="26" height="77" rx="6" /><rect x="203" y="325" width="26" height="124" rx="6" />
          <rect x="253" y="365" width="26" height="84" rx="6" /><rect x="295" y="337" width="26" height="112" rx="6" />
          <rect x="337" y="350" width="26" height="99" rx="6" /><rect x="379" y="308" width="26" height="141" rx="6" />
        </g>
        <g fill="url(#art-warm)" opacity=".76">
          <ellipse cx="695" cy="523" rx="74" ry="15" /><ellipse cx="695" cy="507" rx="64" ry="13" />
          <ellipse cx="695" cy="492" rx="54" ry="11" /><ellipse cx="695" cy="479" rx="44" ry="9" />
        </g>
      </g>
    );
  }

  if (scene === "reservations" || scene === "menu" || scene === "tickets" || scene === "shifts" || scene === "overview" || scene === "operations") {
    return (
      <g opacity=".25">
        <rect width="900" height="620" fill="url(#art-wall)" />
        <g stroke="rgba(239,249,252,.28)" strokeWidth="2">
          <path d="M0 105h900M0 214h900M0 323h900" />
          <path d="M54 0v214m98-214v214m98-214v214m98-214v214m98-214v214m98-214v214m98-214v214m98-214v214m98-214v214" />
        </g>
        <g fill="url(#art-glass)" stroke="rgba(255,255,255,.42)" strokeWidth="2">
          <rect x="34" y="42" width="112" height="129" rx="10" /><rect x="160" y="42" width="112" height="129" rx="10" />
          <rect x="286" y="42" width="112" height="129" rx="10" /><rect x="698" y="42" width="112" height="129" rx="10" />
        </g>
        <path d="M0 430h900l-30 42H30z" fill="url(#art-counter)" stroke="rgba(255,255,255,.4)" strokeWidth="2" />
        <path d="M32 504h836v75H32z" fill="url(#art-metal)" opacity=".42" />
        <g fill="url(#art-plate)" stroke="rgba(255,255,255,.62)" strokeWidth="3">
          <ellipse cx="118" cy="420" rx="45" ry="13" /><ellipse cx="304" cy="420" rx="45" ry="13" />
          <ellipse cx="692" cy="420" rx="45" ry="13" /><ellipse cx="814" cy="420" rx="45" ry="13" />
        </g>
        <g stroke="url(#art-metal)" strokeWidth="6" strokeLinecap="round">
          <path d="M88 494v52m61-52v52m125-52v52m61-52v52m326-52v52m61-52v52m64-52v52" />
        </g>
      </g>
    );
  }

  return (
    <g opacity=".27">
      <rect width="900" height="620" fill="url(#art-wall)" />
      <g fill="rgba(7,25,34,.32)" stroke="rgba(238,249,252,.38)" strokeWidth="2">
        <rect x="28" y="50" width="190" height="228" rx="16" />
        <rect x="238" y="50" width="190" height="228" rx="16" />
        <rect x="448" y="50" width="190" height="228" rx="16" />
        <rect x="658" y="50" width="214" height="228" rx="16" />
      </g>
      <g stroke="rgba(239,249,252,.32)" strokeWidth="2">
        <path d="M48 94h150m-150 38h150m-150 38h150m-150 38h150m-150 38h150" />
        <path d="M258 94h150m-150 38h150m-150 38h150m-150 38h150m-150 38h150" />
        <path d="M468 94h150m-150 38h150m-150 38h150m-150 38h150m-150 38h150" />
        <path d="M680 94h170m-170 38h170m-170 38h170m-170 38h170m-170 38h170" />
      </g>
      <path d="M0 340h900M0 366h900M0 555h900" stroke="rgba(239,249,252,.24)" strokeWidth="2" />
      <g fill="url(#art-highlight)">
        <circle cx="83" cy="320" r="7" /><circle cx="296" cy="320" r="7" /><circle cx="509" cy="320" r="7" /><circle cx="722" cy="320" r="7" />
      </g>
      <path d="M68 470h755m-755 18h532m-532 18h688" stroke="rgba(239,249,252,.28)" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

function Scene({ scene }: { scene: ArtworkScene }) {
  switch (scene) {
    case "finance":
      return (
        <g>
          <GlassPanel x={400} y={104} width={455} height={346}>
            <rect x="430" y="138" width="394" height="58" rx="13" fill="url(#art-glass)" stroke="rgba(255,255,255,.46)" />
            <circle cx="458" cy="167" r="13" fill="url(#art-highlight)" />
            <path d="M484 158h102m-102 16h72" stroke="#fff" strokeOpacity=".7" strokeWidth="5" strokeLinecap="round" />
            <rect x="748" y="151" width="54" height="31" rx="10" fill="url(#art-warm)" />
            <path d="M459 240h175v164H459z" fill="rgba(12,33,43,.38)" stroke="rgba(255,255,255,.27)" />
            <path d="M478 373h135M478 339h135M478 305h135M478 271h135" stroke="#fff" strokeOpacity=".18" />
            <rect x="488" y="331" width="18" height="42" rx="5" fill="url(#art-highlight)" opacity=".74" />
            <rect x="517" y="301" width="18" height="72" rx="5" fill="url(#art-warm)" opacity=".9" />
            <rect x="546" y="316" width="18" height="57" rx="5" fill="url(#art-highlight)" opacity=".86" />
            <rect x="575" y="278" width="18" height="95" rx="5" fill="url(#art-highlight)" />
            <path d="m486 293 44-23 39 13 40-40" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="486" cy="293" r="5" fill="#fff" /><circle cx="530" cy="270" r="5" fill="#fff" />
            <circle cx="569" cy="283" r="5" fill="#fff" /><circle cx="609" cy="243" r="5" fill="#fff" />
            <circle cx="735" cy="307" r="58" fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="17" />
            <circle cx="735" cy="307" r="58" fill="none" stroke="url(#art-highlight)" strokeWidth="17" strokeDasharray="245 120" strokeLinecap="round" transform="rotate(-95 735 307)" />
            <circle cx="735" cy="307" r="31" fill="url(#art-glass)" />
            <path d="M695 390h88m-88 13h63" stroke="#fff" strokeOpacity=".5" strokeWidth="4" strokeLinecap="round" />
          </GlassPanel>
          <g filter="url(#art-shadow)">
            <ellipse cx="719" cy="484" rx="74" ry="19" fill="#071920" opacity=".5" />
            <ellipse cx="708" cy="461" rx="48" ry="13" fill="url(#art-metal)" />
            <path d="M660 460v16c0 12 96 12 96 0v-16" fill="url(#art-vessel)" stroke="rgba(255,255,255,.55)" />
            <ellipse cx="708" cy="459" rx="48" ry="13" fill="url(#art-warm)" stroke="rgba(255,255,255,.72)" />
            <ellipse cx="706" cy="440" rx="44" ry="12" fill="url(#art-metal)" />
            <path d="M662 440v15c0 11 88 11 88 0v-15" fill="url(#art-vessel)" stroke="rgba(255,255,255,.48)" />
            <ellipse cx="706" cy="439" rx="44" ry="12" fill="url(#art-highlight)" />
            <path d="M656 425c26-20 78-22 105-2" fill="none" stroke="#fff" strokeOpacity=".42" strokeWidth="2" />
          </g>
        </g>
      );
    case "kitchen":
      return (
        <g>
          <rect x="402" y="106" width="445" height="303" rx="28" fill="url(#art-wall)" stroke="rgba(255,255,255,.3)" />
          <g opacity=".17" stroke="#f4fbff">
            <path d="M402 166h445M402 226h445M402 286h445" />
            <path d="M477 106v60m74 0v60m74 0v60m74-180v60m-74 60v60m-74 60v63" />
          </g>
          <path d="M432 164h390v12H432z" fill="url(#art-metal)" />
          <rect x="468" y="120" width="50" height="43" rx="8" fill="url(#art-glass)" stroke="rgba(255,255,255,.45)" />
          <rect x="532" y="127" width="39" height="36" rx="7" fill="url(#art-warm)" stroke="rgba(255,255,255,.4)" />
          <rect x="584" y="116" width="58" height="47" rx="8" fill="url(#art-glass)" stroke="rgba(255,255,255,.42)" />
          <path d="M479 137h28m-28 8h21M541 140h21m-21 8h14M593 134h39m-39 8h30" stroke="#fff" strokeOpacity=".7" strokeLinecap="round" />
          <path d="M680 164v79m19-79v65m21-65v73" stroke="url(#art-highlight)" strokeWidth="5" strokeLinecap="round" />
          <path d="M674 229c4-17 16-17 20 0m-1-12c3-16 15-16 19 0m-1 9c4-17 16-17 20 0" fill="none" stroke="#fff" strokeOpacity=".68" strokeWidth="2" />
          <path d="M390 390h488l-27 53H416z" fill="url(#art-counter)" stroke="rgba(255,255,255,.55)" strokeWidth="2" />
          <path d="M421 442h432l-14 80H435z" fill="url(#art-metal)" stroke="rgba(255,255,255,.4)" />
          <rect x="449" y="405" width="210" height="15" rx="7" fill="#152b34" opacity=".8" />
          <ellipse cx="500" cy="409" rx="39" ry="7" fill="none" stroke="url(#art-highlight)" strokeWidth="4" />
          <ellipse cx="600" cy="409" rx="39" ry="7" fill="none" stroke="rgba(238,250,255,.8)" strokeWidth="3" />
          <ellipse cx="542" cy="363" rx="69" ry="15" fill="#10232b" opacity=".4" />
          <path d="M484 319h116l-12 57c-3 15-14 24-29 24h-35c-15 0-27-9-30-24z" fill="url(#art-vessel)" stroke="rgba(255,255,255,.72)" strokeWidth="2" />
          <ellipse cx="542" cy="319" rx="58" ry="13" fill="url(#art-metal)" stroke="rgba(255,255,255,.78)" strokeWidth="2" />
          <path d="M474 333h-20c-18 0-18 24 0 24h18m137-24h19c18 0 18 24 0 24h-18" fill="none" stroke="url(#art-metal)" strokeWidth="9" strokeLinecap="round" />
          <path d="M506 302c-13-15 12-19 0-36m38 36c-13-15 12-19 0-36m37 36c-13-15 12-19 0-36" fill="none" stroke="#f5fbff" strokeOpacity=".82" strokeWidth="3" strokeLinecap="round" />
          <path d="M764 451h49m-49 14h49m-49 14h49" stroke="#f8fcff" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round" />
          <circle cx="784" cy="502" r="5" fill="url(#art-highlight)" /><circle cx="802" cy="502" r="5" fill="rgba(255,255,255,.56)" />
        </g>
      );
    case "menu":
      return (
        <g>
          <GlassPanel x={403} y={112} width={230} height={347}>
            <rect x="427" y="143" width="179" height="60" rx="13" fill="url(#art-warm)" opacity=".78" />
            <path d="M449 163h137m-137 15h97" stroke="#fff" strokeOpacity=".76" strokeWidth="5" strokeLinecap="round" />
            <path d="M430 237h166m-166 15h137m-137 15h151m-151 15h113" stroke="#fff" strokeOpacity=".62" strokeWidth="4" strokeLinecap="round" />
            <circle cx="444" cy="327" r="8" fill="url(#art-highlight)" /><path d="M461 327h124" stroke="#fff" strokeOpacity=".58" strokeWidth="4" strokeLinecap="round" />
            <circle cx="444" cy="359" r="8" fill="url(#art-warm)" /><path d="M461 359h106" stroke="#fff" strokeOpacity=".58" strokeWidth="4" strokeLinecap="round" />
            <circle cx="444" cy="391" r="8" fill="url(#art-highlight)" /><path d="M461 391h119" stroke="#fff" strokeOpacity=".58" strokeWidth="4" strokeLinecap="round" />
          </GlassPanel>
          <ellipse cx="734" cy="448" rx="130" ry="28" fill="#05181e" opacity=".5" />
          <ellipse cx="729" cy="382" rx="125" ry="105" fill="url(#art-metal)" stroke="rgba(255,255,255,.76)" strokeWidth="3" />
          <ellipse cx="729" cy="377" rx="101" ry="82" fill="url(#art-plate)" stroke="rgba(255,255,255,.84)" strokeWidth="2" />
          <ellipse cx="729" cy="377" rx="68" ry="55" fill="url(#art-food)" />
          <path d="M688 379c17-32 44-39 75-24 28 13 40 39 25 61-20 29-78 27-102-1" fill="none" stroke="rgba(255,255,255,.78)" strokeWidth="5" strokeLinecap="round" />
          <circle cx="700" cy="365" r="11" fill="url(#art-warm)" /><circle cx="747" cy="395" r="10" fill="url(#art-highlight)" />
          <path d="M715 349c-6-20 10-28 20-13m26 63c16 9 23-5 17-17m-73 47c-6-12 5-22 17-18" fill="none" stroke="#f8fbef" strokeWidth="7" strokeLinecap="round" />
          <path d="M597 272v144m17-144v144m-27-130h37m-37 18h37m-37 18h37" stroke="url(#art-metal)" strokeWidth="5" strokeLinecap="round" />
          <path d="M858 274v141m0-141c-25 16-24 42 0 52m0-52c25 16 24 42 0 52" fill="none" stroke="url(#art-metal)" strokeWidth="5" strokeLinecap="round" />
        </g>
      );
    case "reservations":
      return (
        <g>
          <GlassPanel x={405} y={108} width={435} height={346}>
            <rect x="438" y="145" width="368" height="55" rx="13" fill="url(#art-glass)" />
            <circle cx="466" cy="173" r="10" fill="url(#art-highlight)" />
            <path d="M489 165h109m-109 16h75" stroke="#fff" strokeOpacity=".68" strokeWidth="4" strokeLinecap="round" />
            <rect x="757" y="157" width="30" height="26" rx="7" fill="url(#art-warm)" />
            <g fill="rgba(240,249,252,.76)">
              <rect x="440" y="220" width="48" height="42" rx="10"/><rect x="497" y="220" width="48" height="42" rx="10"/>
              <rect x="554" y="220" width="48" height="42" rx="10"/><rect x="611" y="220" width="48" height="42" rx="10"/>
              <rect x="668" y="220" width="48" height="42" rx="10"/><rect x="725" y="220" width="48" height="42" rx="10"/>
              <rect x="782" y="220" width="24" height="42" rx="8"/>
              <rect x="440" y="271" width="48" height="42" rx="10"/><rect x="497" y="271" width="48" height="42" rx="10"/>
              <rect x="554" y="271" width="48" height="42" rx="10"/><rect x="611" y="271" width="48" height="42" rx="10"/>
              <rect x="668" y="271" width="48" height="42" rx="10"/><rect x="725" y="271" width="48" height="42" rx="10"/>
              <rect x="440" y="322" width="48" height="42" rx="10"/><rect x="497" y="322" width="48" height="42" rx="10"/>
              <rect x="554" y="322" width="48" height="42" rx="10"/><rect x="611" y="322" width="48" height="42" rx="10"/>
              <rect x="668" y="322" width="48" height="42" rx="10"/><rect x="725" y="322" width="48" height="42" rx="10"/>
            </g>
            <rect x="554" y="271" width="48" height="42" rx="10" fill="url(#art-highlight)" />
            <circle cx="578" cy="292" r="4" fill="#fff" />
            <path d="M438 388h177m17 0h105" stroke="#fff" strokeOpacity=".48" strokeWidth="4" strokeLinecap="round" />
          </GlassPanel>
          <circle cx="778" cy="438" r="61" fill="url(#art-vessel)" stroke="rgba(255,255,255,.75)" strokeWidth="3" filter="url(#art-shadow)" />
          <circle cx="778" cy="438" r="44" fill="none" stroke="rgba(255,255,255,.72)" strokeWidth="3" />
          <path d="M778 405v35l24 14" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M766 368v-15m24 15v-15" stroke="url(#art-highlight)" strokeWidth="6" strokeLinecap="round" />
        </g>
      );
    case "events":
      return (
        <g>
          <g transform="rotate(-5 606 300)" filter="url(#art-shadow)">
            <rect x="426" y="118" width="350" height="352" rx="22" fill="url(#art-panel)" stroke="rgba(255,255,255,.64)" strokeWidth="2" />
            <rect x="451" y="144" width="300" height="168" rx="16" fill="url(#art-warm)" />
            <circle cx="684" cy="188" r="35" fill="rgba(255,255,255,.22)" />
            <path d="m685 161 8 18 19 2-14 13 4 19-17-10-17 10 4-19-14-13 19-2z" fill="#fff" fillOpacity=".9" />
            <path d="M477 260c48-72 104-82 168-31 31 25 57 31 81 20v40H477z" fill="url(#art-glass)" />
            <path d="M470 336h257m-257 17h210m-210 17h231m-231 28h178" stroke="#fff" strokeOpacity=".62" strokeWidth="5" strokeLinecap="round" />
            <rect x="470" y="425" width="105" height="20" rx="10" fill="url(#art-highlight)" />
          </g>
          <path d="m778 194 59-28v99l-59-26z" fill="url(#art-highlight)" stroke="rgba(255,255,255,.72)" strokeWidth="2" />
          <path d="M778 200h-54c-22 0-38 15-38 36s16 36 38 36h54" fill="url(#art-vessel)" stroke="rgba(255,255,255,.76)" strokeWidth="3" />
          <path d="M706 218h-21v36h21m151-56 17-14m-11 52h22m-29 48 18 15" fill="none" stroke="#fff" strokeOpacity=".74" strokeWidth="4" strokeLinecap="round" />
          <circle cx="840" cy="370" r="8" fill="url(#art-warm)" /><circle cx="800" cy="397" r="5" fill="#fff" opacity=".65" />
        </g>
      );
    case "payments":
      return (
        <g>
          <GlassPanel x={420} y={118} width={340} height={276}>
            <rect x="455" y="157" width="270" height="163" rx="18" fill="url(#art-card)" stroke="rgba(255,255,255,.78)" strokeWidth="2" />
            <rect x="481" y="184" width="45" height="32" rx="8" fill="url(#art-warm)" />
            <path d="M480 246h220" stroke="#fff" strokeOpacity=".74" strokeWidth="8" strokeLinecap="round" />
            <path d="M480 267h126m-126 18h76" stroke="#fff" strokeOpacity=".46" strokeWidth="4" strokeLinecap="round" />
            <circle cx="673" cy="286" r="16" fill="url(#art-highlight)" opacity=".82" /><circle cx="694" cy="286" r="16" fill="url(#art-warm)" opacity=".85" />
          </GlassPanel>
          <g transform="rotate(8 758 438)" filter="url(#art-shadow)">
            <rect x="650" y="352" width="150" height="167" rx="18" fill="url(#art-metal)" stroke="rgba(255,255,255,.76)" strokeWidth="2" />
            <rect x="667" y="373" width="116" height="67" rx="11" fill="#112a34" />
            <path d="M683 397h84m-84 18h52" stroke="url(#art-highlight)" strokeWidth="5" strokeLinecap="round" />
            <circle cx="691" cy="465" r="8" fill="url(#art-warm)" /><circle cx="716" cy="465" r="8" fill="#fff" opacity=".72" />
            <circle cx="741" cy="465" r="8" fill="#fff" opacity=".48" /><circle cx="766" cy="465" r="8" fill="url(#art-highlight)" />
            <path d="M682 493h84" stroke="#fff" strokeOpacity=".6" strokeWidth="4" strokeLinecap="round" />
          </g>
          <path d="M802 204c25 20 25 51 0 71m15-91c41 31 41 80 0 111" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case "tickets":
      return (
        <g>
          <g transform="rotate(-5 600 295)" filter="url(#art-shadow)">
            <path d="M446 147h355v86c-26 0-34 40 0 44v113H446v-93c28-4 31-43 0-48z" fill="url(#art-panel)" stroke="rgba(255,255,255,.7)" strokeWidth="2" />
            <path d="M479 180h115m-115 18h76" stroke="#fff" strokeOpacity=".6" strokeWidth="5" strokeLinecap="round" />
            <path d="M477 252v105m18-105v105m18-105v105m18-105v105m18-105v105m18-105v105" stroke="rgba(255,255,255,.18)" strokeWidth="1" />
            <rect x="625" y="247" width="117" height="116" rx="7" fill="url(#art-glass)" stroke="rgba(255,255,255,.38)" />
            <path d="M638 259h28v28h-28zm63 0h28v28h-28zm-63 63h28v28h-28zm43-46h12v12h-12zm20 21h12v12h-12zm-20 22h12v12h-12zm22 25h20v17h-20z" fill="#f3fbff" fillOpacity=".85" />
            <circle cx="761" cy="275" r="21" fill="url(#art-highlight)" stroke="#fff" strokeWidth="2" />
            <path d="m751 275 7 7 14-16" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <path d="M445 419h357" stroke="#fff" strokeOpacity=".46" strokeWidth="2" strokeDasharray="6 9" />
          <circle cx="466" cy="419" r="12" fill="url(#art-warm)" /><circle cx="784" cy="419" r="12" fill="url(#art-warm)" />
        </g>
      );
    case "incidents":
      return (
        <g>
          <g transform="rotate(-5 563 299)" filter="url(#art-shadow)">
            <path d="M383 126q0-24 24-24h274q24 0 24 24v344q0 24-24 24H407q-24 0-24-24z" fill="url(#art-metal)" stroke="rgba(255,255,255,.76)" strokeWidth="3" />
            <path d="M399 142q0-17 17-17h256q17 0 17 17v303q0 17-17 17H416q-17 0-17-17z" fill="url(#art-vessel)" stroke="rgba(17,39,48,.56)" strokeWidth="2" />
            <rect x="427" y="156" width="232" height="274" rx="11" fill="url(#art-glass)" stroke="rgba(255,255,255,.76)" strokeWidth="2" />
            <path d="M508 123v22h82v-22" fill="url(#art-metal)" stroke="rgba(255,255,255,.7)" strokeWidth="2" />
            <rect x="493" y="116" width="111" height="19" rx="8" fill="url(#art-warm)" stroke="rgba(255,255,255,.65)" />
            <path d="M448 181h188" stroke="var(--ui-accent)" strokeOpacity=".8" strokeWidth="7" strokeLinecap="round" />
            <circle cx="454" cy="207" r="8" fill="url(#art-highlight)" />
            <path d="M473 204h147m-147 13h99" stroke="#fff" strokeOpacity=".66" strokeWidth="4" strokeLinecap="round" />
            <path d="M449 247h89v91h-89z" fill="rgba(7,25,34,.34)" stroke="rgba(255,255,255,.42)" />
            <path d="M460 326v-22l17-19 18 12 20-29 12 9" fill="none" stroke="var(--section-highlight)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="477" cy="304" r="4" fill="#fff" /><circle cx="495" cy="296" r="4" fill="#fff" /><circle cx="515" cy="268" r="4" fill="#fff" />
            <path d="M555 255h82m-82 14h69m-69 15h78m-78 15h59m-59 15h71" stroke="#fff" strokeOpacity=".58" strokeWidth="4" strokeLinecap="round" />
            <path d="M449 361h188m-188 16h158m-158 16h177" stroke="#fff" strokeOpacity=".46" strokeWidth="3" strokeLinecap="round" />
            <rect x="450" y="405" width="93" height="11" rx="5" fill="var(--ui-accent)" opacity=".8" />
            <g fill="rgba(255,255,255,.78)" stroke="rgba(40,60,68,.4)">
              <circle cx="405" cy="151" r="4" /><circle cx="675" cy="151" r="4" />
              <circle cx="405" cy="440" r="4" /><circle cx="675" cy="440" r="4" />
            </g>
          </g>
          <g transform="rotate(10 735 397)" filter="url(#art-shadow)">
            <circle cx="708" cy="352" r="57" fill="url(#art-glass)" stroke="url(#art-metal)" strokeWidth="11" />
            <circle cx="708" cy="352" r="44" fill="rgba(13,35,45,.28)" stroke="rgba(255,255,255,.56)" strokeWidth="2" />
            <path d="M681 354c11-20 23 18 35-2s21 17 29-8" fill="none" stroke="var(--ui-accent)" strokeWidth="4" strokeLinecap="round" />
            <path d="m749 393 56 77" stroke="url(#art-metal)" strokeWidth="19" strokeLinecap="round" />
            <path d="m749 393 56 77" stroke="rgba(255,255,255,.56)" strokeWidth="4" strokeLinecap="round" />
          </g>
          <g filter="url(#art-shadow)">
            <path d="M264 364h90q12 0 12 12v112q0 12-12 12h-90q-12 0-12-12V376q0-12 12-12z" fill="url(#art-metal)" stroke="rgba(255,255,255,.7)" strokeWidth="2" />
            <rect x="272" y="379" width="74" height="49" rx="8" fill="#102832" stroke="rgba(255,255,255,.45)" />
            <path d="M281 390h56m-56 12h38" stroke="var(--section-highlight)" strokeWidth="3" strokeLinecap="round" />
            <path d="M279 443h10m8 0h10m8 0h10m8 0h10" stroke="rgba(13,35,45,.7)" strokeWidth="4" strokeLinecap="round" />
            <circle cx="287" cy="466" r="5" fill="var(--ui-accent)" /><circle cx="310" cy="466" r="5" fill="url(#art-highlight)" />
            <path d="M332 365 345 337" stroke="url(#art-metal)" strokeWidth="4" strokeLinecap="round" />
          </g>
        </g>
      );
    case "overview":
      return (
        <g>
          <GlassPanel x={398} y={105} width={458} height={354}>
            <rect x="428" y="137" width="399" height="52" rx="13" fill="url(#art-glass)" />
            <circle cx="454" cy="163" r="10" fill="url(#art-highlight)" />
            <path d="M477 156h95m-95 14h61" stroke="#fff" strokeOpacity=".65" strokeWidth="4" strokeLinecap="round" />
            <rect x="731" y="151" width="77" height="25" rx="10" fill="url(#art-warm)" opacity=".86" />
            <rect x="432" y="211" width="112" height="63" rx="13" fill="url(#art-card)" />
            <rect x="557" y="211" width="112" height="63" rx="13" fill="url(#art-card)" />
            <rect x="682" y="211" width="126" height="63" rx="13" fill="url(#art-card)" />
            <circle cx="459" cy="239" r="13" fill="url(#art-highlight)" /><path d="M482 232h44m-44 13h34" stroke="#fff" strokeOpacity=".63" strokeWidth="4" strokeLinecap="round" />
            <circle cx="584" cy="239" r="13" fill="url(#art-warm)" /><path d="M607 232h43m-43 13h31" stroke="#fff" strokeOpacity=".63" strokeWidth="4" strokeLinecap="round" />
            <circle cx="709" cy="239" r="13" fill="url(#art-highlight)" /><path d="M732 232h57m-57 13h44" stroke="#fff" strokeOpacity=".63" strokeWidth="4" strokeLinecap="round" />
            <path d="M432 406h376M432 374h376M432 342h376M432 310h376" stroke="#fff" strokeOpacity=".15" />
            <rect x="456" y="360" width="23" height="46" rx="6" fill="url(#art-highlight)" />
            <rect x="492" y="332" width="23" height="74" rx="6" fill="url(#art-warm)" />
            <rect x="528" y="343" width="23" height="63" rx="6" fill="url(#art-highlight)" opacity=".76" />
            <rect x="564" y="318" width="23" height="88" rx="6" fill="url(#art-highlight)" />
            <circle cx="724" cy="358" r="43" fill="none" stroke="rgba(255,255,255,.22)" strokeWidth="12" />
            <circle cx="724" cy="358" r="43" fill="none" stroke="url(#art-highlight)" strokeWidth="12" strokeDasharray="165 105" strokeLinecap="round" transform="rotate(-92 724 358)" />
            <path d="M691 424h67m-67 12h42" stroke="#fff" strokeOpacity=".5" strokeWidth="4" strokeLinecap="round" />
          </GlassPanel>
          <path d="M430 488h392" stroke="url(#art-highlight)" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
          <circle cx="475" cy="488" r="10" fill="url(#art-warm)" /><circle cx="620" cy="488" r="10" fill="url(#art-highlight)" /><circle cx="775" cy="488" r="10" fill="#fff" />
        </g>
      );
    case "operations":
      return (
        <g>
          <GlassPanel x={404} y={113} width={442} height={345}>
            <path d="M443 224h359" stroke="#fff" strokeOpacity=".2" strokeWidth="2" />
            <path d="M443 293h359M443 362h359" stroke="#fff" strokeOpacity=".14" strokeWidth="2" />
            <rect x="443" y="146" width="358" height="56" rx="14" fill="url(#art-glass)" />
            <circle cx="471" cy="174" r="13" fill="url(#art-highlight)" />
            <path d="M500 166h126m-126 15h87" stroke="#fff" strokeOpacity=".65" strokeWidth="5" strokeLinecap="round" />
            <path d="M468 401v-75h41v75m23 0V280h41v121m23 0v-99h41v99m23 0V248h41v153" fill="url(#art-highlight)" fillOpacity=".52" stroke="rgba(255,255,255,.62)" strokeWidth="2" />
            <path d="m468 305 64-43 64 18 64-57 43 23" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="468" cy="305" r="7" fill="#fff" /><circle cx="532" cy="262" r="7" fill="#fff" />
            <circle cx="596" cy="280" r="7" fill="#fff" /><circle cx="660" cy="223" r="7" fill="#fff" />
            <circle cx="703" cy="246" r="7" fill="#fff" />
            <circle cx="771" cy="342" r="35" fill="url(#art-warm)" />
            <path d="M771 322v22l15 10" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </GlassPanel>
          <path d="M438 494h392" stroke="rgba(255,255,255,.38)" strokeWidth="3" strokeDasharray="4 9" />
          <circle cx="454" cy="494" r="9" fill="url(#art-highlight)" /><circle cx="630" cy="494" r="9" fill="url(#art-warm)" /><circle cx="812" cy="494" r="9" fill="#fff" />
        </g>
      );
    case "reports":
      return (
        <g>
          <g transform="rotate(-4 585 310)" filter="url(#art-shadow)">
            <rect x="416" y="104" width="334" height="417" rx="25" fill="url(#art-panel)" stroke="rgba(255,255,255,.72)" strokeWidth="2" />
            <rect x="442" y="131" width="282" height="55" rx="13" fill="url(#art-glass)" />
            <circle cx="470" cy="158" r="11" fill="url(#art-highlight)" />
            <path d="M494 151h158m-158 15h108" stroke="#fff" strokeOpacity=".64" strokeWidth="4" strokeLinecap="round" />
            <rect x="444" y="211" width="277" height="149" rx="15" fill="rgba(12,33,43,.34)" />
            <path d="M463 336h238M463 301h238M463 266h238M463 231h238" stroke="#fff" strokeOpacity=".17" />
            <rect x="480" y="295" width="24" height="41" rx="5" fill="url(#art-highlight)" />
            <rect x="520" y="266" width="24" height="70" rx="5" fill="url(#art-warm)" />
            <rect x="560" y="278" width="24" height="58" rx="5" fill="url(#art-highlight)" />
            <rect x="600" y="238" width="24" height="98" rx="5" fill="url(#art-highlight)" />
            <path d="M445 388h273m-273 18h206m-206 18h243m-243 18h188m-188 18h222" stroke="#fff" strokeOpacity=".54" strokeWidth="4" strokeLinecap="round" />
          </g>
          <circle cx="759" cy="394" r="59" fill="url(#art-vessel)" stroke="rgba(255,255,255,.72)" strokeWidth="4" />
          <circle cx="759" cy="394" r="39" fill="none" stroke="url(#art-highlight)" strokeWidth="13" strokeDasharray="125 95" strokeLinecap="round" transform="rotate(-85 759 394)" />
          <path d="m803 439 48 48" stroke="url(#art-metal)" strokeWidth="19" strokeLinecap="round" />
        </g>
      );
    case "security":
      return (
        <g>
          <path d="m618 118 159 58v112c0 104-63 166-159 211-96-45-159-107-159-211V176z" fill="url(#art-panel)" stroke="rgba(255,255,255,.78)" strokeWidth="3" filter="url(#art-shadow)" />
          <path d="m618 148 127 46v94c0 81-48 137-127 177-79-40-127-96-127-177v-94z" fill="url(#art-warm)" fillOpacity=".45" stroke="rgba(255,255,255,.55)" strokeWidth="2" />
          <path d="M572 299v-29c0-60 92-60 92 0v29" fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" />
          <rect x="553" y="288" width="130" height="100" rx="22" fill="url(#art-metal)" stroke="rgba(255,255,255,.82)" strokeWidth="3" />
          <circle cx="618" cy="331" r="12" fill="url(#art-warm)" /><path d="M618 343v19" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
          <path d="M438 245h-47m47 75h-74m62 78h-43m326-184h87m-73 89h77m-117 127h94" stroke="#fff" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
          <circle cx="389" cy="245" r="8" fill="url(#art-highlight)" /><circle cx="364" cy="320" r="8" fill="url(#art-warm)" /><circle cx="401" cy="398" r="8" fill="url(#art-highlight)" />
          <circle cx="868" cy="211" r="8" fill="#fff" /><circle cx="870" cy="300" r="8" fill="url(#art-highlight)" />
        </g>
      );
    case "audit":
      return (
        <g>
          <g transform="rotate(-4 585 310)">
            <GlassPanel x={422} y={106} width={350} height={397}>
              <rect x="453" y="142" width="285" height="58" rx="13" fill="url(#art-glass)" />
              <circle cx="483" cy="170" r="12" fill="url(#art-highlight)" />
              <path d="M507 162h154m-154 15h95" stroke="#fff" strokeOpacity=".66" strokeWidth="4" strokeLinecap="round" />
              <path d="M458 235h255m-255 49h255m-255 49h255m-255 49h255m-255 49h255" stroke="#fff" strokeOpacity=".26" strokeWidth="2" />
              <path d="m466 252 8 8 15-17m-23 65 8 8 15-17m-23 65 8 8 15-17m-23 65 8 8 15-17" fill="none" stroke="url(#art-highlight)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M512 253h168m-168 65h186m-168 65h158m-168 65h176" stroke="#fff" strokeOpacity=".48" strokeWidth="4" strokeLinecap="round" />
            </GlassPanel>
          </g>
          <circle cx="746" cy="399" r="71" fill="url(#art-vessel)" stroke="rgba(255,255,255,.82)" strokeWidth="5" filter="url(#art-shadow)" />
          <circle cx="746" cy="399" r="49" fill="url(#art-glass)" stroke="rgba(255,255,255,.64)" strokeWidth="2" />
          <path d="m798 451 50 51" stroke="url(#art-metal)" strokeWidth="23" strokeLinecap="round" />
          <path d="m798 451 50 51" stroke="#fff" strokeOpacity=".5" strokeWidth="5" strokeLinecap="round" />
        </g>
      );
    case "shifts":
      return (
        <g>
          <GlassPanel x={407} y={116} width={420} height={303}>
            <rect x="439" y="147" width="354" height="88" rx="17" fill="#102a34" stroke="rgba(255,255,255,.35)" />
            <path d="M469 191h76" stroke="url(#art-highlight)" strokeWidth="9" strokeLinecap="round" />
            <circle cx="730" cy="191" r="18" fill="url(#art-warm)" />
            <path d="M439 260h354m-354 61h354" stroke="#fff" strokeOpacity=".18" />
            <circle cx="481" cy="290" r="15" fill="url(#art-highlight)" /><circle cx="541" cy="290" r="15" fill="url(#art-warm)" />
            <circle cx="601" cy="290" r="15" fill="url(#art-highlight)" /><circle cx="661" cy="290" r="15" fill="rgba(255,255,255,.65)" />
            <circle cx="721" cy="290" r="15" fill="url(#art-warm)" />
            <path d="M469 367h266m-266 16h200" stroke="#fff" strokeOpacity=".58" strokeWidth="4" strokeLinecap="round" />
          </GlassPanel>
          <path d="M437 465h370" stroke="rgba(255,255,255,.5)" strokeWidth="3" />
          <path d="M469 465v41m305-41v41" stroke="url(#art-metal)" strokeWidth="6" />
          <path d="M477 428v31m288-31v31" stroke="url(#art-highlight)" strokeWidth="3" />
          <circle cx="476" cy="414" r="27" fill="url(#art-metal)" /><path d="M440 495c8-32 62-32 72 0" fill="url(#art-vessel)" />
          <circle cx="765" cy="414" r="27" fill="url(#art-metal)" /><path d="M729 495c8-32 62-32 72 0" fill="url(#art-vessel)" />
        </g>
      );
    case "scholarships":
      return (
        <g>
          <path d="M443 408V196c0-21 17-37 38-37h300v249z" fill="url(#art-panel)" stroke="rgba(255,255,255,.68)" strokeWidth="2" filter="url(#art-shadow)" />
          <path d="M480 178h267v34H480c-23 0-23-34 0-34z" fill="url(#art-highlight)" opacity=".75" />
          <path d="M480 230h225m-225 18h190m-190 47h225m-225 18h158m-158 48h225" stroke="#fff" strokeOpacity=".58" strokeWidth="5" strokeLinecap="round" />
          <path d="M535 414h286l-40 70H494z" fill="url(#art-vessel)" stroke="rgba(255,255,255,.65)" strokeWidth="2" />
          <path d="m639 111 126 41-126 41-126-41z" fill="url(#art-warm)" stroke="rgba(255,255,255,.8)" strokeWidth="2" />
          <path d="M560 166v57m158-57v57" stroke="url(#art-metal)" strokeWidth="5" />
          <path d="M718 216c0 34-158 34-158 0" fill="none" stroke="#fff" strokeOpacity=".74" strokeWidth="3" />
          <path d="M764 152v79" stroke="url(#art-highlight)" strokeWidth="4" /><path d="M764 231c19 13 18 31 0 42-18-11-19-29 0-42z" fill="url(#art-warm)" />
          <path d="M490 505h329" stroke="#fff" strokeOpacity=".46" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "credits":
      return (
        <g>
          <g transform="rotate(-7 590 276)" filter="url(#art-shadow)">
            <rect x="420" y="142" width="395" height="250" rx="28" fill="url(#art-card)" stroke="rgba(255,255,255,.78)" strokeWidth="2" />
            <path d="M421 203h394v48H421z" fill="url(#art-warm)" opacity=".8" />
            <circle cx="468" cy="303" r="20" fill="url(#art-highlight)" /><circle cx="496" cy="303" r="20" fill="url(#art-warm)" />
            <path d="M455 348h171m-171 15h100" stroke="#fff" strokeOpacity=".62" strokeWidth="5" strokeLinecap="round" />
            <circle cx="759" cy="325" r="34" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2" />
            <path d="M759 304v42m-14-28h28m-28 14h28" stroke="url(#art-highlight)" strokeWidth="4" strokeLinecap="round" />
          </g>
          <ellipse cx="679" cy="482" rx="115" ry="25" fill="#071920" opacity=".48" />
          <ellipse cx="679" cy="455" rx="78" ry="19" fill="url(#art-metal)" stroke="rgba(255,255,255,.72)" strokeWidth="2" />
          <ellipse cx="679" cy="449" rx="58" ry="12" fill="url(#art-food)" />
          <path d="M628 451c24-35 77-41 103-6" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="4" />
          <path d="M619 432c-17-17-13-37 9-44m102 40c18-21 18-42-2-53" fill="none" stroke="url(#art-highlight)" strokeWidth="5" strokeLinecap="round" />
        </g>
      );
    case "profile":
      return (
        <g>
          <GlassPanel x={400} y={112} width={442} height={345}>
            <rect x="434" y="144" width="374" height="267" rx="18" fill="rgba(13,35,45,.28)" stroke="rgba(255,255,255,.36)" />
            <circle cx="529" cy="252" r="67" fill="url(#art-metal)" stroke="rgba(255,255,255,.8)" strokeWidth="3" />
            <circle cx="529" cy="236" r="25" fill="url(#art-warm)" />
            <path d="M481 305c10-46 88-46 98 0v17h-98z" fill="url(#art-highlight)" />
            <path d="M626 206h142m-142 22h105m-105 52h142m-142 22h123m-123 51h143m-143 22h92" stroke="#fff" strokeOpacity=".58" strokeWidth="5" strokeLinecap="round" />
            <circle cx="751" cy="167" r="23" fill="url(#art-highlight)" />
            <path d="m740 167 8 8 15-17" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M448 380h52" stroke="url(#art-warm)" strokeWidth="7" strokeLinecap="round" />
          </GlassPanel>
          <circle cx="467" cy="466" r="27" fill="url(#art-metal)" /><path d="M431 527c7-37 64-37 72 0" fill="url(#art-vessel)" />
          <circle cx="786" cy="476" r="26" fill="url(#art-metal)" /><path d="M751 527c8-36 62-36 70 0" fill="url(#art-highlight)" />
        </g>
      );
    case "users":
      return (
        <g>
          <GlassPanel x={399} y={117} width={451} height={337}>
            <path d="M434 250h381M434 346h381" stroke="#fff" strokeOpacity=".15" />
            <circle cx="530" cy="227" r="49" fill="url(#art-metal)" stroke="rgba(255,255,255,.78)" strokeWidth="3" />
            <circle cx="530" cy="215" r="18" fill="url(#art-warm)" />
            <path d="M493 253c6-32 68-32 74 0v12h-74z" fill="url(#art-highlight)" />
            <circle cx="668" cy="227" r="49" fill="url(#art-metal)" stroke="rgba(255,255,255,.72)" strokeWidth="3" />
            <circle cx="668" cy="215" r="18" fill="url(#art-highlight)" />
            <path d="M631 253c6-32 68-32 74 0v12h-74z" fill="url(#art-warm)" />
            <circle cx="599" cy="322" r="53" fill="url(#art-vessel)" stroke="rgba(255,255,255,.78)" strokeWidth="3" />
            <circle cx="599" cy="307" r="20" fill="url(#art-warm)" />
            <path d="M560 349c6-34 72-34 78 0v14h-78z" fill="url(#art-highlight)" />
            <path d="M475 402h250m-250 15h172" stroke="#fff" strokeOpacity=".58" strokeWidth="5" strokeLinecap="round" />
            <circle cx="771" cy="160" r="21" fill="url(#art-highlight)" />
            <path d="M760 160h22m-11-11v22" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          </GlassPanel>
          <path d="M432 490c28-38 64-38 91 0m104 0c28-38 64-38 91 0" fill="none" stroke="url(#art-highlight)" strokeWidth="5" strokeLinecap="round" />
        </g>
      );
    case "accessibility":
      return (
        <g>
          <GlassPanel x={402} y={112} width={443} height={339}>
            <rect x="433" y="145" width="381" height="270" rx="18" fill="rgba(13,35,45,.28)" stroke="rgba(255,255,255,.36)" />
            <circle cx="522" cy="215" r="30" fill="url(#art-warm)" stroke="rgba(255,255,255,.7)" strokeWidth="2" />
            <path d="M510 253c45-4 72 9 85 43l28 30m-96-71 15 64 61 2m-76-63-31 40-30 2m82 19-17 61m-17-61-46 55" fill="none" stroke="url(#art-highlight)" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="602" cy="360" r="19" fill="none" stroke="rgba(255,255,255,.78)" strokeWidth="4" />
            <path d="M670 193h103m-103 18h70M670 260h103m-103 18h76M670 327h103m-103 18h56" stroke="#fff" strokeOpacity=".62" strokeWidth="5" strokeLinecap="round" />
            <circle cx="766" cy="169" r="11" fill="url(#art-highlight)" />
            <circle cx="766" cy="236" r="11" fill="url(#art-warm)" />
            <circle cx="766" cy="303" r="11" fill="url(#art-highlight)" />
          </GlassPanel>
          <path d="M432 483h392" stroke="url(#art-highlight)" strokeOpacity=".54" strokeWidth="4" strokeLinecap="round" />
          <path d="M485 483v35h44m92-35v35h42" fill="none" stroke="rgba(255,255,255,.58)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case "sessions":
      return (
        <g>
          <g filter="url(#art-shadow)">
            <rect x="407" y="118" width="350" height="243" rx="20" fill="url(#art-metal)" stroke="rgba(255,255,255,.78)" strokeWidth="2" />
            <rect x="424" y="136" width="316" height="203" rx="12" fill="#102a35" stroke="rgba(255,255,255,.4)" />
            <rect x="443" y="157" width="123" height="74" rx="12" fill="url(#art-warm)" opacity=".72" />
            <path d="M459 213v-14l20-16 19 12 28-28 23 20" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="579" y="157" width="142" height="12" rx="6" fill="#fff" opacity=".6" />
            <rect x="579" y="181" width="114" height="9" rx="5" fill="#fff" opacity=".35" />
            <rect x="579" y="202" width="130" height="9" rx="5" fill="#fff" opacity=".35" />
            <path d="M551 362h63l20 32H531z" fill="url(#art-metal)" />
            <rect x="710" y="281" width="126" height="220" rx="23" fill="url(#art-metal)" stroke="rgba(255,255,255,.76)" strokeWidth="2" />
            <rect x="722" y="300" width="102" height="178" rx="15" fill="#112933" />
            <circle cx="773" cy="383" r="34" fill="url(#art-highlight)" opacity=".65" />
            <path d="m758 383 11 11 22-25" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="773" cy="488" r="5" fill="#fff" opacity=".8" />
          </g>
        </g>
      );
    case "pricing":
      return (
        <g>
          <g transform="rotate(-9 534 285)" filter="url(#art-shadow)">
            <path d="M420 172h223l76 75-202 204-97-96z" fill="url(#art-panel)" stroke="rgba(255,255,255,.76)" strokeWidth="2" />
            <circle cx="470" cy="218" r="13" fill="#102832" stroke="rgba(255,255,255,.78)" strokeWidth="3" />
            <path d="m493 261 39-39m-14 68 51-51m-27 78 57-57m-29 83 63-63" stroke="rgba(255,255,255,.55)" strokeWidth="6" strokeLinecap="round" />
            <path d="m648 150 102 34 15 101-83-14z" fill="url(#art-warm)" stroke="rgba(255,255,255,.75)" strokeWidth="2" />
            <circle cx="686" cy="190" r="11" fill="#102832" stroke="#fff" strokeWidth="2" />
            <path d="M691 225c15-17 42-18 55-4 15 17 4 38-17 43-18 4-24 19-12 29m15 14v2" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
          </g>
          <path d="M753 420h76m-76 18h58m-58 18h68" stroke="#fff" strokeOpacity=".58" strokeWidth="5" strokeLinecap="round" />
          <circle cx="786" cy="501" r="21" fill="url(#art-highlight)" />
        </g>
      );
    case "settings":
      return (
        <g>
          <g filter="url(#art-shadow)">
            <path d="M302 159q0-30 30-30h419q30 0 30 30v277q0 30-30 30H332q-30 0-30-30z" fill="url(#art-metal)" stroke="rgba(255,255,255,.78)" strokeWidth="3" />
            <path d="M319 177q0-18 18-18h389q18 0 18 18v236q0 18-18 18H337q-18 0-18-18z" fill="url(#art-vessel)" stroke="rgba(15,35,44,.55)" strokeWidth="2" />
            <path d="M343 190h377v29H343z" fill="url(#art-glass)" stroke="rgba(255,255,255,.48)" />
            <circle cx="360" cy="204" r="5" fill="var(--ui-accent)" /><circle cx="378" cy="204" r="5" fill="url(#art-highlight)" />
            <path d="M397 202h146m-146 8h90" stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" />
            <rect x="343" y="235" width="173" height="144" rx="12" fill="rgba(6,23,32,.34)" stroke="rgba(255,255,255,.34)" />
            <path d="M358 352h143M358 323h143M358 294h143M358 265h143" stroke="rgba(255,255,255,.18)" strokeWidth="1.5" />
            <path d="M366 346 393 325l28 8 34-39 33 12" fill="none" stroke="var(--section-highlight)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <g fill="url(#art-highlight)" stroke="rgba(255,255,255,.72)" strokeWidth="1.5">
              <circle cx="393" cy="325" r="5" /><circle cx="421" cy="333" r="5" /><circle cx="455" cy="294" r="5" /><circle cx="488" cy="306" r="5" />
            </g>
            <rect x="531" y="235" width="189" height="144" rx="12" fill="rgba(6,23,32,.34)" stroke="rgba(255,255,255,.34)" />
            <circle cx="625" cy="307" r="52" fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="12" />
            <circle cx="625" cy="307" r="52" fill="none" stroke="url(#art-highlight)" strokeWidth="12" strokeDasharray="238 88" strokeLinecap="round" transform="rotate(-92 625 307)" />
            <circle cx="625" cy="307" r="35" fill="url(#art-glass)" stroke="rgba(255,255,255,.44)" strokeWidth="2" />
            <path d="m610 308 11 11 21-27" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M358 398h112m13 0h64m13 0h61m13 0h70" stroke="rgba(255,255,255,.64)" strokeWidth="4" strokeLinecap="round" />
            <g fill="url(#art-warm)">
              <circle cx="358" cy="398" r="4" /><circle cx="483" cy="398" r="4" /><circle cx="560" cy="398" r="4" /><circle cx="634" cy="398" r="4" />
            </g>
            <g fill="rgba(255,255,255,.78)" stroke="rgba(40,60,68,.42)">
              <circle cx="324" cy="181" r="4" /><circle cx="759" cy="181" r="4" />
              <circle cx="324" cy="414" r="4" /><circle cx="759" cy="414" r="4" />
            </g>
          </g>
          <g fill="url(#art-metal)" stroke="rgba(255,255,255,.62)" strokeWidth="2">
            <rect x="354" y="482" width="104" height="30" rx="9" />
            <rect x="473" y="482" width="104" height="30" rx="9" />
            <rect x="592" y="482" width="104" height="30" rx="9" />
          </g>
          <g fill="var(--ui-accent)">
            <circle cx="376" cy="497" r="5" /><circle cx="495" cy="497" r="5" /><circle cx="614" cy="497" r="5" />
          </g>
          <path d="M405 497h37m82 0h37m82 0h37" stroke="rgba(255,255,255,.72)" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "notifications":
      return (
        <g>
          <g filter="url(#art-shadow)">
            <rect x="430" y="125" width="400" height="84" rx="18" fill="url(#art-panel)" stroke="rgba(255,255,255,.62)" />
            <circle cx="472" cy="167" r="23" fill="url(#art-highlight)" />
            <path d="M466 171v-8c0-10 12-10 12 0v8l5 7h-22z" fill="#fff" />
            <path d="M513 155h267m-267 18h194" stroke="#fff" strokeOpacity=".59" strokeWidth="5" strokeLinecap="round" />
            <rect x="454" y="228" width="375" height="73" rx="16" fill="url(#art-glass)" stroke="rgba(255,255,255,.48)" />
            <circle cx="486" cy="264" r="15" fill="url(#art-warm)" /><path d="M517 255h263m-263 17h190" stroke="#fff" strokeOpacity=".59" strokeWidth="5" strokeLinecap="round" />
            <rect x="478" y="321" width="345" height="73" rx="16" fill="url(#art-glass)" stroke="rgba(255,255,255,.36)" />
            <circle cx="510" cy="357" r="15" fill="url(#art-highlight)" /><path d="M541 348h244m-244 17h158" stroke="#fff" strokeOpacity=".53" strokeWidth="5" strokeLinecap="round" />
          </g>
          <path d="M681 138c-24-23-24-60 0-83m25 64c-13-13-13-33 0-46m24 30c-4-4-4-10 0-14" fill="none" stroke="#fff" strokeOpacity=".72" strokeWidth="4" strokeLinecap="round" />
          <circle cx="784" cy="119" r="11" fill="url(#art-warm)" />
        </g>
      );
    default:
      return (
        <g>
          <GlassPanel x={408} y={116} width={438} height={337}>
            <rect x="440" y="149" width="374" height="62" rx="14" fill="url(#art-warm)" opacity=".8" />
            <path d="M467 176h218m-218 15h130" stroke="#fff" strokeOpacity=".72" strokeWidth="5" strokeLinecap="round" />
            <rect x="442" y="231" width="166" height="181" rx="14" fill="rgba(13,35,45,.28)" />
            <rect x="625" y="231" width="188" height="181" rx="14" fill="rgba(13,35,45,.28)" />
            <path d="M463 264h117m-117 20h96m-96 37h117m-117 20h81m-81 38h117m-117 20h74" stroke="#fff" strokeOpacity=".58" strokeWidth="4" strokeLinecap="round" />
            <circle cx="695" cy="288" r="42" fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="13" />
            <circle cx="695" cy="288" r="42" fill="none" stroke="url(#art-highlight)" strokeWidth="13" strokeDasharray="128 78" strokeLinecap="round" transform="rotate(-90 695 288)" />
            <path d="M649 359h142m-142 18h105" stroke="#fff" strokeOpacity=".53" strokeWidth="4" strokeLinecap="round" />
          </GlassPanel>
          <path d="m475 488 20-25 20 25m104 0 20-25 20 25" fill="none" stroke="url(#art-highlight)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
  }
}

export function SectionBackdrop({ section }: { section: string }) {
  const route = section.replace(/\/+$/, "") || "/";
  const artwork = sectionArtworks[route] ?? sectionArtworks["/"];

  return (
    <div className="section-backdrop" data-artwork={artwork.key} aria-hidden="true">
      <svg className="section-backdrop__drawing" viewBox="0 0 900 620" preserveAspectRatio="xMidYMid slice" fill="none">
        <defs>
          <linearGradient id="art-panel" x1="430" y1="110" x2="790" y2="465" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--section-highlight)" stopOpacity=".56" />
            <stop offset=".48" stopColor="var(--section-glow)" stopOpacity=".38" />
            <stop offset="1" stopColor="var(--section-depth)" stopOpacity=".62" />
          </linearGradient>
          <linearGradient id="art-glass" x1="470" y1="120" x2="760" y2="310" gradientUnits="userSpaceOnUse">
            <stop stopColor="#f4fbff" stopOpacity=".48" />
            <stop offset="1" stopColor="var(--section-highlight)" stopOpacity=".16" />
          </linearGradient>
          <linearGradient id="art-highlight" x1="455" y1="145" x2="765" y2="460" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--section-highlight)" />
            <stop offset=".55" stopColor="var(--section-glow)" />
            <stop offset="1" stopColor="var(--ui-accent)" />
          </linearGradient>
          <linearGradient id="art-warm" x1="485" y1="155" x2="720" y2="438" gradientUnits="userSpaceOnUse">
            <stop stopColor="#fff0bd" stopOpacity=".95" />
            <stop offset=".52" stopColor="var(--ui-accent)" stopOpacity=".92" />
            <stop offset="1" stopColor="var(--section-glow)" />
          </linearGradient>
          <linearGradient id="art-card" x1="455" y1="160" x2="755" y2="340" gradientUnits="userSpaceOnUse">
            <stop stopColor="#eff9ff" stopOpacity=".72" />
            <stop offset=".56" stopColor="var(--section-glow)" stopOpacity=".44" />
            <stop offset="1" stopColor="var(--ui-accent)" stopOpacity=".7" />
          </linearGradient>
          <linearGradient id="art-metal" x1="455" y1="140" x2="786" y2="475" gradientUnits="userSpaceOnUse">
            <stop stopColor="#f6fbff" stopOpacity=".94" />
            <stop offset=".5" stopColor="#9bb6bf" stopOpacity=".82" />
            <stop offset="1" stopColor="#526f78" stopOpacity=".95" />
          </linearGradient>
          <linearGradient id="art-vessel" x1="500" y1="320" x2="600" y2="410" gradientUnits="userSpaceOnUse">
            <stop stopColor="#d7e8eb" stopOpacity=".9" />
            <stop offset=".38" stopColor="var(--ui-accent)" stopOpacity=".78" />
            <stop offset="1" stopColor="#193944" stopOpacity=".94" />
          </linearGradient>
          <linearGradient id="art-counter" x1="430" y1="380" x2="780" y2="450" gradientUnits="userSpaceOnUse">
            <stop stopColor="#f5fbff" stopOpacity=".8" />
            <stop offset=".48" stopColor="var(--section-glow)" stopOpacity=".58" />
            <stop offset="1" stopColor="#49636b" stopOpacity=".88" />
          </linearGradient>
          <linearGradient id="art-wall" x1="415" y1="110" x2="815" y2="390" gradientUnits="userSpaceOnUse">
            <stop stopColor="#f1fafc" stopOpacity=".32" />
            <stop offset=".55" stopColor="var(--section-glow)" stopOpacity=".22" />
            <stop offset="1" stopColor="var(--section-depth)" stopOpacity=".44" />
          </linearGradient>
          <linearGradient id="art-plate" x1="630" y1="300" x2="810" y2="465" gradientUnits="userSpaceOnUse">
            <stop stopColor="#f9fcff" />
            <stop offset=".65" stopColor="#b6c8c8" />
            <stop offset="1" stopColor="#6d8585" />
          </linearGradient>
          <radialGradient id="art-food" cx="0" cy="0" r="1" gradientTransform="matrix(0 70 -90 0 719 367)" gradientUnits="userSpaceOnUse">
            <stop stopColor="#d2e99b" /><stop offset=".52" stopColor="#86a757" /><stop offset="1" stopColor="#415943" />
          </radialGradient>
          <filter id="art-shadow" x="-.25" y="-.25" width="1.5" height="1.7" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceAlpha" stdDeviation="10" />
            <feOffset dy="16" />
            <feComponentTransfer><feFuncA type="linear" slope=".34" /></feComponentTransfer>
            <feMerge><feMergeNode /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <pattern id="art-grain" width="18" height="18" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="3" r="1" fill="#fff" fillOpacity=".3" />
            <circle cx="12" cy="12" r=".7" fill="#fff" fillOpacity=".2" />
          </pattern>
        </defs>
        <Environment scene={artwork.scene} />
        <rect width="900" height="620" fill="url(#art-grain)" opacity=".08" />
        <g transform={artwork.scene === "kitchen" ? "translate(0 -170)" : undefined}>
          <Scene scene={artwork.scene} />
        </g>
      </svg>
    </div>
  );
}
