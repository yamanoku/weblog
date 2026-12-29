# Scrapbox files

[日本語](requirements.ja.md)

## About this document

The owner copies `scrapbox.io/files` URLs written on yamaScrapbox into the existing archive. Public HTML shows a copied image, `mp4`, or `mov` the same way it shows a Gyazo URL. A copied audio extension is a playable `audio` element. That rule is [Public reading](../public-reading/requirements.md). The stored body keeps the original URL.

The parent product is [weblog.yamanoku.net](../../product.md). Public HTML and the byte response are [Public reading](../public-reading/requirements.md). Import still stores the URL as text and does not upload the file; that rule is [Cosense import](../cosense-import/requirements.md).

### Scope

- A file list of `https://scrapbox.io/files/` URLs written on `https://scrapbox.io/yamanoku/` (display name yamaScrapbox)
- Copying a file whose project is `yamanoku` into the existing archive, and recording the object key
- Omitting a file yamanoku does not hold

### Out of scope

- Changing the stored entry body, or converting `[[URL]]` at import time
- Copying a file whose project is not `yamanoku`, or a file the owner cannot read
- ActivityPub fragments. Those keep the written URL
- A new paid Cloudflare plan. Storage past 10 GB a month stays outside the zero-yen target
- Pages created on another Cosense project, including `yamanoku-timeline`

## User stories

### List the files written on yamaScrapbox

As the owner, I want a list of `scrapbox.io/files` URLs written on yamaScrapbox so that I can see which files this host can copy.

**Acceptance criteria:**

Scenario: When a page writes a file URL, the list names that file and page

- Given: A page on `https://scrapbox.io/yamanoku/` contains `https://scrapbox.io/files/` in the body, in `[[URL]]`, or as the page image.
- When: The owner runs the file-list command.
- Then: The JSON list includes that URL once, the file id, the extension when the URL has one, and the page title. The stored entry body does not change.

Scenario: When search returns only the first 100 hits, the list still includes later pages

- Given: More than 100 pages contain `scrapbox.io/files`. A full-text search of that phrase returns at most 100 pages and ignores a skip offset.
- When: The owner runs the file-list command.
- Then: The list is not limited to those 100 pages. It includes a file written only on a later page.

### Copy only files yamanoku holds

As the owner, I want files yamanoku does not hold left out of the archive so that another project's file is not copied onto this host.

**Acceptance criteria:**

Scenario: When the file belongs to project yamanoku, the command copies it

- Given: The file metadata names project `yamanoku`. The URL is in the file list.
- When: The owner runs the copy command.
- Then: The archive contains that object's bytes under a key that starts with `scrapbox-files/`. The index has one row for that file id and extension. The command's JSON includes that file. The stored entry body still contains the original URL.

Scenario: When the file belongs to another project, the command does not copy it

- Given: The file metadata names a project other than `yamanoku`.
- When: The owner runs the copy command.
- Then: The archive gains no object for that file. The index gains no row. The JSON `files` array omits that URL. The JSON `ignored` array includes the URL and the reason `not_held`. Public HTML keeps the original URL.

Scenario: When the owner cannot read the file, the command does not copy it

- Given: Reading the file metadata returns 403 or 404.
- When: The owner runs the copy command.
- Then: The archive gains no object for that file. The index gains no row. The JSON `ignored` array includes the URL and the reason `unavailable`.

Scenario: When the download or the archive write fails, the index does not gain a row

- Given: The file belongs to project `yamanoku`. The download or the object write fails.
- When: The owner runs the copy command.
- Then: The index has no row for that file. The command reports that URL as failed and exits non-zero. Public HTML keeps the original URL.

## KPI

### No numeric target

The parent product sets no availability percentage. This feature is accepted by the scenarios above.

- **Current:** None, because this is new
- **Target:** None
- **Measurement:** None
- **Period:** None

## Functional requirements

### List and copy held files

**Summary:** The owner command walks yamaScrapbox, writes a JSON file list, and copies held files into the existing archive.

**Input:** The owner runs the command. `--list-only` writes the list and does not copy.

**Output:** JSON on stdout with `files` and `ignored`. Copied objects and index rows when copy runs.

#### Conditions

##### Source

The only source project is `https://scrapbox.io/yamanoku/`. A file is held when its metadata project name is `yamanoku`. Any other project name is not held. A 403 or 404 is not held.

##### List

The list includes each held file once. It names the pages that write that URL. It does not change an entry body. Full-text search is not the complete source, because that search returns at most 100 pages and ignores skip.

#### Exceptions

##### Copy failure

A failed download or object write does not insert the index row for that file. The command continues with the next file, then exits non-zero if any file failed.

## Data requirements

### Data

- **File mention:** The URL, file id, extension, and the titles of the pages that write it. Used to build the list. Not kept as the public index.
- **Held file:** The file id, extension, object key, and bytes of a file whose project is `yamanoku`. Kept until the owner removes that object. A public request does not delete it.
- **Ignored file:** The URL and the reason it was not copied. Reported by the command. Not stored as an index row.

### Relationships

A held file is not a foreign key of an entry. The public page finds it by reading the file id from the body text.

### Personal information

The file list includes page titles from yamaScrapbox. It does not include the owner's email. File bytes may contain images of people or a recorded voice. The purpose is to show those files on this host. An image, `mp4`, or `mov` uses the Gyazo presentation. An audio extension is played with the browser's controls. The command does not write that email into the index.

## External services

- **Cosense, project `https://scrapbox.io/yamanoku/`**
  - **Related story:** List the files written on yamaScrapbox
  - **Why:** The page text and the file metadata are not on this host.
  - **Contract:** Use the owner's existing Cosense login. This feature does not add a paid Cosense plan.
- **Cloudflare R2, bucket `gyazo-archives`**
  - **Related story:** Copy only files yamanoku holds
  - **Why:** The copied bytes are read by the same binding as the Gyazo archive.
  - **Contract:** Write under the prefix `scrapbox-files/`. Do not contract a new paid plan. Storage past 10 GB a month stays outside the zero-yen target.

## Security

A public request does not write the index or the bucket. The copy command runs as the owner, outside a public request. The byte response does not execute the file as a page of this host.

## Open questions

None.
