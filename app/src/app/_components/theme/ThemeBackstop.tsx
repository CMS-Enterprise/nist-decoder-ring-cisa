"use client";

import { useEffect } from "react";

import { applyTheme, THEME_KEY } from "./theme";

/**
 * Applies the stored theme once the page mounts, behind the <head> script. On a not-found
 * page Next sends the root layout's <head> script only in the React payload, and React
 * inserts it on the client, where a script never runs, so the page stayed light with Dark
 * chosen. Where the head script did run, this sets the same attribute again and adds no
 * listener (applyTheme adds its listeners once per page).
 */
export default function ThemeBackstop() {
  useEffect(() => {
    applyTheme(THEME_KEY);
  }, []);
  return null;
}
