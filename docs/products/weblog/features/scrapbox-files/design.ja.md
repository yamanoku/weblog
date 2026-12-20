# Scrapbox のファイルの設計

[English](design.md)

## このドキュメントについて

この設計は [Scrapbox のファイル](requirements.ja.md) を実装する。親プロダクトは [weblog.yamanoku.net](../../product.ja.md) である。公開 HTML と `GET /files/{fileId}.{拡張子}` は [公開閲覧](../public-reading/requirements.ja.md) が定める。この文書は、所有者のコマンドと、そのコマンドが書くオブジェクトキーを決める。

### 対象読者

所有者のコマンド、またはそのコマンドが書く索引の行を変える人とエージェント。

### 前提知識

Gyazo のアーカイブは R2 バケット `gyazo-archives` であり、バインディングは `GYAZO_BUCKET` である。公開の要求はそれを読み、一覧は取らない。

### このドキュメントで扱わないこと

HTML の書き換えとバイト列の応答。それらは公開閲覧である。取り込みは、これまでどおりファイルをアップロードしない。

## 実装方針

所有者のコマンドは `npm run archive:scrapbox` である。`cosense` を起動する。`--list-only` は JSON を書き、ダウンロードもアップロードもしない。

`cosense searchFullText` は `GET /api/pages/yamanoku/search/query` を呼ぶ。2026-12-20 の応答は `limit` が 100、`count` が 100 であり、`skip=100` は同じ先頭ページを返した。コマンドはその検索を使わない。`cosense listPages` を `--limit 1000` と増える `--skip` で呼び、各タイトルを `cosense readPage` で読む。ページ画像が `scrapbox.io/files` の URL であるときは、本文の URL と一緒に含める。

各 URL について `cosense readFileInfo` を呼ぶ。プロジェクト名 `yamanoku` は保持している。それ以外のプロジェクト名は `not_held` である。終了コードが 0 でないとき、403 と 404 を含めて `unavailable` である。保持しているファイルは `cosense downloadFile` で取る。オブジェクトキーは `scrapbox-files/{fileId}.{extension}` である。拡張子は URL の末尾を小文字にしたものである。コマンドはそのオブジェクトをバケット `gyazo-archives` へ書き、`scrapbox_objects` の行を一つ挿入する。ダウンロードまたはオブジェクトの書き込みが失敗したときは、行を挿入しない。

ファイル id は `/files/{id}` または `/files/{id}.{extension}` の先頭セグメントから、拡張子を除いたものである。クエリとフラグメントは無視する。id と拡張子は `[A-Za-z0-9]+` である。

## アーキテクチャ・シーケンス図

```mermaid
sequenceDiagram
  participant Owner
  participant Command
  participant Cosense
  participant R2
  participant D1
  Owner->>Command: archive:scrapbox
  Command->>Cosense: listPages と readPage
  Command->>Cosense: readFileInfo
  alt project yamanoku
    Command->>Cosense: downloadFile
    Command->>R2: put scrapbox-files/id.ext
    Command->>D1: INSERT scrapbox_objects
  else 保持していない
    Command-->>Owner: ignored
  end
```

これ以上の図は置かない。公開の読み取りは、別の表と別のパスを使う Gyazo の読み取りである。

## データモデル・ER 図

コマンドは `scrapbox_objects` を書く。公開の要求は書かない。エントリの書き込み batch にも入らない。

- `file_id` は、URL のファイル id である。
- `extension` は小文字で、ドットを含まない。
- `object_key` は `scrapbox-files/{fileId}.{extension}` である。
- 主キーは `file_id` と `extension` である。

```mermaid
erDiagram
  scrapbox_objects {
    TEXT file_id PK
    TEXT extension PK
    TEXT object_key
  }
```

`entries` への外部キーは無い。ファイル id は本文のテキストである。

## API・インターフェース

`npm run archive:scrapbox` は JSON を書く。`files` は保持しているファイルである。`ignored` は外した URL と、`not_held` または `unavailable` である。`--list-only` はダウンロードの前で止まる。`--from <path>` はその JSON を読み、Cosense の走査を省く。`--list-only` が無いとき、コマンドはバケット `gyazo-archives` へ `cf r2 objects put` を使い、Worker のデータベース ID へ `cf d1 query` で行を挿入する。`cf` は、すでにログイン済みである必要がある。このコマンドは対話のログインを始めない。

ファイル id を SQL に入れるのは、`[A-Za-z0-9]+` に一致したあとだけである。拡張子も同じ文字クラスである。

## 外部サービスとの連携方式

ページ一覧、ページ本文、ファイルのメタデータ、ファイルのバイト列は、`cosense` CLI と所有者の保存済みログインから得る。オブジェクトのバイト列は R2 バケット `gyazo-archives` へ置く。索引の行は D1 データベース `weblog` へ置く。ログインが無いときは複製が失敗し、保存したことにはしない。

## データの取り扱い設計

コマンドは、保持しているファイルを複製するためにページタイトルとファイルのバイト列を読む。Cosense のアカウントのメールアドレスは D1 へ書かない。オブジェクトは、所有者が消すまで残る。このコマンドに削除の経路は無い。

## 認証認可に関する特記事項

このコマンドは公開の経路ではない。所有者の Cosense ログインと、所有者の Cloudflare ログインを使う。閲覧者は開始できない。

## セキュリティ上の留意事項

オブジェクトキーは、固定のプレフィックスと、分解した id と拡張子である。コマンドはページタイトルをオブジェクトキーへ渡さない。公開のバイト列の経路は公開閲覧が定め、オブジェクトを HTML としては実行しない。

## デプロイに関する特記事項

表はマイグレーション `20261220120000_scrapbox_objects` で足す。デプロイはオブジェクトをアップロードしない。所有者は、Cloudflare へログインしたあと `npm run archive:scrapbox` を実行する。そのコマンドが成功するまで、索引の行が無いので公開 HTML は元の URL のままである。

## 検討した代替手段

### ページの取得元を searchFullText にする

検索一回の方が短い。2026-12-20 は 100 ページを返し、skip を無視した。後のページが欠ける。コマンドは `listPages` を走査する。

### バイト列を `weblog-storage` に置く

そのバケットは note 画像のバインディングである。所有者は、公開の読み取りが既存の `GYAZO_BUCKET` を使うよう、`gyazo-archives` の別プレフィックスを選んだ。

### `gyazo_objects` と `/gyazo/` を流用する

ファイル id が Gyazo の image id と衝突しうる。URL も、どちらのアーカイブか示さない。表とパスは分ける。

## 未決事項

なし。
