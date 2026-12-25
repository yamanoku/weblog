# WebMention の受信

[English](requirements.md)

## このドキュメントについて

公開ホスト weblog.yamanoku.net は、他のページから届く WebMention を外部サービス **webmention.io** に受け取り、公開エントリの文書でそれらを表示する。表示は webmention.io の依存なしレンダリングに任せ、このホストは mention を保存しない。親プロダクトは [weblog.yamanoku.net](../../product.ja.md) である。

### スコープ

- 公開エントリの文書が持つ endpoint の宣言
- その文書に置く表示の場所と、webmention.io のレンダリングの読み込み
- 受け取った mention 全種類の表示。`in-reply-to`、`like-of`、`repost-of`、`bookmark-of`、`mention-of`、`rsvp` である
- 外部サービス **webmention.io** の受信

### スコープ外

- 他のサイトへの WebMention の送信
- webhook、サーバ側での API 取得、mention をこのホストへ保存すること
- 未作成タイトルのページ、ホーム、三つのフィードへの表示。それらは endpoint の宣言も含めない
- 書き込みホスト `weblog.yamanoku.app` の文書への endpoint 宣言と表示
- 所有者が note へ足した返信の表示。それは [公開閲覧](../public-reading/requirements.ja.md) にある
- ActivityPub の返信、Boost、お気に入り。それは [ActivityPub](../activitypub/requirements.ja.md) にある
- mention の削除と拒否。それは webmention.io のダッシュボードで行う
- WebMention を送る側の実装

## ユーザーストーリー

### 公開エントリの頁で届いた反応を読む

未認証の閲覧者として、公開エントリの頁で、その頁への WebMention を読みたい。それによって、書いたことへの返信と言及を、その文脈のまま確認できる。

**受け入れ条件:**

Scenario: 公開エントリの文書は endpoint を宣言する

- Given: 公開ホストへの要求は、公開の article、diary、note、bookmark の文書である。
- When: その応答の head を読む。
- Then: `<link rel="webmention" href="https://webmention.io/weblog.yamanoku.net/webmention">` がある。ホスト名は `weblog.yamanoku.net` である。書き込みホストの文書にはこの link は無い。

Scenario: mention が一件以上ある場合、その文書は表示の場所とレンダリングを読む

- Given: webmention.io は、そのエントリの正規 URL を target とする mention を一件以上持っている。
- When: 未認証の閲覧者としてその文書を読む。
- Then: 本文のあとに、`data-webmention-target` の値がそのエントリの正規 URL である div がある。同じ文書は webmention.io が提供するレンダリング用スタイルシートとスクリプトを読み込む。Cookie の有無で表示は変わらない。

Scenario: mention が無い場合、その文書は余分な要素を出さない

- Given: webmention.io は、そのエントリの正規 URL を target とする mention を一件も持っていない。
- When: その文書を読む。
- Then: div は空のままで、見出しも一覧も出ない。本文、関連ページ、フィードへのリンクは変わらない。

Scenario: 応答の種類が違っても、一つの表示に混ざる

- Given: 一つのエントリへの mention に、返信、いいね、ブックマーク、リポスト、RSVP、単なる言及が混在している。
- When: その文書を読む。
- Then: それらすべてが同じ div の表示対象である。種類で絞り込まない。webmention.io が `pingback` として受けたものも、`mention-of` として同じ表示に混ざる。

Scenario: 閲覧用パスで開いた同じエントリも、同じ正規 URL を表示対象にする

- Given: 公開の article には閲覧用パスと、正規 URL への canonical リンクを持つ文書がある。webmention.io はその正規 URL を target とする mention を一件以上持っている。
- When: 閲覧用パスの文書を読む。
- Then: div の `data-webmention-target` はその正規 URL である。閲覧用パスでもホームでもない。閲覧用パスの文字列を target にしない。

Scenario: 表示しない面には endpoint も表示も出さない

- Given: 書き込みホストの文書、GET `/`、三つのフィード、エントリが無い未作成タイトルのページがある。
- When: それぞれの応答を読む。
- Then: `<link rel="webmention">` も表示の div も無い。三つのフィードに mention の項目は足さない。

Scenario: ブラウザは部品を webmention.io から、アバターを著者の画像から読む

- Given: 公開エントリの文書応答。
- When: その応答の Content-Security-Policy を読む。
- Then: webmention.io が提供するスクリプトとスタイルシート、および API への接続は webmention.io からのみ許可されている。アバター画像は、mention の著者が示す HTTP の画像 URL からのみ読み込まれる。スクリプトとスタイルシートに、webmention.io の外の外部ソースは引き続き許可しない。

Scenario: mention の本文は自前の HTML として文書に入らない

- Given: 一つの mention は、`<script>` を含む本文を webmention.io に持たれている。
- When: その文書を読む。
- Then: `data-webmention-html` 属性は無い。mention の本文は素の HTML としてこのホストの文書に挿入されない。その文書の本文と見出しは変わらない。

Scenario: mention を保存しない

- Given: 一件の mention が webmention.io に届いている。
- When: 閲覧者がその文書を開く。
- Then: このホストのデータベースに行が増えない。このホストは API を呼ばない。表示の要求は閲覧者のブラウザから webmention.io へ直接送られる。

## KPI

### 数値目標は置かない

親プロダクトは割合の目標を置かない。この機能の採否は、上の受け入れ条件で決まる。

- **現状値:** なし。この機能は新しい
- **目標値:** なし
- **計測方法:** なし
- **計測期間:** なし

## 機能要件

### endpoint を宣言する

**概要:** 公開エントリの文書は、WebMention の受信先を head で知らせる。受信は webmention.io が行い、このホストは WebMention の受信端点を実装しない。

**入力:** その文書が扱う公開エントリの正規 URL。

**出力:** `<link rel="webmention" href="…">` 一つ。href は webmention.io が与える endpoint であり、username は `weblog.yamanoku.net` である。

#### 適用する条件

##### 対象の文書

endpoint を出すのは、公開エントリの閲覧用パスの文書と正規 URL の文書、note のスレッドの文書だけである。書き込みホスト、GET `/`、三つのフィード、未作成タイトルのページには出さない。

#### 例外ケースでの振る舞い

##### 表示しない面

上の対象外の応答は link タグを持たない。フィードは、これまでどおりフィードの項目だけを持つ。

### mention を表示する

**概要:** 公開エントリの文書は、本文のあとに表示の場所を一つ置き、webmention.io の依存なしレンダリングを読む。受け取った mention 全種類を、一つの表示に混ぜる。

**入力:** `data-webmention-target` の値である、そのエントリの正規 URL。

**出力:** 記事、日記、ノート、ブックマークの文書に一つの表示領域。このホストが保存した mention の行は作らない。

#### 適用する条件

##### 表示対象の URL

`data-webmention-target` はそのエントリの正規 URL である。表示の対象 URL は、閲覧用パスの文書と正規 URL の文書で一致する。このホストは canonical の決め方に従い、webmention.io に渡す URL も正規 URL で揃える。

##### 表示する種類

種類で絞り込まない。返信、いいね、ブックマーク、リポスト、RSVP、言及をすべて表示する。webmention.io が `pingback` として受けたものも、`mention-of` と同じ表示に混ざる。ひとつの mention をどの種類と決める判定は、webmention.io が source 側のページの microformats から行う。この判定は外部サービスの仕事であり、このホストは送って来る側のマークアップを変えられない。

##### 表示の位置と順序

表示は本文のあとにある。二つ目の表示は同じ文書に置かない。表示の中身の順序と部品の形は、webmention.io のレンダリングに従う。

#### 例外ケースでの振る舞い

##### mention が一件も無い

div は空のままである。このホストは空の一覧の見出しを出さない。

##### 上限を超える mention

一度に読む件数には上限がある。上限を超える古い mention はその文書には出ない。上限の値は Design で決める。webmention.io の API の既定は 100 件、最大は 1000 件である。

##### 本文に HTML を挿入しない

`data-webmention-html` 属性は付けない。mention の本文は webmention.io のレンダリングが扱い、このホストの文書はそれを受け入れない。

## データ要件

### 必要なデータ

- **正規 URL:** 表示対象を決める値。既存のエントリが持つ正規 URL から取る。新しい列は作らない。
- **webmention.io の username:** `weblog.yamanoku.net`。endpoint の href の一部である。
- **mention:** 保存しない。D1 にもこのホストのファイルにも書かない。

### データ間の関係

一つの表示は、一つの正規 URL を target にする。表示は webmention.io が持つ mention だけを読む。このホストのエントリと mention の間に、保存された関係は無い。

### 個人情報

mention の本文と著者は、第三者が自分のページで公開した内容である。この内容はこのホストのデータベースに入らず、削除しても保存先は変わらない。閲覧者は webmention.io へ直接要求し、その要求はこのホストを経由しない。access 証明もエントリの Cookie は表示の要求で使わない。mention が閲覧者を指名することもあるが、公開されている内容である。

## 依存する外部サービス

**webmention.io**（受信、無料）。所有者が webmention.io にログインし、Sites で `weblog.yamanoku.net` を登録する。この登録は手作業である。表示は、そのサービスが提供する依存なしレンダリングと API に依存する。受信できること、検証できること、削除できることは、このサービスが担う。

このサービスは無料で使える。これは所有者が 2026-12-25 に確認したことである。2026-12-25 に読んだ [webmention.io のトップ](https://webmention.io/) と [API ドキュメント](https://webmention.io/api) には料金の記述が無い。料金の記述が無いこととは別に、無料を裏付ける記述が三つある。[SeeTheStack の一覧](https://seethestack.com/tools/webmention-io)は 2026-10-17 の確認として `Pricing: free` と記す。[Max Böck の解説](https://mxb.dev/blog/using-webmentions-on-static-sites/)は webmention.io を free service と呼び、無料のアカウントを作る手順を書く。[CommentCamp の比較](https://commentcamp.com/guides/static-site-comments)は `it publishes no price` と記し、料金を公開していないことを示す。この機能を費用ゼロで使う。新規費用ゼロという親プロダクトの指針に反しない。

## セキュリティ上の留意事項

Content-Security-Policy は、スクリプトとスタイルシートと API への接続を webmention.io に絞り、それ以外の外部ソースを許可しない。アバター画像だけは、mention の著者が自分のページに置いた画像を読むために許可する。その URL は webmention.io の外にもある。`data-webmention-html` を付けないので、mention の本文は素の HTML としてこのホストの文書に入らない。webmention.io は、source が target へのリンクを持つことを検証してから受け取る。このホストは検証を二重にしない。

書き込みホストには endpoint も表示も出さない。書き込み画面が外部の書き込みを受けないようにするためである。公開応答は Cookie で変えないという、[公開閲覧](../public-reading/requirements.ja.md) の既存の規則に従う。表示のためだけに、このホストの Worker は webmention.io を呼ばない。

## 未決事項

- **上限の値。** 一度に読む mention の件数を、Design で決める。既定の 100 件で足りるかは未計測である。
