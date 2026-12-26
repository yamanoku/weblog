# 書き込みホストの設計

[English](design.md)

## このドキュメントについて

この設計は、[書き込みホスト](requirements.ja.md) を [weblog.yamanoku.net](../../product.ja.md) の Worker 一つで出す方法を決める。正規 URL とアクター名は変えない。

### 対象読者

ホストの分割を実装する、または変える人とエージェント。

### 前提知識

[書き込みホスト](requirements.ja.md)。Void のアプリケーション一つが、既にこのプロダクトを出している。Vite Plus が、リポジトリのルートで dev、build、test を実行している。

### このドキュメントで扱わないこと

- エントリの検証と、保存する項目。これらは所有者の書き込みに残る。
- ホスト、edit リンク、返信欄以外の公開 HTML。
- Access を外したあとのブラウザ認証。

## 実装方針

成果物は、これまでどおり Void のアプリケーション一つと、Cloudflare Worker 一つである。二つ目の Worker とサービスバインディングは足さない。`void.config.ts` は、`weblog.yamanoku.net` の隣にカスタムドメイン `weblog.yamanoku.app` を付ける。どちらも `custom_domain: true` である。ゾーンは Free プランのままである。apex の `yamanoku.app` は経路にしない。

Worker は、要求のホストを `x-forwarded-host`、次いで `Host` から読む。`weblog.yamanoku.app` は書き込みの役割である。`localhost`、`127.0.0.1`、`::1` はローカルの役割である。それ以外の名前は公開の役割である。`weblog.yamanoku.net` と `workers.dev` も公開である。

ミドルウェアは、所有者の確認より前に決める。公開の役割では、`/login`、`/edit`、`/new`、`/mypage` とその下の GET と HEAD を、302 で `https://weblog.yamanoku.app` の同じ経路とクエリへ移す。それらの経路への他のメソッドと、`/entries` と `/tokens` のすべてのメソッドは 404 であり、保存を呼ばない。書き込みの役割では、それらの経路を続ける。公開文書の GET と HEAD は `https://weblog.yamanoku.net` へ移す。`GET /e/{id}`、静的アセット、`/cdn-cgi/` は除く。書き込みの役割の `GET /e/{id}` は、`/edit` と同じ所有者確認を要する。JWT が無い、または無効なら 404 である。公開の note は残し、所有者が返信できるようにする。公開の article、diary、bookmark、page は、公開の絶対 URL へ移す。下書きは、確認できた所有者にだけ出す。

`crossSiteWrite` は、これまでどおり `Origin` を要求のホストと比べる。書き込みホストのブラウザ POST は同一オリジンである。公開ホストの POST は、その確認に届かない。ホストの門が先に 404 を返す。

公開できた保存は、既存の相対経路を作り、役割が書き込みのとき `https://weblog.yamanoku.net` を前置する。下書きの保存は、相対の `GET /e/{id}` のままである。ローカルの役割は、相対経路のままである。

公開ページのローダは Access の検証を呼ばず、最初の HTML には edit リンクと作成リンクを出さない。公開ホストの編集できるエントリのページと無いタイトルのページは、マウント後に `https://weblog.yamanoku.app/login/status` を `credentials: "include"` と `referrerPolicy: "no-referrer"` で取る。`owner` が true のときだけ、エントリのページには表示 `edit`、href `https://weblog.yamanoku.app/edit/{id}` のリンクを足し、無いタイトルのページには表示 `作成`、href `https://weblog.yamanoku.app/new?title=` にパスのタイトルを百分率符号化したリンクを足す。共通レイアウトは、公開の役割ではそのログイン URL へリンクし、`/login/status` を取らない。書き込みの役割とローカルの役割では、同一オリジンの資格情報でその状態を取る。

CLI の `WEBLOG_URL` の既定値は `https://weblog.yamanoku.app` である。拡張は `https://weblog.yamanoku.app/new` を開く。画像の Markdown は、相対経路 `/note-images/{id}` のままである。

Vite Plus のワークスペースは `packages/*` である。`packages/website` が公開のページと経路を持つ。`packages/app` が書き込みのページと経路を持つ。`packages/clip` は、そのどちらでもない。Void の `sourceDir` は `src` のままである。Void は木を一つしか見ない。二つ目の source は、二つ目のアプリになる。面のファイルは、`src/pages` と `src/routes` からそのパッケージへシンボリックリンクする。`resolve.preserveSymlinks` と TypeScript の `preserveSymlinks` が、import を `src/` からの相対のままにする。正規ページとレイアウトは `src/` に残す。両方の役割が使うからである。`defaultPackage` は `.` である。リポジトリのルートの `vp dev`、`vp build`、`vp test` は、この Worker を実行する。

Access のアプリケーションは、`weblog.yamanoku.app` の経路 `/login` である。Cookie パス属性は切ったままにする。このリポジトリは Cookie の `Domain` を付けない。既存の Access アプリケーションを公開ホストから書き込みホストへ移すのは、デプロイに伴う Cloudflare Access の変更である。二つ目の Worker ではない。

## アーキテクチャ・シーケンス図

図は要らない。要求は既存のミドルウェアに入り、移すか、拒むか、その経路を持つ面へ続ける。図を足しても、門の説明は増えない。

## データモデル・ER 図

無し。この設計は表も列も足さない。正規 URL は公開ホストのままである。

## API・インターフェース

新しい接点は、Worker ミドルウェアのホストの門である。経路は足さない。書き込み API は `/entries` と `/tokens` のままである。答えるのは、書き込みホストとローカルの開発サーバだけである。拡張の向き先は `https://weblog.yamanoku.app/new` である。GET `/login/status` は、`Origin` が `https://weblog.yamanoku.net` と完全に一致するときだけ `Access-Control-Allow-Origin` をその値にし、`Access-Control-Allow-Credentials` を `true` にする。`Vary` は `Cookie, Origin` である。それ以外の `Origin` には、その二つの CORS ヘッダを付けない。`https://weblog.yamanoku.net.evil.example` も付けない。`Cache-Control` は `private, no-store` のままである。

## 外部サービスとの連携方式

Cloudflare は、`weblog.yamanoku.app` をこの Worker のカスタムドメインとして付ける。Access は、その名前の `/login` を対象にする。ほかの Cloudflare 製品は足さない。ゾーンは有料プランへ移さない。

## データの取り扱い設計

この設計は、保存する記録を足さない。公開の応答は、管理の Cookie で変わらない。書き込みホストの下書き HTML は、`Cache-Control: private, no-store` のままである。

## 認証認可に関する特記事項

初版のブラウザログインは Access のままである。対象は書き込みホストだけである。`/entries` と `/tokens` は Bearer の確認のままであり、Access の経路ではない。公開ホストは Access の JWT を読まない。書き込みホストの `CF_Authorization` の SameSite の既定は None である。出典は [Authorization cookie](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/) である。ブラウザがサードパーティ Cookie を拒むときは、公開ページからの状態の要求にその Cookie は付かない。そのときは所有者であっても作成リンクと edit リンクは出ない。この設計は、公開ホストへ Cookie を送る変更をしない。

## セキュリティ上の留意事項

公開オリジンは書き込み口ではない。書き込みホストはアクター文書を出さない。書き込みホストから公開経路への移先は、一つの公開ホストである。二つ目の `acct:` は作らない。

## デプロイに関する特記事項

公開は、リポジトリのルートからの `void deploy --platform cloudflare` のままである。コマンドは `src/` を読む。シンボリックリンクを含む。ワークフローは、二つ目のデプロイを足さない。`weblog.yamanoku.app` を付ける最初のデプロイのあと、Access アプリケーションのホスト名はその名前であり、経路は `/login` のままである。Access アプリケーションが書き込みホストに付くまで、`/login` のブラウザログインは書き込み画面用の Cookie を出さない。

## 検討した代替手段

### 二つ目の Worker

二つ目の Worker は面を分けられる。要件はそれを禁じる。サービスバインディングは、その二つ目を呼ぶ。スクリプト一つが、ホストで分岐する。

### パッケージごとに Void アプリをデプロイする

Void は `sourceDir` 一つからページを見つける。各パッケージを別の Void アプリとしてデプロイすると、Worker が二つになる。パッケージがソースを持ち、Void アプリ一つがシンボリックリンクでそれを見つける。

### 書き込みを公開ホストに残す

HTML だけ移し、POST 先を `weblog.yamanoku.net` に残すと、`crossSiteWrite` が所有者の保存を拒む。書き込み API は画面と一緒に移す。

### 管理の Cookie を公開ホストへ送る

公開ホストがサーバ側で所有者を判別できるが、管理 Cookie の境界を広げることになる。採らない。最初の HTML は公開のままとし、ブラウザが書き込みホストへ状態を尋ねて所有者と確認できたときだけ edit リンクを足す。

## 未決事項

この分割を止める未決は無い。Access を外したあとのブラウザ認証と、取り出しファイルの形式は、それらを既に持つ要件の未決のままである。
