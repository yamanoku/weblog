# 所有者の書き込みの設計

[English](design.md)

## このドキュメントについて

この設計は、[所有者の書き込み](requirements.ja.md) を、一つの Worker で実装する方法を決める。親プロダクトは [weblog.yamanoku.net](../../product.ja.md) である。

ブラウザの編集画面と CLI は、同じ書き込み処理を呼ぶ。資格の確認だけが入口で分かれる。エントリと辺は、D1 の一つの `batch()` で確定する。

### 対象読者

この機能を実装または変更する人と、その作業を引き受けるエージェント。

### 前提知識

[所有者の書き込み](requirements.ja.md) の受け入れ条件。D1 の `batch()` は、途中の文が失敗すると列全体を打ち切るかロールバックする、と [D1 Database](https://developers.cloudflare.com/d1/worker-api/d1-database/) に書いてある。同じページは、文が順に実行されるとも書く。この設計は、失敗した batch を「その batch の変更が残らない」として扱う。

Free プランの D1 は、Worker の 1 回の実行でクエリ 50 までである。根拠は [Limits](https://developers.cloudflare.com/d1/platform/limits/) である。バインド変数は 1 文あたり 100 まで、SQL 文は 100 KB まで、行は 2 MB までである。

Access は、保護した経路のリクエストに `Cf-Access-Jwt-Assertion` を付ける。検証は [Validate JWTs](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) に従う。同文書は、Cookie の `CF_Authorization` は必ず渡るとは限らない、と書く。

### このドキュメントで扱わないこと

- 人間向けフィード、空ページの HTML。未知のタイトルパスは、この機能では 404 にする。空ページへ変えるのは公開閲覧の機能である。
- ActivityPub の活動の送信と署名。`delivery_records` へ行を入れるのも、そちらの機能である。
- bookmark の URL を配送本文へ挿入すること。
- Cosense の一覧取得、再試行、ローカル編集との合流。
- ORM。

## 実装方針

成果物は一つの Worker と、その Worker を呼ぶ CLI である。編集画面は Svelte のページである。最初の応答は HTML である。そのあと、ブラウザは Svelte を動かす。項目の送信は、これまでと同じ書き込み処理を呼ぶ。ドメインは Svelte を import しない。

処理はドメインとアダプタに分ける。ドメインは、検証、タイトルの正規化、辺の抽出、publishedAt の更新、削除が 404 か 410 かを決める。ドメインは D1 の型、Access の JWT、ORM を import しない。Cloudflare SDK と Fedify の型も import しない。アダプタが D1、Access、トークンハッシュを扱う。実行場所を外すとき、アダプタだけを差し替える。分けるポートは、エントリ保存、リンク保存、ブラウザ認証である。CLI 認証とリンク抽出も分ける。エントリ保存は、エントリを確定する。リンク保存は、同じ確定の中でそのエントリの辺を置き換える。両方の保存の第一アダプタは D1 である。ブラウザ認証は Access のアダプタである。CLI 認証は、トークンのハッシュを確認する。リンク抽出は、要件の規則を適用する。

書き込みの流れは、次の順である。

1. 入口が所有者かどうかを確認する。`/edit` または `/new` のブラウザ要求で確認できなければ 404 を返し、保存しない。それ以外の要求で確認できなければ 401 を返し、保存しない。
2. 種類、タイトル、本文、公開状態、外部 URL を検証する。拒否なら 422 を返し、保存しない。
3. タイトルを正規化し、本文から辺を抽出する。作成なら不変 ID を Worker 内で発行する。
4. エントリ、辺、過去タイトル、閲覧用パス、移転を、一つの `batch()` に入れる。
5. batch が成功したら、確定したエントリを返す。失敗したら 503 を返し、その batch の変更は残さない。

無料枠の超過で D1 がクエリを拒否したときも 503 にする。有料プランへは移さない。2026-09-01 以降、Free の 1 日の行数を超えるとクエリは失敗する。根拠は [D1 の変更記録](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/) である。保存済みの行は消えない。

D1 はデータベースごとに単一スレッドで、クエリを一度に一つ処理する。根拠は [Limits](https://developers.cloudflare.com/d1/platform/limits/) である。後から完了した batch の項目が残る。項目の合流はしない。衝突の判定は batch の中の SQL で行い、batch の前に読んだ結果だけでは決めない。

## アーキテクチャ・シーケンス図

入口は二つある。編集画面は Access の背後にあり、CLI の `/entries` は Access の外にある。どちらも同じドメインの処理を呼ぶ。

```mermaid
sequenceDiagram
  participant Browser as ブラウザ
  participant Access as Access
  participant Worker as Worker
  participant D1 as D1
  Browser->>Access: POST /edit
  Access->>Worker: Cf-Access-Jwt-Assertion を付ける
  Worker->>Worker: JWT を検証し所有者か判定する
  Worker->>D1: 一つの batch でエントリと辺を確定する
  D1-->>Worker: 成功または列全体の失敗
  Worker-->>Browser: エントリ、422、または 503
```

```mermaid
sequenceDiagram
  participant CLI as CLI
  participant Worker as Worker
  participant D1 as D1
  CLI->>Worker: Authorization Bearer で PUT /entries/{id}
  Worker->>Worker: トークンのハッシュを照合する
  Worker->>D1: 編集画面と同じ batch
  D1-->>Worker: 成功または列全体の失敗
  Worker-->>CLI: エントリ、401、422、または 503
```

削除は、同じ batch の中で配送済みの記録を読む。記録があるときだけ tombstone を残し、本文の行は消す。記録自体は消さない。

```mermaid
sequenceDiagram
  participant Owner as 所有者
  participant Worker as Worker
  participant D1 as D1
  Owner->>Worker: DELETE
  Worker->>D1: batch で delivery_records を読む
  alt 配送済みの行がある
    Worker->>D1: tombstone を入れ本文側の行を消す
    Worker-->>Owner: 公開の正規 URL は 410
  else 配送済みの行が無い
    Worker->>D1: 本文側の行だけを消す
    Worker-->>Owner: 公開の正規 URL は 404
  end
```

## データモデル・ER 図

正規 URL の `{id}` は、作成時に `crypto.randomUUID()` で発行する小文字の UUID である。batch の次の文へ SQL の戻り値を渡せないため、ID は Worker 内で先に決める。タイトルを変えても ID は更新しない。別のエントリへ再利用しない。

時刻は UTC の ISO 8601 文字列である。`publishedAt` は、配送対象へ移ったときだけその時刻にする。すでに配送対象なら維持する。配送対象でなくしたときは NULL にする。再び配送対象にしたときは、その時刻へ更新する。article か bookmark の作成は、暦の日を名指しできる。ホストは、その日の Asia/Tokyo の 00:00:00 を `created_at` にする。public の作成は、同じ時刻を `publishedAt` にもする。`updated_at` は確定時刻のままである。日が空のときは、`created_at` と、public なら `publishedAt` を確定時刻にする。暦に無い日は 422 `invalid_posted_date` であり、保存しない。diary の作成、note の作成、更新は、この日を読まない。

閲覧用パスの比較キーは、正規化後のタイトルの空白を `_` に変えた文字列である。百分率符号化は URL を出すときだけ行う。符号化前のキーが同じタイトルは衝突である。衝突したエントリの `view_path` は NULL にし、公開 URL は正規 URL だけにする。

次の比較キーは、API、編集画面、Gyazo 画像、複製した Scrapbox ファイル、人間向けフィード、インストールのマニフェスト、article の既定の共有画像、ホームの共有画像、タイトル検索に使う。タイトルの比較キーがこれらと一致するときも、閲覧用パスは作らない。`manifest.webmanifest` は、[インストール](../install/requirements.ja.md) がそのパスで返す文書である。`default-og-image.png` は、[公開閲覧](../public-reading/requirements.ja.md) がそのパスで返す article 用の PNG である。`og-image-weblog.png` は、同じ機能がそのパスで返すホーム用の PNG である。`search` は、[タイトル検索](../search/requirements.ja.md) がそのパスで返す一覧ページである。

- `e`
- `edit`
- `entries`
- `tokens`
- `feed`
- `feed.xml`
- `feed.json`
- `users`
- `gyazo`
- `files`
- `note-images`
- `new`
- `login`
- `search`
- `.well-known`
- `manifest.webmanifest`
- `default-og-image.png`
- `og-image-weblog.png`

衝突または予約で閲覧用パスをやめた旧キーは、そのエントリの正規 URL へ 301 で移す。移転先のエントリが公開で、閲覧用パスが残っていれば、そちらへ 301 で移す。

```mermaid
erDiagram
  entries ||--o{ edges : "source_id"
  entries ||--o{ past_titles : "entry_id"
  entries ||--o{ path_redirects : "entry_id"
  entries ||--o| delivery_records : "entry_id"
  entries ||--o| tombstones : "entry_id"
  entries ||--o{ note_images : "entry_id"
```

`delivery_records` と `tombstones` は、エントリ行を消したあとも残す。外部キーの削除連鎖では消さない。辺、過去タイトル、パス移転、`note_images` の行は、削除の batch で明示的に消す。`notes/{id}` のオブジェクトは、その batch のあとに消す。

表は次のとおりである。

- `entries` の列は id、kind、title、body である。visibility、bookmark_url、published_at も列である。cosense_page_id、created_at、updated_at、view_path も列である。kind は四つだけを許す。visibility は draft か public だけを許す。view_path は一意である。NULL の view_path は複数行にあってよい。cosense_page_id も一意である。NULL を許す。所有者の HTTP API は cosense_page_id を受け取らない。更新の SQL は、この列を書き換えない。
- `last_imported_body` と `source_updated_at` は `entries` の列である。NULL を許す。この機能の SQL は、この二列を書き換えない。取り込みの確定だけが書く。
- `edges` は、source_id、written_title、target_id を持つ。target_id は NULL を許す。source_id と written_title に索引を付ける。
- `past_titles` は、entry_id、title、recorded_at を持つ。主キーは entry_id と title である。title に索引を付ける。
- `path_redirects` は、path_key を主キーとし、entry_id を持つ。
- `owner_token` は、常に一行である。hash と issued_at だけを持つ。
- `delivery_records` は、entry_id を主キーとする。この機能は行を挿入しない。
- `tombstones` は、entry_id と deleted_at を持つ。本文は持たない。
- `note_images` は、id、entry_id、position、media_type、byte_length、alt_text を持つ。主キーは id である。entry_id に一意制約は無い。position は、そのエントリの中の順である。外部キーは無い。索引 `note_images_entry` は entry_id、次に position である。alt_text は代替テキストである。前後の空白は除いて保存する。article と bookmark では空でもよい。note の画像は、これまでどおり文を必須にする。バイト列はこの行に置かない。オブジェクトキーは `notes/{id}` で、R2 のバインディング `STORAGE` に置く。note では id がエントリ ID なので、既存のオブジェクトは `notes/{entryId}` のままである。このバインディングとバケット `gyazo-archives` は別である。

解決先を一つに決められないとき、target_id は NULL である。現在タイトルの重複は、その条件である。記録時刻まで同じ過去タイトルの重複も、その条件である。過去タイトルを一つに決められるときは、recorded_at が最も新しいエントリを選ぶ。所有者向けの target_id は、draft も含めて解決した結果である。未認証の応答は、public のエントリだけへ解決し直す。draft を指す target_id は、未認証の応答へ出さない。

一つの batch が行う書き込みは、次の順である。

1. このエントリの旧 view_path が変わり、空でないとき、そのキーからこの entry_id への移転を入れる。
2. 同じ比較キーを既に持つ他のエントリがあれば、そのキーから、今持っているエントリへの移転を入れる。
3. このエントリの項目と、新しい view_path を更新する。タイトルが空の note と、予約パスは view_path を NULL にする。
4. この source_id の辺を削除する。
5. 抽出した辺を、`json_each` で一つの INSERT にする。JSON 配列は Worker がバインドする。`json_each` は [Query JSON](https://developers.cloudflare.com/d1/sql-api/query-json/) にある。
6. タイトルが変わったとき、過去タイトルを一行入れる。
7. 同じ view_path が二行以上なら、その view_path をすべて NULL にする。

辺の JSON が SQL 文の 100 KB に収まらないときは、batch を送らない。422 と `edges_too_large` を返し、既存の行は変えない。文を複数の batch に分けない。二回目が失敗すると、本文と辺が分かれるためである。

通常の書き込みは、上の数文で終わる。Free の 50 クエリに収めるため、辺を一行ずつ INSERT しない。

所有者の保存か削除では、同じ batch に活動、配送ジョブ、配送済み記録の文を足してよい。足す文は [ActivityPub](../activitypub/requirements.ja.md) が決める。この機能は決めない。取り込みの変更一覧には、その文を入れない。batch が失敗したときは、エントリの変更を残さない。足した文も残さない。

## API・インターフェース

外部の書き込み API は `/entries` である。CLI はここを呼ぶ。編集画面は `/edit` へ送る。Worker は、`/login` のセッションが所有者を確認できたとき、その投稿を受け、同じドメイン処理を呼ぶ。`/entries` を Access の背後に置かない。CLI がログイン画面へ入るためである。Cookie が `/entries` へ必ず届くことにも依存しない。

共通の処理は、createEntry、updateEntry、deleteEntry、getEntryForOwner、listEntriesForOwner、issueToken である。

### 編集画面

GET `/edit` は一覧データを取得せず、Diaries、Entries、Bookmarks、Notes の子ページへのリンクを返す。各子ページは必要な種類の一覧だけをストアから取得し、表にする。diary、article、bookmark の見出しは `ページタイトル・内容`、`移動`、`編集`、`削除` であり、note は編集機能が無いため `編集` 列を出さず、`ページタイトル・内容`、`移動`、`削除` とする。1ページの行は10である。`page` クエリの規則は、要件の一覧と同じである。公開の行だけ `移動` を出す。子ページの一覧取得は所有者向け GET `/edit/*` と同じ認証境界に従う。記事の作成フォーム、ブックマークの作成フォーム、note 欄は返さない。GET `/new` は、記事の作成フォーム、ブックマークの作成フォーム、note の作成フォームを返す。ローカルの開発サーバは Access の前に無いので、GET `/edit`、GET `/edit/*`、GET `/new`、GET `/mypage` は JWT 無しで画面を返す。そのサーバで、所有者を確認できない POST は 404 であり、保存しない。diary、記事、bookmark、note の作成フォームは、GET `/new` の一つのタブ一覧に並べる。`title` クエリが無い最初の HTML は diary のタブを選び、ほかのパネルを隠す。`title` クエリがあるときは記事のタブを選ぶ。タブを選ぶと、そのフォームを出し、ほかを隠す。URL は `/new` のままである。エントリは保存しない。隠したフォームに書いた文字は残る。GET `/new` は三つの一覧を返さない。`title` クエリは、記事フォームの Title 入力へ復号した値を入れ、ブックマークの Title 入力は空のままにする。diary の Title 入力は、クエリの有無にかかわらず、東京の今日を `YYYY-MM-DD` で入れたものである。クエリが無いとき、記事の Title 入力は空である。diary のフォームは `title`、`body`、`visibility` を POST `/edit?diary` へ送る。クエリを読むだけでは保存しない。記事のフォームとブックマークのフォームは、ラベル Visibility のセレクトを出す。選択肢は Public と Draft である。最初は Public が選ばれている。初回の保存の前に Draft を選べる。記事のフォームは `title`、`body`、`visibility`、`posted` を POST `/edit` へ送る。ブックマークのフォームは `title`、`bookmarkUrl`、`body`、`visibility`、`posted` を POST `/edit?bookmark` へ送る。`posted` はラベル Posted の日付入力である。最初は空であり、必須ではない。空欄は保存した時刻になる、と添え書きがある。diary のフォームと note のフォームは `posted` を送らない。note のフォームは `noteBody` と画像を多くて 1 枚、POST `/edit?note` へ送る。受け付けの規則は、note の本文と画像の規則である。保存に成功した note は GET `/e/{id}` へ 302 で移る。article、bookmark、page の保存が成功し、公開かつ閲覧用パスが空でないときは、そのパスへ 302 で移る。パスの一区切りは百分率符号化する。下書きと、閲覧用パスの無い公開エントリは、GET `/e/{id}` へ 302 で移る。拒否した保存は移らない。GET `/e/{id}` が draft の本文を返すのは、所有者が確認できたときだけである。その HTML は、エントリが draft だと示す。応答は `Cache-Control: private, no-store` と `Vary: Cookie` を付ける。確認できていない要求は、無いエントリと同じである。閲覧用パスは draft を返さない。公開の画像 URL は、draft では 404 のままである。article の一覧は draft と public を含み、note、bookmark、page を含めない。四つの一覧は、行があるときそれぞれ表である。順序は createdAt の新しい順で、同じ時刻なら id の降順である。1ページの行は10である。`移動` は公開エントリの閲覧用パスを一区切りとして百分率符号化して開き、閲覧用パスが無い場合は `/e/{id}` を開く。note の正規 URL は `/e/{id}` である。draft の行には `移動` を出さない。`編集` は従来の移動先を保ち、diary、article、bookmark は GET `/edit/{id}`、note は GET `/e/{id}` を開く。`削除` は従来のカテゴリ別 POST を、その行の id で送る。行が無い一覧では、表も `移動` も `編集` も `削除` も出さない。diary と article の `ページタイトル・内容` は、タイトルが空なら id、そうでなければタイトルと、公開状態を示す。タイトルの Unicode スカラー値が 80 を超えるときは、先頭の 80 と `…` だけを残す。GET `/edit/{id}` は、所有者ならその article のフォーム、その bookmark のフォーム、またはその page のフォームを返す。note の ID は 404 である。POST `/edit` は、送った公開状態で article を作成する。セレクトをそのままにした値は public である。public は、`posted` の日があるとき `publishedAt` をその日の東京の 0 時にし、無いときは確定時刻にする。閲覧用パスは更新と同じタイトルの規則で付ける。`created_at` はその同じ時刻である。draft では `publishedAt` を付けない。閲覧用パスも付けない。名指しした日は `created_at` のままである。空の `posted` は、`created_at` を確定時刻にする。`updated_at` は、どちらでも確定時刻である。暦に無い日は保存せず、422 `invalid_posted_date` を返す。public で本文が空の作成は保存せず、422 `empty_body` を返す。draft と public 以外は保存せず、422 `invalid_visibility` を返す。保存済みの種類が article のとき、POST `/edit/{id}` はその article の title、body、visibility を更新する。visibility は draft か public である。public で本文が空のときは保存せず、422 `empty_body` を返す。kind は article のままである。bookmark の ID は、下の bookmark の更新に従う。page の ID は、タイトルと本文を置き換え、種類は page のままにする。フォームに公開状態の操作は無い。送った公開状態は、保存済みの公開状態を変えない。`publishedAt` は保存済みのままである。この保存は、Cosense のページ ID、最後に取り込んだ本文、ソースの更新時刻を書かない。空の本文は保存せず、422 `empty_body` を返す。空白だけの本文は保存する。空のタイトルは 422 `missing_title` を返す。閲覧用パスは、article の更新と同じ規則に従う。画像は article の画像と同じ規則に従う。公開 HTML は、その画像を本文の下に並べない。GET `/edit` は page を一覧しない。POST `/edit/tokens` はトークンを発行するか、再発行する。

GET `/` は note 欄を含めない。その欄を出すかどうかを選ぶために `Cf-Access-Jwt-Assertion` を読まない。`CF_Authorization` Cookie も読まない。カレンダーは、どの呼び出し手でも同じである。応答は draft の本文を含めない。note 欄のために `Cache-Control: private, no-store` を付けない。`Vary: Cookie` も付けない。ローカルの開発サーバでも欄は出さない。

GET `/new` の note の作成フォームは本文を `noteBody` として、画像を多くて 1 枚、POST `/edit?note` へ送る。所有者は、ラベル `画像を添付` のファイル操作で選ぶか、欄へ画像を貼り付ける。画像を含まない貼り付けは、本文へ入る。受け付ける 2 枚目は、投稿前に 1 枚目と置き換わる。書いてある代替テキストは残る。画像を出しているあいだ、ラベル `代替テキスト` の入力を求める。この文は必須である。前後の空白は除く。空白だけは無いものとして扱う。Unicode スカラー値が 1500 を超える文は 422 `image_alt_length` で拒む。文が無いときは 422 `image_alt` で拒む。画像を外すと、画像は送らない。その文も保存しない。ホストが受け付けるのは、JPEG、PNG、GIF、WebP で、8 MiB 以下のバイト列だけである。受け付けないファイルは、既に出している画像を置き換えず、保存もしない。要求が画像を 2 枚以上含むときは保存しない。この投稿は、種類 note、空のタイトル、公開状態 public で保存する。本文は送った文字のままで、画像があるときの空文字も含む。`publishedAt` は確定時刻である。`view_path` は NULL のままである。本文が空で画像も無いときは保存せず、422 `empty_body` を返す。空白だけの本文は空にしない。画像のバイト列は、エントリ行を確定する前に R2 のバインディング `STORAGE` へ書く。その書き込みに失敗したときは、エントリを作らず、503 `store_unavailable` を返す。エントリ行の batch が失敗したときは、先に置いたオブジェクトを消す。画像行が無くても消す。公開の画像 URL は `GET /note-images/{id}` であり、[公開閲覧](../public-reading/requirements.ja.md) が定める。成功は GET `/e/{id}` へ 302 で移す。GET `/` は、その note を出さない。正規 URL も出さない。`posted` クエリがあっても出さない。記事一覧には note を出さない。note の一覧には出る。`note` の付かない POST `/edit` は、title、body、visibility から article を作る。note の確認クエリ `?posted=` は見ない。

GET `/edit` の note 一覧は、draft と public の note を createdAt の新しい順、同じ時刻なら id の降順で返す。返信も含める。各行の `ページタイトル・内容` は本文と visibility を示す。本文の改行は空白にする。Unicode スカラー値が 80 を超えるときは、先頭の 80 と `…` だけを残す。本文が空で画像があるときは `画像` と visibility を示す。画像は描かない。公開の行の `移動` は GET `/e/{id}` へ移る。draft の行には `移動` を出さない。note に編集機能は無いため `編集` 列は出さず、GET `/edit/{id}` へは進まない。削除は、その行の note の `noteId` を絶対 action `/edit?deleteNote` で送るため、POST は `/edit` の削除ハンドラーに届く。保存済みの note だけを消す。消すときは、その source の辺、過去タイトル、パス移転、`note_images` の行、キー `notes/{entryId}` のオブジェクトも消す。`delivery_records` は消さない。記録があるときは `tombstones` に id と deleted_at を入れる。記録が無いときは tombstone を作らない。削除は、他の行の `in_reply_to_id` と `thread_root_id` を変えない。エントリ行は無く、tombstone がある。このとき公開の GET `/e/{id}` は 410 である。その応答は削除前の本文を含まない。note でない ID は 404 である。無い ID も 404 である。どちらの 404 も行を消さない。

公開の note の GET `/e/{id}` は、GET `/edit` と同じ JWT の規則で所有者と確認できたとき、並んでいる各 note に返信欄を出す。Access の対象は `/login` である。JWT が無い、または無効なとき、ページは 200 のままで返信欄を出さない。本文の並びは変えない。欄を含める応答は `Cache-Control: private, no-store` と `Vary: Cookie` を付ける。ローカルの開発サーバは Access の前に無いので、欄を含める。

所有者として確認できた公開 article、公開 bookmark、公開 page では、閲覧用パス GET `/{title}` の `.entry-heading` に edit リンクを出す。正規 URL GET `/e/{id}` も、タイトルの横に出す。その見出しは、タイトルとリンクを一つの flex の行に並べ、収まらないときは折り返す。公開ホストは、その見出しにデジタル庁の class を使わない。表示は `edit` である。href は、そのエントリの `/edit/{id}` である。GET `/{title}` は `Cf-Access-Jwt-Assertion` を読み、そのヘッダが無いときだけ `CF_Authorization` Cookie を読む。読む目的は、このリンクを出すか省くかだけである。article、bookmark、page の GET `/e/{id}` も、同じリンクのために同じ値を読む。JWT が無い、または無効なとき、ページは 200 のままでリンクを出さない。note はリンクを出さない。本文は変えない。リンクを含める応答は `Cache-Control: private, no-store` と `Vary: Cookie` を付ける。ローカルの開発サーバは Access の前に無いので、リンクを含める。

GET `/{title}` に公開エントリが無いとき、公開ホストの最初の HTML は `作成` リンクを出さない。その HTML は管理の Cookie で変わらない。ページのスクリプトが、書き込みホストの GET `/login/status` で所有者と分かったときだけ、表示 `作成` のリンクを足す。href は、パスのタイトルを百分率符号化した `https://weblog.yamanoku.app/new?title=` である。公開ホストのローダは、このリンクのために JWT を読まない。エントリは保存しない。ローカルの開発サーバは、最初の HTML にそのリンクを含める。href は同じオリジンの `/new?title=` である。そのクエリ付きの GET `/new` は記事の作成フォームを出し、Title 入力に復号したタイトルを入れる。diary のタブは選ばれない。diary の Title 入力は東京の日付のままである。ブックマークの Title 入力は空のままである。

返信欄は `noteBody` と `replyTo` を POST `/edit?reply` へ送る。`replyTo` は、そのページで所有者が選んだ note の id である。この投稿は、種類 note、空のタイトル、公開状態 public で保存する。`publishedAt` は NULL のままである。`view_path` も NULL のままである。`in_reply_to_id` は、選んだ note の id である。選んだ note に `thread_root_id` があるときは、その値を `thread_root_id` にする。無いときは、選んだ note の id にする。空の `noteBody` は保存しない。選んだ note が保存済みの公開 note なら、応答は GET `/e/{replyTo}?refused=empty_body` へ 302 で移す。そのページは、所有者に本文が空である拒否を示す。空白だけの本文は空にしない。`replyTo` が無い、note でない、または public でないときは、404 にして保存しない。成功は、新しい note の GET `/e/{id}` へ 302 で移す。POST `/entries` は、返信の二つの列を書かない。そこで作った note は返信ではない。

GET `/edit` は、上に書いたブックマークの作成フォームと bookmark の一覧も返す。bookmark の一覧は draft と public を含み、article、note、page を含めない。各行の `ページタイトル・内容` はタイトル、外部 URL、visibility を示す。タイトルか URL の Unicode スカラー値が 80 を超えるときは、先頭の 80 と `…` だけを残す。`移動` は公開 bookmark の公開パーマリンクを開く。draft の行には出さない。`編集` は GET `/edit/{id}` へ移る。順序は createdAt の新しい順で、同じ時刻なら id の降順である。POST `/edit?bookmark` は、送った公開状態で bookmark を作成する。フォームは `title`、`bookmarkUrl`、`body`、`visibility`、`posted` を送る。セレクトをそのままにした値は public である。保存する本文は、送ったテキストである。`bookmarkUrl` は本文へ入れない。`bookmark_url` は、送った URL の前後の空白を除いた文字列である。前後の空白を除いたタイトルが空のときは保存せず、422 `missing_title` を返す。`bookmarkUrl` が無い、またはその空白を除くと空のときは保存せず、422 `missing_bookmark_url` を返す。draft と public 以外は保存せず、422 `invalid_visibility` を返す。draft の本文は空でも保存する。public の bookmark も本文が空でも保存する。public での作成は、`posted` の日があるとき `publishedAt` と `created_at` をその日の東京の 0 時にし、無いときはどちらも確定時刻にする。閲覧用パスは article の更新と同じ規則で付ける。draft での作成は、`publishedAt` を付けない。閲覧用パスも付けない。名指しした日は `created_at` のままである。空の `posted` は、`created_at` を確定時刻にする。`updated_at` は、どちらでも確定時刻である。暦に無い日は保存せず、422 `invalid_posted_date` を返す。article は作らない。note は作らない。

bookmark の GET `/edit/{id}` は、`title`、`bookmarkUrl`、`body`、`visibility` を送る。POST `/edit/{id}` は、その項目を置き換え、種類は bookmark のままにする。public で本文が空のときは、空文字を保存する。空のタイトルは 422 `missing_title` を返す。外部 URL が無いときは 422 `missing_bookmark_url` を返す。visibility が不正なときは 422 `invalid_visibility` を返す。bookmark が public になったとき、`publishedAt` を付ける。public のままなら、その時刻を維持する。draft へ保存すると、`publishedAt` を消す。閲覧用パスは、article の更新と同じ規則に従う。

article のフォーム、bookmark のフォーム、GET `/edit/{id}` は、`entryImages` を順に送る。各項目は id と alt を持つ。新しい画像は base64 のバイト列も持つ。id はブラウザが選ぶ小文字の UUID である。応答の前に、所有者は `/note-images/{id}` を本文へ置ける。バイト列は、先頭のバイトから JPEG、PNG、GIF、WebP と分かり、8 MiB 以下のときだけ受け付ける。空の alt は空文字で保存する。Unicode スカラー値が 1500 を超えると 422 `image_alt_length` で、直前のエントリは残す。バイト列の検査に落ちたファイルは 422 `image_type` または `image_too_large` で、既に出している画像へは足さない。ラベル `本文に入れる` は、カーソル位置へ `![alt](/note-images/{id})` を入れる。その alt の `]` と改行は空白にする。画像を外すと `entryImages` から落とす。本文は書き換えない。送った一覧が、そのエントリの画像を置き換える。別のエントリが既に持つ id は保存しない。保管に失敗したときは 503 `store_unavailable` で、新しいエントリは残さない。画像を含む保存では、エントリの挿入または更新と `note_images` の変更を一つの batch にする。新しい id のオブジェクトは、その batch の前に R2 へ置く。batch が失敗したときは、そのオブジェクトを消す。そのエントリが既に持つ id にバイト列が付いているときは、422 `image_type` で保存しない。行とオブジェクトは変えない。送った一覧に無い id のオブジェクトは、batch のあとに消す。その削除が失敗しても、保存は失敗にしない。バイト列は残ることがある。行が無いので、公開の画像として返さない。R2 は D1 の batch に入らない。note の作成は、エントリ行と画像行を一つの batch にする。当日の diary は、そのあとの書き込みである。エントリ変更のあとの一覧を読むからである。GET `/edit/images/{id}` は、確認できた所有者へバイト列を返す。下書きも含む。`Cache-Control` は `private, no-store` である。公開 URL は `GET /note-images/{id}` のままで、エントリが public のときだけバイト列を返す。CLI は `entryImages` を送らない。article の作成フォームと、保存済みの種類が article である GET `/edit/{id}` では、各画像に `OG画像にする` というチェックボックスを出す。一つをチェックすると、他は外れる。チェックした項目だけ `og` が true である。diary、bookmark、page、note のフォームは、このチェックボックスを出さない。`entryImages` は、チェックした画像の `note_images` 行の `og_image` を 1 にし、同じエントリの他の行を 0 にする。diary、bookmark、page、note の保存は、項目の一つが `og` でも 0 にする。`og: true` が二つ以上なら 422 `og_image` である。新規は保存しない。更新は直前のエントリを残す。送った一覧に無い画像は、行と印を落とす。`entryImages` を送らない保存は、CLI を含め、保存済みの印を残す。

削除は、選んだ bookmark の `bookmarkId` を絶対 action `/edit?deleteBookmark` で送るため、POST は `/edit` の削除ハンドラーに届く。保存済みの bookmark だけを消す。消すときは、その source の辺、過去タイトル、パス移転、`note_images` の行、キー `notes/{id}` の各オブジェクトも消す。`delivery_records` は消さない。記録があるときは `tombstones` に id と deleted_at を入れる。記録が無いときは tombstone を作らない。エントリ行は無く、tombstone がある。このとき公開の GET `/e/{id}` は 410 である。その応答は削除前の本文を含まない。bookmark でない ID は 404 である。無い ID も 404 である。どちらの 404 も行を消さない。

diary の一覧の削除は、選んだ diary の `diaryId` を絶対 action `/edit?deleteDiary` で送るため、POST は `/edit` の削除ハンドラーに届く。article の一覧の削除は、選んだ article の `articleId` を絶対 action `/edit?deleteArticle` で送るため、POST は `/edit` の削除ハンドラーに届く。保存済みで、その種類のエントリだけを消す。消すときは、その source の辺、過去タイトル、パス移転、`note_images` の行、キー `notes/{id}` の各オブジェクトも消す。`delivery_records` は消さない。記録があるときは `tombstones` に id と deleted_at を入れる。記録が無いときは tombstone を作らない。エントリ行は無く、tombstone がある。このとき公開の GET `/e/{id}` は 410 である。その応答は削除前の本文を含まない。その種類でない ID は 404 である。無い ID も 404 である。どちらの 404 も行を消さない。

共有の書き込み項目は、kind、title、body、visibility、bookmarkUrl である。article の作成と bookmark の作成は `posted` も送れる。記事の作成フォームが送るのは title、body、visibility、posted である。記事の編集フォームが送るのは title、body、visibility である。ブックマークの作成フォームが送るのは title、bookmarkUrl、body、visibility、posted である。ブックマークの編集フォームが送るのは title、bookmarkUrl、body、visibility である。編集の保存は `created_at` を変えない。応答の HTML には、確定した正規 URL か、拒否コードを出す。トークンを含む応答には `Cache-Control: no-store` を付ける。GET ではトークンの値を出さない。

### 公開保存で日付の diary を補う

article または bookmark の公開保存が成功したあと、同じ処理がエントリの行のあとに動く。日付は、そのエントリの `created_at` を `Asia/Tokyo` の暦日にした値である。note の保存、draft の保存、返信、diary の保存、page の保存、Cosense のページ ID を保存したエントリは、diary を作らず、置き換えもしない。拒否した保存は、この処理を呼ばない。

そのタイトルの diary が無く、保存した行が public のとき、公開 diary を一つ保存する。タイトルはその日付である。`publishedAt` と `created_at` は保存した時刻である。閲覧用パスは article のタイトルの規則に従う。本文は、当日分のエントリごとに Markdown のリンクを一つ、その一覧の順に置く。表示とパスは、当日分のリンクと同じである。表示の `]` と改行は空白にする。活動は送らない。辺は書かない。関連ページは本文を読む。パス `/e/{id}` も含む。

そのタイトルの公開 diary が一つであり、本文がこの保存の前のリンク一覧とまだ一致するとき、本文を新しい一覧に置き、`updated_at` を保存した時刻にする。タイトル、公開状態、`publishedAt`、`created_at` は変えない。本文が違うときは、書いたままにする。draft の diary と、そのタイトルの diary が二つ以上あるときは、保存されたままにする。行は足さない。新しい一覧が空になるときは、本文を消さない。削除と、行を draft にする保存は、同じ置き換えだけを行い、diary は作らない。

### CLI と `/entries`

CLI は環境変数 `WEBLOG_TOKEN` を Bearer として送る。トークンをリポジトリやファイルへ書かない。基底 URL は `WEBLOG_URL` で、省略時は `https://weblog.yamanoku.app` である。CLI は JSON を送り、本文をファイルから読み、作成と更新の `body` として送る。JSON の `kind`、`title`、`visibility` は必須であり、`body` の省略は空文字である。bookmark では `bookmarkUrl` が必須である。更新は部分更新ではなく、変更先の種類を含む項目一式の置換である。種類変更は許可し、同じ ID と `createdAt` を保つ。変更後の種類の検証・公開規則を適用する。note のタイトルは空にし、bookmark 以外の外部 URL は空にする。画像、Cosense ID、返信関係はこの API から設定しない。CLI API は note の draft も許可する。

- POST `/entries` は作成する。
- PUT `/entries/{id}` は項目を置き換える。
- DELETE `/entries/{id}` は削除する。
- GET `/entries/{id}` は所有者向けの一件取得である。
- GET `/entries` は所有者向けの一覧である。任意の `kind`、`visibility`、`cursor` クエリを受ける。`kind` と `visibility` は AND で絞り込む。`cursor` は返却した `nextCursor` をそのまま渡し、updatedAt と id の位置から次を読む。
- POST `/tokens` は、有効な Bearer があるとき再発行する。トークンが無い CLI は、ここを呼べない。最初の発行は POST `/edit/tokens` だけである。成功時の本文は、`token` を一つ持つ JSON である。Bearer が無い、または無効なときは 401 であり、JSON の `error` は `unauthorized` である。

GET `/mypage` は、見出し `CLI トークン` を名前にするフォームを含む。送信ボタンは `CLI トークンを発行` である。フォームは POST `/edit/tokens` へ送り、トークンの値は出さない。GET `/edit` はそのフォームを含まない。POST `/edit/tokens` は、新しいトークンを一度だけ含む HTML を返す。POST `/tokens` と POST `/edit/tokens` は、どちらも `Cache-Control: no-store` を送る。どちらの経路も、保存に失敗したときは 503 `store_unavailable` であり、トークンを含めない。

成功した作成、更新、取得は JSON を返す。プロパティは id、canonicalUrl、viewPath、kind である。title、body、visibility、bookmarkUrl も返す。publishedAt、createdAt、updatedAt、edges も返す。edges の要素は title と targetId である。targetId は NULL を許す。cosensePageId は所有者向け JSON に含めてよい。公開 HTML には出さない。一覧は同じ項目を 50 件ずつ返す。順序は updatedAt の新しい順である。同じ時刻なら id の降順である。続きがあるときだけ `nextCursor` を付ける。カーソルは updatedAt と id である。この件数は、人間向けフィードの件数ではない。DELETE の成功は 204 とし、存在しない ID と tombstone の ID は同じ 404 `not_found` にする。

拒否の JSON は `error` を一つ持つ。

- 401 `unauthorized`。資格が無い。draft の有無は出さない。
- 422 `missing_title`。タイトル必須の種類で、正規化後のタイトルが空である。
- 422 `missing_bookmark_url`。bookmark に外部 URL が無い。
- 422 `invalid_kind`。五つの種類でない。
- 422 `invalid_visibility`。draft と public でない。
- 422 `empty_body`。public であり、本文が空文字である。bookmark はこの拒否にしない。
- 422 `edges_too_large`。辺が一つの SQL 文に収まらない。
- 503 `store_unavailable`。batch が失敗したか、無料枠で D1 が拒否した。

本文キーが無いときは、空文字として扱う。public で本文が空文字のときは、bookmark を除き、422 `empty_body` を返して保存しない。public の bookmark は空文字を保存する。draft で本文が空文字のときは、空文字を保存する。空白だけの本文は、空文字にしない。article、note、page で外部 URL が無ければ、bookmark_url は空にする。

### 公開の URL

GET `/e/{id}` は、ホスト名を `weblog.yamanoku.net` に固定した正規 URL の応答である。要求の Host ヘッダでは正規 URL を変えない。

- public のエントリは 200 の HTML である。タイトルと本文はエスケープしたテキストとして出す。リンクのアンカーは、公開閲覧の機能が付ける。Accept が Activity Streams だけを求めるとき、この機能は HTML を返さない。オブジェクトは [公開閲覧](../public-reading/requirements.ja.md) と [ActivityPub](../activitypub/requirements.ja.md) が定める。
- 確認できた所有者の GET `/e/{id}` は、draft の本文を 200 の HTML で返す。その HTML は、エントリが draft だと示す。確認できていない要求は 404 であり、draft であるとは出さない。所有者は GET `/entries/{id}` と GET `/edit/{id}` でも本文を読める。
- tombstone は 410 である。Accept が `application/activity+json` または `application/ld+json` を含む。かつ `text/html` を含まない。`*/*` も含まない。このときは Activity Streams の Tombstone を返す。id は正規 URL である。type は Tombstone である。削除前の本文は入れない。それ以外の Accept は 410 の HTML である。削除前の本文は、この HTML にも入れない。
- 行が無く tombstone も無い ID は 404 である。

GET `/{比較キー}` は、固定パスのあとで判定する。

- public の view_path と一致すれば、そのエントリの HTML を返す。
- draft の view_path は、この経路では返さない。所有者は GET `/e/{id}` で draft を読む。
- 移転先のエントリが public なら 301 を返す。現在の view_path があればそのパスへ、無ければ正規 URL へ移す。
- 移転先が draft のとき、この経路は移転せず、所有者の資格も読まない。この機能では 404 を返す。公開閲覧は、そのパスを欠落したタイトルとして扱う。
- 一致が無ければ、この機能では 404 を返す。この 404 に draft の本文は出さない。公開の入辺を持つタイトルの空ページは、公開閲覧の機能で決める。

## 外部サービスとの連携方式

ブラウザの所有者確認は、Cloudflare Access の Free プランである。契約条件は Requirements にある。この設計が追加するのは、検証の手順である。

Access アプリケーションのパスは `/login` である。Worker は `/login`、`/edit`、`/edit/*`、`/new`、`/new/*` で `Cf-Access-Jwt-Assertion` を取る。そのヘッダが無いときだけ `CF_Authorization` Cookie を取る。Access がヘッダを付けるのは `/login` である。`/edit` と `/new` には付けない。`/login` で付いた Cookie がそれらの経路へ送られるのは、Access の Cookie パス属性を切ったままにするからである。Cookie の範囲はホストになる。[Cloudflare の認可 Cookie](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/) は、この属性を有効にすると Cookie をアプリケーションのパスに限り、別のパスでは改めてログインが要ると説明している。署名は、JWT ヘッダの `kid` と一致するチームの証明書で検証する。`kid` が無い、または証明書集合に無い場合は所有者ではない。証明書の URL は `https://<team-name>.cloudflareaccess.com/cdn-cgi/access/certs` である。iss はチームドメイン、aud は Access アプリケーションの AUD と一致させる。検証に通った JWT の email が、設定した所有者のメールと一致するときだけ所有者とする。大小文字の違いは無視する。email が無い、署名が違う、期限切れ、aud が違う場合は所有者ではない。

証明書の取得はアダプタに閉じ、JWT の鍵集合は isolate 内にキャッシュする。ドメインはこの URL を知らない。検証ライブラリはアダプタだけが依存する。Cloudflare の Worker 例は `jose` を使っている。同じ例に合わせ、ドメインからは import しない。

設定値は `TEAM_DOMAIN`、`POLICY_AUD`、`OWNER_EMAIL` である。リポジトリへは置かない。所有者のメールアドレスそのものは、この文書で決めない。

D1 は保存のアダプタである。バインディング名は `DB` とする。ドメインは `D1Database` を知らない。無料枠を超えたエラー文は、503 `store_unavailable` に変換する。応答に、有料プランへの移行を促す文は出さない。

## データの取り扱い設計

エントリの本文とタイトルは、所有者が送ったプレーンテキストである。HTML へ変換した文字列は保存しない。作成時刻は作成の batch が確定する時刻、更新時刻はその後の batch が確定する時刻である。

過去タイトルは、正規化後のタイトルが変わった batch で追加する。消さない。Cosense のページ ID は、この機能の更新では変えない。取り込み機能が同じドメイン処理へ任意の引数として渡すときだけ設定できる。HTTP の項目には含めない。

CLI トークンは 32 バイトの乱数を base64url にした値である。保存するのは SHA256 のハッシュだけであり、小文字の 16 進である。発行応答で値を一度返し、`owner_token` の一行を置き換える。再発行は、保存済みの各ハッシュを更新する。行が二つ以上あるときは、余分な行の削除も同じ batch に入れる。ログと公開応答へ値を出さない。

削除の batch は、edges、past_titles、その entry_id の path_redirects と note_images、entries の行を消す。オブジェクトのバイト列は、その batch のあとに消す。その削除が失敗しても、エントリの削除は成功とする。当日の diary は書く。残ったバイト列は、公開の画像として返さない。行が無いからである。delivery_records は消さない。行があるときだけ tombstones へ id と deleted_at を入れる。本文はコピーしない。未配送の削除では tombstone を作らない。

所有者向け一覧と取得は、entries に残っている行だけを返す。tombstone は編集対象に含めない。

## 認証認可に関する特記事項

書き込み、削除、トークン発行、所有者向けの取得と一覧は、要求ごとに確認する。Access の背後に画面があることだけでは認めない。

`/edit`、`/new`、`/mypage` では JWT が所有者を示す必要がある。示さないときは保護された画面を 404 にし、保存しない。見るためだけの例外はローカルの開発サーバである。`vp dev` は Vite の `import.meta.env.DEV` を真にする。そのとき GET `/edit`、GET `/edit/*`、GET `/new`、GET `/mypage` は JWT 無しで画面を返す。draft と GET `/edit/images/{id}` を含む。確認できないまま Worker に届いた GET `/login` は 401 であり、確認済みの GET `/login` は `/mypage` へリダイレクトする。`/edit` と `/new` の POST と、それ以外のメソッドは 404 であり、保存しない。`vp preview` とデプロイは `DEV` を偽のままにするので、これらの確認は残る。`/entries` と `/tokens` では、Bearer のハッシュが `owner_token` と一致する必要がある。両方の資格が付いている場合は、少なくとも一方が所有者なら認める。どちらも確認できない場合は 401 である。HTTP 署名のヘッダは、この機能の資格として見ない。

無効な Bearer は 401 である。Access が所有者を確認できない `/edit` または `/new` のブラウザ要求は 404 である。確認できないまま Worker に届いた `/login` は 401 である。発行済みトークンの照合は、Access を呼ばない。

有効なトークンは一行だけである。再発行したあとの前のトークンは 401 になる。

## セキュリティ上の留意事項

JWT は、ヘッダがあることだけでは認めない。署名、iss、aud、期限、email を検証する。

トークンのハッシュ照合は、長さが同じバイト列をすべて比較する。最初の不一致で直ちに戻らない。

draft の公開応答は、行が無いときと同じ 404 である。エラー本文に draft という語を出さない。

トークン値、JWT、`OWNER_EMAIL`、AUD を、ログとリポジトリと公開 HTML へ出さない。

編集画面の POST は Access の背後にある。`/entries` は Cookie では認めない。Bearer だけが、Access の外からの資格である。

メソッドが GET、HEAD、OPTIONS のどれでもない要求は、次の条件で 403 `cross_site` を返す。`Sec-Fetch-Site` が `cross-site` である。`Origin` がこの要求のオリジンと違う。検査はチーム証明書の取得より前である。本文は `text/plain; charset=utf-8` である。`Cache-Control` は `no-store` である。保存はしない。`Origin` と `Sec-Fetch-Site` が両方空なら、この拒否はしない。CLI はその形で届く。Bearer の確認は残る。

キャッシュしたチーム証明書に無い `kid` は、そのアイソレートで一度だけ取り直す。次の未知の `kid` は、60 秒のあいだ取り直さない。証明書の取得に失敗した結果は、60 秒のあいだ再利用する。鍵が一致しない確認は、これまでどおり失敗する。

## デプロイに関する特記事項

初回は空の D1 に、この文書の表を作る。既存サイトからのデータ移行は無い。既にエントリがあるデータベースには、NULL を許す `in_reply_to_id` と `thread_root_id` を足す。既存の行は、両方を NULL のままにする。それらの note は配送対象のままである。

HTML ページの共通ヘッダーは `/login/status` を同一オリジンの資格情報付きで要求し、サーバーの所有者確認結果に応じてリンク先と名前を切り替える。未確認時は GET `/login` へリンクし、ログインアイコンと名前「ログイン」を表示する。確認済み時は GET `/mypage` へリンクし、ユーザーアイコンと名前「マイページ」を表示する。要求中または失敗時は未確認状態を表示する。GET `/mypage` ではリンクを現在のページとして示す。状態応答は private としてキャッシュせず、現在の要求が確認済みかどうかだけを返し、本人情報は返さない。Access の対象は `/login` にする。確認済みの GET `/login` は GET `/mypage` へリダイレクトする。`/mypage` は従来 `/login` が返していた操作画面を返し、ページ名を「マイページ」とする。`/edit` と `/new` は Access アプリケーションに入れない。確認できない要求は Worker が 404 にする。ホスト全体を Access の背後に置くと、未認証の正規 URL がログイン画面の背後に入る。その配置はこの機能の公開応答に反する。

最初の CLI トークンは、GET `/login` が確認したブラウザのセッションから発行する。フォームは GET `/mypage` にある。要求は、これまでどおり POST `/edit/tokens` である。発行は、すでに `/edit/*` を覆う所有者ゲートに残す。発行前の CLI は書き込めない。

## 検討した代替手段

### 日付ページを開いたときに diary を作る

`GET /YYYY-MM-DD` を開いたときに diary を挿入できる。誰も無い日付を開くまでカレンダーはリンクにならず、読取が D1 を書く。保存のときに作ると、次のホームの描画より前に diary がある。

### 生成する本文を空にする

公開 diary は空の本文を拒否する。関連ページも、本文のページリンクを必要とする。生成する本文は、そのリンクである。

### 画像の URL を本文へ入れる

所有者が入力していない URL が本文に出る。画像だけの note は、そのための文字を作ることになる。本文は入力した文字のままにする。画像は別のオブジェクトにする。

### バイト列を `gyazo-archives` へ書く

そのバケットは、既存の Gyazo アーカイブである。note の投稿はそこへアップロードしない。note の画像は R2 のバインディング `STORAGE` を使う。

### note に画像を 2 枚以上付ける

所有者は、note の画像を 1 枚に限った。2 枚目を選ぶと、投稿前に 1 枚目と置き換わる。要求が画像を 2 枚以上含むときは保存しない。article と bookmark は、この上限の外である。画像は `note_images` に置く。公開 URL とオブジェクトキーが、既にこのテーブルだからである。テーブルを分けると、一つの読み取りが割れる。

### 返信をホームに一件ずつ出す

所有者は、返信の一つ一つを GET `/` の項目として見ることになる。Requirements は、返信をそのスレッドの正規 URL に置く。GET `/` に出す note は、返信ではない note である。

### 最初の note にだけ返信を足す

所有者は、すべての返信を最初の note へ足し、後の note には答えられない。Requirements は、スレッドのどの note にも返信でき、各返信がどの note への返事かを示す。

### 書き込み API も Access の背後に置く

CLI もログイン画面を通る。Requirements は、CLI がブラウザのログインを経由しない、と決めている。Bearer を Worker が照合する現在の分離を選んだ。

### 保護していない `/entries` へ Cookie を転送する

ブラウザがフォームを `/entries` へ直接送れる。Cloudflare は Cookie が必ず渡るとは書いておらず、ヘッダの検証を推奨している。note 欄の POST は `/edit` に残す。Worker はそこでセッションの Cookie を確認する。Access がヘッダを付けるのは `/login` であり、`/edit` ではない。GET `/` は、note 欄を出すために Cookie を読まない。

### 辺を一行ずつ INSERT する

実装は単純である。リンクの多いページは、Free の 1 回 50 クエリを超える。`json_each` の一つの INSERT を選んだ。100 KB を超えるページは、batch の前に 422 で拒否する。

### note を記事一覧の項目にする

所有者は、記事と同じ一覧で note を見る。記事の項目は編集画面へ進む。note は進まない。決めた画面は、note を別の一覧にする。note は別の一覧の表に入り、公開の行の `移動` は GET `/e/{id}` へ移る。削除はその一覧に残る。記事の編集画面へは進まない。

### 記事フォームに種類の選択を足す

所有者は、記事フォームで note を選ぶ。決めた画面は別の欄である。note の投稿はタイトルを送らず、下書きの article の経路を通らない。

### bookmark を、その場で公開する note として保存する

所有者は、URL とコメントを一度投稿し、削除だけを持ち、編集画面を持たない。bookmark の要件はタイトルと外部 URL を必須にし、所有者は編集画面での作成、一覧、更新、削除を選んだ。選んだ画面は、GET `/new` での作成、GET `/edit` の別の一覧、GET `/edit/{id}`、その bookmark だけの削除である。作成フォームの公開状態セレクトは、最初 Public である。

### 投稿した note を記事一覧に出す

所有者は、`/edit` で投稿を再び見る。Requirements は、記事一覧に note を出さない。成功した GET `/` の応答が正規 URL を持つ。

### ドメインから ORM または D1 の型を使う

クエリの記述は短くなる。プロダクトは、保存アダプタの ORM を `void/db` と決めた。ドメインから import すると、そのライブラリはドメインに入る。保存アダプタは `void/db` を import し、batch を実行する。ドメインは、batch に載せる変更の一覧だけを渡す。

## 未決事項

この設計を止める未決は無い。抽出規則の見直しは、Requirements の未決である。抽出は、ドメインの一つの関数にまとめる。規則を変えても、表は変えない。Access を外すときに書く三つの要件も、Requirements の未決である。初版のブラウザ認証は Access のままである。
