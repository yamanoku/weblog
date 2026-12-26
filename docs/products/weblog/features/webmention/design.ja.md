# WebMention の受信の設計

[English](design.md)

## このドキュメントについて

この設計は、[WebMention の受信](requirements.ja.md) をこのホスト側でどう実行するかを決める。親プロダクトは [weblog.yamanoku.net](../../product.ja.md) である。受け取りは外部サービス **webmention.io** が行い、このホストは mention を保存しない。

### 対象読者

公開ホストの文書と、その head と応答ヘッダを実装または変更する人と、エージェント。

### 前提知識

[WebMention の受信](requirements.ja.md) の受け入れ条件。エントリ文書の canonical と head の作り方は [公開閲覧](../public-reading/requirements.ja.md) にある。公開ホストと書き込みホストの振り分けは `src/domain/hosts.ts` である。

### このドキュメントで扱わないこと

- 他のサイトへの WebMention の送信
- webhook、サーバ側での API 取得、mention の保存
- 所有者が note へ足した返信の表示。それは [公開閲覧](../public-reading/requirements.ja.md) のままである
- ActivityPub の返信、Boost、お気に入り
- mention の削除と拒否の操作。それは webmention.io のダッシュボードにある

## 実装方針

成果物は Svelte コンポーネント `src/ui/webmentions.svelte` 一つである。このコンポーネントは、head に WebMention の endpoint とレンダリングの読み込みを出し、本文のあとに表示の場所を一つ出る。公開ホストの Worker は WebMention を受け取らず、webmention.io をも呼ばない。新しい表、新しい列、新しいファイルは作らない。

マウントするのは二つの文書だけである。`src/pages/[title].svelte` は閲覧用パスの文書、`src/pages/e/[id].svelte` は正規 URL と note スレッドの文書である。どちらも、エントリが在り、公開状態が public で、読み物の面であるときにマウントする。読み物の面の判定は `useReading()` のままである。書き込みホストの下書きプレビューは読み物の面ではないので出ない。エントリが無い未作成タイトルのページはマウントしない。ホームと三つのフィードもマウントしない。`src/pages/layout.svelte` は変えない。

endpoint の href は `src/domain/hosts.ts` の `publicOrigin` を基に組み立てる。文字列をハードコードしない。表示対象の URL も同じ `publicOrigin` に `/e/{id}` を足した正規 URL である。閲覧用パスの文字列は表示対象にしない。

`data-webmention-limit` は付けない。webmention.io の API の既定である **100 件**を上限として使う。古い順に 100 件を超える mention はその文書に出ない。値を上げる実測は無く、上げると閲覧者一人あたりの外部リクエストが重くなる。`data-webmention-api` も付けない。読み込むのは既定のフィードであり、`wm-property` で種類を絞らない。応答の種類が違っても一つの表示に混ざるのは、Requirements が定めるところである。開発中に example フィードを見るときは、手でこの属性を足して確認し、分岐は作らない。

## アーキテクチャ・シーケンス図

受け取りも表示も、このホストの Worker を経由しない。閲覧者のブラウザが webmention.io へ直接たどり着く。

```mermaid
sequenceDiagram
  participant Reader as 閲覧者
  participant Doc as 公開エントリの文書
  participant WM as webmention.io

  Reader->>Doc: GET /e/{id}
  Doc-->>Reader: link rel=webmention、div、レンダリングの script と style
  Reader->>WM: script が API を target=正規 URL で読む
  WM-->>Reader: jf2 フィード
  Reader->>Reader: script が DOM で mention を描く
```

mention が一件も無ければ、div は空のままである。webmention.io が読めなくても、文書の本文と関連ページは読めるままである。

## データモデル・ER 図

新しい表も新しい列も無い。ER 図は、この機能が持つ列を一つも作らないので置かない。

mention は webmention.io 側の所有であり、このホストの D1 にも R2 にも書かない。この機能が読む値は、既に文書が持つ二つだけである。表示対象の正規 URL と、endpoint の href に使うホスト名である。

## API・インターフェース

### 出す head

`src/ui/webmentions.svelte` の `<svelte:head>` は三つを出る。

1. `<link rel="webmention" href="{publicOrigin のホスト}/webmention">` の形の endpoint 宣言。実際の値は `https://webmention.io/weblog.yamanoku.net/webmention` である。username は `publicHost` である。
2. `<link rel="stylesheet" href="https://webmention.io/assets/webmention-render.css">`
3. `<script src="https://webmention.io/js/webmention-render.js" defer></script>`

`defer` は付いたままにする。スクリプトは DOM の準備後に div を探す。三つは同じコンポーネントから出るので、endpoint の宣言と表示の場所は必ず同じ文書に揃う。二文書のどちらも同じ条件でマウントするため、閲覧用パスと正規 URL で宣言の有無が食い違うことは無い。

### 出す場所

div は一つだけで、次の位置に置く。

- `src/pages/[title].svelte`: `<article class="entry-article">` の中で、本文ブロックの直後、`SameDay` より前である。
- `src/pages/e/[id].svelte` のスレッド分岐: `{#each thread}` の直後、`RelatedPages` より前である。note を何個開いても、その文書の div は一つである。
- `src/pages/e/[id].svelte` のエントリ分岐: 本文ブロックの直後である。`draft` が true のときはマウントしない。

### div の値

```svelte
<div data-webmention-target={`${publicOrigin}/e/${entry.id}`}></div>
```

`data-webmention-target` に正規 URL を明示する。現在の URL 任せにしない。このホストは閲覧用パスと正規 URL の二形を持ち、webmention.io は target の `rel="canonical"` を読んで正規 URL にまとめる。表示側も同じ正規 URL を指定して、二つの文書が同じ mention を引く。note スレッドのときは、開いた note 自身の `/e/{id}` である。スレッド内に並ぶ他の note の id にはしない。

`data-webmention-html` は付けない。mention の本文は webmention.io のレンダリングがプレーンテキストとして描く。

### microformats

source の検証は [XRay](https://github.com/aaronpk/XRay) が行う。その Parser は、microformats が在ればそのツリーの中のリンクを探し、無ければ生の HTML を見る。生の HTML の検索は `href` の文字列を target と**完全一致で比べ、相対 URL を解決しない**。このホストの本文リンクは相対パスなので、microformats 無しの source は同じサイト内の記事 link でも検証に落ちる（2026-12-25 に `no_link_found` で確かめた）。

このホストが source になるとき、つまりサイト内の記事どうしが link するときも同じ判定を通る。そこで、記事の文書は microformats を出す。

- `<article>` に `h-entry`
- 本文に `e-content`。note の本文はプレーンテキストなので `p-content`
- 見出しの `<h1>` に `p-name`
- note の permalink の `<a>` に `u-url`
- 正規 URL は上の `rel="canonical"` が持つ。h-entry の url 決定はそれを読む

未作成タイトルのページは `h-entry` を出さない。entry が無く、microformats の対象が無いからである。書き込みホストの下書きも `h-entry` を出すが、`noindex` のままで、外部から検証される source にはならない。

著者は `src/ui/author-card.svelte` が一つの部品として出す。`p-name` は `Okuto Oyama`（フッターの著作表示と同じ名前）、`u-url` は `publicOrigin`、`u-photo` は `publicOrigin` の `icons/icon-192.png` である。この部品は二箇所に出る。記事の `<article>` の子として `<span class="p-author h-card">` に包んで出す。これを受け取った mention は `author.name` と `author.photo` を持つ。ページにも `<div class="h-card">` として同じ部品を出しているが、microformats のパーサは「ページ初出の h-card を author にする」という fallback を実装しておらず、`p-author` プロパティだけを拾う。2026-12-25 にページの h-card だけでは author が空のままであり、`p-author` を足して初めて埋まったことを確かめた。両方とも `hidden` であり、見た目は変わらない。microformats のパーサは `hidden` を解析から外さない。

### 応答ヘッダ

公開エントリの文書応答は、次の Content-Security-Policy を持つ。

```text
default-src 'none'; script-src 'self' https://webmention.io; style-src 'self' https://webmention.io; connect-src 'self' https://webmention.io https://weblog.yamanoku.app; img-src 'self' https:; media-src 'self'; frame-src https://www.youtube-nocookie.com https://open.spotify.com https://speakerdeck.com https://platform.twitter.com; base-uri 'none'; form-action 'none'
```

`script-src` と `style-src` は `'self'` と webmention.io を持つ。`connect-src` は、それらに `https://weblog.yamanoku.app` を足し、公開ページが所有者の edit リンクと作成リンクを出す前にログイン状態を確認できるようにする。`'self'` はこのホスト自身のアセットと経路であり、無ければ `default-src 'none'` が同じオリジンの CSS と JavaScript と fetch を拒む（2026-12-25 に、その欠落で読み物の面のスタイルが外れることを確かめた）。webmention.io は受信の部品のためである。アバター画像は `img-src 'self' https:` で受けた。レンダリングのスクリプトは `img.src = author.photo` で、著者が API に返した photo URL をそのまま画像にする。その URL は webmention.io の外にもあるため、許可を `https:` の範囲へ広げた。`http` の photo は https の文書では混合コンテンツとして読めないので、アバターが出ないことがある。これは許容する。文書に `<meta>` が出す referrer は `strict-origin-when-cross-origin` のままである。

2026-12-25 の調査で、文書応答にこのヘッダを付けるコードは `src` にも `packages` のどちらにも無かった。値は公開閲覧の設計が記すだけで、実装されているのは画像経路の `default-src 'none'` である。この機能の実装は、上の値を文書応答に実際に付けるところまで含める。同じ変更で、公開閲覧の設計が記す CSP の値もこの値へ更新する。画像経路の `default-src 'none'` は変えない。

`GET /e/{id}` が返信欄を含むときの `form-action` は、公開閲覧が定めるこのホストの `/edit` である。この機能は `form-action` を変えない。

## 外部サービスとの連携方式

**webmention.io** を使う。費用は無料である。根拠は Requirements にある。

受信の登録は手作業である。所有者が webmention.io にログインし、Sites で `weblog.yamanoku.net` を登録する。登録が無いと、endpoint を出しても webmention.io はそのドメインの webmention を受け付けない。

ログインは IndieLogin.com を経由する。そのフローは、このホストのホームから GitHub プロフィールへの `rel="me"` のリンクを探す。共有 head はそのリンクを出し、所有者は GitHub のプロフィールに `https://weblog.yamanoku.net` を置く。二つが揃わないと、ログインは `We couldn't find any way to authenticate you using your website.` で止まる。2026-12-25 に、このホストにはそのリンクが無いことを確かめた。

接続は閲覧者のブラウザから `https://webmention.io/api/mentions.jf2?target=…` へ行う。この API は `Access-Control-Allow-Origin: *` を返すので、ブラウザから直接読める。`target` の查詢は公開であり、token は要らない。token を要するのは `domain` 查询と export であり、この機能はそれを使わない。ホスト側は表示のために webmention.io を呼ばない。

障害時の扱いは、読める側を優先する。webmention.io が読めなければ、script の fetch は失敗し、div は空のままである。文書の本文、関連ページ、当日分のリンクは読めるままである。script 自体が読めないときも、表示の場所が空であるだけで、他の表示は壊れない。この障害を理由に、このホストの Worker に取得処理を足さない。

URL が変わったときの整列は webmention.io 側で行う。target の初見で webmention.io はそのページを取得し、リダイレクトと `rel="canonical"` を辿って正規 URL にまとめる。このホストは既に正規 URL への canonical を出している。閲覧用パスを後から変えるときは、webmention.io の Sites の `Moved a page?` で紐を付け替える。ホスト名そのものは変えない。親プロダクトの指針がホスト名の変更を禁じているからである。

## データの取り扱い設計

mention は取得も保存もしない。ブラウザが読んだその場で描くだけで、D1 の行も Worker の保存物も増えない。削除と保持は webmention.io 側のダッシュボードが担う。

表示の要求には、エントリの Cookie も access 証明も付けない。`target` 查询は公開である。文書は既存の `Cache-Control` のままであり、mention の新しい反映は閲覧者が文書を読み直したあとに現れる。この機能はキャッシュを新設しない。

## 認証認可に関する特記事項

なし。表示は未認証の閲覧者が行う。`target` 查询は公開であり、token を要らない。token は `domain` 查询と export のみで使うものであり、HTML にも JavaScript にも置かない。書き込みホストには endpoint も表示も出さないので、書き込みの経路が外部の書き込みを受けないことは変わらない。

## セキュリティ上の留意事項

`data-webmention-html` を付けないので、mention の本文は素の HTML としてこのホストの文書に入らない。webmention.io のレンダリングは、API の値を DOM の API だけで組み立てて、HTML の文字列を `innerHTML` へ入れるのは、この属性があるときだけである。

外部から読むのは script と style と API とアバター画像だけで、CSP の許可範囲に収める。SRI の hash は提供されていないので、script の完全性は TLS と CSP の origin 許可に委ねる。この外部 script が文書に入ることを受け入れたのが Requirements の決定であり、self-host しない理由は代替手段にある。

書き込みホストと、ホームと、三つのフィードと、未作成タイトルのページには endpoint も表示も出さない。`useReading()` と、エントリの有無と、`visibility` の三つで絞る。

## デプロイに関する特記事項

二つがある。

1. webmention.io への `weblog.yamanoku.net` の登録は手作業である。デプロイ後に所有者が行う。登録が無いと受信されない。
2. 文書応答への CSP の付与は、現状コードに無い処理である。この機能の実装で足し、公開閲覧の設計が記す値も同じ変更で更新する。

ホスト名の変更を伴う切り替えは行わない。親プロダクトの指針がホスト名の変更を禁じており、endpoint の username もホスト名に従う。

## 検討した代替手段

### script と style をこのホストに同梱する

`script-src 'self'` のままで済み、外部 script の完全性も自前の配信で握れる。採らない。Requirements が、その文書は webmention.io が提供するレンダリング用スタイルシートとスクリプトを読み込むと受け入れ条件で定めたためである。同梱にすると、webmention.io が描画の仕様を変えたときの追随も自分の手になる。

### Worker が API を読み、文書に mention を埋め込む

閲覧者ごとの外部リクエストを Worker に寄せられ、CSP の `connect-src` も要らない。採らない。Requirements が表示のためだけにこのホストの Worker は webmention.io を呼ばないと定めたためである。Worker の実行量を無料枠の中で消費し、mention の反映が Worker の再実行を待つことにもなる。

### mention の取得と描画を自前で書く

部品の形を読み物の面に合わせられる。採らない。Requirements が表示を webmention.io の依存なしレンダリングに任せると決めたためである。

### `data-webmention-target` を現在の URL 任せにする

記述は一行で済む。採らない。このホストの閲覧用パスの文書では、`window.location.href` は閲覧用パスの文字列であり、webmention.io が正規 URL にまとめて保存した mention と一致しない。表示対象が文書ごとに食い違う。

### endpoint を `src/pages/layout.svelte` に置く

head の記述を一箇所に集められる。採らない。layout はホームとフィードと書き込み画面も通る。対象は公開エントリの文書だけなので、layout に条件を持ち込むと、endpoint の宣言が表示の有無から離れて判定されることになる。endpoint と表示は同じコンポーネントに置く。

### `img-src` を `https://avatars.webmention.io` のみにする

許可を最小にできる。採らない。スクリプトは webmention.io に書き換えず `img.src = author.photo` で、著者のページが返す photo URL をそのまま読む。その URL は webmention.io の外にあり、ドメインが著者ごとに違う。`https:` の範囲で受けるしかない。

## 未解決の質問

- **`data-webmention-limit` の 100 件で足りるか。** 未計測である。十分な件数が付くページが出たら、実測してから値を変える。
- **`http` の photo を持つ mention はアバターが出ない。** 混合コンテンツとして読めないためである。件数も未計測で、優先して対応しない。
- **文書応答の CSP は現在コードに無い。** 値は公開閲覧の設計に在り、実装は画像経路の `default-src 'none'` だけである。この設計で文書応答にも付けることになるが、その点は公開閲覧の側の実装差分としても現れる。
