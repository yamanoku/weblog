# フロントエンドのパッケージ

[English](frontend.md)

## このドキュメントについて

この設計は、[weblog.yamanoku.net](../../products/weblog/product.ja.md) の画面パッケージを記録する。プロダクトは、画面を Svelte と決めている。公開 HTML と編集画面は、[所有者の書き込み](../../products/weblog/features/owner-writing/requirements.ja.md) と [公開閲覧](../../products/weblog/features/public-reading/requirements.ja.md) に残る。

### 対象読者

画面のパッケージを足す人と、その作業を引き受けるエージェント。

### 前提知識

画面のフレームワークを Svelte とする、というプロダクトの指針。このホストは、一つの Worker が返す。SvelteKit は、その Worker を持たない。

### このドキュメントで扱わないこと

- 経路の割り当て、フィードの文書、編集フォームの項目。これらは上の要件に残す。
- ORM、保存、連合の署名。
- 文言、項目、経路の振る舞い。これらは上の要件に残す。

## 実装方針

画面は Svelte である。ページのファイルは `@void/svelte` を通して Svelte を import する。Vite のプラグイン `voidSvelte()` の export 元は `@void/svelte/plugin` である。そのパスは `@void/svelte` の export である。二つ目のパッケージ名ではない。Worker のアプリケーションパッケージは `void` である。このアプリは `ssr = false` を出さない。[ページルーティング](https://void.cloud/guide/pages-routing/overview) は、その指定がサーバ描画の HTML ではなく、ブラウザで載せる殻を返すと説明している。

版は固定しない。下のオブジェクトは、版の欄を省く。

このアプリのパッケージは、次のとおりである。

```json
{
  "dependencies": {
    "svelte": null,
    "@void/svelte": null,
    "void": null,
    "@microsoft/focusgroup-polyfill": null
  }
}
```

編集画面は、ブラウザに `focusgroup` が無いときだけ `@microsoft/focusgroup-polyfill` を読む。記事とブックマークの作成タブのキー操作に使う。ドメインはこれを import しない。

ドメインは `void` を import しない。ドメインは Svelte を import しない。ドメインは `@void/svelte` を import しない。ページのファイルは `void/db` を import しない。書き込みホストの見える部品は、デジタル庁デザインシステムの HTML スニペット（MIT、[design-system-example-components-html](https://github.com/digital-go-jp/design-system-example-components-html)）に合わせる。レイアウトは `src/styles/dads/` のスタイルシートを読み、ページの幅は `src/styles/site.css` で足し、公開の読み物の面は `src/styles/public.css` で塗る。レイアウトは npm パッケージ `gen-interface-jp` の 400 と 700 の CSS を import し、相対 URL の WOFF2 サブセットを Vite がアプリに同梱する。書き込みホストでは、sans-serif 書体変数を `Gen Interface JP` にするため、そのホストの本文と部品がこの書体を継承する。等幅テキストは既存の monospace スタックを維持する。フォントを読み込めない場合は、ブラウザが `sans-serif` を使う。スニペットは npm の依存にしない。

公開ホストと、書き込み画面ではないローカルのページは、レイアウトを `.reading` で包む。その判断は `src/domain/hosts.ts` の `publicReadingChrome` である。書き込みホストは、`GET /e/{id}` の下書きプレビューを含め、この class を付けない。使われる値はデジタル庁の規則のままである。公開の HTML は `dads-` の class を使わない。共有部品は、書き込みホストが描くときだけその名前を残す。`public.css` は読み物の面の名前を塗る。読み物の面は、アイデンティティカラー `#36465D` を軸にしたネイビーの目次である。紙は `#F2F5FB`、墨は `#1E252F`、ネイビーは `#36465D`、静は `#434E5D`、柿は `#7A3418` で、柿は記念日の名前だけに使う。暗い配色は同じ役割を `light-dark()` で置く。紙は `#12171E`、墨は `#E8EDF4`、ネイビーは `#B5CDF1`、静は `#C8D0DD` である。印は、そのネイビーで塗る。文字の「ウェブログ」は墨のままである。書体は明朝の一つ（`Yu Mincho`、次いで Hiragino Mincho、Noto Serif CJK JP、Source Han Serif JP、`serif`）である。ネットワークからは読まない。覚えられる要素は月のカレンダーである。ページのある日は色のついた石、今日はネイビーの正方形、空の日は静かな数字である。カードの組も、外部リンクの黄色い地も使わない。ネイビーは、このサイトのアイデンティティカラーであり、デジタル庁の青ではない。スキップリンクは `#content` へ行く。`color-scheme` が `light dark` なのは、この面だけである。焦点は 3px の `outline` であり、強制色では `Highlight` である。

## アーキテクチャ・シーケンス図

図は要らない。決定は、パッケージ一覧と、見えるスタイルの出どころである。図を足しても、名前は増えない。

## データモデル・ER 図

無し。この設計は、表を足さない。列も足さない。

## API・インターフェース

画面のインターフェースは、Svelte のページである。最初の応答は HTML である。このホスト内の後の移動は、ブラウザで行う。`ssr = false` は出さない。

## 外部サービスとの連携方式

無し。これらのパッケージは、有料の実行環境を足さない。

## データの取り扱い設計

無し。ページのファイルは D1 を読まない。

## 認証認可に関する特記事項

無し。ログインは、所有者の書き込みに残す。

## セキュリティ上の留意事項

ページのファイルは `@void/svelte` を import してよい。ドメインは、その import を持たない。

## デプロイに関する特記事項

無し。公開は、パッケージ `void` に対する `void deploy --platform cloudflare` のままである。公開のホスト名は `weblog.yamanoku.net` のままである。書き込みの面はパッケージ `@weblog/app`、公開の面は `@weblog/website` である。どちらも Worker 一つが出す。

## 検討した代替手段

次のパッケージは検討した。このアプリの依存には入らない。版は固定しない。オブジェクトは、版の欄を省く。

```json
{
  "considered": {
    "@void/react": null,
    "@void/vue": null,
    "@void/solid": null,
    "@sveltejs/adapter-cloudflare": null
  }
}
```

### React、Vue、Solid

[ページルーティング](https://void.cloud/guide/pages-routing/overview) は `@void/react` を示している。同じページは `@void/vue` を示している。同じページは `@void/solid` を示している。所有者は Svelte を選んだ。このアプリは、その三つのパッケージをインストールしない。React は画面ではない。Vue は画面ではない。Solid は画面ではない。

### Worker を SvelteKit にする

[adapter-cloudflare](https://svelte.dev/docs/kit/adapter-cloudflare) は、`main` が `.svelte-kit/cloudflare/_worker.js` の Worker を作る。そのパッケージは、SvelteKit を Worker の入口にする。入口はパッケージ `void` のままである。SvelteKit は画面ではない。このアプリは `@sveltejs/adapter-cloudflare` をインストールしない。

## 未決事項

これらのパッケージを止める未決は無い。
