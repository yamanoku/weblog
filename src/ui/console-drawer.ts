// Narrow console nav. The same aside is a sidebar above 48rem and a drawer at or below it.
// Popover is added only while it is a drawer, so the first HTML and a wide viewport stay in flow.
// Types stay local: this package typechecks without the DOM library.

const narrowQuery = "(max-width: 48rem)";

type DrawerListener = (event: DrawerEvent) => void;

type DrawerEvent = {
  key?: string;
  target?: unknown;
  preventDefault(): void;
};

type DrawerList = {
  addEventListener(type: string, listener: DrawerListener, capture?: boolean): void;
  removeEventListener(type: string, listener: DrawerListener, capture?: boolean): void;
};

type DrawerBox = {
  left: number;
  right: number;
  width: number;
};

type DrawerNode = {
  contains(other: unknown): boolean;
  isConnected: boolean;
};

type DrawerElement = DrawerNode &
  DrawerList & {
    classList: { add(name: string): void; remove(name: string): void };
    inert: boolean;
    style: { setProperty(name: string, value: string): void };
    querySelector(selector: string): DrawerElement | null;
    setAttribute(name: string, value: string): void;
    removeAttribute(name: string): void;
    getAttribute(name: string): string | null;
    matches(selector: string): boolean;
    showPopover(): void;
    hidePopover(): void;
    focus(options?: { preventScroll?: boolean }): void;
    scrollTo(options: { left: number; behavior: "auto" | "instant" }): void;
    offsetWidth: number;
    scrollLeft: number;
    getBoundingClientRect(): DrawerBox;
  };

type DrawerQuery = {
  matches: boolean;
  addEventListener(type: "change", listener: () => void): void;
  removeEventListener(type: "change", listener: () => void): void;
};

type DrawerEntry = { intersectionRatio: number };

type DrawerObserver = { observe(target: DrawerElement): void; disconnect(): void };

export type DrawerHost = {
  innerWidth: number;
  matchMedia(query: string): DrawerQuery;
  document: DrawerList & { activeElement: unknown };
  requestAnimationFrame(callback: () => void): void;
  IntersectionObserver: new (
    callback: (entries: DrawerEntry[]) => void,
    options: { root: DrawerElement; threshold: number[] },
  ) => DrawerObserver;
  CSS: { supports(property: string, value: string): boolean };
};

export function bindConsoleDrawer(root: DrawerElement, host: DrawerHost): () => void {
  const menu = root.querySelector(".console-menu");
  const drawer = root.querySelector("#console-drawer");
  const scroller = drawer?.querySelector(".console-drawer-scroller") ?? null;
  const sheet = drawer?.querySelector(".console-drawer-sheet") ?? null;
  const closeBtn = drawer?.querySelector(".console-drawer-close") ?? null;
  const work = root.querySelector(".console-work");
  const skip = root.querySelector(".skip");
  if (!menu || !drawer || !scroller || !sheet || !closeBtn || !work) return () => {};

  const query = host.matchMedia(narrowQuery);
  let settledOpen = false;
  let accept = false;
  let restoreFocus = true;
  let generation = 0;
  let observer: DrawerObserver | null = null;

  const setInert = (on: boolean) => {
    work.inert = on;
    menu.inert = on;
    if (skip) skip.inert = on;
  };

  const finishClose = () => {
    settledOpen = false;
    accept = false;
    generation += 1;
    if (drawer.isConnected && drawer.matches(":popover-open")) drawer.hidePopover();
    setInert(false);
    drawer.removeAttribute("aria-modal");
    menu.setAttribute("aria-expanded", "false");
    if (restoreFocus && menu.isConnected) menu.focus();
    restoreFocus = true;
  };

  const onDrawerOpened = () => {
    if (!accept) return;
    settledOpen = true;
    menu.setAttribute("aria-expanded", "true");
  };

  const onDrawerClosed = () => {
    if (!accept || !settledOpen) return;
    finishClose();
  };

  const ensureObserver = () => {
    if (observer) return;
    observer = new host.IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry) return;
        const visibleThreshold = Math.min(1, Math.max(1 / host.innerWidth, 0.001));
        if (entry.intersectionRatio < visibleThreshold) onDrawerClosed();
        if (entry.intersectionRatio >= 0.99) onDrawerOpened();
      },
      { root: drawer, threshold: [0.001, 1] },
    );
    observer.observe(sheet);
  };

  const scrollClosed = () => {
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: "auto" });
  };

  const openDrawer = async () => {
    if (!query.matches || drawer.matches(":popover-open")) return;
    const token = ++generation;
    ensureObserver();
    accept = false;
    restoreFocus = true;
    drawer.showPopover();
    setInert(true);
    drawer.setAttribute("aria-modal", "true");
    if (!host.CSS.supports("scroll-initial-target", "nearest")) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: "instant" });
      await new Promise<void>((resolve) => {
        host.requestAnimationFrame(() => host.requestAnimationFrame(() => resolve()));
      });
    }
    if (token !== generation) return;
    scroller.scrollTo({ left: 0, behavior: "auto" });
    accept = true;
    if (!sheet.contains(host.document.activeElement)) closeBtn.focus({ preventScroll: true });
    host.requestAnimationFrame(() => {
      if (token !== generation || !accept || settledOpen) return;
      const panel = sheet.getBoundingClientRect();
      const frame = drawer.getBoundingClientRect();
      if (panel.width > 0 && panel.left >= frame.left - 1 && panel.right <= frame.right + 1) {
        onDrawerOpened();
      }
    });
  };

  const closeDrawer = () => {
    if (!drawer.matches(":popover-open")) return;
    if (!settledOpen) {
      finishClose();
      return;
    }
    scrollClosed();
  };

  const arm = () => {
    root.classList.add("console-drawer-ready");
    drawer.setAttribute("popover", "manual");
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-label", "操作");
  };

  const disarm = () => {
    generation += 1;
    settledOpen = false;
    accept = false;
    restoreFocus = false;
    if (drawer.isConnected && drawer.matches(":popover-open")) drawer.hidePopover();
    drawer.removeAttribute("popover");
    drawer.removeAttribute("role");
    drawer.removeAttribute("aria-modal");
    drawer.removeAttribute("aria-label");
    if (work.isConnected) setInert(false);
    menu.setAttribute("aria-expanded", "false");
    root.classList.remove("console-drawer-ready");
  };

  const sync = () => {
    if (query.matches) arm();
    else disarm();
  };

  const onMenu = () => {
    void openDrawer();
  };
  const onClose = () => {
    closeDrawer();
  };
  const onDrawerClick = (event: DrawerEvent) => {
    if (sheet.contains(event.target)) return;
    closeDrawer();
  };
  const onKey = (event: DrawerEvent) => {
    if (event.key !== "Escape" || !drawer.getAttribute("aria-modal")) return;
    event.preventDefault();
    closeDrawer();
  };
  const onNavClick = (event: DrawerEvent) => {
    const target = event.target;
    if (!isElementTarget(target) || !target.closest("a")) return;
    restoreFocus = false;
    // In-app navigation keeps this document. Waiting on the scroll observer leaves the panel up.
    if (drawer.matches(":popover-open")) finishClose();
  };
  const onNavigate = () => {
    restoreFocus = false;
    if (drawer.matches(":popover-open")) finishClose();
  };
  const onScroll = () => {
    const width = sheet.offsetWidth;
    const ratio = width === 0 ? 0 : 1 - scroller.scrollLeft / width;
    drawer.style.setProperty("--drawer-backdrop", String(ratio));
  };

  menu.addEventListener("click", onMenu);
  closeBtn.addEventListener("click", onClose);
  drawer.addEventListener("click", onDrawerClick);
  host.document.addEventListener("keydown", onKey);
  sheet.addEventListener("click", onNavClick, true);
  root.addEventListener("console-navigate", onNavigate);
  query.addEventListener("change", sync);
  if (!host.CSS.supports("animation-timeline", "scroll()")) {
    scroller.addEventListener("scroll", onScroll);
  }
  sync();

  return () => {
    disarm();
    observer?.disconnect();
    observer = null;
    menu.removeEventListener("click", onMenu);
    closeBtn.removeEventListener("click", onClose);
    drawer.removeEventListener("click", onDrawerClick);
    host.document.removeEventListener("keydown", onKey);
    sheet.removeEventListener("click", onNavClick, true);
    root.removeEventListener("console-navigate", onNavigate);
    query.removeEventListener("change", sync);
    scroller.removeEventListener("scroll", onScroll);
  };
}

function isElementTarget(target: unknown): target is { closest(selector: string): unknown } {
  return typeof target === "object" && target !== null && "closest" in target;
}
