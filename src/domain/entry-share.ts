export type EntryShareResult = "shared" | "copied" | "cancelled" | "failed";

type ShareNavigator = {
  share?: (data: { title: string; url: string }) => Promise<void>;
  clipboard?: { writeText: (text: string) => Promise<void> };
};

export async function shareEntry(
  browser: ShareNavigator,
  title: string,
  url: string,
): Promise<EntryShareResult> {
  if (typeof browser.share === "function") {
    try {
      await browser.share({ title, url });
      return "shared";
    } catch (error) {
      return error instanceof Error && error.name === "AbortError" ? "cancelled" : "failed";
    }
  }

  try {
    if (!browser.clipboard) return "failed";
    await browser.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}
