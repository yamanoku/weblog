// Kind classes sit beside the shared layout class so diary and article can be styled apart.

type EntryKind = "article" | "diary" | "note" | "bookmark" | "page";

export function entryKindClass(kind: EntryKind): string {
  if (kind === "diary") return "entry--diary";
  if (kind === "article") return "entry--article";
  if (kind === "bookmark") return "entry--bookmark";
  return "";
}

export function entryClass(base: string, kind: EntryKind): string {
  const kindClass = entryKindClass(kind);
  return kindClass === "" ? base : `${base} ${kindClass}`;
}
