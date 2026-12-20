# 公開閲覧

[English](requirements.md)

## このドキュメントについて

未認証の閲覧者は、ログインせずに公開エントリを読む。人間向けフィード、空ページ、Gyazo の画像も読む。本文の正本はプレーンテキストのままである。表示用の HTML は、その本文から作る。

親プロダクトは [weblog.yamanoku.net](../../product.ja.md) である。書き込みの規則は [所有者の書き込み](../owner-writing/requirements.ja.md) にある。

### スコープ

- 未認証の `GET /`、`GET /{タイトル}`、`GET /e/{id}` の HTML
- ホームの月カレンダー
- 日付タイトルの diary の下に出す、同じ日に作った公開エントリへのリンク
- 個別エントリの関連ページ一覧
- 人間向けフィード（Atom / JSON Feed）
- 未認証の HTML フィード一覧 `GET /feed`
- 公開エントリが無く、公開の内向き辺があるタイトルの空ページ
- 未作成タイトルの空ページに表示するパンくず
- Gyazo 画像の公開 URL と、そのバイト列
- 公開 HTML のリンク
- 最初の HTML のあと、このホストの別の公開 HTML ページへのリンクは、ブラウザがページを更新する。文書全体は置き換えない

### スコープ外

- 所有者による作成、更新、削除、ブラウザ認証、CLI トークン
- ActivityPub のアクター、Follow、署名、活動の送信、生きているエントリの Activity Streams
- WebFinger、outbox、フォロワー、inbox
- Cosense からの一括取り込み
- 本文に残った数式と、行頭の `$` と `%` を、ソースのテキスト以外の HTML にする順序
- ORM
- 所有者の書き込み API と、所有者向け一覧の 50 件

## ユーザーストーリー

### 公開 HTML ページのあいだを移動する

未認証の閲覧者として、このホストの次の公開 HTML ページをブラウザで開きたい。それによって、文書全体は置き換わらない。

**受け入れ条件:**

Scenario: このホストの別の公開 HTML ページへのリンクをたどる場合、ブラウザがページを更新する

- Given: 閲覧者は、公開ページの最初の HTML を持っている。
- When: 閲覧者が、このホストの別の公開 HTML ページへのリンクをたどる。
- Then: ブラウザはそのページを更新する。文書全体は置き換えない。どちらの URL への直接の要求も、これまでどおり 200 の HTML である。フィードと画像のバイト列は、この移動ではない。

### 公開エントリを読む

未認証の閲覧者として、ログインせずに公開エントリを開きたい。それによって、このホストの記事、ミニブログ、ブックマーク、ページを読める。

**受け入れ条件:**

Scenario: 公開エントリに閲覧用パスがある場合、そのパスでエントリを返す

- Given: 公開エントリに閲覧用パスと本文がある。
- When: 未認証のクライアントが、その閲覧用パスを要求する。
- Then: 応答は 200 の HTML である。本文を含む。本文中のページの辺はリンクである。行のテキストは残る。ログインは要らない。

Scenario: 正規 URL を開いた場合、同じ公開エントリを返す

- Given: 公開エントリの正規 URL は `https://weblog.yamanoku.net/e/{id}` である。
- When: 未認証のクライアントが、Activity Streams を求めずにその URL を要求する。
- Then: 応答は、そのエントリの 200 の HTML である。正規 URL は、作成時のままである。

Scenario: 所有者として確認できた場合、公開の article、bookmark、page に edit リンクを出す

- Given: 所有者として確認できている。公開の article、公開の bookmark、公開の page に、それぞれ閲覧用パスがある。公開の note がある。
- When: 所有者が、article、bookmark、page の閲覧用パスと正規 URL、および note の正規 URL を開く。確認できていない呼び出し手が、article の閲覧用パスを開く。
- Then: 所有者への article、bookmark、page の各応答は 200 である。見出しの中でタイトルの横に、表示が `edit` で、行き先がそのエントリの GET `/edit/{id}` であるリンクを含む。note の応答は、そのリンクを含まない。確認できていない article の応答は 200 であり、そのリンクを含まない。保存された本文は変えない。

Scenario: 本文の行がハイフンだけである場合、罫線を出す

- Given: 公開の article、diary、bookmark、page の本文は、段落、ハイフン `-` だけが三つ続く行、別の段落の順である。空行は、その行の前後に無い。別の行はハイフンが四つであり、行頭と行末に空白がある。引用の一行は、`>` のあとがハイフン三つである。
- When: 未認証のクライアントが、それぞれの閲覧用パスを開く。
- Then: 各応答は 200 の HTML である。二つの段落のあいだに `hr` が一つある。四つのハイフンの行も `hr` である。引用の中にも `hr` が一つある。どの `hr` も `p` の中に無い。保存された本文は、ハイフンの行のままである。

Scenario: ハイフンだけの行でない場合、罫線を出さない

- Given: 公開の article の本文は、同じ行にほかの文字がある `see --- this`、ハイフン二つの行、`***` だけの行、項目のテキストが `---` である箇条書き、パイプ表の区切りとして使われる `---`、フェンスの中の `---`、インラインコードの `` `---` `` を含む。公開の note の本文は、ハイフンだけが三つ続く行である。
- When: 未認証のクライアントが、article の閲覧用パスと note の正規 URL を開く。
- Then: article の応答に `hr` は無い。`see --- this`、ハイフン二つ、`***` は文字のままである。箇条書きの項目の文字は `---` である。パイプ表は表のままである。フェンスとインラインコードはハイフンの文字のままである。note は、ハイフンの行をテキストのまま出す。保存された本文は変えない。

### エントリのページを共有する

閲覧者として、公開エントリのページから共有したい。それによって、タイトルと URL を別のアプリへ渡すか、リンクをコピーできる。

**受け入れ条件:**

Scenario: ブラウザが Web Share API に対応している場合、現在のエントリを共有する

- Given: 閲覧者が公開エントリのページを開いている。
- When: 閲覧者が共有ボタンを押し、ブラウザに `navigator.share` がある。
- Then: ブラウザの共有 UI に、エントリのタイトルと正規 URL を渡す。共有の完了と利用者によるキャンセルは、ページ遷移やページの変更を起こさない。

Scenario: Web Share API が使えない場合、正規 URL をコピーする

- Given: 閲覧者が `navigator.share` の無いブラウザで公開エントリのページを開いている。
- When: 閲覧者が共有ボタンを押す。
- Then: 正規 URL をクリップボードへコピーし、成功または失敗をページ上で通知する。

Scenario: 共有セクションはエントリのページだけに表示する

- Given: 公開の article、diary、note、bookmark、page、ホーム、空のタイトルページがある。
- When: 閲覧者がそれぞれのページを開く。
- Then: 公開エントリのページには、エントリ本文の後に共有セクションが一つある。ホームと空のタイトルページには無い。

Scenario: 日付タイトルの diary にはその月のカレンダーリンクを共有欄の上に表示する

- Given: 公開 diary のタイトルが実在する日付 `2026-12-19` である。
- When: 未認証のクライアントがその閲覧用パスまたは正規 URL を開く。
- Then: EntryShare の直前にある日付移動 nav に、`/?month=2026-12` へのリンクが一つ表示される。共有見出しと共有ボタンより前にあり、ホームのカレンダーを開き、diary の内容は変更しない。

Scenario: 日付タイトルでないページには月カレンダーリンクを表示しない

- Given: 公開 diary のタイトルが日付でない、または閲覧中のエントリが diary ではない。
- When: 未認証のクライアントがそのページを開く。
- Then: 日付移動 nav に月カレンダーリンクは表示されない。

Scenario: 前日と翌日に公開 diary がある場合、該当日のリンクを表示する

- Given: 公開 diary のタイトルが `2026-12-19` であり、`2026-12-18` と `2026-12-20` にも公開 diary がある。
- When: 未認証のクライアントが `2026-12-19` のページを開く。
- Then: 「カレンダーを見る」の隣に「前日」が `/2026-12-18`、「翌日」が `/2026-12-20` を開くリンクで表示される。

Scenario: 前日または翌日に公開 diary がない場合、その日のリンクは表示しない

- Given: 日付タイトルの公開 diary の前日または翌日に公開 diary がない。
- When: 未認証のクライアントがその diary のページを開く。
- Then: 対応する「前日」または「翌日」のリンクは表示されない。存在する側の公開 diary があれば、そのリンクは表示される。

### article のページを共有する

閲覧者として、article の公開 HTML に画像を一つ名指ししてほしい。それによって、そのページのプレビューがその画像を出せる。

**受け入れ条件:**

Scenario: 共有画像がある article は、その画像を大きいカードで名指しする

- Given: 公開の article に閲覧用パスがある。保存した画像の一枚が共有画像である。その印は [所有者の書き込み](../owner-writing/requirements.ja.md) が定める。
- When: 未認証のクライアントが、Activity Streams を求めずに、閲覧用パスと正規 URL を要求する。
- Then: 各応答は 200 の HTML である。head の共有タグは、`meta name="twitter:card"` と内容 `summary_large_image` から始まる。文書タイトルを内容にする `meta property="og:title"` と `meta name="twitter:title"`、内容 `article` の `meta property="og:type"`、`https://weblog.yamanoku.net/e/{id}` の `meta property="og:url"`、その画像の `https://weblog.yamanoku.net/note-images/{id}` を内容にする `meta property="og:image"` と `meta name="twitter:image"` も含む。`meta property="og:description"` と `meta name="twitter:description"` は、下の説明の規則に従い、同じ内容である。

Scenario: 共有画像が無い article は、既定の画像を summary カードで名指しする

- Given: 公開の article に閲覧用パスがあり、共有画像は無い。他の保存画像はあってもよい。
- When: 未認証のクライアントが、Activity Streams を求めずに、閲覧用パスと正規 URL を要求する。
- Then: 各応答は 200 の HTML である。`twitter:card` の内容は `summary` である。`og:image` と `twitter:image` は `https://weblog.yamanoku.net/default-og-image.png` である。title、type、url、説明のタグは、共有画像がある article と同じである。

Scenario: 説明は、見える本文の先頭 200 字である

- Given: 公開 article の保存本文は、見える文字が Unicode スカラー値で 200 を超える。別の公開 article の見える文字は、それより短い。三つ目の公開 article には、見える文字が無い。
- When: 未認証のクライアントが、Activity Streams を求めずに、それぞれの閲覧用パスを要求する。
- Then: 長い article の `og:description` と `twitter:description` は、その見える文字の先頭 200 スカラー値であり、省略記号は足さない。短い article は、両方のタグに見える文字の全体を使う。空の article は、両方のタグを出さない。

Scenario: 他の公開ページは共有タグを含まない

- Given: 公開の diary、公開の note、公開の bookmark、公開の page がある。
- When: 未認証のクライアントが、それらの HTML を要求する。
- Then: それらの応答は `twitter:card`、`og:image`、`og:title` を含まない。

Scenario: ホームは、サイトの画像を大きいカードで名付ける

- When: 未認証のクライアントが `GET /` を要求する。別の要求は `GET /?month=2026-10` である。三つ目の要求は `GET /?page=2` である。
- Then: 各応答は 200 の HTML である。head の共有タグは、`meta name="twitter:card"` と内容 `summary_large_image` から始まる。文書タイトルを内容にする `meta property="og:title"` と `meta name="twitter:title"`、内容 `website` の `meta property="og:type"`、`https://weblog.yamanoku.net/og-image-weblog.png` を内容にする `meta property="og:image"` と `meta name="twitter:image"` も含む。示す月が東京の今月であるとき、`og:url` は `https://weblog.yamanoku.net/` である。10 月の要求では `https://weblog.yamanoku.net/?month=2026-10` である。head は `og:description` と `twitter:description` を出さない。`GET /?month=2026-13` は平文の `invalid_month` のままであり、それらのタグを含まない。

Scenario: ホームの共有画像は、同梱した PNG である

- When: クライアントが `https://weblog.yamanoku.net/og-image-weblog.png` を要求する。
- Then: 応答は 200 であり、本文は `public/og-image-weblog.png` として同梱した PNG である。

Scenario: 下書きの article は、所有者にだけ共有タグを出す

- Given: article が draft である。共有画像を持っていてもよい。
- When: 確認できた所有者が、Activity Streams を求めずに正規 URL を要求する。未認証のクライアントが、その URL と閲覧用パスを要求する。
- Then: 所有者の応答は、公開の article と同じタグを含む。共有画像があればその URL を使い、無ければ既定の画像を使う。未認証の応答は、無いエントリと同じであり、それらのタグを含まない。

Scenario: 既定の共有画像は、同梱した PNG である

- When: クライアントが `https://weblog.yamanoku.net/default-og-image.png` を要求する。
- Then: 応答は 200 であり、本文は `public/default-og-image.png` として同梱した PNG である。

### note につながった投稿を読む

未認証の閲覧者として、note の正規 URL で、その note と所有者の返信を古い順にまとめて読みたい。それによって、つながった投稿を一つのページで読める。

**受け入れ条件:**

Scenario: 返信が無い note の場合、正規 URL はその note を出す

- Given: 公開の note は、他の note への返信ではない。そのスレッドに返信する公開 note は無い。公開の article が一つある。
- When: 未認証のクライアントが、Activity Streams を求めずに、その note の正規 URL を要求する。
- Then: 応答は 200 の HTML であり、その note の本文を含む。article の本文は含めない。返信欄は含めない。

Scenario: スレッドのどの note を開いても、同じ投稿が古い順に出る

- Given: 公開の note A は、他の note への返信ではない。公開の note B は A への返信である。公開の note C は B への返信である。公開の article が一つある。
- When: 未認証のクライアントが、Activity Streams を求めずに、A、B、C の正規 URL を要求する。
- Then: 各応答は 200 の HTML である。各応答は A、B、C の本文を含む。順序は作成時刻の古い順で、同じ時刻は不変 ID の昇順である。B は A への返信であると示す。C は B への返信であると示す。A は返信先を示さない。article の本文は無い。B と C は、GET `/` と note のフィードに無い。

Scenario: スレッドの一つの note を削除した場合、残った note は同じスレッドに残る

- Given: 公開の note A は、他の note への返信ではない。公開の note B は A への返信である。公開の note C は B への返信である。B は削除され、配送済みの記録は無い。
- When: 未認証のクライアントが、Activity Streams を求めずに、C の正規 URL を要求する。
- Then: 応答は 200 の HTML である。A と C の本文を含む。B の本文は含めない。C は返信先を示さない。B の正規 URL は 404 である。

Scenario: 最初の note を削除した場合、残った返信は自分の正規 URL に残る

- Given: 公開の note A は、他の note への返信ではない。公開の note B は A への返信である。A は削除され、配送済みの記録は無い。
- When: 未認証のクライアントが、Activity Streams を求めずに、B の正規 URL を要求する。
- Then: 応答は 200 の HTML であり、B の本文を含む。A の本文は含めない。B は返信先を示さない。A の正規 URL は 404 である。

Scenario: note でないエントリの場合、note のスレッドを並べない

- Given: 公開の article がある。公開の note が、別の公開 note へ返信している。
- When: 未認証のクライアントが、Activity Streams を求めずに、その article の正規 URL を要求する。
- Then: 応答は、その article の 200 の HTML である。note の本文は含めない。

Scenario: エントリが draft の場合、無いエントリと同じ応答にする

- Given: エントリは draft である。閲覧用パスを持っていてもよい。
- When: 未認証のクライアントが、正規 URL または閲覧用パスを要求する。
- Then: 応答は、無いエントリと同じである。draft の本文は含めない。draft であるとは出さない。

Scenario: 所有者が draft の正規 URL を開いた場合、その draft を出す

- Given: 所有者として確認できている。エントリは draft である。
- When: 所有者が、Activity Streams を求めずに正規 URL を要求する。確認できていないクライアントが、同じ URL と閲覧用パスを要求する。
- Then: 所有者の応答は 200 の HTML である。本文を含み、そのエントリが draft だと示す。確認できていない応答は、無いエントリと同じであり、draft であるとは出さない。閲覧用パスは draft の本文を含めない。

Scenario: 配送済みのエントリを削除した場合、HTML に削除前の本文を含めない

- Given: エントリは配送されたあと削除されている。410 の定義は所有者の書き込みにある。
- When: 未認証のクライアントが、Activity Streams を求めずに正規 URL を要求する。
- Then: 応答は 410 である。削除前の本文は含めない。

Scenario: 公開ブックマークの場合、HTML はタイトルの横に外部 URL を含める

- Given: 公開の bookmark に外部 URL がある。その URL は、後の規則にある YouTube、Spotify、または Speaker Deck のメディア URL ではない。本文が他の URL に触れていてもよい。公開の article もある。
- When: 未認証のクライアントが、Activity Streams を求めずに、その bookmark の閲覧用パスと正規 URL を要求する。article の閲覧用パスも要求する。
- Then: bookmark の閲覧用パスと正規 URL では、HTML がその URL をタイトルの横に出す。URL が `http://` または `https://` で始まるときは、テキストをその URL とした外部リンクである。それ以外の空でない値は、リンクではないテキストである。タイトルの文字は、保存されたタイトルのままである。保存された本文は変えない。article のページは、bookmark の URL を出さない。

Scenario: 本文のリンクが YouTube または Spotify の URL である場合、ページは埋め込みを出す

- Given: 公開の article、bookmark、または page が、YouTube の動画、ショート、ライブ、プレイリスト、または Spotify のトラック、アルバム、プレイリスト、エピソード、番組、アーティストへの Markdown リンクか、裸の `http` または `https` の URL を含む。同じ URL がコードブロックの中にもある。公開の note の本文にも、その URL がある。
- When: 未認証のクライアントが、それぞれのエントリの HTML を要求する。
- Then: article、bookmark、page は、そのメディアの iframe を出す。YouTube のフレームは `https://www.youtube-nocookie.com` を使う。Spotify のフレームは `https://open.spotify.com` を使う。保存された本文は変えない。コードブロックはテキストのままである。note は保存されたテキストを出し、iframe は出さない。

Scenario: bookmark の URL が YouTube または Spotify の URL である場合、記事の中にその埋め込みを出す

- Given: 公開の bookmark の外部 URL が、それらのメディア URL の一つである。閲覧用パスもある。
- When: 未認証のクライアントが、その bookmark の閲覧用パスと正規 URL を要求する。
- Then: 記事は、見出しのあとにその埋め込みを出す。見出しは iframe を含まない。テキストをその URL としたアンカーは出さない。保存された bookmark の URL は変えない。

Scenario: 本文のリンクが Speaker Deck の URL である場合、ページは埋め込みを出す

- Given: 公開の article、bookmark、または page が、`https://speakerdeck.com/{user}/{slug}` への Markdown リンクか、裸の `http` または `https` の URL を含む。その一つは `?slide=` と正の整数を持つ。同じ URL がコードブロックの中にもある。公開の note の本文にも、その URL がある。Speaker Deck がそのデッキのプレーヤーを名指しする。
- When: 未認証のクライアントが、それぞれのエントリの HTML を要求する。
- Then: article、bookmark、page は、src が `https://speakerdeck.com/player/` に Speaker Deck が名指ししたプレーヤー id を足した iframe を出す。その src には、正の `slide` が付く。保存された本文は変えない。コードブロックはテキストのままである。note は保存されたテキストを出し、iframe は出さない。iframe の title は、リンクの文字が URL そのものでないときはその文字であり、それ以外は `Speaker Deck` である。

Scenario: Speaker Deck がプレーヤーを名指ししない場合、デッキの URL はリンクのままである

- Given: 公開の page が Speaker Deck のデッキ URL を含む。Speaker Deck は、そのプレーヤーを名指ししない。
- When: 未認証のクライアントが、その page の HTML を要求する。
- Then: 応答は 200 である。その URL はアンカーである。その iframe は出さない。保存された本文は変えない。

Scenario: bookmark の URL が Speaker Deck の URL である場合、記事の中にその埋め込みを出す

- Given: 公開の bookmark の外部 URL が Speaker Deck のデッキ URL である。Speaker Deck がそのプレーヤーを名指しする。閲覧用パスもある。
- When: 未認証のクライアントが、その bookmark の閲覧用パスと正規 URL を要求する。
- Then: 記事は、見出しのあとにその埋め込みを出す。見出しは iframe を含まない。テキストをその URL としたアンカーは出さない。保存された bookmark の URL は変えない。

Scenario: 本文の裸の URL が X の投稿であり、エントリの東京の作成日が 2026-11-27 以降である場合、ページは埋め込みを出す

- Given: 公開の article、diary、bookmark、または page の `created_at` は `2026-11-26T15:00:00.000Z` である。これは東京の 2026-11-27 00:00 である。本文は、`https://x.com/{user}/status/{id}`、`https://twitter.com/{user}/status/{id}`、`https://twitter.com/{user}/statuses/{id}`、または `https://x.com/i/web/status/{id}` の一つの投稿への Markdown リンクと、裸の `http` または `https` の URL を含む。`www` と `mobile` のホストも含む。一つのリンクの表示は URL そのものではない。同じ投稿 URL が、コードブロックとインラインコードの中にもある。同じ時刻に作成された公開の note の本文にも、その URL がある。`created_at` が `2026-11-26T14:59:59.999Z` の公開 page もある。これは東京ではまだ 2026-11-26 である。その本文は、同じ投稿 URL を Markdown リンクと裸の URL で含む。これらのタイトルは、どれも `2026-12-01` 以降の暦日ではない。
- When: 未認証のクライアントが、各エントリの HTML を要求する。
- Then: 2026-11-27 に作成された article、diary、bookmark、page は、裸の URL について class が `twitter-embed` の `iframe` を出す。その `src` は `https://platform.twitter.com/embed/Tweet.html?id={id}&dnt=true&lang=ja&theme=light` である。フレームは `srcdoc` も `sandbox` も持たない。ページは `https://platform.x.com/widgets.js` を読まず、class が `twitter-tweet` の `blockquote` も出さない。その iframe は `p` の中に置かない。前後に空の段落は出さない。フレームの中の X のページが投稿を出す。そのページは高さを親へ伝え、親がその高さを付ける。書いた URL と、ユーザー名と、クエリは、フレームの `src` へコピーしない。Markdown リンクはアンカーのままである。iframe の title は `X` である。保存された本文は変えない。コードブロックとインラインコードはテキストのままである。note は保存されたテキストを出し、iframe は出さない。2026-11-26 に作成された page は、Markdown リンクをアンカーのままにし、裸の URL をテキストのままにする。その page は iframe を出さない。

Scenario: X の URL が投稿でない場合、リンクのままである

- Given: 公開の page は、東京の 2026-11-27 に作成された。本文は `https://x.com/yamanoku` への Markdown リンクと、`https://twitter.com/intent/tweet` への Markdown リンクを含む。
- When: 未認証のクライアントが、その page の HTML を要求する。
- Then: どちらの URL もアンカーである。その iframe は出さない。保存された本文は変えない。

Scenario: bookmark の URL が X の投稿である場合、埋め込みはエントリの作成日に従う

- Given: 一つの公開 bookmark の作成時刻は `2026-11-26T15:00:00.000Z` である。外部 URL は `https://twitter.com/yamanoku/status/20` である。もう一つの公開 bookmark の作成時刻は `2026-11-26T14:59:59.999Z` であり、同じ外部 URL を持つ。どちらにも閲覧用パスがある。どちらのタイトルも、`2026-12-01` 以降の暦日ではない。
- When: 未認証のクライアントが、各 bookmark の閲覧用パスと正規 URL を要求する。
- Then: 後から作成された bookmark は、見出しのあとにその埋め込みを出す。見出しは iframe を含まない。テキストをその URL としたアンカーは出さない。先に作成された bookmark は、タイトルの横にその URL のアンカーを出し、iframe は出さない。保存された bookmark の URL は、どちらも変えない。

Scenario: タイトルが 2026-12-01 以降の暦日である場合、以前に作成されたエントリでも X の投稿を埋め込む

- Given: 公開 diary のタイトルは `2026-12-05` である。`created_at` は `2026-11-26T01:11:42.334Z` であり、東京では 2026-11-26 である。本文は裸の `https://x.com/{user}/status/{id}` を含む。タイトルが `2026-12-01` の公開 diary は `created_at` が無く、同じ裸の URL を含む。タイトルが `2026-11-30` の公開 page は同じ `created_at` を持ち、その URL を Markdown リンクと裸の URL で含む。タイトルが `2026-12-32` の公開 page は同じ `created_at` と、同じ裸の URL を持つ。タイトルが `2026-12-05` の公開 note は同じ `created_at` を持ち、その URL を含む。タイトルが `2026-12-05` の公開 bookmark は同じ時刻に作成された。外部 URL は `https://twitter.com/yamanoku/status/20` であり、閲覧用パスがある。タイトルが `2026-11-30` の公開 bookmark は、同じ `created_at`、同じ外部 URL、閲覧用パスを持つ。
- When: 未認証のクライアントが、各エントリの HTML を要求する。
- Then: タイトルが `2026-12-05` と `2026-12-01` の diary は、2026-11-27 に作成されたエントリと同じ `twitter-embed` の iframe を出す。タイトルが `2026-12-05` の bookmark は、見出しのあとにその埋め込みを出す。見出しは iframe を含まない。タイトルが `2026-11-30` の page は、Markdown リンクをアンカーのままにし、裸の URL をテキストのままにする。その page は iframe を出さない。タイトルが `2026-12-32` の page も同じである。そのタイトルは暦日ではない。タイトルが `2026-11-30` の bookmark は、タイトルの横にその URL のアンカーを出し、iframe は出さない。note は保存されたテキストを出し、iframe は出さない。保存された本文と bookmark の URL は変えない。

Scenario: リンクの href が http または https の場合、下線を点線にし、背景を黄色にする

- Given: 公開 HTML に、href が `https://example.com/a` のアンカーと、href がこのホストのパスであるアンカーがある。別のアンカーの href は `HTTPS://example.com/b` であり、画像を含む。
- When: 未認証のクライアントが、その公開 HTML を開く。
- Then: `https://example.com/a` の下線は点線であり、背景は黄色である。パスのアンカーの下線は実線であり、黄色の背景は無い。文字の色は、これまでと同じリンクの色である。`https://example.com/a` は、新しい閲覧コンテキストを開かない。href と表示の文字は変えない。`HTTPS://example.com/b` は下線を持たず、背景は黄色であり、その画像の周りが点線である。動画を含むアンカーも同じである。フィードの HTML 断片と保存された本文は変えない。

### note の画像を読む

未認証の閲覧者として、公開の note に付いた画像を 1 枚見たい。それによって、その note と一緒に画像を見られる。この画像は Gyazo のアーカイブではない。note が画像を持つかは、所有者の書き込みが決める。

**受け入れ条件:**

Scenario: 公開の note に画像がある場合、ページは本文の下にその画像を出す

- Given: 公開の note が一つ、本文と画像を 1 枚持つ。別の公開の note は本文だけを持つ。
- When: 未認証のクライアントが、Activity Streams を求めずに、GET `/` と各 note の正規 URL を開く。
- Then: 画像のある note は、本文と、その下の画像 1 枚を含む。画像はこのホストの `/note-images/{id}` を指す。画像の alt は、その note と一緒に保存した代替テキストである。画像の無い note は、その画像を含まない。保存された本文に、その URL もその文も無い。

Scenario: 画像の URL を要求した場合、ホストはバイト列を返す

- Given: その note は公開であり、バイト列が保存されている。
- When: 未認証のクライアントが `GET /note-images/{id}` を要求する。
- Then: 応答はそのバイト列である。コンテンツ型は `image/jpeg`、`image/png`、`image/gif`、`image/webp` のいずれかである。ホストはバケットを一覧しない。

Scenario: エントリが無い、または公開でない場合、画像の URL はバイト列を返さない

- Given: ID が無い、エントリが無い、公開でない、またはそのエントリに画像が無い。画像を保存した公開の note、article、bookmark、page は、この場合ではない。
- When: 未認証のクライアントがその画像 URL を要求する。
- Then: 応答は 404 であり、画像のバイト列を含まない。

Scenario: 公開の page が画像を保存している場合、画像の URL はバイト列を返す

- Given: 公開の page が画像を 1 枚保存している。
- When: 未認証のクライアントが、その画像の `GET /note-images/{id}` を要求する。
- Then: 応答はそのバイト列である。page の HTML は、その画像を本文の下に並べない。画像は、保存された Markdown が置いた位置にだけ出る。

### 月のカレンダーから日付の日記を開く

未認証の閲覧者として、ホームで一ヶ月の日付を見て、その日の日記を開きたい。それによって、日付の日記へ直接進める。

**受け入れ条件:**

Scenario: クエリが無い場合、東京の今月を出す

- Given: 今日の東京の日付は 2026-11-26 である。公開 diary のタイトルは `2026-11-26` であり、閲覧用パスがある。別の公開 diary のタイトルは `2026-11-01` であり、閲覧用パスがある。公開の article、返信ではない公開の note、公開の bookmark、タイトルが日付でない公開 diary、公開の page がある。タイトルが `2026-11-20` の draft diary がある。タイトルが `2026-11-21` の公開 article がある。タイトルが `2026-11-22` の公開 diary に、閲覧用パスは無い。
- When: 未認証のクライアントが `GET /` を要求する。
- Then: 応答は 200 の HTML である。示す月は 2026 年 11 月であり、その月の 1 日から末日までを出す。今日は 26 日だと示す。`2026-11-26` と `2026-11-01` の日付は、それぞれの diary の閲覧用パスへのリンクである。22 日を含むそれ以外の日付は、リンクではない。article、note、bookmark、日付タイトルでない diary、page、draft の本文とタイトルは出さない。カードのグリッドは出さない。前後の月の日付はリンクにしない。

Scenario: 前後の月へ移動する場合、日記が無い月も出す

- Given: 今日の東京の日付は 2026-11-26 である。2026 年 10 月の日付をタイトルにする公開 diary は無い。
- When: 未認証のクライアントが `GET /?month=2026-10` を要求する。
- Then: 応答は 200 である。示す月は 2026 年 10 月である。その月の各日はリンクではない。HTML は、2026 年 9 月へのリンクを文言 `前の月` で含み、2026 年 11 月へのリンクを文言 `次の月` で含む。11 月のリンク先は `/` である。9 月のリンク先は `/?month=2026-09` である。

Scenario: 今月を month クエリで開いた場合、GET / と同じ月を出す

- Given: 今日の東京の日付は 2026-11-26 である。
- When: 未認証のクライアントが `GET /?month=2026-11` を要求する。
- Then: 応答は 200 である。示す月と、リンクになる日付は、`GET /` と同じである。

Scenario: month が暦の月でない場合、400 を返す

- Given: 公開 diary が一つある。
- When: 未認証のクライアントが `GET /?month=2026-13`、`GET /?month=2026-1`、または `GET /?month=2026-11-26` を要求する。
- Then: 応答は 400 である。本文は `invalid_month` である。カレンダーにはしない。

Scenario: page クエリがある場合、それを無視して月を出す

- Given: 今日の東京の日付は 2026-11-26 である。配送対象が 25 件ある。
- When: 未認証のクライアントが `GET /?page=2`、`GET /?page=0`、または `GET /?page=2a` を要求する。別の要求は `GET /?month=2020-01&page=2` である。
- Then: `page` だけの応答は 200 である。示す月は `GET /` と同じである。13 件目からの一覧は出さない。本文に `invalid_page` は含まれない。`month` と `page` を両方付けた応答は 200 である。示す月は 2020 年 1 月である。

### 日付の日記で、同じ日に書いたものを開く

未認証の閲覧者として、日付の日記の下から、その日に作った記事とブックマークを開きたい。それによって、日記と当日の他の公開エントリを行き来できる。

**受け入れ条件:**

Scenario: タイトルの日付と作成日が東京で一致する公開エントリを、日記の下に出す

- Given: 公開 diary のタイトルは `2026-11-26` であり、閲覧用パスがある。公開 article A の `created_at` は `2026-11-25T15:00:00.000Z` であり、これは東京の 2026-11-26 00:00 である。公開 bookmark C は空でないタイトルと閲覧用パスを持ち、`created_at` は `2026-11-26T03:00:00.000Z` である。公開 note B は他の note への返信ではない。閲覧用パスは無い。`created_at` は `2026-11-26T14:59:59.999Z` であり、東京の 2026-11-26 23:59:59.999 である。公開 article D の `created_at` は `2026-11-26T15:00:00.000Z` であり、これは東京の 2026-11-27 00:00 である。
- When: 未認証のクライアントが、その diary の閲覧用パスと正規 URL を要求する。
- Then: 両方の応答は 200 である。日記の本文のあとに、見出し `当日書いたコンテンツ` がある。その下のリンクは A、C の順である。同じ作成時刻は、不変 ID の昇順で分ける。A と C のリンク先は、それぞれの閲覧用パスである。リンクの文字は、それぞれの空でないタイトルである。B と D は出さない。C のリンク先は、bookmark の外部 URL ではない。

Scenario: タイトルが空の当日分は、正規 URL をリンクの文字にする

- Given: 公開 diary のタイトルは `2026-11-26` である。公開 article のタイトルは空である。その `created_at` の東京の日付は 2026-11-26 である。
- When: 未認証のクライアントが、その diary の閲覧用パスを要求する。
- Then: 当日分のリンクの文字は、その article の正規 URL である。リンク先は、その正規 URL のパスである。

Scenario: その日に作った公開 note は、当日分に出さない

- Given: 公開 diary のタイトルは `2026-11-26` である。公開 note は他の note への返信ではない。その `created_at` の東京の日付は 2026-11-26 である。その日に作った公開 article と bookmark は無い。
- When: 未認証のクライアントが、その diary の閲覧用パスを要求する。
- Then: 応答は 200 であり、日記の本文を含む。見出し `当日書いたコンテンツ` は出さない。その note は出さない。

Scenario: Cosense から取り込んだ article は当日分に出さない

- Given: 公開 diary のタイトルは `2026-11-26` であり、閲覧用パスがある。公開 article A は Cosense のページ ID を保存し、その `created_at` の東京の日付は 2026-11-26 である。公開 article B は Cosense のページ ID を保存せず、その `created_at` の東京の日付は 2026-11-26 である。
- When: 未認証のクライアントが、その diary の閲覧用パスと正規 URL を要求する。
- Then: 両方の応答は 200 である。見出し `当日書いたコンテンツ` は B を出し、A は出さない。

Scenario: 返信、下書き、別の diary、page は当日分に出さない

- Given: 公開 diary のタイトルは `2026-11-26` である。次の各エントリの `created_at` の東京の日付は 2026-11-26 である。他の note への返信である公開 note、draft の article、タイトルが日付でない公開 diary、公開の page。その日に作った公開 article と bookmark は無い。
- When: 未認証のクライアントが、その日付 diary の閲覧用パスを要求する。
- Then: 応答は 200 であり、日記の本文を含む。見出し `当日書いたコンテンツ` は出さない。返信、draft、別の diary、page は出さない。

Scenario: タイトルが日付でない diary は当日分を出さない

- Given: 公開 diary のタイトルは日付ではない。公開 article の `created_at` の東京の日付は、その diary の `created_at` の東京の日付と一致する。
- When: 未認証のクライアントが、その diary の閲覧用パスを要求する。
- Then: 応答は 200 であり、日記の本文を含む。見出し `当日書いたコンテンツ` は出さない。

Scenario: 所有者が日付タイトルの draft diary を開いた場合、公開の当日分を出す

- Given: 所有者として確認できている。diary は draft であり、タイトルは `2026-11-26` である。公開 article の `created_at` の東京の日付は 2026-11-26 である。
- When: 所有者が、Activity Streams を求めずにその正規 URL を要求する。確認できていないクライアントが、同じ URL を要求する。
- Then: 所有者の応答は 200 である。draft の本文を含み、そのエントリが draft だと示し、見出し `当日書いたコンテンツ` とその article へのリンクを含む。確認できていない応答は、無いエントリと同じであり、その一覧を出さない。

### 人間向けフィードを読む

未認証の閲覧者として、配送対象のフィードを読みたい。それによって、新しい記事、ミニブログ、ブックマークを追える。

**受け入れ条件:**

Scenario: 配送対象がある場合、フィードの最初のページは 10 件である

- Given: 配送対象が 10 件より多い。公開の page があり、その page は配送対象ではない。
- When: 未認証のクライアントが `GET /feed.xml` または `GET /feed.json` を要求する。
- Then: どちらも配送対象を 10 件出す。順序は `updatedAt` の新しい順である。同じ時刻は不変 ID の降順である。公開の page は含めない。各項目は本文の全文を含む。項目の ID は正規 URL である。フィードは日付では分けない。

Scenario: 配送対象が 10 件より多い場合、次のページの URL を返す

- Given: 配送対象が 11 件ある。
- When: 未認証のクライアントが、フィードの最初のページを要求する。
- Then: 応答は次のページの URL を含む。そのページは残りの 1 件を含み、さらに次の URL は含めない。

Scenario: 配送対象が無い場合、空の成功応答にする

- Given: 配送対象は無い。
- When: 未認証のクライアントが `GET /feed.xml` または `GET /feed.json` を要求する。
- Then: 応答は 200 である。項目は無い。404 にはしない。

Scenario: 種類を指定した場合、その種類だけの Atom を返す

- Given: 配送対象の article、note、bookmark がある。
- When: 未認証のクライアントが `GET /feed/articles.xml`、`GET /feed/notes.xml`、`GET /feed/bookmarks.xml` のいずれかを要求する。
- Then: 各フィードはその種類だけを含む。件数と順序は `GET /feed.xml` と同じである。

Scenario: HTML フィードからパンくずでトップへ移動できる

- Given: 閲覧者がフィードページにいる。
- When: 閲覧者がパンくずの `トップ` を選ぶ。
- Then: トップページ `/` へ移動する。

Scenario: HTML フィードは更新日時順にカードを最大 10 件表示する

- Given: 公開済みの配送対象が 11 件以上あり、公開 page と返信もある。
- When: 未認証の閲覧者が `GET /feed` を開く。
- Then: 200 の HTML に、配送対象の先頭 10 件だけをカードとして表示する。順序は `updated_at` の降順、同時刻は ID の降順である。公開 page、返信、draft は含めない。各カード全体がエントリへの単一リンクであり、タイトルと本文の 100 文字以内の抜粋を含む。ブックマークの保存先 URL は、別リンクではなくテキストで示す。カードにポインターを重ねると、枠線をアクティブなキーカラーにする。続きがある場合は次ページへのリンクを含む。最初のページには前ページへのリンクを出さない。

Scenario: HTML フィードはカーソルで次の 10 件を表示する

- Given: 配送対象が 11 件以上あり、最初のページに次ページへのリンクがある。
- When: 閲覧者がそのリンクをたどる。
- Then: `before` と `before_id` を使って最初のページの続きから表示し、先のページと重複しない。さらに続きがあるときだけ次ページへのリンクを表示し、現在のページより新しい項目があるときは前ページへのリンクを表示する。そのリンクをたどると直前の 10 件を表示する。最初のページに戻ったときは前ページへのリンクを表示しない。

Scenario: HTML フィードのカーソルが不正な場合は一覧を返さない

- Given: `before` / `before_id` または `after` / `after_id` の組が不完全、両方の組が同時に指定されている、もしくは値が仕様に合わない。
- When: 未認証の閲覧者が `GET /feed` を要求する。
- Then: 400 の `invalid_cursor` を返し、HTML の一覧を表示しない。

Scenario: HTML フィードに対象が無い場合は空の一覧を表示する

- Given: 配送対象が無い。
- When: 未認証の閲覧者が `GET /feed` を要求する。
- Then: 200 の HTML を返す。カード、前ページリンク、次ページリンクを表示しない。

### 関連ページを見る

未認証の閲覧者として、各エントリに、リンクでつながった公開エントリを並べて見たい。それによって、タイトルからそのページへ移れる。

**受け入れ条件:**

Scenario: 公開エントリ同士がリンクしている場合、それぞれのページが相手を関連ページに出す

- Given: 公開ページ Alpha の閲覧用パスは `Alpha` である。本文は `[Beta](/Beta)` のあとに `[Gamma](/Gamma)` を含む。公開ページ Beta の閲覧用パスは `Beta` であり、本文は `[Alpha](/Alpha)` を含む。公開ページ Gamma の閲覧用パスは `Gamma` であり、Alpha へはリンクしない。公開ページ Delta の閲覧用パスは `Delta` であり、本文は `[Alpha](/Alpha)` を含み、`updated_at` は公開ページ Epsilon より新しい。Epsilon の閲覧用パスは `Epsilon` であり、本文は `[Alpha](/Alpha)` を含む。Alpha の本文は Beta へのリンクを繰り返す。
- When: 未認証のクライアントが、Alpha の閲覧用パスと正規 URL、および Beta の閲覧用パスを要求する。
- Then: Alpha の各応答は 200 の HTML である。本文のあとの見出しは `関連ページ` である。その下のリンクは Beta、Gamma、Delta、Epsilon の順である。リンクの文字は、そのエントリの現在タイトルである。href は、そのエントリの閲覧用パスである。Beta は一つである。Alpha は自分を出さない。Beta の応答は Alpha を出す。保存された本文は変えない。この一覧の bookmark は、外部 URL ではなく、閲覧用パスか正規 URL へリンクする。

Scenario: 作成された公開ページでないリンクは出さない

- Given: 公開ページ Host は、公開エントリの無いタイトル、`https` の URL、自分のタイトル、draft へリンクする。Host の本文では、フェンスのコード、インラインコード、パイプの表が、それぞれ別の公開ページへのパスリンクを含む。ほかのページは Host へリンクしない。
- When: 未認証のクライアントが、Host の閲覧用パスを要求する。
- Then: 応答は見出し `関連ページ` を含まない。draft の本文は含めない。エントリは作らない。

Scenario: 改名した公開ページは、現在のタイトルで出る

- Given: 公開ページの現在タイトルは `New` であり、過去タイトル `Old` を記録している。別の公開ページの本文は `[Old](/Old)` を含む。
- When: 未認証のクライアントが、その別のページの閲覧用パスを要求する。
- Then: 関連ページの一覧は、文字が `New` で href がその閲覧用パスであるリンクを一つ含む。

Scenario: ホームとフィードは関連ページを出さない

- Given: 二つの公開エントリが互いへリンクしている。
- When: 未認証のクライアントが `GET /`、`GET /feed.xml`、`GET /feed.json` を要求する。
- Then: それらの応答は見出し `関連ページ` を含まない。

### タイトルを辿る

未認証の閲覧者として、まだエントリの無いタイトルも開きたい。それによって公開ページがリンクのグラフになる。

**受け入れ条件:**

Scenario: 公開エントリが無く公開の内向き辺がある場合、空ページを返す

- Given: そのタイトルの公開エントリは無い。公開エントリから、そのタイトルへの辺がある。同じタイトルの draft があってもよい。
- When: 未認証のクライアントが、そのタイトルのパスを要求する。
- Then: 応答は 200 である。`トップ` から要求されたタイトルへ続き、終端のタイトルを現在のページとして示すパンくずを含む。タイトルと、公開のリンク元の現在のタイトルを含む。draft の本文は含めない。エントリは作らない。

Scenario: 公開エントリも公開の内向き辺も無い場合、空ページを返す

- Given: そのタイトルの公開エントリは無い。公開の内向き辺も無い。
- When: 未認証のクライアントが、そのタイトルのパスを要求する。
- Then: 応答は 200 の HTML である。`トップ` から要求されたタイトルへ続き、終端のタイトルを現在のページとして示すパンくずと、タイトルを示す。リンク元の一覧は無い。draft の本文は含めない。エントリは作らない。

Scenario: 所有者は、無いタイトルからエントリを始められる

- Given: タイトル `ぼくのなつやすみ` の公開エントリは無い。所有者として確認できている。
- When: 所有者が、そのタイトルのパスを開く。確認できていない呼び出し手も、同じパスを開く。
- Then: 所有者の応答は、表示が `作成` のリンクを含む。リンクは、そのタイトルを百分率符号化した GET `/new?title=` を開く。確認できていない応答は、そのリンクを出さない。どちらの応答もエントリを保存しない。

### Gyazo の画像を読む

未認証の閲覧者として、公開 HTML からこのホストの Gyazo 画像を読みたい。それによって、保存された本文を変えずに、既存のアーカイブからバイト列を取得できる。

**受け入れ条件:**

Scenario: 索引に image id と拡張子がある場合、バイト列を返す

- Given: その image id と拡張子のオブジェクトキーが索引に一つある。バケットにはそのオブジェクトが既にある。
- When: 未認証のクライアントが `GET /gyazo/{imageId}.{拡張子}` を要求する。
- Then: 応答はそのオブジェクトのバイト列である。バケットの全件は列挙しない。保存された本文は、元の Gyazo URL のままである。この応答は Workers の要求 1 回に数える。

Scenario: 索引にそのオブジェクトが無い場合、404 にする

- Given: その image id と拡張子のオブジェクトキーは索引に無い。
- When: 未認証のクライアントが、その画像 URL を要求する。
- Then: 応答は 404 である。画像のバイト列は含めない。バケットの全件は列挙しない。

Scenario: 本文中の URL からオブジェクトが一つに決まる場合、HTML はこのホストを指す

- Given: 公開の本文に `i.gyazo.com` または `gyazo.com` の URL がある。索引から、その image id の拡張子を一つ選べる。
- When: 未認証のクライアントが、そのエントリの HTML を要求する。
- Then: HTML は `https://weblog.yamanoku.net/gyazo/{imageId}.{拡張子}` を参照する。保存された本文は、元の URL を含んだままである。

Scenario: 一つのブラケットに Gyazo の URL と別の URL がある場合、画像はその URL へリンクする

- Given: 公開の本文に、Gyazo の URL と、もう一つの `http` または `https` の URL だけを書いたブラケットがある。索引から、その image id の画像または動画の拡張子を一つ選べる。
- When: 未認証のクライアントが、そのエントリの HTML を要求する。
- Then: HTML は、その画像または動画を、もう一つの URL へのリンクの中に出す。画像の alt は、元の Gyazo URL である。保存された本文は、元のブラケットを含んだままである。

Scenario: そのブラケットから画像も動画も一つに決まらない場合、両方の URL をリンクにする

- Given: 公開の本文に、同じブラケットがある。索引から、その image id の画像または動画の拡張子を一つ選べない。
- When: 未認証のクライアントが、そのエントリの HTML を要求する。
- Then: HTML は、そのブラケットを画像にも動画にもしない。両方の URL はリンクである。画像以外の拡張子が一つある Gyazo URL は、このホストへリンクする。それ以外の Gyazo URL は、元の URL のままである。

Scenario: 本文中の URL からオブジェクトが一つに決まらない場合、元の URL を残す

- Given: 公開の本文に、拡張子の無い Gyazo URL がある。その image id のオブジェクトキーは複数ある。
- When: 未認証のクライアントが、そのエントリの HTML を要求する。
- Then: HTML はその元の URL を残す。オブジェクトの一つを選ばない。

### 複製した Scrapbox のファイルを読む

未認証の閲覧者として、複製した `scrapbox.io/files` の URL を Gyazo の URL と同じように見たい。それによって、Cosense の URL が期限切れになっても、ページはそのファイルを出せる。

**受け入れ条件:**

Scenario: 索引から拡張子を一つ選べる場合、公開 HTML はこのホストを指す

- Given: 公開の本文に、インラインコードとフェンスの外で `scrapbox.io/files` の URL がある。索引から、そのファイル id の拡張子を一つ選べる。エントリは note ではない。
- When: 未認証のクライアントが、そのエントリの HTML を要求する。
- Then: 画像の拡張子または `mp4` は、参照先が `https://weblog.yamanoku.net/files/{fileId}.{拡張子}` の画像または動画である。それ以外の選べた拡張子は、その URL へのリンクである。保存された本文は、元の URL を含んだままである。

Scenario: 索引から拡張子を一つ選べない場合、HTML は元の URL を残す

- Given: 公開の本文に `scrapbox.io/files` の URL がある。索引には、拡張子を一つ選べる行が無い。
- When: 未認証のクライアントが、そのエントリの HTML を要求する。
- Then: HTML はその URL 文字列を残す。その URL の画像は出さない。バケットの全件は列挙しない。

Scenario: 索引にファイル id と拡張子がある場合、バイト列を返す

- Given: そのファイル id と拡張子のオブジェクトキーが索引に一つある。バケットにはそのオブジェクトが既にある。
- When: 未認証のクライアントが `GET /files/{fileId}.{拡張子}` を要求する。
- Then: 応答はそのオブジェクトのバイト列である。バケットの全件は列挙しない。保存された HTML または SVG のラベルは、応答のコンテンツ型にしない。

Scenario: 索引にそのオブジェクトが無い場合、404 にする

- Given: そのファイル id と拡張子のオブジェクトキーは索引に無い。
- When: 未認証のクライアントが、そのファイル URL を要求する。
- Then: 応答は 404 である。バイト列は含めない。バケットの全件は列挙しない。

### ページのアイコンを読む

未認証の閲覧者として、公開の article、bookmark、page にある `[タイトル.icon]` を、そのページのアイコン画像として見たい。Gyazo の静止画は、既存の Gyazo アーカイブから来る。それ以外の表示できる画像ファイルは、そのファイルの URL を使う。ホストはそのファイルを複製しない。保存された本文は、そのブラケットのままである。

**受け入れ条件:**

Scenario: 名付けた公開エントリの最初の画像が、アーカイブされた Gyazo の静止画一つである場合、アイコンを出す

- Given: 公開の本文に、インラインコードとフェンスの外で `[Copilot.icon]` がある。現在タイトル `Copilot` の公開エントリは一つである。そのエントリの保存された本文の最初の画像は Gyazo の URL である。Gyazo の索引は、その image id の静止画の拡張子を一つ選べる。静止画は `png`、`jpg`、`jpeg`、`gif`、`webp` である。`mp4` の行は、その選択に入らない。
- When: 未認証のクライアントが、そのエントリの HTML を要求する。
- Then: HTML は、参照先が `https://weblog.yamanoku.net/gyazo/{imageId}.{拡張子}` で、alt が `Copilot` の画像を出す。画像は、そのエントリに閲覧用パスがあるときはそのパスへのリンクの中にあり、無いときは `/e/{id}` へのリンクの中にある。保存された本文は `[Copilot.icon]` を含んだままである。ホストは辺を足さない。ホストは draft の本文を読まない。

Scenario: 名付けた公開エントリの最初の画像が、Gyazo ではない表示できる画像ファイルである場合、アイコンを出す

- Given: 公開の本文に、インラインコードとフェンスの外で `[Photo.icon]` がある。現在タイトル `Photo` の公開エントリは一つである。そのエントリの保存された本文の最初の画像は、Markdown の画像か、`http` または `https` の URL 一つだけのブラケットか、裸の `http` または `https` の URL である。その URL は Gyazo の URL ではない。`http` または `https` の URL であるか、`/` で始まり `//` では始まらないパスである。パスは `png`、`jpg`、`jpeg`、`gif`、`webp`、`svg` のいずれかで終わるか、`/note-images/` に id 一つを足したパスである。`mp4` はそのファイルではない。
- When: 未認証のクライアントが、そのエントリの HTML を要求する。
- Then: HTML は、参照先がその URL で、alt が `Photo` の画像を出す。画像は、そのエントリに閲覧用パスがあるときはそのパスへのリンクの中にあり、無いときは `/e/{id}` へのリンクの中にある。保存された本文は `[Photo.icon]` を含んだままである。ホストは辺を足さない。ホストは draft の本文を読まない。このアイコンのために、ホストは Gyazo の索引を読まない。ホストはそのファイルを複製しない。

Scenario: 公開エントリが無く、同梱のアイコン一覧がアーカイブされた静止画を一つ名指しする場合、アイコンを出す

- Given: 公開の本文に、インラインコードとフェンスの外で `[Copilot.icon]` がある。現在タイトル `Copilot` の公開エントリは無い。Worker に同梱したアイコン一覧が、そのタイトルと、Gyazo の image id と、静止画の拡張子一つと、`gyazo-archives` のオブジェクトキーを名指しする。
- When: 未認証のクライアントが、そのエントリの HTML を要求する。
- Then: HTML は、参照先が `https://weblog.yamanoku.net/gyazo/{imageId}.{拡張子}` で、alt が `Copilot` の画像を出す。画像は、`/` に百分率符号化したタイトルを足したパスへのリンクの中にある。空白は `_` にしてから符号化する。保存された本文は `[Copilot.icon]` を含んだままである。ホストは辺を足さない。ホストは D1 を書かない。

Scenario: アイコンを一つに決められない場合、ソースの文字を残す

- Given: 公開の本文に `[Copilot.icon]` がある。その現在タイトルの公開エントリが二つ以上あるか、一つある公開エントリの最初の画像が Gyazo の URL でも表示できる画像ファイルでも無いか、公開エントリが無く同梱のアイコン一覧にもそのタイトルが無いか、Gyazo の索引から静止画の拡張子を一つ選べない。
- When: 未認証のクライアントが、そのエントリの HTML を要求する。
- Then: HTML は、ソースの文字 `[Copilot.icon]` を出す。そのブラケットの画像は出さない。保存された本文は、そのブラケットのままである。

Scenario: コードの中、または note の場合、ソースの文字を残す

- Given: `[Copilot.icon]` がインラインコードかフェンスの中にある。または、公開エントリが note である。
- When: 未認証のクライアントが、そのエントリの HTML を要求する。
- Then: HTML は、そのブラケットをソースの文字として出す。note は、保存された行を残す。

## KPI

### 数値目標は置かない

親プロダクトは、可用性や配送成功率の割合を目標にしない。この機能の合否は、上の受け入れ条件で判断する。

- **現状値:** 新規のためなし
- **目標値:** 設けない
- **計測方法:** なし
- **計測期間:** なし

## 機能要件

### 公開エントリを見せる

**概要:** 未認証のクライアントは、公開エントリを HTML で読む。ログインは要らない。

**入力:** Activity Streams を求めない `GET /{タイトル}` または `GET /e/{id}`。

**出力:** 公開エントリの HTML、空ページ、移転、404、410 のいずれか。

#### 適用する条件

##### どのエントリを公開として扱うか

公開エントリの公開状態は public である。未認証の応答、ホームのカレンダー、フィード、閲覧用パスには draft の本文を出さない。所有者の GET `/e/{id}` は、その draft の本文を含み、エントリが draft だと示す。未認証のクライアントにとって、draft は無いエントリと同じである。閲覧だけではエントリを作らない。

種類は article、diary、note、bookmark、page である。公開の page と公開の diary は、その URL で読める。配送対象、フィードへ載せる条件、`publishedAt` は [所有者の書き込み](../owner-writing/requirements.ja.md) が定義する。この機能は活動を送らない。

正規 URL は `https://weblog.yamanoku.net/e/{id}` である。タイトルを変えても、この URL は変えない。生きているエントリの Activity Streams は、ActivityPub の機能が決める。この機能は、Activity Streams を求めない要求へ HTML を返す。

削除済み ID の 404 と 410 は、所有者の書き込みに従う。配送済みの削除済み ID は 410 であり、HTML に削除前の本文は含めない。未配送の削除済み ID は 404 である。どちらの応答も、削除前の本文を含めない。

##### 閲覧用パスと移転

閲覧用パスは、所有者の書き込みにあるタイトル規則のあとの `/{タイトル}` である。空白は `_` にしてから百分率符号化する。タイトルが空の note に閲覧用パスは無く、公開 URL は正規 URL だけである。この note は、タイトル参照の解決先にしない。

空白を `_` にしたあとでパスを共有するタイトルには、閲覧用パスを作らない。両方とも正規 URL だけで公開する。比較キーが `gyazo` または `files` のタイトルにも、閲覧用パスを作らない。

公開エントリの旧パスは、現在の閲覧用パスへ 301 で移す。閲覧用パスが無いときは、正規 URL へ移す。未認証のクライアントを draft へは移さない。その要求は、無いタイトルとして扱う。

##### 本文の HTML

保存された本文はプレーンテキストのままである。公開 HTML は、その文字列を置き換えない。

article、bookmark、page の公開 HTML は、保存された本文を Markdown として描く。空行で区切った段落、`#` から `######` の直後に空白がある見出し、`-` または `*` で始まる順序なしリストを HTML にする。リストの行頭の空白二つが一段である。`>` で始まる行は引用である。テキストが `>` で始まる箇条書きの項目も引用であり、同じ段で続くその項目は一つの引用にする。`*` と `**` の強調、`***` の太字かつ斜体、`~~` の打ち消し、バッククォートのインラインコード、フェンスのコード、`[表示](URL)` のリンク、`![文](URL)` の画像も HTML にする。ハイフン `-` だけが三つ以上続く行は、article、diary、bookmark、page で `hr` にする。行頭と行末の空白とタブは、この数に入れない。`hr` は `p` の外に置く。空行は要らない。パイプ表の区切り行、フェンス、インラインコード、note の行は、書いた文字のままである。パイプの表は、見出しと本文を持つ表にする。直前の `Table: 名前` は、その表のキャプションである。リンクと画像の URL は `http`、`https`、またはこのホストのパスだけである。画像の alt は括弧の間の文であり、空でもよい。本文中の生の HTML はエスケープし、実行しない。bookmark は、Markdown が既に含んでいても、保存した画像を保存した順で本文の下にも並べる。article と page はその一覧を足さない。article と page の画像は、Markdown が置いた位置にだけ出る。画像の参照先は、その画像の `/note-images/{id}` である。note では、その id は note の ID である。page のリンクは、保存された Markdown のリンクである。描画時に、Cosense のブラケットをもう一度は辿らない。例外は、Gyazo の URL と、もう一つの `http` または `https` の URL だけを書いたブラケットと、`/プロジェクト` または `/プロジェクト/ページ` のブラケットである。`[表示](URL)` の表示は、`[` と `]` を含んでよい。URL は、開きの `[` と対応する `]` のあとの URL である。その表示の中にある `[文字](URL)` は、その文字として出す。二つ目のアンカーにはしない。生の `](URL)` は出さない。

箇条書きの項目そのものであるフェンスのコードブロックは、その `li` の中の `pre` の中の `code` として描く。情報文字列は出さない。コードの文字はエスケープし、その中のリンクと強調は文字のままである。項目の全文が `code:` と情報文字列であり、同じ段の次の項目より前にネストした項目が続くときも、同じ要素にする。情報文字列は空白を含んでよい。例は `code:css`、`code:js`、`code:html`、`code:template strings.js` である。コロンの直後が空白のときは、この形ではない。インデントのある `code:` を箇条書きの項目のまま保存したページは、コードの各行を、それぞれのネストした項目として持っている。それらの項目が、順にコードの行である。行頭の空白の数は、その項目の段から `code:` の項目の段を引き、さらに 1 を引いた数である。

article、bookmark、page にある YouTube または Spotify のリンクは、埋め込みになる。保存された文字は、リンクのままである。YouTube の形は、`/watch`、`/shorts`、`/live`、`/embed`、`youtu.be` の動画と、プレイリストである。フレームのオリジンは `https://www.youtube-nocookie.com` である。`t` または `start` の再生開始は残す。Spotify の形は、トラック、アルバム、プレイリスト、エピソード、番組、アーティストであり、`intl-` の接頭辞を含んでよい。フレームのオリジンは `https://open.spotify.com` である。共有用のパラメータは、フレームへコピーしない。iframe の title は、リンクの文字が URL そのものでないときはその文字であり、それ以外は `YouTube` または `Spotify` である。インラインコードとコードブロックの中の URL は、テキストのままである。それ以外のリンクはアンカーのままである。note は埋め込まない。

article、bookmark、page にある Speaker Deck のリンクは、Speaker Deck がプレーヤーを名指ししたときに埋め込みになる。公開の形は `https://speakerdeck.com/{user}/{slug}` である。フレームのオリジンは `https://speakerdeck.com` である。src は `https://speakerdeck.com/player/` にプレーヤー id を足したものである。`slide` が正の整数で、桁は四つまでなら残す。それ以外のクエリはコピーしない。既にそのプレーヤーの URL であるものも、同じ埋め込みである。パスが一段のプロフィール URL は、アンカーのままである。Speaker Deck がプレーヤーを名指ししないとき、その URL はアンカーのままで、ページは 200 のままである。iframe の title は、リンクの文字が URL そのものでないときはその文字であり、それ以外は `Speaker Deck` である。インラインコードとコードブロックの中の URL は、テキストのままである。note は埋め込まない。保存された文字は、リンクのままである。1 ページで尋ねるデッキは、別々のもの 20 件までである。それを超えたデッキの URL は、アンカーのままである。

article、diary、bookmark、page にある、X または Twitter の投稿の裸の `http` または `https` の URL は、そのエントリの `created_at` の東京の暦日が `2026-11-27` 以降であるとき、またはタイトルが `YYYY-MM-DD` と書いた `2026-12-01` 以降の暦日であるときに、埋め込みになる。保存された文字は、リンクのままである。後からの編集は `created_at` を動かさない。その東京の日付より前に作成されたエントリも、タイトルがそのような日付なら埋め込む。それ以外の、より前に作成されたエントリは、これまでどおりである。投稿の形は、`x.com` または `twitter.com` の `/{user}/status/{id}`、`/{user}/statuses/{id}`、`/i/web/status/{id}` である。`www` と `mobile` のホストも含む。`{id}` は、桁が 20 までの十進文字列である。ページは、投稿を class が `twitter-embed` の `iframe` で出す。その `src` は X の埋め込みページ `https://platform.twitter.com/embed/Tweet.html?id={id}&dnt=true&lang=ja&theme=light` である。フレームは `srcdoc` も `sandbox` も持たない。ページは `https://platform.x.com/widgets.js` を読まない。そのため、X のスクリプトはページ自身の文書では動かない。フレームの中の X のページが投稿を出し、高さを伝える。親がその高さを付ける。アプリ内の移動は、新しいフレームを入れ、そのフレームが X のページを読み直す。書いた URL と、ユーザー名と、クエリは、フレームの `src` へコピーしない。その投稿への Markdown リンクはアンカーのままであり、iframe にはしない。iframe の title は `X` である。プロフィール URL、intent の URL、それ以外のパスは、Markdown リンクならアンカーのままであり、裸の URL ならテキストのままである。インラインコードとコードブロックの中の URL は、テキストのままである。note は埋め込まない。`created_at` が無い、またはその東京の日付より前のエントリは、タイトルが `2026-12-01` 以降の暦日でない限り、投稿を埋め込まない。`2026-12-32` のように暦日でないタイトルは、数えない。そのエントリでは、Markdown リンクはアンカーのままであり、裸の URL はテキストのままである。

公開 HTML のページでは、href が `http://` または `https://` で始まるアンカーの下線を点線にし、背景を黄色にする。比較は大小文字を無視する。このホストの絶対 URL も、そのスキームなら点線で、背景は黄色である。href がこのホストのパスであるアンカーの下線は実線のままである。背景は付けない。文字の色は変えない。新しい閲覧コンテキストは開かない。href と表示の文字は変えない。アンカーが画像または動画を含むときは、下線を付けず、その画像または動画の周りを点線で囲む。そのアンカーの背景も黄色である。フィードの HTML 断片はクラスを足さない。保存された本文も変えない。

note の公開 HTML は、保存された行を残す。

公開 bookmark の閲覧用パスと正規 URL は、document head に内容 `noindex, follow` の `meta name="robots"` を含む。ほかの種類のエントリにはこの指定を付けない。引用が中心の bookmark を検索インデックスから除外しつつ、クローラーによるリンクの追跡は妨げない。

bookmark の閲覧用パスと正規 URL では、メディアの埋め込みでない外部 URL をタイトルの横に出す。値が上の規則の YouTube または Spotify のメディア URL である `http` または `https`、またはプレーヤーが分かっている Speaker Deck の URL、または bookmark の東京の作成日が `2026-11-27` 以降であるとき、もしくは bookmark のタイトルが `2026-12-01` 以降の暦日であるときの上の規則の X の投稿 URL なら、その埋め込みであり、アンカーではない。記事は、その埋め込みを見出しのあとに含み、見出しは iframe を含まない。それ以外の `http` または `https` は、テキストをその URL とした外部リンクであり、タイトルの横に出す。それ以外の空でない値は、リンクではないテキストである。この URL を、保存された本文へは挿入しない。

所有者として確認できた要求では、公開 article、公開 bookmark、公開 page の閲覧用パスと正規 URL が、見出しの中でタイトルの横にリンクを出す。表示は `edit` である。行き先は、そのエントリの GET `/edit/{id}` である。確認できていない要求は、そのリンクを出さない。公開の note は出さない。保存された本文は変えない。リンク先の編集画面は、所有者の書き込みが定める。

##### article の共有タグ

公開 article の閲覧用パスと正規 URL、および下書き article の所有者向け正規 URL は、文書の head に共有タグを含む。diary、note、bookmark、page、フィード、エントリの無いタイトルは含まない。下書きへの未認証の応答も含まない。

それらの先頭は `meta name="twitter:card"` である。共有画像があるとき、内容は `summary_large_image` である。無いとき、内容は `summary` である。

残りのタグは、画像の URL を除き、両方で同じ値である。`meta property="og:title"` と `meta name="twitter:title"` は文書タイトルである。`meta property="og:type"` は `article` である。`meta property="og:url"` は `https://weblog.yamanoku.net/e/{id}` である。`meta property="og:image"` と `meta name="twitter:image"` は、一つの絶対 URL である。`meta property="og:description"` は、保存した本文の見える文字である。その文字は、article の HTML が見せるものと同じである。Markdown を描画し、タグを外し、画像はその代替テキストになり、空白は一つの空白へ畳む。内容は Unicode スカラー値で 200 までである。短いときは、その全体を使う。説明に省略記号は足さない。`twitter:description` は、それと同じ内容である。結果が空なら、両方の説明タグは出さない。

共有画像があるとき、その URL は、その画像の `https://weblog.yamanoku.net/note-images/{id}` である。無いときは `https://weblog.yamanoku.net/default-og-image.png` であり、これは `public/default-og-image.png` として同梱した PNG である。下書きの画像は、公開の画像 URL からは返さない。

##### ホームの共有タグ

`GET /` の成功した HTML は、文書の head に共有タグを含む。正しい `month` と、無視する `page` も含む。400 の `invalid_month` は含まない。

先頭は `meta name="twitter:card"` であり、内容は `summary_large_image` である。`meta property="og:title"` と `meta name="twitter:title"` は文書タイトルである。`meta property="og:type"` は `website` である。`meta property="og:url"` は、示す月が `Asia/Tokyo` の今月であるとき `https://weblog.yamanoku.net/` である。別の月では `https://weblog.yamanoku.net/?month=YYYY-MM` である。`meta property="og:image"` と `meta name="twitter:image"` は `https://weblog.yamanoku.net/og-image-weblog.png` であり、これは `public/og-image-weblog.png` として同梱した PNG である。head は `og:description` と `twitter:description` を出さない。

保存された `[/プロジェクト]` または `[/プロジェクト/ページ]` は、`https://scrapbox.io/プロジェクト` または `https://scrapbox.io/プロジェクト/` に百分率符号化したページ名を足した URL へのリンクである。表示はページ名であり、ページが無いときはプロジェクト名である。プロジェクト名は、最初のパス要素である。このリンクは、このホストの辺にしない。インラインコードとフェンスの外にある `[タイトル.icon]` は、ページアイコンのストーリーにある、そのページのアイコンである。本文に残った数式と、行頭の `$` と `%` は、ソースのテキストのまま見せる。それらを HTML にする順序は、その描画の Requirements を書くときに所有者が決める。

`i.gyazo.com` と `gyazo.com` の URL は、下の画像の規則に従う。その URL と、もう一つの `http` または `https` の URL だけを書いたブラケットは、画像または動画を、もう一つの URL へのリンクの中に出す。Gyazo の URL から画像も動画も一つに決まらないときは、そのブラケットは両方の URL をリンクにし、画像は出さない。`scrapbox.io/files` の URL は、Scrapbox ファイルの索引から拡張子を一つ選べるとき、同じ画像の規則に従う。画像の拡張子または `mp4` は、このホストの画像または動画である。それ以外の選べた拡張子は、このホストへのリンクである。索引から拡張子を一つ選べないとき、HTML は元の URL 文字列のままであり、リンクにはしない。そのファイル URL だけを含む `[[URL]]` も同じ規則である。この機能では、そのファイルを複製しない。保持しているファイルの複製は [Scrapbox のファイル](../scrapbox-files/requirements.ja.md) が行う。

##### note のスレッド

公開 note の正規 URL は、そのスレッドにある公開 note をすべて並べる。順序は作成時刻の古い順で、同じ時刻は不変 ID の昇順である。最初の note は返信先を示さない。後の note は、返信先がまだスレッドにあれば、その note を示す。返信先が無いときも、後の note はスレッドに残り、返信先は示さない。残っているどの note を開いても、同じ一覧が返る。削除済み ID は所有者の書き込みに従い、削除前の本文を返さない。article、bookmark、page は、これまでどおり一件である。それらのページは note のスレッドを並べない。所有者として確認できていない要求は、返信欄を含めない。返信欄の定義は、所有者の書き込みにある。

##### 空ページ

要求されたタイトルの公開エントリが無く、公開エントリからそのタイトルへの辺があるとき、応答は 200 である。ページはタイトルと、それらの公開リンク元の現在のタイトルを示す。リンク元は、閲覧用パスへリンクする。閲覧用パスが無いときは正規 URL へリンクする。draft の本文は出さない。draft があるとは出さない。

要求されたタイトルの公開エントリが無いとき、公開の内向き辺の有無にかかわらず、応答は 200 の空ページである。ページはタイトルを示す。公開の内向き辺があるときは公開リンク元の現在のタイトルも示し、閲覧用パスまたは正規 URL へリンクする。公開のリンク元が無いときは一覧を出さない。draft の本文は出さず、draft があるとも示さない。

公開エントリが無いタイトルで、要求が所有者として確認できたとき、そのタイトルのパスは表示 `作成` のリンクを含む。行き先は、パスのタイトルを百分率符号化した GET `/new?title=` である。確認できていない要求は、そのリンクを出さない。エントリは保存しない。リンク先の作成フォームは、所有者の書き込みが定める。

##### 関連ページ

公開エントリの閲覧用パスと正規 URL は、一つのページリンクでつながったほかの公開エントリを出す。draft の所有者向け正規 URL も、同じ公開エントリを出し、draft は出さない。見出しは `関連ページ` である。本文のあとに置く。日付の diary では、当日分のあとに置く。該当するエントリが無いときは、見出しを出さない。ホームとフィードには出さない。

ページリンクは、保存された本文の `[表示](/パス)` である。パスは `/` で始まり、`//` では始まらない。タイトルは、表示をエントリのタイトルと同じ正規化をした文字列である。表示の末尾が `#` と 24 桁の 16 進の行 ID であるとき、タイトルはその `#` と行 ID を含まない。`http` または `https` のリンクは、ページリンクではない。フェンスのコード、インラインコード、パイプの表の中のリンクも、ページリンクではない。公開エントリの無いタイトルは出さない。そのエントリ自身は出さない。その現在タイトルを持つ公開エントリが二つあるときは、単一のリンク先は無い。その現在タイトルを持つ公開エントリが無く、最新の `recorded_at` を持つ公開の過去タイトルが一つなら、それがリンク先である。同着のときはリンク先は無い。パスが `/e/` に UUID を一つ足したものであるとき、リンク先はその公開エントリである。そのパスでは、表示をタイトルにしない。draft の ID、無い ID、それ以外の `/e/` パスは出さない。ID の照合は大小文字を区別せず、保存された小文字の ID を使う。

リンクの文字は、相手の現在タイトルである。href は、相手の閲覧用パスである。閲覧用パスが無いときは正規 URL である。bookmark の外部 URL にはしない。本文から出るリンクは、本文で最初に現れた順のままである。まだ出ていない内向きのエントリは、そのあとに、`updated_at` の新しい順、次に id の降順で出す。一つのエントリは一度である。保存された本文は変えない。この読み取りは、エントリを作らない。辺も作らない。

### 月のカレンダーを見せる

**概要:** ホームは、一ヶ月の日付を出す。タイトルがその日の `YYYY-MM-DD` である公開 diary で、閲覧用パスがある日だけが、その閲覧用パスへのリンクである。

**入力:** `GET /`。別の月は `GET /?month=YYYY-MM`。

**出力:** その月の HTML。`month` が暦の月でないときは 400 `invalid_month`。

#### 適用する条件

`GET /` は HTML である。クエリ `month` が無い、または空であるとき、示す月は `Asia/Tokyo` の今日が属する月である。`month` は四桁の年、ハイフン、二桁の月である。月は 01 から 12 である。先頭のゼロは必要である。それ以外の `month` は 400 `invalid_month` である。本文は `text/plain; charset=utf-8` であり、カレンダーにはしない。`page` はあっても無視する。`month` と `page` が両方あるときは、`month` の月を出す。`month` が暦の月でないときは、`page` があっても 400 である。

応答は、その月の 1 日から末日までを出す。年と月が分かる。月の表示は、前月と次月のリンクの中央に置く。今日がその月にあるとき、その日を今日だと示す。前後の月の日付はリンクにしない。

リンクになる日は、次をすべて満たす公開 diary がある日である。公開状態は public である。種類は diary である。タイトルは、その日を `YYYY-MM-DD` と書いた文字列と一致する。閲覧用パスがある。リンク先はその閲覧用パスである。draft、article、note、bookmark、page、タイトルが日付でない diary、閲覧用パスの無い diary は、リンクにしない。ホームは、それらの本文とタイトルを出さない。カードのグリッドにはしない。

前の月と次の月へのリンクを出す。文言は `前の月` と `次の月` である。リンク先の月が、東京の今日の月であるときは、href は `/` である。それ以外の href は `/?month=` に `YYYY-MM` を付けたものである。日記が無い月も 200 であり、その月の日付はリンクではない。カレンダーの下に `フィードに切り替える` リンクを置き、`/feed` を開く。

保存された行は変えない。新しい列は要らない。

### 日付の日記に当日分を足す

**概要:** タイトルが `YYYY-MM-DD` の diary の HTML は、その本文のあとに、同じ東京の日に作った公開の article と bookmark へのリンクを出す。

**入力:** その diary の閲覧用パス、または正規 URL。

**出力:** 日記の HTML。当日分があるときは、見出し `当日書いたコンテンツ` とそのリンク。無いときは、その見出しを出さない。

#### 適用する条件

対象は、タイトルの全文が実在する暦日の `YYYY-MM-DD` である diary である。公開の diary では、閲覧用パスと正規 URL の両方が、この一覧を出す。draft の diary では、所有者の正規 URL だけがこの一覧を出す。確認できていない要求は、その draft を無いエントリとして扱う。タイトルがこの形でない diary は、この一覧を出さない。

一覧に入るのは、公開状態が public の article と bookmark である。作成時刻 `created_at` を `Asia/Tokyo` の日付にした値が、diary のタイトルの日付と一致する。Cosense のページ ID は保存していない。note、draft、返信、別の diary、page、Cosense のページ ID を保存したエントリは入れない。diary 自身は入れない。

順序は `created_at` の古い順である。同じ時刻は不変 ID の昇順である。リンク先は、閲覧用パスがあればそれであり、無ければ正規 URL である。bookmark の外部 URL にはしない。リンクの文字は、空でないタイトルである。タイトルが空のときは、正規 URL である。本文は出さない。該当するエントリが無いときは、見出し `当日書いたコンテンツ` を出さない。所有者の書き込みは、公開の article または bookmark を保存し、その日付をタイトルとする diary が無いときに、この diary を保存する。その diary の本文は、これらのリンクである。note はこの diary を作らず、リンクにも入らない。この機能は一覧を描き、diary は作らない。

この一覧は、フィードには出さない。ホームのカレンダーにも出さない。

### フィードを一覧する

**概要:** 人間向けフィードは配送対象を並べる。フィードは 1 ページ 10 件である。

**入力:** 次の経路。続きのページは、直前の応答が示した次の URL を使う。

- `GET /feed`（HTML）
- `GET /feed.xml`
- `GET /feed.json`
- `GET /feed/articles.xml`
- `GET /feed/notes.xml`
- `GET /feed/bookmarks.xml`

**出力:** フィードは 10 件のページである。最後のページはそれより少なくてよい。続きがあるとき、応答は次のページの URL を含む。

#### 適用する条件

##### フィード

`GET /feed.xml` は Atom である。`GET /feed.json` は JSON Feed である。二つのフィードは同じ配送対象を並べる。必須の形式は Atom である。JSON Feed は、同じ項目の追加の表現である。公開の diary は、はじめから配送対象である。

`GET /feed/articles.xml`、`GET /feed/notes.xml`、`GET /feed/bookmarks.xml` は、その種類だけの Atom である。種類別の JSON Feed は無い。

フィードに載せるのは配送対象だけである。順序は `updatedAt` の新しい順である。`updatedAt` が同じときは、不変 ID の降順で分ける。公開の diary はフィードに含める。種類が page のままのものはフィードに含めない。他の note への返信である note は配送対象ではないので、これらのフィードには出さない。各項目は本文を含み、項目の ID に正規 URL を使う。外部 URL が `http://` または `https://` で始まる bookmark では、エントリへのリンクはその URL である。それ以外のエントリでは、閲覧用パスがあればそれを使う。無ければ正規 URL を使う。

所有者向け API の 50 件は、別の一覧である。フィードの 10 件と件数を共有しない。

##### 10 件のページ

フィードの応答は 10 件を返す。最後のページはそれより少なくてよい。項目が無いときは 200 であり、一覧は空である。続きがあるとき、応答は次のページの URL を含む。最後のページは、その URL を出さない。ページの列は、順序どおりの一覧を分割する。同じ項目を繰り返さず、項目を飛ばさない。

HTML フィードには `前へ` と `次へ` のページネーションを表示し、その直後に `カレンダービューに切り替える` リンクを置いて `/` を開く。リンクは項目が無い場合も表示する。フィードの次ページ URL の形は、Design がそのフィードに記録する形である。

### Gyazo の画像を返す

**概要:** オブジェクトを一つに選べる Gyazo 画像について、公開 HTML はこのホストを参照する。バイト列は既存のアーカイブから読む。

**入力:** バイト列は `GET /gyazo/{imageId}.{拡張子}`。Gyazo URL を含む本文の、エントリ HTML。

**出力:** 画像のバイト列、404、またはこのホストを参照するか元の URL を残す HTML。

#### 適用する条件

##### バイト列

画像の URL は `https://weblog.yamanoku.net/gyazo/{imageId}.{拡張子}` である。ホストは索引からオブジェクトキーを引き、そのオブジェクトのバイト列を返す。索引は image id から、一つか複数のオブジェクトキーを引く。キーは展開ディレクトリ名を含む。要求の処理中に、バケットの全件は列挙しない。Gyazo のバイト列はアップロードしない。保存された本文は、元の URL 文字列のままである。

索引に無い image id と拡張子の要求は 404 であり、バイト列を含めない。この画像パスでない要求は、アーカイブのバイト列を返さず、バケットの全件も列挙しない。

画像の応答は、Workers の 1 日 10 万要求へ 1 回として数える。

##### HTML が使う URL

書いた URL の末尾の拡張子を、その image id の索引が持つとき、HTML はその拡張子でこのホストを参照する。書いた URL に拡張子が無く、索引のキーが一つなら、HTML はそのキーの拡張子を使う。書いた URL に拡張子が無く、索引のキーが複数なら、HTML は元の URL を残し、オブジェクトを選ばない。索引にキーが無いときも、HTML は元の URL を残す。

この書き換えの対象は、`i.gyazo.com` と `gyazo.com` である。

#### 例外ケースでの振る舞い

##### 無料枠を使い切ったとき

読み取りが無料枠の中で実行できないとき、応答は 404、410、301 のいずれにもしない。閲覧者は、無いエントリとも、削除済みのエントリとも区別できる。アプリは有料プランへ移らない。応答は、閲覧者に有料プランの購入を求めない。状態コードは、この範囲で Design が選ぶ。実行できない処理は、00:00 UTC まで待つか、その要求では失敗する。

## データ要件

### 必要なデータ

- **公開エントリ:** 不変 ID、種類、現在のタイトル、本文、公開状態、bookmark の URL、`publishedAt`、更新時刻、正規 URL、閲覧用パス。タイトルが空のエントリと、閲覧用パスの無いエントリは、正規 URL で読める。
- **辺:** リンク元の ID、本文に書かれたタイトル、公開の解決先があるときの解決先 ID。閲覧は、エントリと一緒に保存済みの辺を使う。この機能は、エントリを作らない。辺も作らない。
- **過去タイトルと移転:** 公開の旧パスを、現在の閲覧用パスまたは正規 URL へ移すために使う。未認証のクライアントの移転先に、draft はしない。
- **削除の記録:** 削除済み ID が配送済みかどうか。HTML が本文なしで 404 または 410 を返すために使う。記録の定義は所有者の書き込みにある。
- **Gyazo の索引:** image id、拡張子、展開ディレクトリ名を含むオブジェクトキー。索引の置き場所は、決めたとおり D1 である。一つの image id が複数のキーを持ってよい。
- **2026-11-01 のローカル展開:** 26.3 GiB だった。同じ image id は、一つのディレクトリだけにあった。複数の拡張子を持つ image id は 243 だった。ファイルの無い metadata は 2 件だった。請求上の使用量は、この測定に含めない。

### 関係

フィードの項目は、公開エントリの一つを指す。空ページは、そのタイトルを辺に持つ公開エントリを指す。画像の URL は、オブジェクトキーの一つを指す。

### 個人情報

公開された本文、タイトル、bookmark の URL は、所有者や他の人の名前を含むことがある。それらの公開エントリは、誰でも読める。これらの応答に draft の本文は無い。この機能は、アカウントの情報を集めない。公開画像 URL で返すバイト列は、誰でも取得できる。公開するかどうかは、所有者の公開状態の選択のままである。この機能は、別の同意の手続きを足さない。

## 外部サービス依存

- **Cloudflare Workers Free**
  - **関連するユーザーストーリー:** 公開エントリを読む、人間向けフィードを読む、タイトルを辿る、Gyazo の画像を読む
  - **依存する理由:** 公開ホストは、これらの読み取りを Worker で返す。Gyazo 画像の応答は、要求 1 回に数える。
  - **契約・利用上の判断:** 無料枠は 1 日 10 万要求である。枠のあとは、その要求を失敗させるか、00:00 UTC まで待つ。アプリ自身は有料プランへ移らない。

- **Cloudflare R2 のバケット `gyazo-archives`**
  - **関連するユーザーストーリー:** Gyazo の画像を読む
  - **依存する理由:** 画像のバイト列は、このバケットに既にある。この機能はそれを読み、再びアップロードしない。
  - **契約・利用上の判断:** この既存アーカイブの保存量のうち、月 10 GB を超える分はゼロ円の対象外である。バイト列の複製は作らない。読み取りは Class B である。Class A の無料枠は、月 100 万回である。Class B の無料枠は、月 1000 万回である。保存の無料枠は、月 10 GB である。出典は 2026-10-30 更新の [R2 の料金](https://developers.cloudflare.com/r2/pricing/) である。

- **Cloudflare D1**
  - **関連するユーザーストーリー:** 公開エントリを読む、人間向けフィードを読む、タイトルを辿る、Gyazo の画像を読む
  - **依存する理由:** 公開エントリはエントリの保存先から読む。Gyazo の索引は、同じ D1 にある。
  - **契約・利用上の判断:** 無料枠は、[プロダクトの D1 の枠](../../product.ja.md) である。読み取りを実行できないときは、00:00 UTC まで失敗する。失敗は、無いエントリと区別できる。アプリ自身は有料プランへ移らない。

## セキュリティ上の留意事項

これらの経路は、ログインなしで届く。ホスト全体を、所有者のブラウザログインの背後には置かない。編集画面を所有者に限る規則は、所有者の書き込みにある。

未認証の応答は、draft の本文を含めない。draft があるかどうかも出さない。削除前の本文は返さない。保存された本文はプレーンテキストである。公開 HTML は、その本文を HTML として実行しない。この機能が足すリンクは、上で述べたリンクだけである。

画像の経路は、一つのオブジェクトのバイト列を返す。バケットの全件は列挙しない。

## 未決事項

この機能の Design を止める未決は無い。

article の Markdown は、上の本文の HTML のとおり描く。`[タイトル.icon]` は、ページアイコンのストーリーに従う。数式、行頭の `$` と `%`、残りの Cosense の装飾を HTML にする順序は、その描画の Requirements を書くときに所有者が決める。それまでは、ソースのテキストのまま見せる。順序を変えても、保存された本文と辺の規則は変えない。

Gyazo バケット `gyazo-archives` の請求上の使用量は、まだ測っていない。上の 26.3 GiB は、ローカル展開の大きさである。請求額ではない。所有者が測るまで、請求上の大きさは書かない。この未測は、画像 URL を変えない。月 10 GB を超える保存は、ゼロ円の対象外のままである。
