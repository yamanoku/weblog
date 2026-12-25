# 公開閲覧の設計

[English](design.md)

## このドキュメントについて

この設計は、[公開閲覧](requirements.ja.md) の実装方法を決める。親プロダクトは [weblog.yamanoku.net](../../product.ja.md) である。実行場所は一つの Worker である。

未認証の読者へ HTML を返す。人間向けフィード、空ページ、Gyazo のバイト列も返す。保存された本文は、プレーンテキストのままである。

書き込みの検証、閲覧用パス、draft、tombstone は [所有者の書き込み](../owner-writing/requirements.ja.md) に従う。この設計は、その規則を書き換えない。

### 対象読者

この機能を実装または変更する人と、その作業を引き受けるエージェント。

### 前提知識

[公開閲覧](requirements.ja.md) の受け入れ条件。閲覧用パス、配送対象、辺の抽出、410 の Tombstone は [所有者の書き込み](../owner-writing/requirements.ja.md) にある。

Free プランの D1 は、Worker の 1 回の実行でクエリ 50 までである。`batch()` はこの上限に対して 1 クエリとして数える。文の長さとバインド変数の上限は、batch 内の各文に残る。根拠は [Limits](https://developers.cloudflare.com/d1/platform/limits/) である。バインド変数は 1 文あたり 100 までである。クエリ結果は 50 MB までである。この結果上限は 2026-11-04 から有効になる。

[R2 の Workers API](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/) は `get(key)` を定める。キーが無いときは null を返す。同じバインディングに `list()` がある。閲覧の応答中には呼ばない。

`GET /feed.json` の文書は [JSON Feed 1.1](https://www.jsonfeed.org/version/1.1/) である。公開時のメディア型は `application/feed+json` である。

### このドキュメントで扱わないこと

- 所有者の作成、更新、削除、ブラウザ認証、CLI トークン
- ActivityPub のアクター、Follow、署名、活動の送信、生存エントリの Activity Streams
- WebFinger、outbox、フォロワー、inbox
- Cosense からの一括取り込み
- リンク以外の Cosense 記法を HTML にする順序
- ORM
- 所有者の書き込み API と、50 件の所有者一覧

## 実装方針

成果物は、所有者の書き込みと同じ Worker 上の公開経路である。公開 HTML ページの最初の応答は、サーバが描画した HTML である。そのあと、このホストの別の公開 HTML ページへの移動は、ブラウザで行う。文書全体は置き換えない。画面は Svelte である。ドメインは Svelte を import しない。フィードと画像のバイト列は、文書とバイト列のままである。

ドメインは、公開行の読取、公開タイトルの解決、HTML の描画を行う。アダプタが D1 と R2 バケットを読む。ドメインは Cloudflare SDK、D1 の型、R2 の型を import しない。ORM と Fedify の型も import しない。実行場所を外すときは、アダプタだけを差し替える。描画は描画ポートである。オブジェクトポートは、画像取得ポートである。保存ポートは、この読み取りのエントリ保存である。

公開経路は所有者の資格を読まない。例外は GET `/{title}` と GET `/e/{id}` である。GET `/` は Access の JWT を読まない。GET `/{title}` は、公開 article、bookmark、page の edit リンクを出すかを決めるために同じ JWT を読む。公開エントリが無いときの `作成` リンクは、この JWT では決めない。最初の HTML には出さない。GET `/e/{id}` は、同じ JWT を三つの判定に使う。公開 note の返信欄を出すかを決める。公開 article、bookmark、page の edit リンクを出すかを決める。所有者へ draft の本文を返すかを決める。配送対象の一覧は、どの呼び出し手でも同じである。確認できていない応答に draft は出ない。所有者として確認できた GET `/e/{id}` は、その draft の HTML を返し、エントリが draft だと示す。閲覧用パス、ホームのカレンダー、フィードは draft を出さない。GET `/entries/{id}` と GET `/edit/{id}` は、所有者の書き込みの経路のままである。

読み取りの流れは、次の順である。

1. Worker は、タイトルパスより前に固定経路を一致させる。
2. ドメインは公開行だけを読む。保存の失敗は 503 `store_unavailable` にし、そこで応答を終える。
3. エントリとフィード項目では、保存された Markdown を描いてアンカーを作る。空ページの判定に使う内向きの辺は、書き込み時に保存した辺である。
4. タイトルのリンク先は、公開行から解決し直す。保存済みの `target_id` は公開 href に使わない。その id は draft を指すことがある。
5. Worker は、HTML、フィード、空ページ、画像バイトのいずれか一つを返す。

タイトル解決が要るページは、`batch()` を 2 回使う。1 回目は、エントリ 1 件またはフィードの 11 行である。2 回目は、タイトルの解決先と Gyazo の id である。`IN` 句は、バインド変数 80 個ずつに分ける。[Limits](https://developers.cloudflare.com/d1/platform/limits/) では、`batch()` 1 回を 50 クエリの上限に対する 1 クエリとして数える。文の長さと、100 個のバインド変数上限は、batch の中の各文に残る。画像要求の SELECT は 1 回である。R2 の `get` も 1 回である。辺ごとにクエリは出さない。

この設計は、HTML 描画が無料枠の 1 回あたり CPU 時間に収まると主張しない。その時間は未測定である。無料枠で終わらない要求は、その要求だけ失敗する。アプリは有料プランへ移さない。

`vp dev` の公開 HTML は、ドメインのメモリ上のカタログから返す。このローダは D1 を問い合わせない。`/` はカタログの配信対象を並べる。`/{title}` は公開カタログのタイトルを解決する。`/e/{id}` はその id のカタログ項目を返す。カタログの note は一件であり、返信の結び付きは持たない。`vp dev` のあいだ保存した返信は、ローカルの D1 に書き、そのページには出さない。`vp dev` のあいだ編集画面から保存した記事は、ローカルの D1 に書き、それらのページには出さない。

`vp preview` とデプロイした Worker は、同じページを保存アダプタ経由で D1 から読む。カタログの行は足さない。空の表は空の一覧のままである。draft の行は出さない。ページのファイルは `void/db` を import しない。編集画面は、どちらのモードでも D1 を読む。受入基準が説明するのは、デプロイした Worker である。カタログは二つ目の保存先ではない。

## アーキテクチャ・シーケンス図

読者は Worker だけと話す。Worker はドメインを呼ぶ。ドメインは保存ポートを呼ぶ。Gyazo の画像のときはオブジェクトポートも呼ぶ。保存ポートの最初のアダプタは D1 で、バインディング名は `DB` である。Gyazo のオブジェクトポートのアダプタは R2 で、バインディング名は `GYAZO_BUCKET`、バケット名は `gyazo-archives` である。note の画像は、R2 のバインディング `STORAGE` のキー `notes/{id}` から読む。`vp dev` の公開 HTML のローダは、カタログで止まり、D1 を呼ばない。図はデプロイ後の読み取りである。

```mermaid
sequenceDiagram
  participant Reader
  participant Worker
  participant Domain
  participant D1
  Reader->>Worker: GET a public document
  Worker->>Domain: Read without credentials
  Domain->>D1: batch of public reads
  alt The store refuses
    Domain-->>Reader: 503 store_unavailable
  else A public entry or a page
    Domain->>D1: batch for titles and Gyazo ids
    Domain-->>Reader: 200 HTML, Atom, or JSON Feed
  else No public entry, with a public inbound edge
    Domain-->>Reader: 200 empty page
  else Missing or deleted
    Domain-->>Reader: 404 or 410
  end
```

```mermaid
sequenceDiagram
  participant Reader
  participant Worker
  participant Domain
  participant D1
  participant R2
  Reader->>Worker: GET /gyazo/{imageId}.{extension}
  Worker->>Domain: Read one object
  Domain->>D1: SELECT object_key
  alt No index row and no shipped icon key
    Domain-->>Reader: 404
  else A key
    Domain->>R2: get(object_key)
    alt get returns null
      Domain-->>Reader: 404
    else Bytes
      Domain-->>Reader: 200 bytes
    end
  end
```

これ以上の図は置かない。フィードは、最初の図の SELECT を変えたものだからである。実行時の構成要素は増えない。

## データモデル・ER 図

この機能は、所有者の書き込みが保存したエントリ表を読む。列は変えない。エントリは挿入しない。辺も挿入しない。公開の読取が使う列は、次のとおりである。

- `entries` は id、kind、title、body、visibility、bookmark_url、published_at、updated_at、view_path を持つ
- `edges` は source_id、written_title を持つ
- `past_titles` は entry_id、title、recorded_at を持つ
- `path_redirects` は path_key、entry_id を持つ
- `tombstones` は entry_id、deleted_at を持つ

`tombstones` は、削除済み id が配送済みだった印である。行に本文は無い。この機能は `delivery_records` と `owner_token` を読まない。`cosense_page_id` を読むのは、Cosense からの取り込みを当日分から外すときだけである。

公開 href は、公開行を引き直して作る。`edges.target_id` は所有者の書き込み用に表へ残る。公開 HTML の SELECT には入れない。

時刻は、所有者の書き込みが保存した UTC の ISO 8601 文字列のままである。この機能は、その文字列をテキストとして比較する。次ページの URL にも、保存された文字列をそのまま入れる。書き込み側の形式は、ここでは定義し直さない。保存値が一つの固定幅 UTC 形式なら、テキスト順は時刻順と一致する。

この機能は `gyazo_objects` を追加する。公開要求では書き込まない。エントリの書き込み batch にも入れない。

- `image_id` は、Gyazo URL の先頭パスセグメントである。
- `extension` は小文字で、ドットを含まない。
- `object_key` は、書き出したディレクトリ名を含む。
- 主キーは `image_id` と `extension` である。一つの画像 id は、複数の拡張子を持てる。

```mermaid
erDiagram
  gyazo_objects {
    TEXT image_id PK
    TEXT extension PK
    TEXT object_key
  }
```

`gyazo_objects` から `entries` への外部キーは無い。画像 id は本文のテキストから取り出す。エントリとの関係図は、表に無い関係を作ることになる。

フィードのクエリは、読取用の索引を一つ使う。

- `entries_feed` は `(kind, updated_at, id)` である。条件は `visibility = 'public'` かつ `published_at` が NULL でないことである。

表には `entries_titles` もある。列は `(updated_at, id)` である。条件は `visibility = 'public'` かつ `title <> ''` である。この機能は、その索引を読まない。

`view_path` は既に一意である。`edges.written_title` と `past_titles.title` は既に索引がある。この機能は、その索引を置き換えない。

## API・インターフェース

この機能が出す絶対 URL のホストは `https://weblog.yamanoku.net` である。要求の Host ヘッダでは変えない。

### 経路の順序

Worker は、タイトルより前に次のパスを一致させる。比較キー `feed.xml` と `feed.json` には閲覧用パスを作らない。所有者の書き込みが既に予約したキーも、同様に閲覧用パスを作らない。タイトルがフィードの URL を占有しないためである。

- `GET /`
- `GET /feed.xml`
- `GET /feed.json`
- `GET /feed/articles.xml`
- `GET /feed/notes.xml`
- `GET /feed/bookmarks.xml`
- `GET /gyazo/{imageId}.{extension}`
- `GET /note-images/{id}`
- `GET /e/{id}`
- 所有者の接頭辞 `edit`、`entries`、`tokens`、`users`、`.well-known`

画像 id の無い `GET /gyazo` は、画像経路ではない。バケットの一覧は返さない。比較キーが `gyazo` のタイトルに閲覧用パスは無い。要求はタイトルパスとして続く。

`GET /note-images/{id}` は、保存した画像を 1 枚返す。id は画像の ID である。note では、その id は note の不変 ID である。エントリは、公開の note、article、bookmark、page のいずれかである。画像が無いときは 404 である。公開でないときも 404 である。下書きのときも 404 である。バイト列を返さない。コンテンツ型は、保存した型である。`image/jpeg`、`image/png`、`image/gif`、`image/webp` のいずれかである。ホストはバケットを一覧しない。バイト列は R2 のバインディング `STORAGE` のキー `notes/{id}` から読む。`gyazo-archives` からは読まない。公開の note は、画像があるとき本文の下にその画像を出す。画像の参照先は `/note-images/{id}` である。代替文字は、その note と一緒に保存した代替テキストである。公開の article と公開の page は、本文を Markdown として描き、Markdown の画像も含む。保存した画像は本文の下に並べない。公開の bookmark は、本文を Markdown として描き、Markdown の画像も含む。保存した画像は本文の下にも並べる。その一覧の代替文字は保存した文であり、空でもよい。保存された本文は変えない。画像の無いエントリは、その画像を出さない。

タイトル URL は、パスセグメント一つである。セグメントを百分率復号し、比較キーにする。比較キーは所有者の書き込みが定める。正規化後のタイトルの空白を `_` に変えた文字列である。

### ホームとフィードのクエリ

`GET /` とフィードは、クエリを共有しない。ホームは `month` を使う。フィードは `before` と `before_id` を使う。

#### ホームの月

`month` が無い、または空のとき、月は `Asia/Tokyo` の今日が属する月である。値は `YYYY-MM` である。年は四桁、月は 01 から 12 であり、先頭のゼロが要る。それ以外は 400 `invalid_month` である。本文は `text/plain; charset=utf-8` で、`Cache-Control` は `no-store` である。400 はカレンダーではない。`page` は値にかかわらず無視する。`month` が不正なときは、`page` があっても 400 である。`month` が東京の今月と一致する要求は 200 であり、リダイレクトしない。示す日は `GET /` と同じである。

文書タイトルは `2026年11月 - weblog.yamanoku.net` の形である。年と月は、その応答の月である。`h1` はこれまでどおり `weblog.yamanoku.net` である。その下に、アクセシブル名が `月` の `nav` を一つ置く。DOM 順に前月リンク、`2026年11月` の形の月見出し、次月リンクを含める。見出しは二つのリンクの中央に置き、各リンクは両端に配置する。文言は `前の月` と `次の月` である。リンク先の月が東京の今月なら href は `/` である。それ以外は `/?month=YYYY-MM` である。

日付は表にする。週の始まりは日曜である。見出しは `日`、`月`、`火`、`水`、`木`、`金`、`土` である。その月に属さないマスは空であり、リンクではない。各日の見える数字は、先頭のゼロを付けない日である。記念日のマスは、その下に絵文字も出す。リンクでない日は `time` であり、`datetime` は `YYYY-MM-DD` である。リンクになる日は、その diary の閲覧用パスへの `a` である。名前が無い日のリンクのアクセシブル名は `2026年11月26日` の形である。今日のマスは `aria-current="date"` である。その `td` の `border` は `4px solid var(--color-neutral-solid-gray-700)` である。

記念日は、配備するソースに持つ一覧である。要求のたびに保存先は読まない。各項目は月、日、名前、絵文字である。年は任意である。始まりの年も任意であり、ソースの項目では `since` である。年が無く、始まりの年も無い項目の照合は月と日だけである。始まりの年がある項目は、表示している年がそれ以上のときだけ当たる。年がある項目は、表示している年が一致するときだけ当たる。年と始まりの年が両方ある項目は捨てる。名前と絵文字は前後の空白を除く。どちらかが除いたあとに空なら、その項目は捨てる。配備する誕生日は 10 月 30 日で、`since` は 1989 であり、年は無い。マスに出すのは絵文字だけであり、名前、年、経過年数は出さない。一つの日に残った絵文字は、一覧の順に、間に文字を挟まず並べる。当たった `td` は class `anniversary` を持つ。日付の数字の下に、class `anniversary-mark` の絵文字を出す。その要素は `aria-hidden="true"` である。絵文字を読み上げず、アクセシブル名を名前に保つためである。強制色モードでも絵文字の文字は残る。アクセシブル名は `2026年10月30日、誕生日` の形であり、日付のあとに読点と名前が続く。複数のときは同じ読点で続ける。リンクには `aria-label` として付ける。リンクでない日は、名前があるときだけ `time` に同じ `aria-label` を付ける。今日の太い枠は、記念日のマスでも残る。リンクになる条件は変えない。

読む行は、`visibility = 'public'`、`kind = 'diary'`、`view_path` が NULL でない、`title` がその月の最初の日から翌月の最初の日の直前まで、である。残すタイトルは、長さ 10 の `YYYY-MM-DD` であり、その月の実在する日である。タイトルの範囲は索引 `entries_visibility_title` を使う。

GET `/` は note 欄を含めない。`month` があっても足さない。カレンダーのあとに、`/feed` へのリンク `フィードに切り替える` を置く。

#### 日付日記の当日分

当日分は、タイトルが実在する `YYYY-MM-DD` である diary の HTML に足す。位置は `article.entry-article` の中であり、`.entry-body` のあとである。所有者の edit リンクは、本文の前の見出しの中にある。見出しは `h2` で、文字は `当日書いたコンテンツ` である。リンクは `ul` の各 `li` に一つである。該当が無いときは、この `h2` と `ul` は出さない。

範囲は、その日付の東京 00:00 以上、翌日の東京 00:00 未満である。保存された `created_at` は `Date.toISOString()` の形である。境界もその形の文字列にし、`created_at >= ? AND created_at < ?` で比べる。この範囲は索引 `entries_created_at` を使う。形が `YYYY-MM-DDTHH:mm:ss.sssZ` でない行は、この一覧に入れない。条件は四つである。`visibility = 'public'` である。kind は `article` か `bookmark` である。`in_reply_to_id` は NULL である。`cosense_page_id` は NULL である。note は入れない。順序は `created_at` の昇順、次に `id` の昇順である。href は `view_path` があり、無ければ `/e/{id}` である。文字は、空でないタイトルであり、空のときは正規 URL である。本文は描かない。

公開 HTML の読取元は、これまでと同じである。`vp dev` はメモリ上のカタログだけを読む。`vp preview` と配備した Worker は D1 だけを読む。

#### フィード

`GET /feed` は、既存の Atom / JSON Feed とは別の、未認証向け HTML 一覧を返す。ページ上部には共通のパンくずを置き、`トップ` から `/` へ移動できるようにする。画面では各行をカードにし、主領域全体をエントリへの一つのリンクにする。リンク内にタイトルと100 文字以内の本文抜粋を置く。ブックマークの保存した外部 URL は、そのリンク内にテキストとして置き、リンクの入れ子を避ける。ホバー時は枠線を `--color-key-1000` に変え、サイトのリンクで使うアクティブなキーカラーに合わせる。ページ操作は一覧の後に前後のリンクを同じナビゲーション内に置く。

HTML ページは `before` / `before_id` または `after` / `after_id` の片方の組を検証し、既存の公開読取元から 11 行を取得して 10 件を描く。開発時はカタログ、preview と配備時は D1 を読む。`before` は `updated_at` と `id` の複合降順で古い行へ進む。`after` は同じ順序で新しい行を探し、直前の 10 件を降順で表示する。次ページ URL は最後に表示した行を `before` に、前ページ URL は最初に表示した行を `after` に指定する。最後のページには次リンクを、最初のページには前リンクを出さない。無効なカーソルは HTML ではなく 400 `invalid_cursor` を返す。

絞り込み無しの最初の頁にクエリは無い。種類の選択は、`kind` を `diary`、`article`、`bookmark`、`note` のいずれか一つにし、カーソルは付けない。その選択の次の頁は `before` / `before_id` を足し、`kind` を保つ。前の頁は `after` / `after_id` を足し、`kind` を保つ。ページ操作の後には `/` へのリンク `カレンダービューに切り替える` を置く。項目が無い場合もリンクを表示する。

HTML フィードは、行を読む前に `kind` を読む。無いときは、既存の配送対象の一覧である。許された値の一つは、その一覧に `kind = ?` を足す。page はその一覧に入れない。値がこの四つの名前のちょうど一つではないとき、`page` を含めて、ストアを読まない。応答は 200 の HTML のままで、カードとページ送りのリンクは無い。空の値、別の綴り、`kind` の値が複数ある場合は、この場合である。カーソルが不正なときは、`kind` があっても無くても 400 であり、この空の頁ではない。

種類の操作は、アクセス可能な名前が `種類` である `nav` である。見出しのあと、カードの前に置く。空の一覧でも出る。各操作は、タブ順に入るリンクである。文言とリンク先は、`すべて` が `/feed`、`日報` が `/feed?kind=diary`、`記事` が `/feed?kind=article`、`ブックマーク` が `/feed?kind=bookmark`、`ノート` が `/feed?kind=note` である。それらのリンク先はカーソルを含まない。page の操作は無い。現在の一覧と一致するリンクは `aria-current="page"` を持つ。ウェイトは 700 であり、現在の操作を色だけでは示さない。`kind` を拒否したときは、どのリンクも `aria-current` を持たない。操作はメニューではなく、スクリプトを使わない。400 のカーソル応答は HTML ではないので、操作は出さない。Atom と JSON Feed は `kind` を読まない。

応答は 11 行を読む。返すのは先頭の 10 行である。11 行目があるとき、次の URL は絶対 URL である。`before` には 10 行目の保存されたソート値を入れる。`before_id` には、その行の id を入れる。最後の頁は、次の URL を省く。降順の条件は `sort_column < ? OR (sort_column = ? AND id < ?)` である。各頁は、この順序を分割する。カーソルの行が後から消えても、その位置から続く。

フィードの `before` は、保存された `updated_at` である。値は百分率符号化する。このカーソルは、所有者一覧のカーソルとは別である。所有者一覧は 50 件のままで、draft を含む。

各カーソル組のパラメータは揃って初めて有効であり、`before` と `after` の組を同時には使わない。ID は小文字の UUID、時刻値は空でなく 40 文字以下で空白を含まない。それ以外は 400 `invalid_cursor` である。本文は `text/plain; charset=utf-8` で、`Cache-Control` は `no-store` である。400 は空の一覧ではない。

### 共通の HTML

公開 HTML を描く関数は一つである。article、bookmark、page は、保存された本文を Markdown として描く。見出し、段落、ネストした順序なしリストと順序付きリスト、引用、強調、打ち消し、インラインコード、フェンス、リンク、画像、キャプション付きの表を HTML にする。ハイフン `-` だけが三つ以上続く行は `hr` であり、`p` の子にしない。行頭と行末の空白とタブは除いて数える。引用行で `>` のあとが同じ形なら、その `blockquote` の中の `hr` である。パイプ表の区切り行は表のままである。フェンスとインラインコードは文字のままである。箇条書きの項目であるフェンスと、テキストが `code:` と情報トークンであり子が箇条書きである項目は、どちらも `li` の中の `pre` の中の `code` として描く。情報文字列は属性にしない。コードの文字はエスケープする。生の HTML はエスケープし、保存された文字列を HTML としては挿入しない。note は、保存された行をエスケープして残す。page のリンクは、取り込みが保存した Markdown のリンクである。描画時に Cosense のブラケットをもう一度は辿らない。例外は、Gyazo の URL と、もう一つの `http` または `https` の URL だけを書いたブラケットと、`/プロジェクト` または `/プロジェクト/ページ` のブラケットである。そのプロジェクトのブラケットは、取り込みの規則にある scrapbox.io へのリンクである。`[タイトル.icon]` は、下のページアイコンである。数式と、行頭の `$` と `%` は、本文に残った文字列のままである。

順序付きリストのマーカーは、要件にあるとおり、一桁から九桁の数字、ピリオド、空白である。同じ関数が、順序なしのマーカーと並べて解釈する。行頭の空白二つが一段である。奇数のインデントはリストではない。次の同じ段の項目が別のマーカーのとき、または空行のとき、そのリストは終わる。要素は `ol` である。`start` を付けるのは、先頭のマーカーの整数値が 1 でないときだけである。あとのマーカーは `li` へ写さない。`1)` はマーカーではないので、その行は段落のままである。`code:` の項目は、引き続く深いリスト項目をコード行にする。どちらのマーカーも、その行から外す。diary もこの関数を使う。ページは、note でない本文をすべてこの関数で描くからである。本文のスタイルで `ul` に付ける余白、パディング、`list-style-type: revert` は、`ol` にも付ける。入れ子の `ul` と `ol` も含む。日本語のぶら下げ約物は、`ul` と並べて `ol` を含む。

本文中のリンクの href は、その Markdown に書いた URL である。表示はブラケットを含んでよい。リンク先は、開きの `[` を閉じる `]` のあとの URL である。表示の中の `[文字](URL)` は、その文字であり、二つ目のアンカーではない。生成する href は `http`、`https`、またはこのホストのパスだけである。他のスキームはエスケープしたテキストにする。公開ページのスタイルシートは、`a` 要素のうち href が `http://` または `https://` で始まるものを、大小文字を無視して選ぶ。例外は、オリジン `https://weblog.yamanoku.app` の href である。除く形は、そのオリジンだけと、そのオリジンのあとが `/`、`?`、`#` のいずれかであるものである。比較は大小文字を無視する。ホストが `weblog.yamanoku.app` で始まるだけの名前は、選ぶ。その名前の `http://` も選ぶ。除いたアンカーの下線は実線のままであり、これらの規則の黄色の背景は無い。フォーカス中も押しているあいだも同じである。そのオリジンのリンク部品は、その部品自身のフォーカス背景を使う。選んだアンカーの下線は点線であり、太さは `2/16 rem` である。背景色は `--color-primitive-yellow-100` である。選んだアンカーのフォーカス中の背景は、部品が使う `--color-primitive-yellow-300` のままである。押しているあいだの文字はオレンジなので、背景は同じ黄色を白と混ぜて明るくする。オレンジの文字が白い背景で満たす 4.5:1 を、この黄色の上でも下回らないようにするためである。強制色モードでは、ブラウザがこの背景色を置き換える。点線は残る。描画はクラスを足さない。フィードの断片は同じ HTML のままなので、フィードリーダーはその点線を出さない。選んだアンカーが `img`、`video`、または `audio` を含むときは下線を消す。点線の下線は絵や操作部を横切るからである。代わりに、そのメディアへ `2/16 rem` の点線の outline を付ける。実線を太くする案は採らない。既存のリンク部品が、ホバーで実線を太くしているからである。YouTube または Spotify のメディアリンクは、そのアンカーにしない。描画は、動画 id、プレイリスト id、Spotify の種類と id から iframe の `src` を組み立てる。書いた URL をフレームへはコピーしない。YouTube の `src` は `https://www.youtube-nocookie.com/embed/{id}` または `.../embed/videoseries?list={id}` である。Spotify の `src` は `https://open.spotify.com/embed/{type}/{id}` である。Speaker Deck のデッキも、プレーヤーのアドレスが分かっているときは、そのアンカーにしない。公開 URL `https://speakerdeck.com/{user}/{slug}` は、プレーヤー id を含まない。描画の前に、本文と bookmark の URL にある別々のデッキ URL を、最大 20 件、`https://speakerdeck.com/oembed.json` へ尋ねる。問い合わせはリダイレクトに従う。読むのは、`https://speakerdeck.com/player/` に 16 進 32 文字を足した iframe の src だけである。返った HTML は挿入しない。`slide` が正の整数で桁が四つまでなら、その src へ足す。既にそのプレーヤーの URL であるものは、尋ねずに埋め込む。プロフィールの URL、失敗した応答、プレーヤーが無い URL は、アンカーのままである。ページは 200 のままである。プレーヤーのアドレスが取れたときは、約 30 日それを再利用する。note とホームのカレンダーは尋ねない。当日分のリンクも尋ねない。iframe の title は、リンクの文字が URL そのものでないときはその文字であり、それ以外は `Speaker Deck` である。X と Twitter の投稿の裸の `http` または `https` の URL は、次のいずれかのとき、そのアンカーにしない。Markdown リンクはアンカーのままである。エントリの `created_at` の東京の暦日が `2026-11-27` 以降である。タイトルが `YYYY-MM-DD` と書いた `2026-12-01` 以降の暦日である。描画は class が `twitter-embed` の `iframe` を出す。その `src` は X の埋め込みページ `https://platform.twitter.com/embed/Tweet.html?id={id}&dnt=true&lang=ja&theme=light` であり、投稿の id だけから組み立てる。`srcdoc` ではなく、`sandbox` も付けない。親文書は `https://platform.x.com/widgets.js` を読まない。そのため、X のスクリプトは X のオリジンでだけ動き、`/edit` へ同一オリジンの要求を送れない。`allow-same-origin` の無い `srcdoc` のフレームは採らない。X の埋め込みページがその sandbox を継承し、オリジンが `null` になる。`https://cdn.syndication.twimg.com` は `https://platform.twitter.com` にだけ応えるので、投稿が出ない。投稿だけの段落は、その iframe であり `p` ではない。フレームの初めの高さは 512 CSS ピクセルであり、幅は 550 までである。X のページは `{"twttr.embed": {"method": "twttr.private.resize", "params": [{"height": n}]}}` を親へ送る。親は `event.origin` が `https://platform.twitter.com` であり、`event.source` がその iframe の `contentWindow` であるときだけ受け取る。高さは 0 より大きく 4000 以下の有限な数にする。このメッセージは X 自身の取り決めであり、文書化されていない。届かないとき、フレームは初めの高さのままスクロールする。アプリ内の移動は新しいフレームを入れる。そのフレームが X のページを読み直す。書いた URL は `src` へコピーしない。iframe の title は `X` である。プロフィール URL、intent の URL、それ以外のパスは、要求が言うとおりアンカーかテキストのままである。その東京の日付より前に作成されたエントリと、`created_at` が無いエントリは、タイトルが `2026-12-01` 以降の暦日でない限り、これまでのアンカーかテキストのままである。ホームのカード抜粋は `created_at` を渡さない。タイトルも渡さない。抜粋はテキストのままである。bookmark の URL から出す YouTube、Spotify、Speaker Deck のフレームは `loading="eager"` である。本文の中のフレームは `loading="lazy"` である。空ページに出す内向きの辺は、保存済みの辺であり、描画時に本文から抽出し直さない。

次の解決は、空ページがリンク元を出すときに、保存済みの辺のタイトルへ使う。エントリ本文に保存した Markdown の href は書き換えない。

ページ辺のタイトルは、次の順で公開解決する。

- その現在タイトルを持つ公開エントリが一つなら、それがリンク先である。
- そうでなければ、その文字列の公開された過去タイトルのうち、最新の `recorded_at` を持つものが一つなら、それがリンク先である。最新の `recorded_at` はテキストとして比べる。同着なら、単一のリンク先は無い。
- それ以外は、単一のリンク先が無い。

href は、次のように決める。

- 公開のリンク先が一つで閲覧用パスがあるとき、その閲覧用パスの絶対 URL にする。
- 公開のリンク先が一つで閲覧用パスが無いとき、正規 URL にする。
- 公開のリンク先が無いとき、タイトルパスにする。空ページを開けるようにするためである。
- 単一のリンク先が無いとき、タイトルパスにする。正規 URL を一つに選ばない。

タイトルの検索は `WHERE title IN (...)` である。バインド変数は 80 個ずつに分ける。2 回目の batch に入れる。辺の数だけクエリは出さない。

`i.gyazo.com` または `gyazo.com` の URL は、アンカーを決める前に分解する。ホストの比較は大小文字を無視する。画像 id は先頭のパスセグメントである。拡張子は末尾の `.` と `[A-Za-z0-9]+` である。比較は大小文字を無視し、保存形はドット無しの小文字である。一致の判定では、クエリとフラグメントを無視する。`scrapbox.io/files` の URL は、`scrapbox_objects` から拡張子を一つ選べるとき、同じ選択を使う。公開 URL は `https://weblog.yamanoku.net/files/{fileId}.{拡張子}` である。索引から拡張子を一つ選べないとき、HTML は元の URL 文字列のままである。

書いた URL の拡張子が索引にあれば、HTML は `https://weblog.yamanoku.net/gyazo/{imageId}.{extension}` を使う。書いた URL に拡張子が無く、索引のキーが一つなら、そのキーの拡張子を使う。書いた URL に拡張子が無く、索引のキーが複数なら、元の URL を残す。索引にキーが無いときも、元の URL を残す。残した URL は外部リンクである。オブジェクトは選ばない。このホストの URL も出さない。

書き換えた URL のメディアは、次のとおりである。

- `png`、`jpg`、`jpeg`、`gif`、`webp` は `img` にする。alt は元の URL である。
- `mp4` は `controls` 付きの `video` にする。
- `aac`、`aif`、`aiff`、`flac`、`m4a`、`mp3`、`oga`、`ogg`、`opus`、`wav`、`wave` は、`controls`、`preload="none"`、`loading="lazy"` を持つ `audio` にする。自動再生はしない。これらの拡張子は音声である。`webm`、`mp4`、`mov` は入れない。拡張子が動画にもなるからである。`wma` も入れない。今のブラウザは、この要素では再生しない。複製した Scrapbox のファイルは、この要素を使う。Gyazo の URL は使わない。`GET /files/{fileId}.{拡張子}` は、これらの拡張子に `audio/aac`、`audio/aiff`、`audio/flac`、`audio/mp4`、`audio/mpeg`、`audio/ogg`、`audio/opus`、`audio/wav` を使う。保存された HTML または SVG のラベルは使わない。`GET /gyazo/` は、これらを `application/octet-stream` のままにする。
- それ以外の拡張子は、このホストの URL へのアンカーにする。

`audio` 要素の幅は本文の列と同じであり、列の幅を超えない。ブラウザの操作部が列の中に残るためである。画像の 480px の上限は使わない。操作部を切るからである。

ブラケットの中が Gyazo の URL と、もう一つの `http` または `https` の URL だけであるときも、同じ選択を使う。`img` または `video` は、もう一つの URL へのリンクで包む。alt は元の Gyazo URL である。選択結果が画像と動画のどちらでもないとき、書いた順の二つのリンクにする。Scrapbox のファイルのブラケットは、`audio` 要素も同じように包む。画像以外の拡張子が一つあるときは Gyazo 側をこのホストの URL にし、それ以外は元の URL のままにする。保存された本文は、そのブラケットのままである。

id の読取は `WHERE image_id IN (...)` である。80 個ずつに分け、タイトル解決と同じ batch に入れる。

ブラケットの全文がタイトルに接尾辞 `.icon` を足したもので、直後が `(` ではないとき、それはページアイコンである。タイトルは、その接尾辞を除いた文字である。インラインコードとフェンスは、ブラケットを残す。note は保存された行を残すので、アイコンは出さない。ホームのカレンダーと当日分のリンクは、アイコンを解決しない。読取は `WHERE title IN (...)` かつ `visibility = 'public'` で、80 個ずつである。そのタイトルの公開行が二つ以上あるとき、ブラケットは文字のままである。公開行が零のとき、Worker に同梱したアイコン一覧からそのタイトルを取る。その項目は、image id と、静止画の拡張子一つと、`gyazo-archives` のオブジェクトキーを名指しする。公開行が一つのとき、そのタイトルでは一覧を使わない。この読取は draft を読まない。このアイコンのために、公開の要求は D1 を書かない。アイコンは、対象エントリの保存された本文にある最初の画像である。保存された本文にピン留めの印は無いので、最初の画像をアイコンにする。Markdown の画像は、その最初の画像であり、探索を止める。その URL が Gyazo の URL であるとき、アイコンはその Gyazo の画像である。その URL が表示できる画像ファイルであるとき、アイコンはそのファイルであり、`img` の参照先はその URL である。ホストは、そのファイルのために Gyazo の索引を読まず、ファイルを複製しない。表示できる画像ファイルは、`http` または `https` の URL か、`/` で始まり `//` では始まらないパスである。パスは `png`、`jpg`、`jpeg`、`gif`、`webp`、`svg` のいずれかで終わるか、`/note-images/` に id 一つを足したパスである。`mp4` は、表示できる画像ファイルではない。`http` または `https` の URL 一つだけのブラケットと、裸の `http` または `https` の URL も、その URL が Gyazo の URL か表示できる画像ファイルであるときは、同じ選択を使う。最初の Markdown の画像が Gyazo の URL でも表示できる画像ファイルでもないとき、ブラケットは文字のままである。それ以外では、インラインコードとフェンスの外にある最初の Gyazo URL がアイコンである。Gyazo の URL の静止画の拡張子は `png`、`jpg`、`jpeg`、`gif`、`webp` である。URL がその拡張子の一つを名付け、索引にもそれがあるとき、HTML はそれを使う。URL に拡張子が無く、索引の静止画の拡張子が一つであるとき、HTML はその拡張子を使う。`mp4` の行は、その選択の外である。静止画の拡張子を一つ選べないとき、ブラケットは文字のままである。アイコンが Gyazo の画像であるとき、`img` の参照先は `https://weblog.yamanoku.net/gyazo/{imageId}.{拡張子}` である。alt はタイトルである。`img` は `class="page-icon"`、`width="20"`、`height="20"`、`loading="lazy"` を持つ。アイコンが公開エントリから来るとき、アンカーの href は、閲覧用パスがあるときは `/` に百分率符号化した閲覧用パスを足したものであり、無いときは `/e/{id}` である。アイコンが同梱の一覧から来るとき、アンカーの href は `/` に百分率符号化したタイトルを足したものである。空白は `_` にしてから符号化する。このアンカーは辺ではない。保存された本文は、ブラケットのままである。スタイルシートは `img.page-icon` を `1.25em` 四方にし、それを含むアンカーの下線を消す。外部リンクの印は、`http` と `https` のアンカーに残る。この href は、このホストのパスである。

閲覧用パスと正規 URL の HTML では、メディアの埋め込みでない bookmark の外部 URL を、`.entry-heading` の中で `h1` の横に描く。本文が使うのと同じ埋め込みになる URL が四つある。YouTube のメディア URL である。Spotify のメディア URL である。プレーヤーが分かっている Speaker Deck の URL である。bookmark では、東京の作成日が `2026-11-27` 以降であるときの X の投稿 URL も同じ埋め込みである。タイトルが `2026-12-01` 以降の暦日であるときの X の投稿 URL も同じ埋め込みである。その iframe は `article.entry-article` の子であり、`.entry-heading` のあとにある。`.entry-heading` の中には入れない。それ以外の `http` または `https` は、テキストをその URL とした外部アンカーにし、`.entry-heading` の中に置く。それ以外の空でない値は、エスケープしたテキストにする。所有者の書き込みは、スキームを検証しないからである。保存された本文は書き換えない。article、note、page は、そのアンカーを描かない。当日分では、bookmark のリンクをこのホストの閲覧用パスか正規 URL にする。

文書の応答は `text/html; charset=utf-8` と `Cache-Control: no-cache` を使う。公開エントリの文書の Content-Security-Policy の値は、次のとおりである。

```text
default-src 'none'; script-src 'self' https://webmention.io; style-src 'self' https://webmention.io; connect-src 'self' https://webmention.io; img-src 'self' https:; media-src 'self'; frame-src https://www.youtube-nocookie.com https://open.spotify.com https://speakerdeck.com https://platform.twitter.com; base-uri 'none'; form-action 'none'
```

`script-src`、`style-src`、`connect-src` の `'self'` はこのホスト自身のアセットと経路である。同じ directive の `https://webmention.io` と、`img-src` の `https:` は、WebMention の受信が外部から部品とアバターを読むために足したものである。その定めは WebMention の受信の設計にある。画像経路の `default-src 'none'` はこの値を使わない。

GET `/e/{id}` が返信欄を含むとき、その応答の `form-action` はこのホストの `/edit` である。他の文書応答は `form-action 'none'` のままである。

文書の言語は `ja` である。次ページのアンカー文言は `次へ` である。公開記事のタイトルは BudouX で文節に分け、文節間に `<wbr>` を置く。記事のスタイルは日本語の禁則、句読点のぶら下げ、タイトルと見出しの字形、段落の折り返し、コード専用の空き調整を行う。注記の段落とリスト項目にはぶら下げインデントを使う。ルート文書の下線は `0.3em` 離し、小さなボタンラベルは切り詰めたテキストボックスと補償するブロック余白を使う。日本語の強調文字は斜体にせず中ウェイトにする。フォントフェイスと代替フォントのメトリクスはアプリケーションのスタイルで設定する。画面幅に対する受け入れ条件は Requirements の日本語文字組み規則に従う。これらの応答は Cookie で変えない。例外は、所有者の GET `/` と、note の GET `/e/{id}` である。edit リンクを含む公開 article、公開 bookmark、公開 page の GET `/{title}` と GET `/e/{id}` も例外である。公開エントリが無い GET `/{title}` は、`作成` リンクでは Cookie で変えない。

article の閲覧用パス、正規 URL、所有者向けの下書きの正規 URL は、文書タイトルのあとに共有タグを足す。ドメインの関数は、エントリと、共有画像の ID または ID 無しを受け取る。絶対 URL のホストは `https://weblog.yamanoku.net` である。タグは `twitter:card` から始める。続けて `og:title`、`og:type`、`og:url`、`og:image` を出す。説明の文字が空でないときは `og:description` を足す。続けて `twitter:title` を出す。説明の文字が空でないときは `twitter:description` を足す。最後は `twitter:image` である。その article の `note_images` 行に `og_image` が 1 の行があるとき、`twitter:card` は `summary_large_image` である。無いときは `summary` である。`og:image` と `twitter:image` は、その行の `https://weblog.yamanoku.net/note-images/{id}` である。印が無いときは `https://weblog.yamanoku.net/default-og-image.png` である。既定のファイルは `public/default-og-image.png` であり、静的ファイルとして返す。比較キー `default-og-image.png` は、ほかの閲覧用パスのキーと同じく予約する。タイトルはその URL を取らない。`og:title` と `twitter:title` は文書タイトルである。`og:type` は `article` である。`og:url` は `https://weblog.yamanoku.net/e/{id}` である。`og:description` は、保存した本文の見える文字であり、Unicode スカラー値で 200 までである。省略記号は足さない。ドメインの関数は、ホームカードの抜粋と同じ Markdown の取り出しを使い、省略記号は足さない。`twitter:description` は、それと同じ内容である。結果が空なら、両方の説明タグは出さない。他の種類、フィード、無いタイトルは、これらのタグを出さない。`vp dev` では、カタログの article に共有画像は無いので、タグは既定の画像を使う。

GET `/` の成功した HTML は、文書タイトルのあとに、ホーム用の共有タグを足す。ドメインの関数は、文書タイトルとパスを受け取る。パスは `/` または `/?month=YYYY-MM` である。タグは `twitter:card`、`og:title`、`og:type`、`og:url`、`og:image`、`twitter:title`、`twitter:image` である。`twitter:card` は `summary_large_image` である。`og:type` は `website` である。`og:url` は `https://weblog.yamanoku.net` にそのパスを足したものである。`og:image` と `twitter:image` は `https://weblog.yamanoku.net/og-image-weblog.png` である。ファイルは `public/og-image-weblog.png` であり、静的ファイルとして返す。比較キー `og-image-weblog.png` は、ほかの閲覧用パスのキーと同じく予約する。タイトルはその URL を取らない。タイトルのローダーは、静的ファイルより前に、パス要素一つの要求を受ける。`default-og-image.png`、`og-image-weblog.png`、`manifest.webmanifest` では、アセットバインディングの応答を返す。ほかの予約キーは `Not a title` のままである。head は、両方の説明タグを出さない。400 の `invalid_month` は、このページを使わない。

共通のエントリコンポーネントは、読み込んだ種類が `bookmark` の場合に限り、head に `<meta name="robots" content="noindex, follow">` を出す。タイトルの閲覧パスと `/e/{id}` の正規ページの両方が対象である。ほかの種類、タイトルが未登録のページ、エントリ以外の応答には出さない。

エントリの HTML は、正規 URL への canonical リンクを持つ。`/feed.xml` と `/feed.json` への alternate リンクも持つ。未作成タイトルの空ページには、`トップ` から要求されたタイトルへ続く共通のパンくずを置き、タイトルを現在のページとして示す。終端リンクのパスは要求タイトルを URL エンコードして組み立てる。`h1` は現在のタイトルである。bookmark では、メディアの埋め込みでない外部 URL を、その見出しの横に置く。YouTube、Spotify、プレーヤーが分かっている Speaker Deck、または条件を満たす X の投稿 URL は、記事の中で見出しのあとに置く埋め込みである。タイトルが空なら `h1` を省く。文書タイトルは正規 URL にする。エントリの無いタイトルページの文書タイトルは `weblog.yamanoku.net` である。note のスレッドは、開いた note のタイトルを文書タイトルにする。そのタイトルが空なら、その note の正規 URL にする。フィードも、同じ head のリンクを持つ。

公開 note の GET `/e/{id}` は、スレッドを並べる。スレッドの根は、その note に `thread_root_id` があるときはその値であり、無いときはその note の id である。行は、id が根である公開 note と、`thread_root_id` が根である公開 note である。順序は `created_at` の昇順、次に `id` の昇順である。各本文をその順で出す。`in_reply_to_id` がまだスレッドにある返信は、同じページ内でその note へリンクする。返信先が無い返信は、返信先のリンクを出さない。article、bookmark、page は一件を読み、スレッドの問い合わせはしない。

### 関連ページ

閲覧用パス、正規 URL、draft の所有者向け正規 URL は、[公開閲覧](requirements.ja.md) の関連ページを本文のあとに描く。パスが `/e/` に UUID を一つ足したものであるとき、その公開エントリをリンク先にし、表示はタイトルにしない。日付の diary は、当日分のあとに描く。見出しは `h2` であり、文字は `関連ページ` である。項目は一つの `ul` である。各項目は `a` 一つである。公開ホストは、そのリンクにデジタル庁の class を付けない。空になるときは出さない。`GET /` とフィードは出さない。

件数が 11 以上のとき、最初の文書にある `li` は先頭の 10 件だけである。11 件目以降は、閲覧者がボタンを操作するまで要素ではない。一覧の余白が積み重ならないためである。ボタンは `ul` のあとにある。`type="button"` である。class は `related-pages__more` である。公開ホストは、デジタル庁の class と `data-size` を足さない。文字は `残りN件を表示` である。`aria-expanded` は、開く前は `false`、開いたあとは `true` である。`aria-controls` はその `ul` の id `related-pages-list` を指す。開いたあとは `disabled` にせず、`aria-disabled="true"` にする。焦点を失わないためである。クリックは、残りの `li` をこれまでの順で足す。隠した要素を挿入してから見せることはしない。ページは `hidden="until-found"` を使わず、`beforematch` も聴かない。要素でないリンクは、ページ内検索では見つからない。スクリプトが動かないとき、ボタンは残り、11 件目以降は無いままである。

ホストは、その要件のページリンクの規則で、保存された Markdown からタイトルを取る。この読み取りは `edges` を書かない。保存された本文も書き換えない。外向きのタイトルは `WHERE title IN (...)` であり、バインド変数 80 個ずつに分ける。その現在タイトルの公開行が無いときは、`past_titles` を読み、最新の `recorded_at` を持つ公開エントリを残す。同着のタイトルは捨てる。内向きの候補は、対象以外の公開行のうち、本文が `](/{パス})`、`](/{パス}#`、`[{タイトル}](/` のいずれかを含む行である。`{パス}` は、タイトルの空白を `_` にしたものと、そのパスを百分率符号化したものの両方である。文は `instr` を使い、針は 20 個ずつに分ける。抽出結果が対象へ解決する候補だけを残す。フェンスや外部 URL の一致は落ちる。辺の数だけクエリは出さない。内向きの文に `LIMIT` は無い。

### フィード

フィードの行は、`visibility = 'public'` かつ `published_at` が NULL でなく、`in_reply_to_id` が NULL のものである。kind は `article`、`note`、`bookmark` のいずれかである。順序は `updated_at` の降順、次に `id` の降順である。同着の判定は、小文字 UUID のテキスト比較である。公開の page は含めない。種類別フィードは `kind = ?` を加える。種類別の JSON Feed は作らない。

`GET /` は、上の月の表である。エントリのカードは出さない。フィードは日付では分けない。

diary のエントリ頁は、`entry-article` を持つ要素に `entry--diary` を足す。article のエントリ頁は、同じ位置に `entry--article` を足す。その種類の作成フォームと編集フォームは、`form-stack` の横に同じ class を足す。note、bookmark、page の根には、この二つの class を付けない。共通の配置は `entry-card`、`entry-article`、`form-stack` に残す。この種類の class は、描く文字を変えない。diary の `.entry-body` は、ブラウザが `rule` に対応しているとき二つの宣言を使う。`rule` を `1px solid var(--color-neutral-solid-gray-200)` にする。`gap` を `5.5rem` にする。対応していないときは、その diary の本文の `gap` を `1.5rem` にする。article、note、bookmark、page は、その宣言を受けない。

`GET /feed.xml` と三つの種類別フィードは Atom である。メディア型は `application/atom+xml; charset=utf-8` である。フィードの `id` は、クエリを除いたそのフィードの絶対 URL である。`/feed.xml` のタイトルは `weblog.yamanoku.net` である。種類別のタイトルは `記事`、`ノート`、`ブックマーク` である。`link rel="self"` は、この頁の絶対 URL である。クエリがあればそれも含む。`link rel="alternate"` は `GET /` を指す。`link rel="next"` は、次の頁があるときだけ出す。各 entry の `id` は正規 URL である。外部 URL が `http://` または `https://` で始まる bookmark では、entry の `link rel="alternate"` はその URL である。それ以外の entry では、閲覧用パスまたは正規 URL である。`published` は保存された `published_at` である。`updated` は保存された `updated_at` である。フィードの順序は `updated_at` の降順、次に `id` の降順である。entry の `title` は保存されたタイトルである。タイトルが空のとき、Atom の title は正規 URL である。`content type="html"` は、エントリ頁と同じ本文断片である。bookmark では、その content に外部 URL も含む。エントリ頁では、メディアの埋め込みでない URL をタイトルの横に出す。YouTube、Spotify、プレーヤーが分かっている Speaker Deck の URL は、記事の中の埋め込みとして出す。空のフィードは 200 で、entry 要素は無い。そのフィードの `updated` は `1970-01-01T00:00:00Z` である。

`GET /feed.json` は JSON Feed 1.1 である。`version` は `https://jsonfeed.org/version/1.1` である。`title` は `weblog.yamanoku.net` である。`home_page_url` は `https://weblog.yamanoku.net/` である。`feed_url` は、この頁の絶対 URL である。`items` は必須で、空でもよい。`items[].id` は正規 URL である。外部 URL が `http://` または `https://` で始まる bookmark では、`items[].url` はその URL である。それ以外の項目では、`items[].url` は閲覧用パスまたは正規 URL である。`items[].content_html` は Atom の content と同じ断片である。`items[].date_published` は保存された `published_at` である。`items[].date_modified` は保存された `updated_at` である。保存されたタイトルが空なら、`items[].title` は出さない。外部 URL が `http` または `https` の bookmark は、`items[].external_url` にその URL を入れる。`next_url` は、次の頁があるときだけ出し、`feed_url` とは別の URL にする。空のフィードは 200 で、`items` は空配列である。

### パス `/pages`

タイトル一覧は無い。`src/pages/pages.svelte` も無い。比較キー `pages` は予約していない。`GET /pages` は、下のタイトルパスに従う。記事は並べない。

### タイトルパス

固定経路のあと、Worker は `GET /{比較キー}` を次の順で決める。

1. 公開の `view_path` と一致すれば、そのエントリの 200 HTML を返す。
2. 移転先が public の `path_redirects` なら、301 を返す。絶対 Location は現在の閲覧用パスとする。閲覧用パスが無いときは正規 URL とする。`Cache-Control` は `no-cache` とする。draft の移転先は無視する。欠落した移転先も無視する。移転はしない。
3. 公開の `view_path` が一致せず、この比較キーを持つ公開エントリが一つ以上あるときは 404 を返す。それらのエントリは正規 URL に残る。これは衝突と予約キーの場合である。一つのエントリには選ばない。
4. このキーを持つ公開エントリが無いときは、公開の辺に一致する `written_title` があるかにかかわらず 200 を返す。頁の `h1` は、復号した比較キーである。公開のリンク元があるときは、エントリごとに一つ出す。順序は `updated_at` の降順、次に `id` の降順である。アンカーのテキストは、リンク元の現在タイトルである。href は、そのリンク元の閲覧用パスである。閲覧用パスが無ければ正規 URL である。リンク元が無いときは一覧を出さない。この頁に次ページの URL は無い。クエリに `LIMIT` は無い。結果が 50 MB を超えて失敗したときは 503 を返す。

同じタイトルの draft があっても、この順序は変わらない。読み取りではエントリを挿入しない。空ページのクエリは、`replace(written_title, ' ', '_')` を比較キーと照合する。保存された辺のタイトルは、既に正規化されているからである。

404 と 410 の HTML には、文 `見つかりません` または `削除しました` だけを置く。エントリの本文は置かない。draft という語は置かない。`Cache-Control` は `no-cache` である。

### 正規 URL

`GET /e/{id}` は公開行を読み、閲覧用パスと同じエントリ HTML を返す。

公開行が無く、`tombstones` にその id があるときは 410 を返す。Accept が Activity Streams だけを求めるとき、本文は Activity Streams の Tombstone である。対象の文字列は、次の二つである。

- `application/activity+json`
- `application/ld+json`

このとき Accept は `text/html` を含まない。`*/*` も含まない。`id` は正規 URL である。`type` は `Tombstone` である。`deleted` は保存された `deleted_at` である。コンテンツ型は `application/activity+json; charset=utf-8` である。削除前の本文は入れない。それ以外の Accept は 410 の HTML である。削除前の本文は、この HTML にも入れない。

公開行が無く、tombstone も無いときは 404 を返す。draft の id はこの分岐になる。

行が公開で、Accept が Activity Streams だけを求めるときは、そのエントリのオブジェクトを返す。対象の文字列は、次の二つである。

- `application/activity+json`
- `application/ld+json`

このとき Accept は `text/html` を含まない。`*/*` も含まない。コンテンツ型は `application/activity+json; charset=utf-8` である。`Cache-Control` は `no-cache` である。オブジェクトの中身は ActivityPub が定める。`text/html` を含むブラウザの Accept は HTML を受け取る。`*/*` を含む Accept も HTML を受け取る。

### 画像バイト

`GET /gyazo/{imageId}.{extension}` は、`image_id` と小文字化した拡張子が一致する `object_key` を選ぶ。索引の行が無く、同梱のページアイコン一覧がその image id と拡張子を名指しするときは、その一覧のオブジェクトキーを使う。アダプタは `GYAZO_BUCKET` に対して `get(object_key)` を呼ぶ。`list()` は呼ばない。

一致するキーが無いとき、または `get` が null のときは 404 である。本文は空で、`Cache-Control` は `no-store` である。コンテンツ型は `text/plain; charset=utf-8` である。

応答のコンテンツ型は拡張子で決め、オブジェクトに保存された content type は使わない。`png` は `image/png`、`jpg` と `jpeg` は `image/jpeg`、`gif` は `image/gif`、`webp` は `image/webp`、`mp4` は `video/mp4` である。それ以外は `application/octet-stream` である。バイト列の内容から型は推定しない。200 は `Cache-Control: public, max-age=86400` を送る。同じ応答は `X-Content-Type-Options: nosniff` を送る。同じ応答は `Content-Security-Policy: default-src 'none'` を送る。この機能は、アーカイブのバイト列を差し替えない。1 日のキャッシュにより、再表示が Worker の 1 日の要求数へ再び数えない。画像の 404 はキャッシュしない。後からの索引読込が見えるようにするためである。

画像の応答は、それぞれ Worker の要求 1 回として数える。

### 保存の失敗

D1 のエラーは 503 `store_unavailable` にする。無料枠による拒否と、結果上限を超えた失敗も同じである。R2 の `get` が例外を投げたときも同じである。本文は `text/plain; charset=utf-8` で、`Cache-Control` は `no-store` である。応答は 404、410、301 にはしない。有料プランの購入を求める文は出さない。保存済みの行は残る。作業は 00:00 UTC まで待つか、その要求だけ失敗する。

## 外部サービスとの連携方式

D1 は保存のアダプタで、バインディング名は `DB` である。アダプタは `void/db` の `db` で問い合わせる。D1 のページは、この問い合わせがリクエストごとに D1 のセッションを使うと説明している。リクエストをまたぐと、レプリカの内容は遅れることがある。出典は [D1](https://void.cloud/guide/database/d1) である。ドメインは `D1Database` を知らない。ドメインは `void/db` を import しない。クエリ予算と 50 MB 上限の根拠は [Limits](https://developers.cloudflare.com/d1/platform/limits/) である。無料枠の 1 日の拒否と、保存済み行が残る根拠は [2026-09-01 の D1 変更記録](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/) である。

既存アーカイブのオブジェクトアダプタは R2 である。バインディング名は `GYAZO_BUCKET`、バケット名は `gyazo-archives` である。ドメインは、ポートからバイト列とコンテンツ型を受け取る。`R2Bucket` は知らない。`get` の定義は [Workers API の参照](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/) にある。この機能はアップロードしない。バケットの一覧も取らない。既存アーカイブの月間 10 GB を超える保管は、ゼロ円の対象外のままである。note の画像は、別の読み取りである。R2 のバインディング `STORAGE` のキー `notes/{id}` から読む。この機能は、そのオブジェクトをアップロードしない。そのバケットの一覧も取らない。`GET /note-images/{id}` のコンテンツ型は、note と一緒に保存した型である。

公開経路は Cloudflare Access の背後に置かない。Access は `/login` に残す。確認できない `/edit` と `/new` は、Worker が 404 にする。

## データの取り扱い設計

公開応答は、保存されたプレーンテキスト、公開の辺、過去タイトル、移転、tombstone、`gyazo_objects` から作る。描画結果はエントリへ書き戻さない。読み取りは、エントリを作らない。辺も作らない。

Gyazo の索引は、所有者のコマンドが読み込む。読者の要求では読み込まない。コマンドは、ローカルの一覧 `{directory}/{imageId}.{extension}` を読み、`gyazo_objects` の行を挿入または置換する。R2 の `list` と R2 の `put` は呼ばない。id が無い HTML は元の URL を残すので、途中までの読込を再実行して続けられる。一覧に無い索引行は、このコマンドでは消さない。公開画像の URL をやめるには、その索引行を消す。この機能は、アーカイブのバイト列を消さない。

2026-11-01 に数えた一覧は、画像ファイル 15686 件だった。この行数は、1 日の無料の書き込み行数に収まる。コマンドは、完了できる大きさの `batch()` に分け、再実行できる。

公開の本文、タイトル、bookmark URL は、人の名前を含むことがある。所有者が visibility を public にしたので、誰でも読める。確認できていない応答は draft を読まない。確認できた所有者の GET `/e/{id}` は読む。この機能はアカウント情報を集めない。公開画像 URL のバイト列は、誰でも読める。同意の手続きは増やさない。

## 認証・認可に関する注記

これらの経路は、draft や別のエントリ一覧を選ぶために資格を確認しない。GET `/` は `Cf-Access-Jwt-Assertion` を読まない。`CF_Authorization` Cookie も読まない。GET `/{title}` は、公開 article、公開 bookmark、公開 page の edit リンクを出すかを決めるために同じ値を読む。公開エントリが無いときの `作成` リンクは、この値では決めない。GET `/e/{id}` は、公開 note の返信欄を出すか省くために同じ値を読む。公開 article、公開 bookmark、公開 page では、edit リンクを出すか省くためにも読む。JWT が無いとき、無効なときも、200 のまま返信欄とリンクを出さない。返信欄か edit リンクを含む所有者の応答は `Cache-Control: private, no-store` を付ける。他の経路は `Cf-Access-Jwt-Assertion` と `Authorization` を読まない。draft は、所有者の書き込みが定める所有者経路に残す。

## セキュリティ上の考慮事項

解決できない Speaker Deck のデッキ URL は、そのアイソレートで 1 時間覚える。解決したプレーヤーは 30 日覚える。記憶が終わるまで、同じ URL の次の表示は Speaker Deck に聞かない。

公開 HTML は、保存されたテキストをエスケープしてから、生成した `http`、`https`、またはこのホストのパスのアンカーを挿入する。コンテンツセキュリティポリシーは、スクリプトを拒否する。他ホストの画像も拒否する。書き換えた画像は、このホストから読む。この機能が残した元の Gyazo URL はアンカーなので、ポリシーはそれを画像としては取得しない。

これらの経路の応答は、draft の本文を含めない。所有者として確認できた公開 note の GET `/e/{id}` も、同じ二つのヘッダを送る。共有キャッシュが返信欄を保存しないようにするためである。所有者として確認できた公開 article、bookmark、または page の GET `/{title}` と GET `/e/{id}` は、edit リンクを含めるとき、同じ二つのヘッダを送る。共有キャッシュがそのリンクを保存しないようにするためである。公開エントリが無い GET `/{title}` は、`作成` リンクを最初の HTML に含めない。そのリンクのために、この二つのヘッダは送らない。他の応答は Cookie によって変えない。削除前の本文は SELECT しない。画像経路は、一つのオブジェクトのバイト列を返す。画像経路でないパスは、アーカイブのバイト列を返さない。バケットの一覧も返さない。

## デプロイに関する注記

この機能のマイグレーションは、`gyazo_objects` と二つの読取索引を作る。空の索引でも有効である。行が無いあいだ、エントリの HTML は元の Gyazo URL を残す。画像の GET は 404 を返す。

索引の読込は、ローカルの書き出し一覧から所有者が実行するコマンドである。公開経路ではない。エントリの書き込みにも含めない。最初のデータベースは、空の `gyazo_objects` から始めてよい。

## 検討した代替案

### ホームをカードの頁のままにする

12 件ずつのカードは、更新の新しい順で次の頁を開ける。閲覧者が開きたいのは日付の日記なので、ホームは月の表にする。古い `/?page=2` は 400 や 404 にせず、今月のカレンダーを返す。フィードはキーセットのままである。

### 不透明なカーソル

不透明なトークンは、ソートキーを隠せる。別の符号化が要り、結局は `published_at` または `updated_at` と id を運ぶ。明示したクエリは、保存された文字列をそのまま使う。

### 自前の音声操作、または scrapbox.io を参照先にする

自前の操作は、再生、一時停止、シークを描き直す。閲覧者が求めたのはブラウザ自身の操作であり、標準の `controls` がそれを出す。参照先を `scrapbox.io` にすると、このホストが複製していないファイルを再生する。その URL が期限切れになると再生できない。要素は、索引が音声の拡張子を一つ選んだときだけ、複製したオブジェクトを指す。

### 描画中に R2 バケットを一覧する

一覧すれば、索引が無くてもキーを探せる。公開要求はバケットを頁送りする。キーが複数なら、一つを選ぶことになる。D1 の索引は、一つの SELECT で id に答える。公開要求は、一つのキーに対して `get` を呼ぶ。

### Gyazo の索引をエントリの書き込み batch に入れる

索引が、関係の無いエントリと一緒に確定する。読者の要求は、どのエントリ HTML よりも前に行を必要とする。読込は、所有者の別コマンドのままにする。

### Activity Streams だけを求める要求へ HTML を返す

エントリ HTML を返すと、Activity Streams のオブジェクトにならない。Activity Streams だけを求める Accept には、そのオブジェクトを返す。`text/html` も受け付ける要求は、これまでどおり HTML を受け取る。削除済み ID も、Activity Streams だけを求める Accept には Tombstone を返す。`text/html` か `*/*` を含む Accept は、410 の HTML である。

### Cookie があるとき、公開パスで draft を返す

所有者は、閲覧用パスで draft を開ける。Cookie で応答が変わるキャッシュは、その応答を公開 URL の下へ保存できる。公開経路は資格を無視する。所有者は `/entries/{id}` と `/edit/{id}` で draft を読む。

### 関連ページの残りを `hidden="until-found"` で出す

この属性は、余分の `li` を文書に残す。ページ内検索で開けるためである。その `li` は一覧の余白を持ったままであり、その余白が積み重なって空白になる。要件は、ボタンが動くまでそれらの要素を出さない。

### 関連ページの残りを `details` で出す

`details` はスクリプト無しで開閉できる。開いたあとに再び閉じられる。閉じた中身も、文書の要素のままである。要件は、ボタンが動くまでそれらの要素を出さない。見せる操作は、一度開いたら閉じないボタンである。

### 関連ページの残りを `display: none` で隠す

見た目は隠せる。要素は文書に残る。要件は、ボタンが動くまでそれらを出さない。

### フィードのカードをブラウザで隠す

スクリプトは、すでに頁にあるカードを隠し、URL に `kind` を書ける。次の頁は種類が混ざったままであり、そのスクリプト無しで URL を開いても同じ一覧にならない。種類は 10 件を選ぶ前に適用し、各操作はリンクにする。

### 順序付きの各項目に番号を書く、または常に 1 から数える

各項目に `value` を書けば、`1.` の次の `3.` のような飛びを残せる。`start` を常に省けば、`3. third` は 1 として出る。所有者は、書いた先頭の番号をリストの開始に選んだ。そのリストのあとの番号は出さない。

### `1)` を順序付きのマーカーにする

CommonMark は、数字のあとの括弧を受け付ける。このパーサーの箇条書きマーカーは、`-` または `*` と空白だけである。所有者はピリオドの形を残した。`1)` は文字のままである。

## エントリ共有

既存の article-share コンポーネントは、article の Open Graph と Twitter のメタデータを出し続ける。表示する共有セクションは別のクライアントコンポーネントにし、メタデータの振る舞いと閲覧者の操作を分離する。公開エントリページは表示タイトルと正規 URL を渡す。コンポーネントはエントリ内容の後に置き、ホームと空のタイトルページには出さない。

日付タイトルの diary では、EntryShare の直前にある独立した日付移動 nav に、そのタイトルから年と月を取り出した `/?month=YYYY-MM` への「カレンダーを見る」リンクを置く。続けて、前日・翌日の公開 date-title diary が存在するときだけ、それぞれへの「前日」「翌日」リンクを表示する。日付は暦日として前後計算し、月や年の境界もまたぐ。隣の日の照会結果は種類が diary でタイトルがその日付と一致する場合だけ採用する。日付が実在しないタイトルや diary 以外の種類ではこれらのリンクを出さない。カレンダーリンクは既存の月クエリ形式で GET する。日付移動 nav は共有セクションの一部にせず、EntryShare にリンク用 props を渡さない。

ボタン操作時に Web Share API があれば `navigator.share({ title, url })` を呼ぶ。本文は渡さない。利用者のキャンセルによる `AbortError` は失敗表示にしない。Web Share API が無ければ `navigator.clipboard.writeText(url)` を呼び、`role="status"` のライブ領域で成功または失敗を伝える。クリップボードのエラーは伝え、非推奨のコピー手段には切り替えない。操作はネイティブのボタンから行い、ページ遷移はしない。

サーバ状態、永続化、外部サービスは追加しない。正規 URL は既存の経路データを使う。名前付きエントリでは `/e/{id}` の正規 URL、スレッド内の各 note では既存の正規 URL 表現を使う。

## 未解決の質問

実装を止める未決は無い。

article、bookmark、page の Markdown は、要件の本文 HTML のとおり一つの関数が描く。`[タイトル.icon]` は、上のページアイコンの規則に従う。本文に残った数式と、行頭の `$` と `%` は、その描画の Requirements に残す。その Requirements が出来るまでは、この機能はソースのテキストを示す。この HTML 描画の CPU 時間は未測定である。その測定では、上の経路は変わらない。
