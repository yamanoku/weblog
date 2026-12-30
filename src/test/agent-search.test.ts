import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import { test } from "vitest";
import {
  agentSearchEmptyResult,
  agentSearchOpensList,
  agentSearchParamDescription,
  agentSearchToolDescription,
  agentSearchToolName,
} from "../domain/agent-search.ts";
import { documentCsp } from "../domain/document-csp.ts";

const rootDir = fileURLToPath(new URL("..", import.meta.url));

function read(path: string): string {
  return readFileSync(join(rootDir, path), "utf8");
}

test("a fragment that title search would submit opens the list", () => {
  assert.equal(agentSearchOpensList("デザイン"), true);
  assert.equal(agentSearchOpensList("  Foo  "), true);
  assert.equal(agentSearchOpensList(""), false);
  assert.equal(agentSearchOpensList("   "), false);
  assert.equal(agentSearchOpensList(null), false);
});

test("the empty agent result names no title", () => {
  assert.equal(
    agentSearchEmptyResult,
    "The fragment is empty, so the title search list was not opened.",
  );
  assert.equal(agentSearchEmptyResult.includes("デザイン"), false);
  assert.equal(agentSearchToolDescription.includes("body"), false);
  assert.equal(agentSearchToolDescription.includes("draft"), false);
  assert.equal(agentSearchParamDescription.includes("page"), false);
});

test("public and local HTML annotate the header form, and the write host does not", () => {
  const layout = read("pages/layout.svelte");
  const form = read("ui/title-search.svelte");
  assert.match(layout, /TitleSearch agentTool=\{face !== "write"\}/);
  assert.match(form, /toolname=\{agentTool \? agentSearchToolName : undefined\}/);
  assert.match(form, /tooldescription=\{agentTool \? agentSearchToolDescription : undefined\}/);
  assert.match(form, /toolautosubmit=\{agentTool \? true : undefined\}/);
  assert.match(
    form,
    /toolparamdescription=\{agentTool \? agentSearchParamDescription : undefined\}/,
  );
  assert.equal(form.includes('toolname="search_titles"'), false);
  assert.equal(agentSearchToolName, "search_titles");
  assert.match(form, /action="\/search"/);
  assert.match(form, /method="get"/);
  assert.match(form, /name="q"/);
  assert.equal(form.includes('allow="tools"'), false);
  assert.equal(form.includes("respondWith"), true);
  assert.match(form, /abortSuggestions\(\)/);
  assert.match(form, /if \(agentSearchOpensList\(submittedFragment\(event\)\)\) return;/);
  const submit = form.slice(form.indexOf("function onSubmit"), form.indexOf("function composing"));
  assert.equal(submit.includes("loadSuggestions"), false);
  assert.equal(submit.includes("/search/suggest"), false);
  assert.equal(submit.includes("respondWith"), true);
});

test("a public entry document lets the search form submit only to this host", () => {
  assert.ok(documentCsp.endsWith("form-action 'self'"));
  assert.equal(documentCsp.includes("form-action 'none'"), false);
  assert.equal(documentCsp.includes('allow="tools"'), false);
  const styles = read("styles/public.css") + read("styles/site.css");
  assert.equal(styles.includes(":tool-form-active"), false);
  assert.equal(styles.includes(":tool-submit-active"), false);
});
