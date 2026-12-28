# Scrapbox files design

[日本語](design.ja.md)

## About this document

This design implements [Scrapbox files](requirements.md). The parent product is [weblog.yamanoku.net](../../product.md). Public HTML and `GET /files/{fileId}.{extension}` are specified in [Public reading](../public-reading/requirements.md). This document decides the owner command and the object key that command writes.

### Readers

A person or agent changing the owner command or the index row it writes.

### Prior knowledge

The Gyazo archive is the R2 bucket `gyazo-archives`, binding `GYAZO_BUCKET`. A public request reads it and does not list it.

### Not covered here

The HTML rewrite rules and the byte response. Those are public reading. Import still does not upload a file.

## Approach

The owner command is `npm run archive:scrapbox`. It shells out to `cosense`. `--list-only` prints JSON and does not download or upload.

`cosense searchFullText` calls `GET /api/pages/yamanoku/search/query`. On 2026-12-20 that response had `limit` 100 and `count` 100, and `skip=100` returned the same first page. The command does not use that search. It calls `cosense listPages` with `--limit 1000` and increasing `--skip`, then `cosense readPage` for each title. A page image field that is a `scrapbox.io/files` URL is included with the body URLs.

For each URL, the command calls `cosense readFileInfo`. Project name `yamanoku` is held. Any other project name is `not_held`. A non-zero exit, including 403 and 404, is `unavailable`. Held files are downloaded with `cosense downloadFile`. The object key is `scrapbox-files/{fileId}.{extension}`. The extension is the lowercased suffix of the URL. The command writes that object to bucket `gyazo-archives` and inserts one `scrapbox_objects` row. A failed download or object write does not insert the row.

The file id is the first path segment of `/files/{id}` or `/files/{id}.{extension}`, without the extension. Query and fragment are ignored. The id and extension are `[A-Za-z0-9]+`.

## Sequence

```mermaid
sequenceDiagram
  participant Owner
  participant Command
  participant Cosense
  participant R2
  participant D1
  Owner->>Command: archive:scrapbox
  Command->>Cosense: listPages and readPage
  Command->>Cosense: readFileInfo
  alt project yamanoku
    Command->>Cosense: downloadFile
    Command->>R2: put scrapbox-files/id.ext
    Command->>D1: INSERT scrapbox_objects
  else not held
    Command-->>Owner: ignored
  end
```

No further diagram. The public read is the Gyazo read with another table and another path.

## Data model

The command writes `scrapbox_objects`. A public request does not write it. An entry write batch does not include it.

- `file_id` is the file id from the URL.
- `extension` is lowercase and has no dot.
- `object_key` is `scrapbox-files/{fileId}.{extension}`.
- The primary key is `file_id` plus `extension`.

```mermaid
erDiagram
  scrapbox_objects {
    TEXT file_id PK
    TEXT extension PK
    TEXT object_key
  }
```

There is no foreign key to `entries`. The file id is text in the body.

## Interfaces

`npm run archive:scrapbox` prints JSON. `files` holds held files. `ignored` holds omitted URLs and `not_held` or `unavailable`. `--list-only` stops before download. `--from <path>` reads that JSON and skips the Cosense walk. Without `--list-only`, the command uses `cf r2 objects put` on bucket `gyazo-archives` and `cf d1 query` on the Worker database id to insert the row. `cf` must already be logged in. This command does not start an interactive login.

A file id is interpolated into SQL only after it matches `[A-Za-z0-9]+`. The extension matches the same class.

## External services

Page list, page text, file metadata, and file bytes come from Cosense through the `cosense` CLI and the owner's saved login. Object bytes go to R2 bucket `gyazo-archives`. The index row goes to D1 database `weblog`. A missing login fails the copy and does not pretend the object was stored.

## Data handling

The command reads page titles and file bytes to copy held files. It does not write the Cosense account email into D1. The object remains until the owner deletes it. This command has no delete path.

## Authentication

The command is not a public route. It uses the owner's Cosense login and the owner's Cloudflare login. A reader cannot start it.

## Security

The object key is a fixed prefix plus the parsed id and extension. The command does not pass a page title into the object key. The public byte route is specified by public reading and does not execute the object as HTML.

## Deployment

The table is added by migration `20261220120000_scrapbox_objects`. The objects are not uploaded by deploy. The owner runs `npm run archive:scrapbox` after Cloudflare login. Until that command succeeds, public HTML keeps the original URL because the index row is absent.

## Alternatives

### Use searchFullText as the page source

One search would be shorter. On 2026-12-20 it returned 100 pages and ignored skip, so later pages would be missing. The command walks `listPages`.

### Put the bytes in `weblog-storage`

That bucket is the entry-image binding. The owner chose `gyazo-archives` with a separate prefix so the public read uses the existing `GYAZO_BUCKET` binding.

### Reuse `gyazo_objects` and `/gyazo/`

A file id could collide with a Gyazo image id, and the URL would not say which archive it is. The table and the path are separate.

## Open questions

None.
