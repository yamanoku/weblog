# Agent title search

[日本語](requirements.ja.md)

## About this document

An agent in the reader's browser can submit the existing title search and open the same list a person would open. The parent product is [weblog.yamanoku.net](../../product.md). What matches, and how a person searches, stay in [Title search](../search/requirements.md). Which host answers `GET /search` stays in [Write host](../write-host/requirements.md).

The browser capability is the declarative form tool in Chrome's [Declarative API](https://developer.chrome.com/docs/ai/webmcp/declarative-api), as updated on 2026-09-25. That page says an annotated form is a tool, and that automatic submission navigates when the agent calls the tool.

### Scope

- One title-search tool on the public host's HTML pages that already show the title search form
- The same tool on a local page, where submitting the form opens `GET /search` on that same host
- Filling the existing field and opening the first page of the list, without a separate confirmation
- Leaving a person's search unchanged

### Out of scope

- Returning the matching titles as the tool's own result
- Searching the body, a past title, a bookmark URL, or a draft
- Choosing a results page, a kind, or any input other than the title fragment
- A suggestion request that belongs to this tool
- Registering this tool on the write host
- Creating, updating, publishing, or deleting an entry
- Feeds, ActivityPub, WebMention, and any tool that is not this search
- A new visible control, a custom confirmation step, or a new focus style
- Granting the tool to a document from another origin

## User stories

### Let an agent open the existing title search

As a reader who is not logged in, I want an agent in my browser to search by a title fragment, so that I see the same list I would open myself and the agent does not have to guess what the field means.

**Acceptance criteria:**

Scenario: When an agent searches for a matching fragment, the browser opens the first results page

- Given: The reader is on a public-host HTML page and has no owner credential. A public article title contains `デザイン`.
- When: The agent calls this page's title-search tool with the fragment `デザイン`.
- Then: The same browser tab opens `GET /search?q=デザイン`. The response is 200 HTML. The page shows the same matches a person would see after submitting that fragment, in the same order, at most 50. The header field still shows `デザイン`. The URL has no `page`. The host does not return the titles as the tool's own result.

Scenario: When an agent searches for a fragment that matches nothing, the browser opens the zero-result page

- Given: No public article, diary, or bookmark title contains `missing-fragment`.
- When: The agent calls the title-search tool with `missing-fragment`.
- Then: The same browser tab opens `GET /search?q=missing-fragment`. The response is 200 HTML. The page includes 「一致するタイトルはありません」 and does not include a result list. The host does not return a title list as the tool's own result.

Scenario: When an agent searches with an empty fragment, the browser does not open the list

- Given: The reader is on a public-host HTML page.
- When: The agent calls the title-search tool with an empty fragment, or a fragment that is only whitespace.
- Then: The browser stays on that page. It does not open `GET /search`. It does not show a suggestion list.

Scenario: When only the letter case differs, the opened list follows title search

- Given: A public article title is `FooBar`.
- When: The agent calls the title-search tool with `foo`.
- Then: The opened list does not include that article.

Scenario: When a draft title contains the fragment, the opened list does not reveal the draft

- Given: A draft title contains `デザイン`. No public article, diary, or bookmark title contains it.
- When: The agent calls the title-search tool with `デザイン`.
- Then: The opened page includes 「一致するタイトルはありません」. It does not include the draft title, and it does not show whether a draft exists.

### Leave the person's search unchanged

As a reader, I want to search from the header myself, so that an agent tool does not add fields or change the list.

**Acceptance criteria:**

Scenario: When no agent calls the tool, header search stays title search

- Given: The browser does not expose this form as an agent tool, or the agent does not call it.
- When: The reader opens a public-host HTML page, types `デザイン` into the field, and submits the form.
- Then: The form has one text field. It is not between the mark and the login link. The submit control's accessible name is 検索. The browser opens `GET /search?q=デザイン`. The matches are those title search defines. The page does not add a field or a button for the tool.

Scenario: When the page is on the write host, this tool is absent

- Given: The page host is `weblog.yamanoku.app`.
- When: An agent reads the tools that page offers.
- Then: The title-search tool is absent. This feature does not turn a write-host form into that tool.

## KPI

### No numeric target

The parent product sets no availability target. This feature is accepted or rejected by the scenarios above.

- **Current:** None. The feature is new.
- **Target:** None.
- **Measurement:** None.
- **Period:** None.

## Functional requirements

### Open the title-search list from the existing form

**Summary:** On a page that already shows the title search form, an agent can submit one title fragment. The browser navigates to the first results page. A person can still submit the same form.

**Input:** The title fragment the existing field already accepts.

**Output:** The same list page title search would open for that fragment, in the same tab. An empty fragment leaves the current page in place. This feature does not output a title list of its own.

#### Conditions that apply

The tool is offered on public-host HTML that already includes the title search form. It is also offered on a local page whose form submission opens `GET /search` on that same host. It is not offered on the write host, because a safe `GET /search` there moves to the public host.

The tool has one input. That input is the title fragment. It has no input for a page number, a kind, a body, or a bookmark URL. The description offered to the agent says that the input is a fragment of a published entry title, and that calling the tool opens the title search list. It does not describe a search of bodies, past titles, bookmark URLs, or drafts.

A call with a fragment that title search would submit opens the first page, in the same tab, as a navigation. It does not wait for the person to press 検索. It does not ask for a separate confirmation. The list's matches, order, page size, empty fragment, and zero-result text stay in title search. This feature does not change them. An owner credential does not change the matches.

This feature does not request `GET /search/suggest` for the call. Suggestions stay with a person typing, as title search defines. The call does not need suggestions to appear.

A browser that does not expose the form as a tool still serves the person's search. The page does not add a visible control for the missing tool.

#### Behavior in exception cases

An empty or whitespace-only fragment does not open the list and does not show suggestions. This is the same stay-on-page result title search gives a person.

When title search would refuse the list read, this navigation receives that refusal. This feature does not add a limit and does not bypass the one title search already states.

A cancelled call that has not navigated does not open the list. This feature adds no cancel control.

## Data requirements

### Data that is needed

- **Public title:** The title, kind, public state, view path, id, and `updated_at` of a stored entry. Title search already uses these to choose a match and open the entry. This feature stores nothing. It does not store the fragment.

### Relationships

The opened list points at the same public entries title search would list. This feature adds no record and no edge.

### Personal information

The fragment is the reader's request, including when an agent submits it. The host does not store it. Matches are public titles. A draft title is not returned, and the response does not show whether a draft exists. The tool's own result is not a copy of those titles.

## External services

None. No contract and no fee. A browser that can treat the existing form as an agent tool is enough. A browser that cannot still offers the person's search. Chrome's declarative form tool is that browser capability, not a service this host calls. The source is the [Declarative API](https://developer.chrome.com/docs/ai/webmcp/declarative-api), updated 2026-09-25.

## Security notes

The tool only navigates to the public title-search list. It does not create, update, publish, or delete an entry. It does not send a WebMention, follow an actor, or read a draft. The list is the same public HTML a person receives. This feature does not add a tool result that carries entry text. A document from another origin does not receive this tool from this feature. The rate limit on reading titles stays in title search.

## Open issues

None.
