import { getContext } from "svelte";

type ReadingFace = { readonly current: boolean };

// Absent outside the layout, including component tests. That path keeps the write-host classes.
export function useReading(): ReadingFace {
  return getContext<ReadingFace>("weblog-reading") ?? { current: false };
}
