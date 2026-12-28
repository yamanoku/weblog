// Owner create, update, publish, and delete for weblog.yamanoku.net.
//
// Source: requirements.md in this directory (Create, Update, Change visibility,
// Delete, and the write rules under Functional requirements). The requirements
// prose stays the product source. This file is the executable model.
//
// One owner. Two slots. A slot's number is the immutable id and the canonical
// URL. Titles, bodies, and bookmark URLs are small integers. 0 is empty.
// An unverified request is not a transition. Browser and CLI use the same
// actions. Images, token hashes, screens, and edge-extraction syntax are
// omitted. The edges field commits with the body: a refusal does not run, so
// the previous body and edges stay. ActivityPub records delivery; this model
// only keeps that flag. It does not send an activity.
//
// A deliverable entry is a public article, diary, or bookmark.
// A page is never deliverable. publishedAt is set when the entry becomes deliverable, kept
// while it stays deliverable, and cleared when it stops. An article or
// bookmark create may name a positive posted instant. That instant becomes
// publishedAt when the create is public, and it may be ahead of the clock.
// A later publish uses the clock. chosenAt records that named instant.
// The delivered flag
// stays across draft, kind changes, and delete. A deleted id is not reused.
// No delivered record means the public get is a miss. A delivered delete keeps
// the id with an empty body. A draft body is not publicly readable.
// The verified owner may read that body at the canonical URL. This reader
// is the public reader, so readerSeesBody stays limited to public entries.
//
// Coverage:
//   Create stores one entry and a fixed id. Empty title, missing bookmark URL,
//     and a public empty body store nothing.
//     A bookmark may be public with an empty body.   "Create an entry", "Writes"
//   A public article or bookmark also ensures slot 3,
//     the generated day diary, when slots 1 and 2 hold no diary. A draft,
//     a diary, and a page do not. Slot 3's body stays 1 until editDayDiary. A later write does not
//     replace that body.
//     Another owner-chosen entry's body stays.       "Ensure a dated diary"
//   A later write replaces the fields and keeps the id. A title change keeps
//     the id and records the old title. Another entry's body stays, except the
//     generated diary while its body is still 1.     "Update an entry"
//   Publish sets publishedAt. A later publish keeps it. A page stays
//     undeliverable. Leaving the deliverable set clears publishedAt and keeps
//     the delivered flag.                       "Change visibility"
//   Delete of an undelivered entry leaves a miss. Delete of a delivered entry
//     keeps the id and the delivered flag and clears the body.
//                                                     "Delete an entry"

module ownerWriting {
  type Slot = int
  type Kind = Article | Diary | Bookmark | PageKind
  type Visibility = Draft | Public

  type Entry = {
    present: bool,
    deleted: bool,
    delivered: bool,
    seenDeliverable: bool,
    kind: Kind,
    visibility: Visibility,
    title: int,
    body: int,
    url: int,
    publishedAt: int,
    chosenAt: int,
    cosenseId: int,
    edges: int,
    past: Set[int],
  }

  type Trace = {
    didCreate: bool,
    didUpdate: bool,
    didPublish: bool,
    didRepublish: bool,
    didDraft: bool,
    didDeleteMissing: bool,
    didDeleteGone: bool,
  }

  pure val MAX_N: int = 2
  pure val DAY: Slot = 3
  pure val GENERATED: int = 1

  pure val ABSENT: Entry = {
    present: false,
    deleted: false,
    delivered: false,
    seenDeliverable: false,
    kind: Article,
    visibility: Draft,
    title: 0,
    body: 0,
    url: 0,
    publishedAt: 0,
    chosenAt: 0,
    cosenseId: 0,
    edges: 0,
    past: Set(),
  }

  pure val NO_TRACE: Trace = {
    didCreate: false,
    didUpdate: false,
    didPublish: false,
    didRepublish: false,
    didDraft: false,
    didDeleteMissing: false,
    didDeleteGone: false,
  }

  var entries: Slot -> Entry
  var clock: int
  var trace: Trace

  pure def deliverable(e: Entry): bool =
    e.present and e.visibility == Public
      and (e.kind == Article or e.kind == Diary or e.kind == Bookmark)

  pure def readerSeesBody(e: Entry): bool =
    e.present and e.visibility == Public

  pure def needsTitle(kind: Kind): bool =
    kind == Article or kind == Diary or kind == Bookmark or kind == PageKind

  pure def willDeliver(kind: Kind, vis: Visibility): bool =
    vis == Public
      and (kind == Article or kind == Diary or kind == Bookmark)

  pure def sameEntry(a: Entry, b: Entry): bool =
    a.present == b.present
      and a.deleted == b.deleted
      and a.delivered == b.delivered
      and a.seenDeliverable == b.seenDeliverable
      and a.kind == b.kind
      and a.visibility == b.visibility
      and a.title == b.title
      and a.body == b.body
      and a.url == b.url
      and a.publishedAt == b.publishedAt
      and a.chosenAt == b.chosenAt
      and a.cosenseId == b.cosenseId
      and a.edges == b.edges
      and a.past == b.past

  // Two public entries with the same non-empty title have no view path.
  pure def hasViewPath(es: Slot -> Entry, id: Slot): bool =
    es.get(id).present and es.get(id).visibility == Public and es.get(id).title != 0
      and not(Set(1, 2).exists(other =>
        other != id and es.get(other).present and es.get(other).visibility == Public and es.get(other).title == es.get(id).title))

  pure def written(e: Entry, id: Slot, kind: Kind, title: int, body: int, vis: Visibility, url: int, now: int, posted: int, creating: bool): Entry = {
    present: true,
    deleted: false,
    delivered: e.delivered,
    seenDeliverable: e.seenDeliverable or willDeliver(kind, vis),
    kind: kind,
    visibility: vis,
    title: title,
    body: body,
    url: if (kind == Bookmark) url else 0,
    publishedAt: if (not(willDeliver(kind, vis))) 0
                 else if (deliverable(e)) e.publishedAt
                 else if (creating and posted > 0) posted
                 else now,
    chosenAt: if (creating) posted else e.chosenAt,
    cosenseId: if (e.present) e.cosenseId else if (kind == PageKind) id else 0,
    edges: body,
    past: if (e.present and e.title != title and e.title != 0) e.past.union(Set(e.title)) else e.past,
  }

  pure def inRange(n: int): bool = n >= 0 and n <= MAX_N

  pure def qualifies(e: Entry): bool =
    e.present and e.visibility == Public and e.cosenseId == 0
      and (e.kind == Article or e.kind == Bookmark)

  pure def isDiary(e: Entry): bool = e.present and e.kind == Diary

  pure def at(es: Slot -> Entry, slot: Slot, written: Slot, after: Entry): Entry =
    if (slot == written) after else es.get(slot)

  pure def handDiary(es: Slot -> Entry, written: Slot, after: Entry): bool =
    isDiary(at(es, 1, written, after)) or isDiary(at(es, 2, written, after))

  pure def anyQualifying(es: Slot -> Entry, written: Slot, after: Entry): bool =
    qualifies(at(es, 1, written, after)) or qualifies(at(es, 2, written, after))

  pure def generatedDiary(before: Entry, now: int): Entry = {
    present: true,
    deleted: false,
    delivered: before.delivered,
    seenDeliverable: true,
    kind: Diary,
    visibility: Public,
    title: 1,
    body: GENERATED,
    url: 0,
    publishedAt: if (deliverable(before)) before.publishedAt else now,
    chosenAt: 0,
    cosenseId: 0,
    edges: GENERATED,
    past: before.past,
  }

  pure def fieldsOk(kind: Kind, title: int, body: int, vis: Visibility, url: int): bool =
    inRange(title) and inRange(body) and inRange(url)
      and not(needsTitle(kind) and title == 0)
      and (kind != Bookmark or url != 0)
      and not(vis == Public and body == 0 and kind != Bookmark)

  action init: bool = all {
    entries' = Set(1, 2, 3).mapBy(_ => ABSENT),
    clock' = 1,
    trace' = NO_TRACE,
  }

  action store(id: Slot, kind: Kind, title: int, body: int, vis: Visibility, url: int, creating: bool, posted: int): bool = {
    val before = entries.get(id)
    val after = written(before, id, kind, title, body, vis, url, clock, posted, creating)
    val becomes = not(deliverable(before)) and willDeliver(kind, vis)
    val diaryBefore = entries.get(DAY)
    val keepDiary =
      not(anyQualifying(entries, id, after)) or handDiary(entries, id, after)
        or (diaryBefore.present and (diaryBefore.visibility == Draft or diaryBefore.body != GENERATED))
    val diaryNext = if (keepDiary) diaryBefore else generatedDiary(diaryBefore, clock)
    val diaryBecomes = not(deliverable(diaryBefore)) and deliverable(diaryNext)
    all {
      Set(1, 2).contains(id),
      fieldsOk(kind, title, body, vis, url),
      if (creating) not(before.present) and not(before.deleted) else before.present,
      entries' = entries.set(id, after).set(DAY, diaryNext),
      clock' = clock + (if (becomes) 1 else 0) + (if (diaryBecomes) 1 else 0),
      trace' = {
        didCreate: trace.didCreate or creating,
        didUpdate: trace.didUpdate or not(creating),
        didPublish: trace.didPublish or (becomes and not(before.seenDeliverable)),
        didRepublish: trace.didRepublish or (becomes and before.seenDeliverable),
        didDraft: trace.didDraft or (before.present and before.visibility == Public and vis == Draft),
        didDeleteMissing: trace.didDeleteMissing,
        didDeleteGone: trace.didDeleteGone,
      },
    }
  }

  action createArticle(id: Slot, title: int, body: int, vis: Visibility): bool =
    store(id, Article, title, body, vis, 0, true, 0)

  action createArticleAt(id: Slot, title: int, body: int, vis: Visibility, posted: int): bool =
    all {
      posted > 0,
      store(id, Article, title, body, vis, 0, true, posted),
    }

  action createDiary(id: Slot, title: int, body: int, vis: Visibility): bool =
    store(id, Diary, title, body, vis, 0, true, 0)

  action createBookmark(id: Slot, title: int, body: int, vis: Visibility, url: int): bool =
    store(id, Bookmark, title, body, vis, url, true, 0)

  action createBookmarkAt(id: Slot, title: int, body: int, vis: Visibility, url: int, posted: int): bool =
    all {
      posted > 0,
      store(id, Bookmark, title, body, vis, url, true, posted),
    }

  action createPage(id: Slot, title: int, body: int, vis: Visibility): bool =
    store(id, PageKind, title, body, vis, 0, true, 0)

  action write(id: Slot, kind: Kind, title: int, body: int, vis: Visibility, url: int): bool =
    store(id, kind, title, body, vis, url, false, 0)

  action editDayDiary(body: int): bool = {
    val before = entries.get(DAY)
    all {
      before.present,
      body > 0,
      body <= MAX_N,
      body != GENERATED,
      entries' = entries.set(DAY, { ...before, body: body, edges: body }),
      clock' = clock,
      trace' = trace,
    }
  }

  action markDelivered(id: Slot): bool = {
    val before = entries.get(id)
    all {
      deliverable(before),
      not(before.delivered),
      entries' = entries.set(id, { ...before, delivered: true, seenDeliverable: true }),
      clock' = clock,
      trace' = trace,
    }
  }

  action delete(id: Slot): bool = {
    val before = entries.get(id)
    all {
      before.present,
      entries' = entries.set(id, {
        ...before,
        present: false,
        deleted: true,
        title: 0,
        body: 0,
        url: 0,
        edges: 0,
        publishedAt: 0,
        chosenAt: 0,
        past: Set(),
      }),
      clock' = clock,
      trace' = {
        ...trace,
        didDeleteMissing: trace.didDeleteMissing or not(before.delivered),
        didDeleteGone: trace.didDeleteGone or before.delivered,
      },
    }
  }

  action step: bool = {
    nondet id = Set(1, 2).oneOf()
    nondet m = 0.to(MAX_N).oneOf()
    nondet u = 1.to(MAX_N).oneOf()
    any {
      createArticle(id, u, m, Public),
      createArticle(id, u, m, Draft),
      createDiary(id, u, m, Public),
      createDiary(id, u, m, Draft),
      createBookmark(id, u, 0, Public, u),
      createBookmark(id, u, m, Draft, u),
      createArticleAt(id, u, m, Public, 5),
      createArticleAt(id, u, m, Draft, 5),
      createBookmarkAt(id, u, 0, Public, u, 5),
      createPage(id, u, m, Public),
      write(id, Article, u, m, Public, 0),
      write(id, Article, u, m, Draft, 0),
      write(id, Bookmark, u, m, Public, u),
      write(id, PageKind, u, m, Draft, 0),
      editDayDiary(2),
      markDelivered(id),
      delete(id),
    }
  }

  val createdEntry: bool = Set(1, 2).exists(id => entries.get(id).present)
  val updatedEntry: bool = trace.didUpdate
  val publishedEntry: bool = Set(1, 2).exists(id => deliverable(entries.get(id)))
  val republishedEntry: bool = trace.didRepublish
  val returnedToDraft: bool = trace.didDraft
  val deletedMissing: bool = trace.didDeleteMissing
  val deletedGone: bool = trace.didDeleteGone
  val publicPage: bool =
    Set(1, 2).exists(id => entries.get(id).present and entries.get(id).kind == PageKind and entries.get(id).visibility == Public)

  val publishedAtMatchesDeliverable: bool =
    Set(1, 2, 3).forall(id =>
      (not(deliverable(entries.get(id))) or entries.get(id).publishedAt > 0)
        and (deliverable(entries.get(id)) or entries.get(id).publishedAt == 0))

  val edgesMatchBody: bool =
    Set(1, 2, 3).forall(id => not(entries.get(id).present) or entries.get(id).edges == entries.get(id).body)

  val bookmarkUrlStaysApart: bool =
    Set(1, 2, 3).forall(id =>
      (entries.get(id).kind != Bookmark or not(entries.get(id).present) or entries.get(id).url != 0)
        and (entries.get(id).kind == Bookmark or not(entries.get(id).present) or entries.get(id).url == 0))

  val deletedKeepsNoBody: bool =
    Set(1, 2, 3).forall(id =>
      not(entries.get(id).deleted)
        or (not(entries.get(id).present) and entries.get(id).body == 0 and entries.get(id).title == 0 and entries.get(id).edges == 0))

  val deliveredStaysSeen: bool =
    Set(1, 2, 3).forall(id => not(entries.get(id).delivered) or entries.get(id).seenDeliverable)

  val draftBodyIsNotPublic: bool =
    Set(1, 2, 3).forall(id => entries.get(id).visibility == Public or not(readerSeesBody(entries.get(id))))

  val dayDiaryIsPublic: bool =
    not(entries.get(DAY).present)
      or (entries.get(DAY).kind == Diary and entries.get(DAY).visibility == Public and entries.get(DAY).body != 0)

  val stampsFitTheClock: bool =
    clock >= 1 and Set(1, 2, 3).forall(id =>
      entries.get(id).publishedAt == 0
        or entries.get(id).chosenAt > 0
        or entries.get(id).publishedAt < clock)

  val safety: bool = and {
    publishedAtMatchesDeliverable,
    edgesMatchBody,
    bookmarkUrlStaysApart,
    deletedKeepsNoBody,
    deliveredStaysSeen,
    draftBodyIsNotPublic,
    dayDiaryIsPublic,
    stampsFitTheClock,
  }
}
