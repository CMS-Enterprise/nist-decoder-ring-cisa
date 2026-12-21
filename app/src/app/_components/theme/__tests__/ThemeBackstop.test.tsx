/**
 * The backstop to the <head> script: on mount it applies the stored theme, which is what
 * a not-found page needs, since the head script never runs there.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

import ThemeBackstop from "../ThemeBackstop";
import { THEME_KEY } from "../theme";

let systemDark = false;
const addListener = vi.fn();

beforeEach(() => {
  systemDark = false;
  addListener.mockClear();
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      get matches() {
        return systemDark;
      },
      addEventListener: addListener,
    })),
  );
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
  delete (window as { __decoderRingThemeListener?: boolean })
    .__decoderRingThemeListener;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const theme = () => document.documentElement.dataset.theme;

describe("ThemeBackstop", () => {
  it("applies a stored Dark on mount when the head script never ran", () => {
    window.localStorage.setItem(THEME_KEY, "dark");
    const { container } = render(<ThemeBackstop />);
    expect(theme()).toBe("dark");
    expect(container).toBeEmptyDOMElement();
  });

  it("follows the system when nothing is stored", () => {
    systemDark = true;
    render(<ThemeBackstop />);
    expect(theme()).toBe("dark");
  });

  it("adds no second listener where the head script already ran", () => {
    (
      window as { __decoderRingThemeListener?: boolean }
    ).__decoderRingThemeListener = true;
    window.localStorage.setItem(THEME_KEY, "light");
    render(<ThemeBackstop />);
    expect(theme()).toBe("light");
    expect(addListener).not.toHaveBeenCalled();
  });
});
