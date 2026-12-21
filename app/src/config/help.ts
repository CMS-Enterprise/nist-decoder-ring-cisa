import { REPOSITORY_URL } from "./repository";

/** The help page's words: like product.ts, what the shared page fills its slots with. */
export type HelpTask = "diagram" | "filter" | "search" | "control" | "export";

export interface HelpContent {
  intro: string;
  /** `**Name**` marks a name shown in the app. */
  guide: { task: HelpTask; title: string; points: string[] }[];
  contact: {
    points: string[];
    label: string;
    href: string;
    /** Shown to copy, for a computer with no mail app. */
    address?: string;
  };
  /** Each group is alphabetical. */
  glossary: {
    id: string;
    title: string;
    terms: { term: string; meaning: string }[];
  }[];
}

export const help: HelpContent = {
  intro:
    "See which NIST SP 800-53 controls support CISA's Zero Trust Maturity Model, and what guidance goes with them.",
  guide: [
    {
      task: "diagram",
      title: "Read the diagram",
      points: [
        "Each column is a family and each chip is a control. Color shows where its Zero Trust mapping sits.",
      ],
    },
    {
      task: "filter",
      title: "Filter",
      points: [
        "Narrow by **Pillar**, **Maturity**, **ZT Designation**, **Baseline**, **Family** or **Status**. A control also matches through its enhancements.",
        "**Collapse to matches** hides the rest. Share the page's address to share your view.",
      ],
    },
    {
      task: "search",
      title: "Search",
      points: [
        "Enter a control number, such as AC-17, or an exact word or phrase from a control's name, text or guidance.",
        "**Search withdrawn controls** adds the ones NIST has withdrawn.",
      ],
    },
    {
      task: "control",
      title: "Read a control",
      points: [
        "**Left:** the NIST control. **Right:** its Zero Trust mapping and guidance.",
        "Teal tabs are enhancements with a mapping. Tabs marked **new** were added in this release.",
      ],
    },
    {
      task: "export",
      title: "Copy or export",
      points: [
        "In a control, **Copy Guidance Text** copies plain text and **Export** downloads Excel or Word.",
        "Above the diagram, **Export** covers many controls at once and keeps your filters.",
      ],
    },
  ],
  contact: {
    points: [
      "**Something wrong in a control?** Open it and use **Suggest a correction**. Select text first to quote it.",
      "**Anything else?** Open an issue on GitHub. Issues are public and need a GitHub account.",
    ],
    label: "Open an issue",
    href: `${REPOSITORY_URL}/issues/new/choose`,
  },
  glossary: [
    {
      id: "acronyms",
      title: "Acronyms",
      terms: [
        {
          term: "CISA",
          meaning:
            "Cybersecurity and Infrastructure Security Agency. Publishes the Zero Trust Maturity Model.",
        },
        {
          term: "DOI",
          meaning:
            "Digital Object Identifier. A permanent ID that links to a publication.",
        },
        {
          term: "FIPS 199",
          meaning:
            "The federal standard for categorizing information and systems as low, moderate or high impact, by the harm a breach could cause.",
        },
        {
          term: "NIST",
          meaning:
            "National Institute of Standards and Technology. Publishes SP 800-53.",
        },
        {
          term: "OMB",
          meaning:
            "Office of Management and Budget. Issues federal Zero Trust policy.",
        },
        {
          term: "SP 800-53",
          meaning:
            "NIST Special Publication 800-53, its catalog of security and privacy controls.",
        },
        {
          term: "ZT",
          meaning:
            "Zero Trust. Nothing is trusted just for being on the network, and every request for access is verified.",
        },
        {
          term: "ZTMM",
          meaning:
            "Zero Trust Maturity Model. CISA's model for how agencies progress toward Zero Trust.",
        },
      ],
    },
    {
      id: "zero-trust-terms",
      title: "Zero Trust terms",
      terms: [
        {
          term: "Cross-cutting",
          meaning:
            "Three capabilities that support every pillar: Visibility and Analytics, Automation and Orchestration, and Governance.",
        },
        {
          term: "Designation",
          meaning:
            "How a control relates to a function in CISA's mapping. Key directly provides it, Supporting enhances it or helps meet it, and Informative defines or directs how to implement it.",
        },
        {
          term: "Function",
          meaning:
            "A specific capability within a pillar, such as Access Management in Identity.",
        },
        {
          term: "Maturity",
          meaning:
            "The stage a function has reached: Traditional, Initial, Advanced, then Optimal.",
        },
        {
          term: "Pillar",
          meaning:
            "One of the model's five areas: Identity, Devices, Networks, Applications and Workloads, and Data.",
        },
        {
          term: "Status",
          meaning:
            "Whether a control, its enhancements, both or neither are in CISA's mapping.",
        },
      ],
    },
    {
      id: "control-terms",
      title: "Control terms",
      terms: [
        {
          term: "Assessment procedures",
          meaning:
            "How to check a control: what to determine, what to examine, whom to interview and what to test.",
        },
        {
          term: "Baseline",
          meaning:
            "The starting set of controls for a system. Low, Moderate and High follow its FIPS 199 impact level. Privacy applies at any level, to systems that process personal information.",
        },
        {
          term: "Control",
          meaning:
            "A safeguard that protects a system, its information or people's privacy, such as AC-02.",
        },
        {
          term: "Discussion",
          meaning: "Explanatory text NIST gives with a control.",
        },
        {
          term: "Enhancement",
          meaning:
            "Adds to or strengthens a base control, and is numbered in parentheses, such as AC-02(01).",
        },
        {
          term: "Family",
          meaning:
            "A group of related controls, such as AC for Access Control.",
        },
        {
          term: "Frequency",
          meaning:
            "How often to do what a control's statement asks, where it asks for a frequency. Each organization sets the value.",
        },
        {
          term: "Parameter",
          meaning:
            "A value each organization sets or selects, shown in brackets in a control's statement.",
        },
        {
          term: "Withdrawn control",
          meaning:
            "A control NIST has retired. Most link to the controls that took their content.",
        },
      ],
    },
  ],
};
