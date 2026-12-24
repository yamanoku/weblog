# ページ構成

[English](pages.md)

## このドキュメントについて

この設計は、[weblog.yamanoku.net](../../products/weblog/product.ja.md) の各 HTTP 経路を、Svelte のページか、ページでない経路かへ割り当てる。各経路の挙動は、[所有者の書き込み](../../products/weblog/features/owner-writing/requirements.ja.md)、[公開閲覧](../../products/weblog/features/public-reading/requirements.ja.md)、[ActivityPub](../../products/weblog/features/activitypub/requirements.ja.md) に残す。[Cosense からの取り込み](../../products/weblog/features/cosense-import/requirements.ja.md) は、このホストに経路を足さない。

### 対象読者

これらの経路を実装する人と、変更するエージェント。

### 前提知識

上にリンクした要件。このホストは、一つの Void アプリケーションが返す。画面のライブラリは Svelte である。公開 HTML と編集画面は、最初の HTML のあとブラウザで動く。

### このドキュメントで扱わないこと

- 項目の検証、フィードの文書、空ページの HTML、draft の規則。これらは上の要件に残す。
- 連合の署名、キュー、活動文書の中身。これらは ActivityPub の要件に残す。
- 所有者の CLI。CLI はこのホストを呼ぶ。ここにはページを持たない。
- 見た目。

## 実装方針

成果物は、要件が既に名付けた経路の一覧である。[インストール](../../products/weblog/features/install/requirements.ja.md) は、マニフェストとそのアイコンを足す。[タイトル検索](../../products/weblog/features/search/requirements.ja.md) は、`GET /search` と `GET /search/suggest` を足す。

[ページルーティング](https://void.cloud/guide/pages-routing/overview) は、`pages/` があると始まると説明している。`routes/` と並べて置ける。ページの最初の要求は、描画された HTML を受け取る。このホスト内の後の移動は、ローダを実行し、文書を読み直さずにページを更新する。公開 HTML と編集画面は、そのモードを使う。画面のアダプタは `@void/svelte` である。このアプリは `ssr = false` を出さない。Void の `sourceDir` は `src` である。これらのディレクトリは `src/pages/` と `src/routes/` である。`npm run dev`、`npm run build`、デプロイは、リポジトリのルートから実行する。`void.config.ts`、`vite.config.ts`、`package.json` は、そこに残す。

HTML のページでない経路は `src/routes/` に置く。フィード、画像のバイト列、Activity Streams、所有者向けの JSON API がそれである。ローダはドメインを呼び、props を返す。action は、CLI と同じ書き込み処理を呼ぶ。ドメインは Svelte を import しない。ドメインは `void/db` を import しない。ページのファイルは `void/db` を import しない。

Worker は、タイトルの経路より前に固定の経路を一致させる。タイトルはパス要素一つである。所有者の書き込みは、次の比較キーを予約する。タイトルは、その URL を取らない。前半のキーは `e`、`edit`、`entries`、`tokens`、`feed`、`feed.xml`、`feed.json` である。残りのキーは `users`、`gyazo`、`files`、`note-images`、`new`、`login`、`search`、`.well-known`、`manifest.webmanifest`、`default-og-image.png`、`og-image-weblog.png` である。`GET /pages` は Svelte のページではない。比較キー `pages` のタイトルパスである。

## アーキテクチャ・シーケンス図

図は要らない。下の表が一覧である。図を足しても、経路は増えない。

## データモデル・ER 図

無し。この設計は、表を足さない。列も足さない。

## API・インターフェース

正規 URL は `https://weblog.yamanoku.net` のままである。要求の Host ヘッダでは、これを変えない。edit リンクと書き込み画面は `https://weblog.yamanoku.app` を使う。[書き込みホスト](../../products/weblog/features/write-host/requirements.ja.md) がそれを述べる。

### Svelte のページ

これらのファイルは `src/pages/` に置く。最初の応答は HTML である。そのあと、この表の別のページへの移動はブラウザで行う。文書全体は置き換えない。直接の要求は、リンクした要件が定めるステータスを返す。

| 経路                        | 役割                                                                                                                                                             |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /`                     | 月のカレンダー。note 欄は出さない。`page` は無視。                                                                                                               |
| `GET /{タイトル}`           | 公開エントリ。要件が空ページとするときは、空ページである。                                                                                                       |
| `GET /e/{id}`               | 正規 URL の HTML。下の Activity Streams の場合を除く。確認できた所有者は、draft もここで受け取る。確認できていない draft は、無いエントリと同じである。          |
| `GET /login`                | Cloudflare Access のログイン画面。確認できた応答は `/edit` と `/new` へ進むリンクを出し、draft の本文は含まない。                                                |
| `GET /search`               | タイトル検索の一覧。`q` は一部、`page` はページである。振る舞いは [タイトル検索](../../products/weblog/features/search/requirements.ja.md) にある。              |
| `GET /mypage`               | ページ名「マイページ」の操作画面。`POST /edit/tokens` へ送るフォームがあり、トークンの値は出さない。draft の本文は無い。                                           |
| `GET /edit`                 | diary、article、bookmark、note の一覧へのリンク。一覧データ、作成フォーム、note 欄、CLI トークンのフォームは無い。                                                |
| `GET /new`                  | 記事、bookmark、note の作成フォーム。タブは一つずつ出す。一覧は無い。                                                                                            |
| `GET /edit/{id}`            | その article、bookmark、または page の編集フォーム。note の ID は 404。                                                                                          |
| `POST /edit`                | 送った公開状態で article を作成する。作成フォームの初期値は Public で、Draft も選べる。フォームは画像を何枚でも送れる。成功すると、そのエントリのページへ移る。  |
| `POST /edit?note`           | GET `/new` の note の作成フォームから公開の note を作成する。フォームは本文と、画像を多くて 1 枚送る。成功すると GET `/e/{id}` へ移る。                          |
| `POST /edit?bookmark`       | 送った公開状態で bookmark を作成する。作成フォームの初期値は Public で、Draft も選べる。フォームは画像を何枚でも送れる。成功すると、そのエントリのページへ移る。 |
| `POST /edit/{id}`           | その article、bookmark、または page を、画像も含めて更新する。page は種類と公開状態を維持する。成功すると、そのエントリのページへ移る。                          |
| `GET /edit/images/{id}`     | 確認できた所有者向けの画像のバイト列。下書きも含む。                                                                                                             |
| `POST /edit?deleteDiary`    | 編集画面から diary を一つ削除する。                                                                                                                              |
| `POST /edit?deleteArticle`  | 編集画面から article を一つ削除する。                                                                                                                            |
| `POST /edit?deleteNote`     | 編集画面から note を一つ削除する。                                                                                                                               |
| `POST /edit?deleteBookmark` | 編集画面から bookmark を一つ削除する。                                                                                                                           |
| `POST /edit/tokens`         | ブラウザからの CLI トークンの発行と再発行。                                                                                                                      |

公開の旧タイトルのパスは、所有者の書き込みと公開閲覧が定める移転に従う。移転先は、今の閲覧用パスである。閲覧用パスが無いときは、正規 URL である。draft は、その移転先にしない。

### ページでない経路

これらのハンドラは `routes/` に置く。Svelte のページ間のブラウザ移動の外である。

| 経路                            | 役割                                                                                                                                                                 |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /search/suggest`           | `q` のタイトル候補の JSON。空の `q` は項目を返さず、タイトルを読まない。振る舞いは [タイトル検索](../../products/weblog/features/search/requirements.ja.md) にある。 |
| `GET /feed.xml`                 | 配送対象すべての Atom。                                                                                                                                              |
| `GET /feed.json`                | 同じ対象の JSON Feed。                                                                                                                                               |
| `GET /feed/articles.xml`        | 記事の Atom。                                                                                                                                                        |
| `GET /feed/notes.xml`           | ノートの Atom。                                                                                                                                                      |
| `GET /feed/bookmarks.xml`       | ブックマークの Atom。                                                                                                                                                |
| `GET /gyazo/{imageId}.{拡張子}` | 画像のバイト列。画像 ID の無い `GET /gyazo` は、この経路ではない。                                                                                                   |
| `GET /files/{fileId}.{拡張子}`  | 複製した Scrapbox ファイルのバイト列。ファイル ID の無い `GET /files` は、この経路ではない。                                                                         |
| `GET /note-images/{id}`         | 公開の note、article、bookmark に保存した画像。id は画像の ID である。note では、その id は note の ID である。                                                      |
| `GET /e/{id}`                   | Accept が Activity Streams を求め、HTML も `*/*` も受け付けないときの活動オブジェクト。                                                                              |
| `GET /.well-known/webfinger`    | このアカウントの解決。                                                                                                                                               |
| `GET /users/yamanoku`           | アクター文書。                                                                                                                                                       |
| `GET /users/yamanoku/outbox`    | 配送した活動。                                                                                                                                                       |
| `GET /users/yamanoku/followers` | 今のフォロワー。                                                                                                                                                     |
| `GET /users/yamanoku/s/{uuid}`  | 活動文書一つ。この経路に HTML のページは無い。                                                                                                                       |
| `POST /users/yamanoku/inbox`    | inbox。                                                                                                                                                              |
| `POST /inbox`                   | 同じ inbox。どちらの inbox も、GET は 405 である。                                                                                                                   |
| `POST /entries`                 | CLI の作成。                                                                                                                                                         |
| `PUT /entries/{id}`             | CLI の項目置換。                                                                                                                                                     |
| `DELETE /entries/{id}`          | CLI の削除。                                                                                                                                                         |
| `GET /entries/import`           | 取り込みの走査カーソル。                                                                                                                                             |
| `POST /entries/import/plan`     | 多くて 80 ページの取り込み計画。                                                                                                                                     |
| `POST /entries/import/pages`    | ページ一つの取り込み。                                                                                                                                               |
| `POST /entries/import/finish`   | 取り込みの走査を完了にする。                                                                                                                                         |
| `GET /entries`                  | 所有者の一覧。                                                                                                                                                       |
| `GET /entries/{id}`             | 所有者の一件。                                                                                                                                                       |
| `POST /tokens`                  | Bearer によるトークンの再発行。                                                                                                                                      |

フィードの続きは、フィードの経路に残す。種類別の JSON Feed は無い。公開の diary はフィードに入る。page は diary として保存するまでフィードに入らない。

`GET /e/{id}` は URL 一つである。Activity Streams の Accept は、Svelte のページより前に判定する。HTML のページは、活動文書を描かない。

`GET /manifest.webmanifest`、`GET /icons/icon-192.png`、`GET /icons/icon-512.png` は静的ファイルである。`routes/` のハンドラではない。未認証の GET は、インストール文書とアイコンのバイト列を返す。振る舞いは [インストール](../../products/weblog/features/install/requirements.ja.md) にある。`GET /default-og-image.png` は静的ファイル `public/default-og-image.png` である。`GET /og-image-weblog.png` は静的ファイル `public/og-image-weblog.png` である。未認証の GET は、そのパスの PNG を返す。振る舞いは [公開閲覧](../../products/weblog/features/public-reading/requirements.ja.md) にある。

## 外部サービスとの連携方式

ここでの追加は無い。Cloudflare Access、D1、リモートの inbox は、既に使う要件に残す。

## データの取り扱い設計

この設計は、保存する記録を足さない。ページが受け取るのは、ローダの props である。ページは D1 を読まない。

## 認証認可に関する特記事項

Access が覆うのは `/login` である。確認できない `/edit`、`/edit/*`、`/new`、`/new/*` は、Worker が 404 にする。公開 HTML、フィード、WebFinger、どちらの inbox、`/entries` も、そのログインの外である。各経路の資格は、上の要件に残す。

HTML のページは、共通のヘッダーを使う。ヘッダーは、印と GET `/login` へのリンクを一つの並びに包む。印は左、リンクは右である。リンクが見せるのはアイコンであり、その名前は「ログイン」である。その並びはヘッダーの幅を取る（`flex: 1 1 100%`）。内側は折り返せる。リンクは並びの終端へ寄る（`margin-inline-start: auto`）。タイトル検索のフォームは次の項目であり、印とリンクのあいだには置かない。フォームもヘッダーの幅を取り、次の行を埋める。GET `/login` では、そのリンクが現在のページである。フォームの振る舞いは [タイトル検索](../../products/weblog/features/search/requirements.ja.md) にある。

## セキュリティ上の留意事項

ページのファイルは、`@void/svelte` を通して Svelte を import する。`void/db`、Cloudflare SDK、Fedify は import しない。経路ハンドラはドメインを呼ぶ。ドメインは Svelte を import しない。

## デプロイに関する特記事項

このアプリの公開は、ホスト名を変えない。GET `/new` は、そのホストの別のページである。

## 検討した代替手段

### フィードを Svelte のページにする

フィードの URL は、ブラウザのページになる。公開閲覧は、その経路に Atom、JSON Feed、画像のバイト列を求める。それらの応答は `src/routes/` に残す。

### フォームとログインを一つの項目にする

印の横に検索を置き、ログインをその右端に残す。依頼は、ログインを印と一つの並びにし、印を左、ログインを右に置くことである。フォームはその並びに入れない。

### 編集画面を `src/pages/` の外に置く

編集フォームは、ブラウザ移動の無い経路になる。所有者の書き込みは、編集画面が最初の HTML のあとブラウザで動くことを求める。フォームは `src/pages/` に残す。

## 未決事項

この一覧を止める未決は無い。
