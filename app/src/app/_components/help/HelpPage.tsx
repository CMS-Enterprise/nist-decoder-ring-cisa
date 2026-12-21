import {
  Download,
  Filter,
  LayoutGrid,
  MessageCircle,
  type LucideIcon,
  PanelsTopLeft,
  Search,
} from "lucide-react";
import { type ReactNode, Suspense } from "react";

import ChipLegend from "~/app/_components/decoder-ring/ChipLegend";
import ThemeToggle from "~/app/_components/theme/ThemeToggle";
import { help, type HelpTask } from "~/config/help";
import BackLink from "./BackLink";
import Glossary from "./Glossary";

const ICONS: Record<HelpTask, LucideIcon> = {
  diagram: LayoutGrid,
  filter: Filter,
  search: Search,
  control: PanelsTopLeft,
  export: Download,
};

/** `**Name**` in the help text marks a name shown in the app. */
const withNames = (text: string) =>
  text.split("**").map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="text-ink font-semibold">
        {part}
      </strong>
    ) : (
      part
    ),
  );

const NAV = "text-accent block rounded py-1 font-semibold hover:underline";
const NAV_SUB = "text-ink-muted hover:text-ink block py-1 hover:underline";

function Card({
  id,
  icon: Icon,
  title,
  points,
  children,
}: {
  id?: string;
  icon: LucideIcon;
  title: string;
  points: string[];
  children?: ReactNode;
}) {
  return (
    <li
      id={id}
      className="border-border bg-surface m-0 scroll-mt-4 rounded-xl border p-4"
    >
      <h3 className="text-ink m-0 flex items-center gap-2.5 text-base font-bold">
        <span className="bg-accent-subtle text-accent flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
          <Icon size={17} aria-hidden="true" />
        </span>
        {title}
      </h3>
      {points.map((point) => (
        <p
          key={point}
          className="text-ink-muted mt-2 mb-0 text-sm leading-snug"
        >
          {withNames(point)}
        </p>
      ))}
      {children}
    </li>
  );
}

function ContactLink() {
  const { label, href, address } = help.contact;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      <a
        href={href}
        {...(address ? {} : { target: "_blank", rel: "noopener noreferrer" })}
        className="border-accent/45 text-accent hover:border-accent hover:text-accent-strong rounded-full border px-3 py-1 font-semibold whitespace-nowrap"
      >
        {label}
        {!address && <span className="sr-only"> (opens in a new tab)</span>}
      </a>
      {address && (
        <span className="text-ink-muted break-all select-all">{address}</span>
      )}
    </div>
  );
}

/** How to use the app, and what its terms mean. The words are in ~/config/help. */
export default function HelpPage() {
  return (
    <div className="bg-surface-canvas text-ink min-h-screen font-sans">
      <header className="border-border bg-surface border-b px-6 py-4 shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-ink m-0 text-2xl font-black tracking-tight">
            Help
          </h1>
          <div className="flex flex-wrap items-center gap-4">
            <ThemeToggle />
            {/* Reads the URL, which the static prerender needs behind Suspense. */}
            <Suspense fallback={null}>
              <BackLink />
            </Suspense>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[83rem] gap-x-8 gap-y-4 px-6 py-6 md:grid-cols-[10rem_minmax(0,1fr)]">
        <nav
          aria-label="On this page"
          className="flex flex-wrap gap-x-4 self-start text-sm md:sticky md:top-6 md:block"
        >
          <a href="#guide" className={NAV}>
            Guide
          </a>
          <a href="#contact" className={NAV}>
            Contact us
          </a>
          <a href="#glossary" className={NAV}>
            Glossary
          </a>
          <ul className="border-border m-0 hidden list-none border-l p-0 pl-3 md:block">
            {help.glossary.map(({ id, title }) => (
              <li key={id}>
                <a href={`#${id}`} className={NAV_SUB}>
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <main data-help className="flex min-w-0 flex-col gap-8">
          <section
            id="guide"
            aria-labelledby="guide-heading"
            className="scroll-mt-4"
          >
            <h2
              id="guide-heading"
              className="text-ink m-0 text-xl font-bold tracking-tight"
            >
              Guide
            </h2>
            <p className="text-ink-muted mt-1 mb-0 text-sm">{help.intro}</p>
            <ul className="m-0 mt-4 grid list-none gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3">
              {help.guide.map(({ task, title, points }) => (
                <Card
                  key={task}
                  icon={ICONS[task]}
                  title={title}
                  points={points}
                >
                  {task === "diagram" && (
                    <ChipLegend className="mt-3 flex-col gap-1.5" />
                  )}
                </Card>
              ))}
              <Card
                id="contact"
                icon={MessageCircle}
                title="Contact us"
                points={help.contact.points}
              >
                <ContactLink />
              </Card>
            </ul>
          </section>

          <section
            id="glossary"
            aria-labelledby="glossary-heading"
            className="scroll-mt-4"
          >
            <h2
              id="glossary-heading"
              className="text-ink m-0 text-xl font-bold tracking-tight"
            >
              Glossary
            </h2>
            <Glossary />
          </section>
        </main>
      </div>
    </div>
  );
}
