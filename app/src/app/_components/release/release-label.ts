/** "2023-09-01": a release's date, in UTC as the catalog states it. */
export const releaseDateLabel = (at: Date): string =>
  at.toISOString().slice(0, 10);
