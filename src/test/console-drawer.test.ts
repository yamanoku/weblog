import assert from "node:assert/strict";
import { test } from "vitest";
import { bindConsoleDrawer, type DrawerHost } from "../ui/console-drawer.ts";

type FakeElement = {
  id: string;
  className: string;
  attrs: Map<string, string>;
  inert: boolean;
  connected: boolean;
  popoverOpen: boolean;
  scrollLeft: number;
  offsetWidth: number;
  box: { left: number; right: number; width: number };
  parent: FakeElement | null;
  children: FakeElement[];
  listeners: Map<string, Array<{ listener: (event: { key?: string; target?: unknown; preventDefault(): void }) => void; capture?: boolean }>>;
  focused: boolean;
  classList: { add(name: string): void; remove(name: string): void };
  isConnected: boolean;
  style: { setProperty(name: string, value: string): void };
  querySelector(selector: string): FakeElement | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  getAttribute(name: string): string | null;
  matches(selector: string): boolean;
  showPopover(): void;
  hidePopover(): void;
  focus(): void;
  scrollTo(options: { left: number }): void;
  getBoundingClientRect(): { left: number; right: number; width: number };
  contains(other: unknown): boolean;
  addEventListener(type: string, listener: (event: { key?: string; target?: unknown; preventDefault(): void }) => void, capture?: boolean): void;
  removeEventListener(type: string, listener: (event: { key?: string; target?: unknown; preventDefault(): void }) => void, capture?: boolean): void;
  closest(selector: string): FakeElement | null;
};

function element(className: string, id = ""): FakeElement {
  const node: FakeElement = {
    id,
    className,
    attrs: new Map(),
    inert: false,
    connected: true,
    popoverOpen: false,
    scrollLeft: 0,
    offsetWidth: 320,
    box: { left: 0, right: 200, width: 200 },
    parent: null,
    children: [],
    listeners: new Map(),
    focused: false,
    classList: {
      add(name) {
        if (!node.className.split(" ").includes(name)) node.className = `${node.className} ${name}`.trim();
      },
      remove(name) {
        node.className = node.className
          .split(" ")
          .filter((item) => item !== name)
          .join(" ");
      },
    },
    get isConnected() {
      return node.connected;
    },
    style: { setProperty() {} },
    querySelector(selector) {
      return find(node, selector);
    },
    setAttribute(name, value) {
      node.attrs.set(name, value);
    },
    removeAttribute(name) {
      node.attrs.delete(name);
    },
    getAttribute(name) {
      return node.attrs.get(name) ?? null;
    },
    matches(selector) {
      return selector === ":popover-open" && node.popoverOpen;
    },
    showPopover() {
      node.popoverOpen = true;
    },
    hidePopover() {
      node.popoverOpen = false;
    },
    focus() {
      node.focused = true;
    },
    scrollTo(options) {
      node.scrollLeft = options.left;
    },
    getBoundingClientRect() {
      return node.box;
    },
    contains(other) {
      let current = other as FakeElement | null;
      while (current) {
        if (current === node) return true;
        current = current.parent;
      }
      return false;
    },
    addEventListener(type, listener, capture) {
      const list = node.listeners.get(type) ?? [];
      list.push({ listener, capture });
      node.listeners.set(type, list);
    },
    removeEventListener() {},
    closest(selector) {
      let current: FakeElement | null = node;
      while (current) {
        if (selector === "a" && current.className === "link") return current;
        current = current.parent;
      }
      return null;
    },
  };
  return node;
}

function find(root: FakeElement, selector: string): FakeElement | null {
  const self =
    (selector.startsWith("#") && root.id === selector.slice(1)) ||
    (selector.startsWith(".") && root.className.split(" ").includes(selector.slice(1)));
  if (self) return root;
  for (const child of root.children) {
    const found = find(child, selector);
    if (found) return found;
  }
  return null;
}

function nest(parent: FakeElement, child: FakeElement) {
  child.parent = parent;
  parent.children.push(child);
  return child;
}

function click(node: FakeElement, target: FakeElement) {
  for (const item of node.listeners.get("click") ?? []) {
    item.listener({ target, preventDefault() {} });
  }
}

test("a narrow console arms a manual popover and a wide one does not", () => {
  const root = element("console");
  const menu = nest(root, element("console-menu"));
  const drawer = nest(root, element("console-side", "console-drawer"));
  const scroller = nest(drawer, element("console-drawer-scroller"));
  const sheet = nest(scroller, element("console-drawer-sheet"));
  nest(sheet, element("console-drawer-close"));
  const work = nest(root, element("console-work"));
  const skip = nest(root, element("skip"));
  let narrow = true;
  const host: DrawerHost = {
    innerWidth: 400,
    matchMedia: () => ({
      get matches() {
        return narrow;
      },
      addEventListener() {},
      removeEventListener() {},
    }),
    document: {
      activeElement: null,
      addEventListener() {},
      removeEventListener() {},
    },
    requestAnimationFrame(callback) {
      callback();
    },
    IntersectionObserver: class {
      observe() {}
      disconnect() {}
    },
    CSS: { supports: () => true },
  };

  const stop = bindConsoleDrawer(root, host);
  assert.equal(root.className.includes("console-drawer-ready"), true);
  assert.equal(drawer.getAttribute("popover"), "manual");
  assert.equal(drawer.getAttribute("role"), "dialog");
  assert.equal(drawer.popoverOpen, false);

  click(menu, menu);
  assert.equal(drawer.popoverOpen, true);
  assert.equal(drawer.getAttribute("aria-modal"), "true");
  assert.equal(work.inert, true);
  assert.equal(menu.inert, true);
  assert.equal(skip.inert, true);

  const link = nest(sheet, element("link"));
  click(sheet, link);
  assert.equal(drawer.popoverOpen, false);
  assert.equal(work.inert, false);

  click(menu, menu);
  assert.equal(drawer.popoverOpen, true);
  for (const item of root.listeners.get("console-navigate") ?? []) {
    item.listener({ preventDefault() {} });
  }
  assert.equal(drawer.popoverOpen, false);

  narrow = false;
  stop();
  assert.equal(drawer.getAttribute("popover"), null);
  assert.equal(drawer.getAttribute("role"), null);
  assert.equal(work.inert, false);
});
