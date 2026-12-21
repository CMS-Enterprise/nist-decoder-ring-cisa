import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";

let mockChanges: ReturnType<typeof vi.fn>;

vi.mock("~/trpc/react", () => ({
  api: {
    decoder: {
      getReleaseChanges: {
        get useQuery() {
          return mockChanges;
        },
      },
    },
  },
}));

import ReleaseChangesPage from "../ReleaseChangesPage";

const CHANGES = {
  catalog: "NIST SP 800-53 Rev 5",
  catalogVersion: "800-53r5.2.0",
  releaseDate: new Date("2025-08-26T14:33:16.000Z"),
  previousRelease: "5.1.1+u4",
  added: ["SA-15(13)", "SA-24", "SI-02(07)"],
  dropped: ["SC-03(02)"],
  withdrawn: [
    {
      controlNumber: "AC-02(10)",
      successors: [
        {
          controlNumber: "AC-02",
          kind: "incorporated-into",
          family: false,
          part: "ac-2_smt.k",
        },
      ],
    },
    {
      controlNumber: "AC-03(06)",
      successors: [
        {
          controlNumber: "MP-04",
          kind: "incorporated-into",
          family: false,
          part: null,
        },
        {
          controlNumber: "SC-28",
          kind: "incorporated-into",
          family: false,
          part: null,
        },
      ],
    },
    {
      controlNumber: "SA-12",
      successors: [
        {
          controlNumber: "SR",
          kind: "incorporated-into",
          family: true,
          part: null,
        },
      ],
    },
    { controlNumber: "SC-42(03)", successors: [] },
  ],
};

beforeEach(() => {
  mockChanges = vi.fn(() => ({ data: CHANGES, isLoading: false, error: null }));
});

describe("ReleaseChangesPage", () => {
  it("links to the help page", () => {
    render(<ReleaseChangesPage />);
    expect(screen.getByRole("link", { name: "Help" })).toHaveAttribute(
      "href",
      "/help",
    );
  });

  it("states the release and what it is compared with", () => {
    render(<ReleaseChangesPage />);
    expect(screen.getByRole("main")).toHaveTextContent(
      "NIST SP 800-53 Rev 5, catalog version 800-53r5.2.0, released 2025-08-26.",
    );
    expect(screen.getByRole("main")).toHaveTextContent("release 5.1.1+u4");
  });

  it("links each added control to its page, grouped by family", () => {
    render(<ReleaseChangesPage />);
    const added = screen.getByRole("region", {
      name: "Added since 5.1.1+u4 (3)",
    });
    expect(within(added).getByRole("link", { name: "SA-24" })).toHaveAttribute(
      "href",
      "/control/SA-24",
    );
    expect(
      within(added).getByRole("link", { name: "SA-15(13)" }),
    ).toHaveAttribute("href", "/control/SA-15?enh=13");
    expect(within(added).getByText("SI")).toBeInTheDocument();
  });

  it("lists dropped controls without links, since the catalog no longer has them", () => {
    render(<ReleaseChangesPage />);
    const dropped = screen.getByRole("region", {
      name: "Dropped since 5.1.1+u4 (1)",
    });
    expect(within(dropped).getByText("SC-03(02)")).toBeInTheDocument();
    expect(within(dropped).queryByRole("link")).not.toBeInTheDocument();
  });

  it("lists each withdrawn control with where its content went", () => {
    render(<ReleaseChangesPage />);
    const withdrawn = screen.getByRole("region", {
      name: "All withdrawn controls in NIST SP 800-53 Rev 5 (4)",
    });
    expect(withdrawn.querySelector("details")).not.toHaveAttribute("open");
    expect(
      within(withdrawn).getByRole("link", { name: "AC-02(10)" }),
    ).toHaveAttribute("href", "/control/AC-02?enh=10");
    expect(
      within(withdrawn).getByRole("link", { name: "AC-02k" }),
    ).toHaveAttribute("href", "/control/AC-02?item=k");
    const split = within(withdrawn).getByText("AC-03(06)").closest("li")!;
    expect(split).toHaveTextContent(
      "AC-03(06) incorporated into MP-04; incorporated into SC-28",
    );
    expect(
      within(withdrawn).getByText(/incorporated into the SR family/),
    ).toBeInTheDocument();
    expect(
      within(withdrawn).getByText("SC-42(03)").closest("li"),
    ).toHaveTextContent("SC-42(03) withdrawn");
  });

  it("says so when no earlier release is recorded", () => {
    mockChanges = vi.fn(() => ({
      data: {
        ...CHANGES,
        previousRelease: null,
        added: [],
        dropped: [],
        withdrawn: [],
      },
      isLoading: false,
      error: null,
    }));
    render(<ReleaseChangesPage />);
    expect(
      screen.getByText(/No earlier release is recorded/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("shows the error when the release fails to load", () => {
    mockChanges = vi.fn(() => ({
      data: undefined,
      isLoading: false,
      error: { message: "boom" },
    }));
    render(<ReleaseChangesPage />);
    expect(screen.getByText("Failed to load the release")).toBeInTheDocument();
  });
});
