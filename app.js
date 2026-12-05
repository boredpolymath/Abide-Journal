const main = document.querySelector("main");
const backupLimitMiB = 25;
const $ = (selector, root = document) => root.querySelector(selector);
const icons = {
  today: '<rect x="4" y="6" width="16" height="15" rx="2"/><path d="M8 3v5m8-5v5M4 11h16m-9 5h2"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v17H6a2 2 0 0 1-2-2z"/><path d="M4 17a2 2 0 0 1 2-2h13M8 7h7M8 10h5"/>',
  pen: '<path d="m13 6 5 5M3 21l2-6L17 3l4 4L9 19z"/>',
  leaf: '<path d="M5 19c2-6 6-9 11-12m-9 7C3 6 11 3 21 3c0 10-4 17-12 14"/>',
  bookmark: '<path d="M6 4h12v16l-6-4-6 4z"/>',
  history: '<path d="M3 5v5h5M3.5 10a9 9 0 1 1 .8 7M12 7v5l3 2"/>',
  lock: '<rect x="6" y="10" width="12" height="11" rx="2"/><path d="M9 10V7a3 3 0 0 1 6 0v3m-3 4v3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevron: '<path d="m7 10 5 5 5-5"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  settings: '<path d="m10 3-.8 2.4-2 .9-2.4-.7L3 8.7l1.7 1.8v3L3 15.3l1.8 3.1 2.4-.7 2 .9.8 2.4h4l.8-2.4 2-.9 2.4.7 1.8-3.1-1.7-1.8v-3L21 8.7l-1.8-3.1-2.4.7-2-.9L14 3z"/><circle cx="12" cy="12" r="3"/>',
};
const icon = name => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + "</svg>";
for (const element of document.querySelectorAll("[data-icon]")) element.insertAdjacentHTML("afterbegin", icon(element.dataset.icon));

const entities = {"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"};
const escapeText = value => String(value ?? "").replace(/[&<>"']/g, char => entities[char]);
const date = value => new Intl.DateTimeFormat(undefined, {dateStyle:"medium"}).format(new Date(value));
const latest = records => [...records].sort((a,b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
function shiftDays(day, amount) {
  const shifted = new Date(day);
  shifted.setDate(shifted.getDate() + amount);
  return shifted;
}
function weekStart(day = new Date()) {
  const monday = shiftDays(day, -((day.getDay() + 6) % 7));
  monday.setHours(0,0,0,0);
  return monday;
}
const weekKey = day => [
  String(day.getFullYear()).padStart(4,"0"), String(day.getMonth() + 1).padStart(2,"0"), String(day.getDate()).padStart(2,"0"),
].join("-");
const reviewRoute = key => "weekly-review/" + key;
const reviewLinkSuffix = review => review ? "/review/" + review.split("/")[1] : "";
const link = (url, label, config = {}) =>
  '<a href="#' + url + '" class="' + (config.className || "button") + '"' +
  (config.accessibleName ? ' aria-label="' + escapeText(config.accessibleName) + '"' : "") + '>' +
  (config.icon ? icon(config.icon) : "") + label + "</a>";
const button = (label, id, className = "button") =>
  '<button type="button" id="' + id + '" class="' + className + '">' + label + "</button>";
const head = (title, intro = "", action = "", eyebrow = "") =>
  '<div class="page-head"><div>' + (eyebrow ? '<p class="eyebrow">' + eyebrow + "</p>" : "") +
  '<h1 id="page-title" tabindex="-1">' + title + "</h1>" + (intro ? "<p>" + intro + "</p>" : "") +
  "</div>" + action + "</div>";
const empty = (symbol, title, detail) => '<div class="panel empty"><span class="symbol">' + icon(symbol) +
  "</span><div><h3>" + title + "</h3><p>" + detail + "</p></div></div>";
const list = rows => '<ul class="panel list">' + rows.map(row => "<li>" + row + "</li>").join("") + "</ul>";
const field = (id, label, content, options = {}) => {
  const safe = escapeText(content);
  const control = options.multiline
    ? '<textarea id="' + id + '" name="' + id + '" rows="' + (options.rows || 3) + '">\n' + safe + "</textarea>"
    : '<input id="' + id + '" name="' + id + '" type="text" value="' + safe + '"' +
      (options.placeholder ? ' placeholder="' + options.placeholder + '"' : "") +
      (options.required ? ' required aria-describedby="editor-error"' : "") + ">";
  return '<div class="field"><label for="' + id + '">' + label + "</label>" + control + "</div>";
};
const select = (id, label, values, current) => '<div class="field"><label for="' + id + '">' + label +
  '</label><select id="' + id + '" name="' + id + '">' + values.map(value => '<option value="' + value +
    '"' + (current === value ? " selected" : "") + ">" + value[0].toUpperCase() + value.slice(1) + "</option>").join("") +
  "</select></div>";
const filterSelect = (id, label, options) => '<div class="field"><label for="' + id + '">' + label +
  '</label><select id="' + id + '">' + options.map(([value, name]) =>
    '<option value="' + escapeText(value) + '">' + escapeText(name) + '</option>').join("") + '</select></div>';
const capitalize = value => value[0].toUpperCase() + value.slice(1);
const tagged = tags => tags.length ? '<p class="small-text topic-tags">' + tags.map(escapeText).join(" · ") + '</p>' : "";
const getPassage = id => state.passages.find(record => record.id === id);
const getCommitment = id => state.commitments.find(record => record.sessionId === id);
const getDraft = id => state.drafts.find(record => record.passageId === id);
const findGuide = id => journal.availableGuides(state).find(guide => guide.id === id);
const draftLink = (id,guide) => "meditate/" + id + (guide ? "/guide/" + guide.id : "");
const startRoute = guide => "start-meditation" + (guide ? "/" + guide.id : "");
const guideContextPath = context => context ? "/" + context.passage.id + (context.guide ? "/" + context.guide.id : "") : "";
const guidesRoute = context => "guides" + guideContextPath(context);
function guideContext(passageId,guideId) {
  const passage = getPassage(passageId);
  return passage ? {passage,guide:findGuide(guideId)} : undefined;
}
const problem = (id = "editor-error") => '<p class="error" id="' + id + '" role="alert"></p>';
let state = journal.fresh();
let route = "";
let dirty = false;
let busy = false;
let pendingDraftWrite = null;
let announced;
let quiet = false;
const updates = typeof BroadcastChannel === "function" ? new BroadcastChannel("scripture-journal") : null;
const systemAppearance = matchMedia("(prefers-color-scheme: dark)");

function syncAppearance() {
  const root = document.documentElement;
  root.dataset.theme = state.preferences.theme;
  $('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue("--bg").trim();
}
systemAppearance.addEventListener("change", syncAppearance);

function notify(message) {
  clearTimeout(announced);
  $("#status").textContent = message;
  announced = setTimeout(() => { $("#status").textContent = ""; }, 4500);
}

function go(destination, replace = false, focus = true) {
  if (replace) history.replaceState(null, "", "#" + destination);
  else if (location.hash.slice(1) !== destination) history.pushState(null, "", "#" + destination);
  route = destination;
  render(focus);
}

async function write(change) {
  state = await journal.access(change);
  updates?.postMessage("changed");
}

function assertCurrent(actual, expected) {
  if (!journal.equal(actual, expected)) throw new Error("This record changed in another tab. Copy your edits, then reopen it and try again.");
}

function confirmAction(title, detail, label) {
  const dialog = $("#confirm");
  $("#confirm-title").textContent = title;
  $("#confirm-detail").textContent = detail;
  $("#confirm-yes").textContent = label;
  dialog.returnValue = "";
  dialog.showModal();
  return new Promise(resolve => {
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "yes"), {once: true});
  });
}

function passageRow(passage, compact = false) {
  const snippet = passage.text.length > 140 ? passage.text.slice(0, 140) + "…" : passage.text;
  return '<div class="row"><div>' + link("passage/" + passage.id, escapeText(passage.reference), {className:"row-title"}) +
    (snippet && !compact ? '<p class="small-text">' + escapeText(snippet) + "</p>" : "") + (compact ? "" : tagged(passage.tags)) +
    "</div>" + (compact ? "" : link(draftLink(passage.id), getDraft(passage.id) ? "Continue meditation" : "Meditate", {className:"button small"})) + "</div>";
}

function sessionRow(session, compact = false) {
  const passage = getPassage(session.passageId);
  const commitment = compact ? null : getCommitment(session.id);
  return '<div class="row"><div>' + link("session/" + session.id, escapeText(passage.reference), {className:"row-title"}) +
    '<p class="small-text">' + date(session.startedAt) + (compact ? "" : " · " + escapeText(session.guide.title)) +
    (commitment ? " · " + capitalize(commitment.status) + " commitment" : "") + "</p></div>" +
    (commitment ? link("follow-up/" + session.id, "Follow up", {className:"text-link"}) : "") + "</div>";
}

function nextActions() {
  const drafts = latest(state.drafts);
  const pending = state.commitments.filter(record => record.status === "pending")
    .sort((a,b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))[0];
  if (!drafts.length && !pending) return "";
  const draft = drafts[0];
  const session = pending && state.sessions.find(record => record.id === pending.sessionId);
  return '<div class="dashboard-grid next-actions">' +
    (draft ? '<section class="panel next-card"><div class="next-copy"><span class="symbol">' + icon("pen") +
      '</span><div><p class="small-text">Unfinished meditation</p><h2>' +
      escapeText(getPassage(draft.passageId).reference) + '</h2><p class="small-text">' +
      escapeText(draft.guide.title) + '</p></div></div><div class="actions">' +
      link(draftLink(draft.passageId), "Continue meditation", {className:"button primary"}) +
      (drafts.length > 1 ? link("drafts", "All drafts", {className:"text-link"}) : "") +
      '</div></section>' : "") +
    (pending ? '<section class="panel next-card"><div class="next-copy"><span class="symbol">' + icon("leaf") +
      '</span><div><p class="small-text">Pending commitment</p><h2>' +
      escapeText(getPassage(session.passageId).reference) + '</h2><p class="prewrap">' +
      escapeText(pending.description) + '</p></div></div><div class="actions">' +
      link("follow-up/" + session.id, "Follow up", {className:"button"}) + '</div></section>' : "") + '</div>';
}

function today() {
  const now = new Intl.DateTimeFormat(undefined, {weekday:"long", month:"long", day:"numeric"}).format(new Date());
  const sessions = latest(state.sessions).slice(0,5);
  const passages = latest(state.passages).slice(0,3);
  const planned = state.weeklyPicks.find(item => item.id === weekKey(weekStart()));
  const carry = planned && getPassage(planned.passageId);
  return '<div class="page-head today-head"><h1 id="page-title" tabindex="-1">Today</h1><div class="today-tools"><p>' + escapeText(now) +
    '</p>' + link("weekly-review","Weekly review",{className:"button small",icon:"today"}) + '</div></div>' + nextActions() +
    '<section class="hero" aria-labelledby="hero-title"><picture><source media="(max-width: 700px)" srcset="assets/mobile-dawn.jpg">' +
    '<img src="assets/dawn.jpg" alt="" width="1200" height="800" fetchpriority="high"></picture>' +
    '<div class="hero-content"><h2 id="hero-title">Make time for<br class="hero-break"> Scripture</h2>' +
    '<p>Read a passage, reflect on what it says, and carry one thought into your day.</p>' +
    '<div class="actions hero-actions">' + link("new", "Begin meditation", {className:"button primary",icon:"plus"}) +
    (passages.length ? link(startRoute(),"Use a saved passage",{className:"text-link"}) : "") + '</div>' +
    '</div></section>' +
    (carry ? '<section class="panel weekly-carry"><div class="next-copy"><span class="symbol">' + icon("bookmark") +
      '</span><div><p class="small-text">This week’s passage</p><h2>' + escapeText(carry.reference) +
      '</h2></div></div>' + link(draftLink(carry.id),getDraft(carry.id) ? "Continue meditation" : "Meditate",{className:"button"}) + '</section>' : '') +
    '<div class="dashboard-grid overview-grid"><section class="panel"><div class="section-head"><h2>Recent reflections</h2>' +
    link("history", "View history", {className:"text-link"}) + "</div>" +
    (sessions.length ? list(sessions.map(record => sessionRow(record,true))) : empty("history", "No reflections yet", "Your saved meditations will appear here.")) +
    '</section><section class="panel"><div class="section-head"><h2>Saved passages</h2>' +
    link("passages", "View passages", {className:"text-link"}) + "</div>" +
    (passages.length ? list(passages.map(record => passageRow(record,true))) : empty("bookmark", "No passages saved", "Keep passages you want to return to.")) +
    "</section></div>";
}

function weeklyReview(requestedWeek) {
  const current = weekStart();
  const currentKey = weekKey(current);
  const start = journal.validWeek(requestedWeek) && requestedWeek <= currentKey ? new Date(requestedWeek + "T00:00:00") : current;
  const key = weekKey(start);
  const next = shiftDays(start,7);
  const nextKey = weekKey(next);
  const fromReview = reviewLinkSuffix(reviewRoute(key));
  const inWeek = timestamp => {
    const moment = Date.parse(timestamp);
    return moment >= start.getTime() && moment < next.getTime();
  };
  const reflections = state.sessions.filter(record => inWeek(record.startedAt))
    .sort((a,b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  const sessionById = new Map(state.sessions.map(record => [record.id,record]));
  const commitments = latest(state.commitments.filter(record => inWeek(record.updatedAt) ||
    inWeek(sessionById.get(record.sessionId).startedAt)));
  const choices = latest(state.passages);
  const selection = state.weeklyPicks.find(item => item.id === nextKey);
  const range = new Intl.DateTimeFormat(undefined,{month:"short",day:"numeric",year:"numeric"});
  const end = shiftDays(start,6);
  const dates = range.formatRange?.(start,end) ?? range.format(start) + " – " + range.format(end);
  const heading = key === currentKey ? "This week" : "Week in review";
  const reflectionsList = list(reflections.map(record => {
    const passage = getPassage(record.passageId);
    const note = record.notes.trim() || Object.values(record.responses).find(value => value.trim()) || "";
    const snippet = note.length > 160 ? note.slice(0,160) + "…" : note;
    return '<div class="row"><div><h3>' + escapeText(passage.reference) + '</h3><p class="small-text">' +
      date(record.startedAt) + ' · ' + escapeText(record.guide.title) + '</p>' +
      (snippet ? '<p class="prewrap">' + escapeText(snippet) + '</p>' : "") + '</div>' +
      link("session/" + record.id + fromReview,"Open reflection",{className:"button small",
        accessibleName:"Open reflection on " + passage.reference + ", " + date(record.startedAt)}) + '</div>';
  }));
  const commitmentsList = list(commitments.map(record => {
    const passage = getPassage(sessionById.get(record.sessionId).passageId);
    return '<div class="row"><div><h3>' + escapeText(passage.reference) + '</h3><p class="small-text">' +
      capitalize(record.status) + '</p><p class="prewrap">' + escapeText(record.description) + '</p>' +
      (record.followUp ? '<p class="small-text prewrap">' + escapeText(record.followUp) + '</p>' : "") + '</div>' +
      link("follow-up/" + record.sessionId + fromReview,"Follow up",{className:"button small",
        accessibleName:"Follow up on " + passage.reference + ", " + record.description}) + '</div>';
  }));
  main.innerHTML = head("Weekly review","Revisit what you read and what you put into practice.") +
    '<div class="panel review-period"><div><p class="eyebrow">' + heading + '</p><h2>' + escapeText(dates) +
    '</h2></div><nav class="actions review-nav" aria-label="Review weeks">' +
    link(reviewRoute(weekKey(shiftDays(start,-7))),"Previous week",{className:"button small"}) +
    (key < currentKey ? link(reviewRoute(nextKey),"Next week",{className:"button small"}) :
      '<button type="button" class="button small" disabled>Next week</button>') + '</nav></div>' +
    '<div class="review-grid"><section><div class="section-head"><h2>Reflections</h2></div>' +
    (reflections.length ? reflectionsList : empty("history","No reflections this week","Saved meditations from this week will appear here.")) +
    '</section><section><div class="section-head"><h2>Commitments</h2></div>' +
    (commitments.length ? commitmentsList : empty("leaf","No commitments this week","New commitments and recent follow-ups appear here.")) +
    '</section></div>' +
    '<section class="panel review-pick"><div><h2>Carry a passage into next week</h2><p class="small-text">Your choice appears on Today the week of ' +
    escapeText(date(next)) + '.</p></div>' +
    (choices.length ? '<form class="pick-form">' + filterSelect("review-passage","Saved passage",[
      ["","No passage selected"], ...choices.map(item => [item.id,item.reference]),
    ]) + '<button type="submit" id="save-weekly-pick" class="button primary">Save selection</button></form>' +
      '<p id="pick-status" class="small-text" role="status"></p>' + problem("pick-error") :
      link("new-passage","Add a passage")) + '</section>';
  if (!choices.length) return;
  let saved = selection;
  const form = $(".pick-form");
  const picker = $("#review-passage");
  const submit = $("#save-weekly-pick");
  const status = $("#pick-status");
  const errorBox = $("#pick-error");
  picker.value = saved?.passageId ?? "";
  picker.addEventListener("change",() => {
    dirty = picker.value !== (saved?.passageId ?? "");
    submit.disabled = !dirty;
    status.textContent = "";
    errorBox.textContent = "";
  });
  submit.disabled = true;
  form.addEventListener("submit",async event => {
    event.preventDefault();
    if (busy || !dirty) return;
    const passageId = picker.value;
    busy = true;
    submit.disabled = picker.disabled = true;
    errorBox.textContent = "";
    try {
      const nextPick = passageId ? {id:nextKey,passageId} : undefined;
      await write(currentState => {
        assertCurrent(currentState.weeklyPicks.find(item => item.id === nextKey),saved);
        if (passageId && !currentState.passages.some(item => item.id === passageId)) throw new Error("This passage was deleted.");
        const weeklyPicks = currentState.weeklyPicks.filter(item => item.id !== nextKey);
        if (nextPick) weeklyPicks.push(nextPick);
        return {...currentState,weeklyPicks};
      });
      saved = nextPick;
      dirty = false;
      status.textContent = passageId ? "Passage saved for next week." : "Weekly selection cleared.";
    } catch (error) {
      errorBox.textContent = "Couldn’t save your selection. " + error.message;
      submit.disabled = false;
    } finally {
      busy = false;
      picker.disabled = false;
      picker.focus();
    }
  });
}

function draftsPage() {
  const drafts = latest(state.drafts);
  return head("Meditation drafts", "Pick up where you left off.") + (drafts.length ?
    list(drafts.map(record => '<div class="row"><div><h3>' + escapeText(getPassage(record.passageId).reference) +
      '</h3><p class="small-text">' + escapeText(record.guide.title) + '</p></div>' +
      link(draftLink(record.passageId),"Continue meditation",{className:"button small"}) + '</div>')) :
    empty("pen", "No unfinished meditations", "Your drafts will appear here when you start writing."));
}

function choosePassage(guide) {
  const title = guide ? 'Use “' + escapeText(guide.title) + '” with a saved passage, or enter a new reference.' :
    "Start with a passage you’ve saved, or enter a new reference.";
  const entries = latest(state.passages);
  main.innerHTML = head("Choose a passage",title,
    link("new" + (guide ? "/" + guide.id : ""),"Enter a reference",{className:"button primary",icon:"plus"})) +
    (entries.length ? list(entries.map(passage => {
      const draft = getDraft(passage.id);
      const canSwitch = draft && guide && guide.id !== draft.guide.id && !Object.values(draft.responses).some(Boolean);
      return '<div class="row"><div><h3>' + escapeText(passage.reference) + '</h3>' +
        (draft ? '<p class="small-text">Draft with ' + escapeText(draft.guide.title) + '</p>' : "") +
        '</div><div class="actions">' +
        link(draftLink(passage.id,draft ? undefined : guide),draft ? "Resume draft" : "Meditate",{className:"button small"}) +
        (canSwitch ? link(draftLink(passage.id,guide),"Switch guide",{className:"button small"}) : "") + '</div></div>';
    })) : empty("bookmark","No saved passages","Enter a reference to begin your meditation."));
}

function collection(type, initialFilter) {
  const passages = type === "passages";
  const topics = new Map();
  if (passages) {
    for (const record of state.passages) {
      for (const tag of record.tags) {
        const key = journal.tagKey(tag);
        if (!topics.has(key)) topics.set(key,tag);
      }
    }
  }
  main.innerHTML = head(passages ? "Saved passages" : "History",
    passages ? "Meditate on a saved passage, or find passages you’ve added to your review list." :
      "Reopen a reflection or follow up on a commitment.",
    passages ? link("new-passage", "Add passage", {className:"button primary",icon:"plus"}) :
      link("weekly-review","Weekly review",{icon:"today"})) +
    '<div class="collection-tools"><div class="search">' + icon("search") + '<input type="search" id="search" aria-label="Search ' +
    (passages ? "saved passages" : "reflections") + '" placeholder="Search ' +
    (passages ? "saved passages" : "reflections") + '"></div><div class="filters">' +
    (passages ? filterSelect("collection-filter","Show", [["all","All passages"],["favorites","Favorites"],["review","Review list"]]) +
      (topics.size ? filterSelect("topic-filter","Topic", [["","All topics"],
        ...[...topics].sort((a,b) => a[1].localeCompare(b[1]))]) : "") :
      filterSelect("collection-filter","Commitment status", [["all","All reflections"],
        ...journal.statuses.map(value => [value,capitalize(value)])])) +
    '</div></div><div id="matches" aria-live="polite"></div>';
  const search = $("#search");
  const filter = $("#collection-filter");
  if (passages && initialFilter === "review") filter.value = "review";
  const topic = $("#topic-filter");
  const entries = latest(passages ? state.passages : state.sessions);
  const display = () => {
    const term = search.value.trim().toLocaleLowerCase();
    const filterValue = filter.value;
    const topicValue = topic?.value || "";
    const shown = entries.filter(record => {
      if (passages) {
        if (filterValue === "favorites" && !record.favorite) return false;
        if (filterValue === "review" && !record.reviewAt) return false;
        if (topicValue && !record.tags.some(tag => journal.tagKey(tag) === topicValue)) return false;
      }
      const commitment = passages ? null : getCommitment(record.id);
      if (!passages && filterValue !== "all" && commitment?.status !== filterValue) return false;
      const searchable = passages ? [record.reference, record.text, ...record.tags] : [
        getPassage(record.passageId)?.reference, record.notes, ...Object.values(record.responses),
        commitment?.description, commitment?.followUp,
      ];
      return searchable.some(value => value?.toLocaleLowerCase().includes(term));
    });
    if (passages && filterValue === "review") shown.sort((a,b) => Date.parse(a.reviewAt) - Date.parse(b.reviewAt));
    $("#matches").innerHTML = shown.length ? list(shown.map(record => passages ? passageRow(record) : sessionRow(record))) :
      term ? empty("search", "No matches", "Try another search.") :
      filterValue === "review" && !topicValue ? empty("bookmark", "Your review list is empty", "Open a passage and add it to your review list.") :
      filterValue === "favorites" && !topicValue ? empty("bookmark", "No favorites yet", "Open a passage to mark it as a favorite.") :
      filterValue !== "all" || topicValue ? empty("search","No matches","Choose a different filter.") :
        empty(passages ? "bookmark" : "history", passages ? "No passages saved" : "No reflections yet",
          passages ? "Add a passage to start building your library." : "Begin a meditation to add your first reflection.");
  };
  search.addEventListener("input", display);
  filter.addEventListener("change", display);
  topic?.addEventListener("change", display);
  display();
}

function missing() {
  main.innerHTML = head("Entry unavailable", "This entry may have been removed.") + link("today", "Back to Today");
}

function passageDetails(passage) {
  if (!passage) return missing();
  const sessions = latest(state.sessions.filter(item => item.passageId === passage.id));
  main.innerHTML = '<div class="editor">' +
    head(escapeText(passage.reference), "", link(draftLink(passage.id),
      getDraft(passage.id) ? "Continue meditation" : "Begin meditation", {className:"button primary"}), "Saved passage") +
    '<section class="panel"><p class="prewrap">' + (passage.text ? escapeText(passage.text) : "No passage text added.") +
    '</p>' + tagged(passage.tags) + '<div class="actions">' +
    button("Favorite", "favorite-passage") + button("Keep in review list","review-passage") +
    (passage.reviewAt ? link("passages/review","View review list",{className:"text-link"}) : "") + '</div><div class="actions">' +
    link("edit-passage/" + passage.id, "Edit passage") + button("Delete passage","delete-passage","button danger") +
    "</div>" + problem("passage-error") + '</section><section class="stack-section"><div class="section-head"><h2>Reflections on this passage</h2></div>' +
    (sessions.length ? list(sessions.map(record => sessionRow(record))) : empty("history", "No reflections yet", "Saved meditations on this passage will appear here.")) +
    "</section></div>";
  const toggles = [
    ["favorite-passage", "favorite", !passage.favorite],
    ["review-passage", "reviewAt", !passage.reviewAt],
  ];
  for (const [id, property, value] of toggles) {
    const control = $("#" + id);
    control.setAttribute("aria-pressed", String(Boolean(passage[property])));
    control.onclick = async () => {
      if (busy) return;
      busy = true;
      $("#passage-error").textContent = "";
      try {
        await write(current => {
          const record = current.passages.find(item => item.id === passage.id);
          assertCurrent(record, passage);
          const now = new Date().toISOString();
          const next = {...record, [property]:property === "reviewAt" ? (value ? now : null) : value, updatedAt:now};
          return {...current, passages:current.passages.map(item => item.id === record.id ? next : item)};
        });
        render();
        $("#" + id).focus();
      } catch (error) {
        $("#passage-error").textContent = error.message;
      } finally { busy = false; }
    };
  }
  $("#delete-passage").onclick = async () => {
    if (busy) return;
    busy = true;
    try {
      if (!await confirmAction("Delete this passage?", "The passage, its reflections, drafts, and commitments will be deleted. It will also disappear from weekly reviews.", "Delete passage")) return;
      await write(current => {
        assertCurrent(current.passages.find(record => record.id === passage.id), passage);
        const removed = new Set(current.sessions.filter(record => record.passageId === passage.id).map(record => record.id));
        return {...current, passages: current.passages.filter(record => record.id !== passage.id),
          sessions: current.sessions.filter(record => record.passageId !== passage.id),
          drafts: current.drafts.filter(record => record.passageId !== passage.id),
          commitments: current.commitments.filter(record => !removed.has(record.sessionId)),
          weeklyPicks: current.weeklyPicks.filter(record => record.passageId !== passage.id)};
      });
      go("passages", true);
      notify("Passage deleted.");
    } catch (error) {
      $("#passage-error").textContent = error.message + " Try again.";
    } finally { busy = false; }
  };
}

function bindEditor(save, copyable, validate = () => true, autosave) {
  const form = $("form", main);
  const errorBox = $("#editor-error");
  const saveButton = $("button[type=submit]", form);
  const copy = $("#copy-draft");
  let nextDraft;
  async function saveDrafts() {
    const status = $("#draft-status");
    while (nextDraft) {
      const values = nextDraft;
      nextDraft = null;
      try {
        await autosave(values);
        if (!nextDraft) {
          dirty = false;
          if (status.textContent !== "Draft saved on this device.") status.textContent = "Draft saved on this device.";
        }
      } catch {
        if (!nextDraft) status.textContent = "Draft couldn’t autosave. Keep this editor open and try Save reflection.";
      }
    }
  }
  form.addEventListener("input", () => {
    dirty = true;
    if (!autosave) return;
    nextDraft = new FormData(form);
    pendingDraftWrite ??= saveDrafts().finally(() => { pendingDraftWrite = null; });
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(form);
    errorBox.textContent = "";
    if (!validate(values, errorBox)) return;
    busy = true;
    saveButton.disabled = true;
    form.inert = true;
    try {
      await pendingDraftWrite;
      const [next, message] = await save(values);
      dirty = false;
      go(next, true);
      notify(message);
    } catch (error) {
      dirty = true;
      copy.hidden = false;
      saveButton.textContent = "Retry save";
      errorBox.textContent = "Couldn’t save on this device. " + error.message + " Copy your draft or retry.";
    } finally {
      busy = false;
      form.inert = false;
      saveButton.disabled = false;
    }
  });
  copy.onclick = async () => {
    const value = copyable(new FormData(form));
    try {
      await navigator.clipboard.writeText(value);
      notify("Draft copied.");
    } catch {
      let fallback = $("#copy-text");
      if (!fallback) {
        copy.insertAdjacentHTML("afterend", '<textarea id="copy-text" aria-label="Draft to copy" readonly></textarea>');
        fallback = $("#copy-text");
      }
      fallback.value = value;
      fallback.focus();
      fallback.select();
      notify("Use your device’s copy command to copy the selected draft.");
    }
  };
}

function editorActions(label, back, backLabel = "Cancel") {
  return '<div class="editor-actions">' + problem() + '<div class="actions"><button class="button primary" type="submit">' + label +
    '</button>' + link(back, backLabel) + '<button class="button" type="button" id="copy-draft" hidden>Copy draft</button></div></div>';
}

function passageEditor(passage, begin, guide) {
  const nextId = passage?.id ?? crypto.randomUUID();
  main.innerHTML = '<div class="editor">' +
    head(passage ? "Edit passage" : begin ? "Begin meditation" : "Add a passage",
      "Enter a Scripture reference and add the passage text if you’d like.",
      begin && state.passages.length ? link(startRoute(guide),"Use a saved passage") : "") +
    '<form novalidate><section class="panel">' +
    (guide ? '<p class="small-text">Guide for this meditation · ' + escapeText(guide.title) + '</p>' : "") +
    field("reference", "Scripture reference", passage?.reference, {required:true,placeholder:"e.g. Joshua 1:8"}) +
    field("passage-text", 'Passage text <span class="small-text">(optional)</span>', passage?.text, {multiline:true,rows:5}) +
    field("topic-tags", 'Topics <span class="small-text">(comma-separated, optional)</span>', passage?.tags.join(", "),
      {placeholder:"e.g. prayer, patience"}) +
    "</section>" + editorActions(begin ? "Continue to reflection" : "Save passage",
      passage ? "passage/" + passage.id : guide ? startRoute(guide) : begin ? "today" : "passages") + "</form></div>";
  bindEditor(async values => {
    const now = new Date().toISOString();
    const record = {id: nextId, reference: values.get("reference").trim(), text: values.get("passage-text"),
      tags:journal.parseTags(values.get("topic-tags")), favorite:passage?.favorite ?? false, reviewAt:passage?.reviewAt ?? null,
      createdAt: passage?.createdAt ?? now, updatedAt: now};
    await write(current => {
      assertCurrent(current.passages.find(item => item.id === nextId), passage);
      return {...current, passages: [...current.passages.filter(item => item.id !== nextId), record]};
    });
    return [begin ? draftLink(nextId,guide) : "passage/" + nextId, "Passage saved on this device."];
  }, values => [values.get("reference"), values.get("passage-text"), values.get("topic-tags")].join("\n\n"), (values, errorBox) => {
    const reference = $("#reference");
    const valid = Boolean(values.get("reference").trim());
    reference.setAttribute("aria-invalid", String(!valid));
    if (!valid) {
      errorBox.textContent = "Enter a Scripture reference to continue.";
      reference.focus();
    }
    return valid;
  });
}

function responsesFrom(values, guide, omitBlank = false) {
  return Object.fromEntries(guide.prompts.map(prompt => [prompt.id,values.get(prompt.id) ?? ""])
    .filter(([,value]) => omitBlank ? value.trim() : value));
}

function meditation(passage, session, review, proposedGuide) {
  if (!passage) return missing();
  let draft = session ? undefined : getDraft(passage.id);
  const reflection = session ?? draft;
  const commitment = getCommitment(session?.id);
  const sessionId = reflection?.id ?? crypto.randomUUID();
  const commitmentId = commitment?.id ?? crypto.randomUUID();
  const startedAt = reflection?.startedAt ?? new Date().toISOString();
  const back = review ?? (session ? "history" : "today");
  const hasSavedResponses = Boolean(reflection && Object.values(reflection.responses).some(Boolean));
  const useProposed = !session && !hasSavedResponses && proposedGuide && proposedGuide.id !== reflection?.guide.id;
  const showPrompts = hasSavedResponses || Boolean(proposedGuide);
  const guides = new Map(journal.availableGuides(state).map(guide => [guide.id,guide]));
  const selectedGuide = useProposed ? proposedGuide : reflection?.guide ?? guides.values().next().value;
  guides.set(selectedGuide.id,selectedGuide);
  const guideFrom = values => guides.get(values.get("active-guide"));
  const promptFields = (guide,responses) => guide.prompts.map(prompt =>
    field(prompt.id,escapeText(prompt.text),responses?.[prompt.id],{multiline:true})).join("");
  main.innerHTML = '<div class="editor meditation-editor">' +
    head(escapeText(passage.reference), "", button(quiet ? "Exit quiet mode" : "Quiet mode", "quiet", "button"),
      session ? "Saved reflection" : draft ? "Meditation draft" : "Meditation") +
    (session ? "" : '<p id="draft-status" class="small-text draft-status" role="status">' +
      (draft ? "Draft saved on this device." : "") + '</p>') +
    '<form class="meditation-form">' +
    (passage.text ? '<section class="panel reading-panel"><h2><span class="section-icon">' + icon("book") +
      '</span>Read</h2><p class="prewrap">' + escapeText(passage.text) + "</p></section>" : "") +
    '<section class="panel reflection-panel"><h2><span class="section-icon">' + icon("pen") + '</span>Reflect</h2>' +
    '<input type="hidden" id="active-guide" name="active-guide" value="' + selectedGuide.id + '">' +
    (session ? "" : '<div class="guide-setup">' + filterSelect("meditation-guide","Choose a guide",[...guides.values()].map(guide => [guide.id,guide.title])) +
      '<p class="small-text guide-lock" id="guide-hint"></p><div class="actions guide-tools">' +
      button("Show guided prompts","show-guide-prompts","text-link text-button") +
      link(guidesRoute({passage,guide:selectedGuide}),"Browse guides",{className:"text-link guide-library-link"}) +
      '</div></div>') +
    field("notes", "Personal notes", reflection?.notes, {multiline:true,rows:4}) +
    '<details class="guided-prompts"' + (showPrompts ? " open" : "") + '><summary><span id="guide-summary">Guided prompts · ' +
    escapeText(selectedGuide.title) + '</span>' + icon("chevron") + '</summary><div class="prompt-fields" id="prompt-fields">' +
    promptFields(selectedGuide,reflection?.responses) +
    '</div></details></section>' +
    '<section class="panel commitment-panel"><h2><span class="section-icon">' + icon("leaf") + '</span>Apply</h2>' +
    field("commitment", 'One action you’d like to take <span class="small-text">(optional)</span>', commitment?.description ?? draft?.commitment, {multiline:true}) +
    (commitment ? select("commitment-status","Commitment status",journal.statuses,commitment.status) +
      (commitment.followUp ? '<div><h3>Follow-up note</h3><p class="prewrap">' + escapeText(commitment.followUp) + '</p></div>' : "") +
      link("follow-up/" + sessionId + reviewLinkSuffix(review),"Follow up on this commitment",{className:"text-link"}) : "") +
    "</section>" + editorActions("Save reflection",back,review ? "Back to review" : session ? "Cancel" : "Finish later") + "</form>" +
    (session ? '<section class="stack-section">' + button("Delete reflection","delete-reflection","button danger") +
      problem("delete-reflection-error") + '</section>' :
      '<section class="stack-section" id="draft-options"' + (draft ? "" : " hidden") + '>' +
      button("Discard draft","discard-draft","button danger") + problem("discard-draft-error") + '</section>') + "</div>";
  const guidePicker = $("#meditation-guide");
  if (guidePicker) {
    const form = $(".meditation-form");
    const activeGuide = $("#active-guide");
    const fields = $("#prompt-fields");
    const details = $(".guided-prompts");
    const hint = $("#guide-hint");
    const preview = $("#show-guide-prompts");
    const browse = $(".guide-library-link");
    const hasResponses = () => [...fields.querySelectorAll("textarea")].some(field => field.value !== "");
    const updatePreview = () => { preview.hidden = details.open; };
    const lock = () => {
      guidePicker.disabled = hasResponses();
      hint.textContent = guidePicker.disabled ? "This draft keeps its guide. Clear the guided answers to switch." :
        "A guide gives you optional questions for this passage.";
    };
    const choose = event => {
      event.stopPropagation();
      if (hasResponses()) {
        guidePicker.value = activeGuide.value;
        return;
      }
      const guide = guides.get(guidePicker.value);
      if (!guide || activeGuide.value === guide.id) return;
      activeGuide.value = guide.id;
      $("#guide-summary").textContent = "Guided prompts · " + guide.title;
      fields.innerHTML = promptFields(guide);
      details.open = true;
      browse.setAttribute("href","#" + guidesRoute({passage,guide}));
      form.dispatchEvent(new Event("input"));
    };
    guidePicker.value = selectedGuide.id;
    guidePicker.setAttribute("aria-describedby","guide-hint");
    guidePicker.addEventListener("input",choose);
    guidePicker.addEventListener("change",choose);
    fields.addEventListener("input",lock);
    details.addEventListener("toggle",updatePreview);
    preview.onclick = () => {
      details.open = true;
      $("summary",details).focus();
    };
    lock();
    updatePreview();
  }
  $("#quiet").setAttribute("aria-pressed", String(quiet));
  $("#quiet").onclick = () => {
    quiet = !quiet;
    document.body.classList.toggle("quiet", quiet);
    $("#quiet").setAttribute("aria-pressed", String(quiet));
    $("#quiet").textContent = quiet ? "Exit quiet mode" : "Quiet mode";
  };
  const remove = $("#delete-reflection");
  if (remove) remove.onclick = async () => {
    if (busy) return;
    busy = true;
    try {
      if (!await confirmAction("Delete this reflection?", "Its notes, responses, and application commitment will be deleted.", "Delete reflection")) return;
      await write(current => {
        assertCurrent(current.sessions.find(item => item.id === sessionId), session);
        assertCurrent(current.commitments.find(item => item.sessionId === sessionId), commitment);
        return {...current, sessions:current.sessions.filter(item => item.id !== sessionId),
          commitments:current.commitments.filter(item => item.sessionId !== sessionId)};
      });
      dirty = false;
      go(back,true);
      notify("Reflection deleted.");
    } catch (error) { $("#delete-reflection-error").textContent = error.message; }
    finally { busy = false; }
  };
  const discard = $("#discard-draft");
  if (discard) discard.onclick = async () => {
    if (busy) return;
    busy = true;
    try {
      await pendingDraftWrite;
      if (!await confirmAction("Discard this draft?", "The unfinished meditation will be deleted from this device.", "Discard draft")) return;
      await write(current => {
        assertCurrent(current.drafts.find(item => item.passageId === passage.id), draft);
        return {...current, drafts:current.drafts.filter(item => item.id !== sessionId)};
      });
      dirty = false;
      go("today",true);
      notify("Draft discarded.");
    } catch (error) { $("#discard-draft-error").textContent = error.message; }
    finally { busy = false; }
  };
  bindEditor(async values => {
    const now = new Date().toISOString();
    const guide = guideFrom(values);
    const responses = responsesFrom(values,guide,true);
    const record = {id: sessionId, passageId: passage.id, guide, responses, notes: values.get("notes"), startedAt, updatedAt: now};
    const description = values.get("commitment").trim();
    await write(current => {
      if (!current.passages.some(item => item.id === passage.id)) throw new Error("This passage was deleted.");
      assertCurrent(current.sessions.find(item => item.id === sessionId), session);
      assertCurrent(current.commitments.find(item => item.sessionId === sessionId), commitment);
      if (!session) assertCurrent(current.drafts.find(item => item.passageId === passage.id), draft);
      const commitments = current.commitments.filter(item => item.sessionId !== sessionId);
      if (description) commitments.push({id: commitmentId, sessionId, description,
        status: values.get("commitment-status") ?? "pending", followUp:commitment?.followUp ?? "",
        createdAt: commitment?.createdAt ?? now, updatedAt: now});
      return {...current, sessions:[...current.sessions.filter(item => item.id !== sessionId), record], commitments,
        drafts:current.drafts.filter(item => item.id !== sessionId)};
    });
    return [review ?? "history", "Reflection saved on this device."];
  }, values => [
    passage.reference, ...guideFrom(values).prompts.map(prompt => values.get(prompt.id) ? prompt.text + "\n" + values.get(prompt.id) : ""),
    values.get("notes"), values.get("commitment"),
  ].filter(Boolean).join("\n\n"), undefined, session ? undefined : async values => {
    const guide = guideFrom(values);
    const record = {id:sessionId, passageId:passage.id, guide, responses:responsesFrom(values,guide),
      notes:values.get("notes"), commitment:values.get("commitment"), startedAt, updatedAt:new Date().toISOString()};
    await write(current => {
      if (!current.passages.some(item => item.id === passage.id)) throw new Error("This passage was deleted.");
      assertCurrent(current.sessions.find(item => item.id === sessionId), undefined);
      assertCurrent(current.drafts.find(item => item.passageId === passage.id), draft);
      return {...current, drafts:[...current.drafts.filter(item => item.passageId !== passage.id),record]};
    });
    draft = record;
    $("#draft-options").hidden = false;
  });
  if (draft && useProposed) $(".meditation-form").dispatchEvent(new Event("input"));
}

function followUp(session, review) {
  const commitment = getCommitment(session?.id);
  if (!commitment) return missing();
  const passage = getPassage(session.passageId);
  const back = review ?? "today";
  main.innerHTML = '<div class="editor">' +
    head(escapeText(passage.reference), "", link("session/" + session.id + reviewLinkSuffix(review),"Open reflection"), "Commitment follow-up") +
    '<form><section class="panel"><h2>Your commitment</h2><p class="prewrap">' + escapeText(commitment.description) + '</p>' +
    select("commitment-status","Commitment status",journal.statuses,commitment.status) +
    field("follow-up-note", 'What happened when you tried it? <span class="small-text">(optional)</span>', commitment.followUp,{multiline:true,rows:4}) +
    '</section>' + editorActions("Save follow-up",back,review ? "Back to review" : "Cancel") + '</form></div>';
  bindEditor(async values => {
    const record = {...commitment, status:values.get("commitment-status"),
      followUp:values.get("follow-up-note"), updatedAt:new Date().toISOString()};
    await write(current => {
      assertCurrent(current.commitments.find(item => item.id === record.id), commitment);
      return {...current, commitments:current.commitments.map(item => item.id === record.id ? record : item)};
    });
    return [back,"Follow-up saved on this device."];
  }, values => values.get("follow-up-note"));
}

function guidesPage(context) {
  const draft = context && getDraft(context.passage.id);
  const keepsGuide = draft && Object.values(draft.responses).some(Boolean);
  const intro = keepsGuide ? "This draft has guided answers and keeps its guide. Choose another guide to start a separate meditation." :
    context ? "Preview the prompts and choose a guide for " + escapeText(context.passage.reference) + "." :
    "Preview a set of prompts, then use it with a saved passage or a new reference.";
  const actions = '<div class="actions">' +
    (context ? link(draftLink(context.passage.id,context.guide),"Back to meditation") : "") +
    link("new-guide" + guideContextPath(context),"New guide",{className:"button primary",icon:"plus"}) + '</div>';
  main.innerHTML = head("Meditation guides",intro,actions) +
    list(journal.availableGuides(state).map(guide =>
      '<div class="row guide-row"><div><h3>' + escapeText(guide.title) + '</h3>' +
      '<details class="guide-preview"><summary aria-label="Preview prompts for ' + escapeText(guide.title) + '">' + icon("chevron") + 'Preview prompts</summary><ol>' +
      guide.prompts.map(prompt => '<li>' + escapeText(prompt.text) + '</li>').join("") +
      '</ol></details></div><div class="actions">' +
      link("edit-guide/" + guide.id + guideContextPath(context),"Edit guide",{className:"text-link",accessibleName:"Edit " + guide.title}) +
      link(context && !keepsGuide ? draftLink(context.passage.id,guide) : startRoute(guide),
        context && !keepsGuide ? "Use in meditation" : "Use guide",{className:"button small",
          accessibleName:"Use " + guide.title + (context && !keepsGuide ? " in meditation" : "")}) + '</div></div>'));
}

function guideEditor(guide,context) {
  const guideId = guide?.id ?? crypto.randomUUID();
  const stored = state.guides.find(item => item.id === guideId);
  const starter = journal.starters.find(item => item.id === guideId);
  const canRemove = guide && (!starter || stored);
  const back = guidesRoute(context);
  const draftPrompt = () => ({id:crypto.randomUUID(),text:""});
  const promptRow = prompt => '<li data-prompt="' + prompt.id + '">' +
    field("prompt-" + prompt.id,"Prompt",prompt.text,{multiline:true}) +
    '<div class="actions guide-prompt-actions">' +
    '<button type="button" class="button small" data-prompt-action="up">Move up</button>' +
    '<button type="button" class="button small" data-prompt-action="down">Move down</button>' +
    '<button type="button" class="button small" data-prompt-action="remove">Remove</button></div></li>';
  main.innerHTML = '<div class="editor">' + head(guide ? "Edit guide" : "New guide") +
    '<form class="guide-form" novalidate><section class="panel">' + field("guide-title","Guide name",guide?.title,{required:true}) +
    '<h2>Prompts</h2><ol id="guide-prompts" class="guide-prompts">' + (guide?.prompts ?? [draftPrompt()]).map(promptRow).join("") +
    '</ol><div>' + button("Add prompt","add-guide-prompt") + '</div></section>' +
    editorActions("Save guide",back) + '</form>' +
    (canRemove ? '<section class="stack-section">' +
      button(starter ? "Restore starter guide" : "Delete guide","remove-guide","button danger") +
      problem("guide-delete-error") + '</section>' : "") + '</div>';
  const prompts = $("#guide-prompts");
  const title = $("#guide-title");
  const readPrompts = values => [...prompts.children].map(row => ({
    id:row.dataset.prompt,text:values.get("prompt-" + row.dataset.prompt).trim(),
  }));
  function refreshRows() {
    const rows = [...prompts.children];
    rows.forEach((row,index) => {
      $("label",row).textContent = "Prompt " + (index + 1);
      $('[data-prompt-action="up"]',row).disabled = index === 0;
      $('[data-prompt-action="down"]',row).disabled = index === rows.length - 1;
      $('[data-prompt-action="remove"]',row).disabled = rows.length === 1;
      for (const control of row.querySelectorAll("[data-prompt-action]")) {
        control.setAttribute("aria-label",control.textContent + " prompt " + (index + 1));
      }
    });
  }
  refreshRows();
  $("#add-guide-prompt").onclick = () => {
    prompts.insertAdjacentHTML("beforeend",promptRow(draftPrompt()));
    refreshRows();
    dirty = true;
    $("textarea",prompts.lastElementChild).focus();
  };
  prompts.onclick = event => {
    const control = event.target.closest("[data-prompt-action]");
    if (!control || control.disabled) return;
    const row = control.closest("[data-prompt]");
    let focus = control;
    switch (control.dataset.promptAction) {
      case "up": row.previousElementSibling.before(row); break;
      case "down": row.before(row.nextElementSibling); break;
      case "remove": {
        const adjacent = row.nextElementSibling ?? row.previousElementSibling;
        row.remove();
        focus = $("textarea",adjacent);
        break;
      }
    }
    refreshRows();
    dirty = true;
    (focus.disabled ? $("textarea",row) : focus).focus();
  };
  const remove = $("#remove-guide");
  if (remove) remove.onclick = async () => {
    if (busy) return;
    busy = true;
    try {
      if (!await confirmAction(starter ? "Restore the starter guide?" : "Delete this guide?",
        starter ? "This replaces your edits with the original prompts." : "This removes the guide from your library. Saved drafts and reflections keep their prompts.",
        starter ? "Restore guide" : "Delete guide")) return;
      await write(current => {
        assertCurrent(current.guides.find(item => item.id === guideId),stored);
        return {...current,guides:current.guides.filter(item => item.id !== guideId)};
      });
      dirty = false;
      go(back,true);
      notify(starter ? "Starter guide restored." : "Guide deleted.");
    } catch (error) { $("#guide-delete-error").textContent = error.message; }
    finally { busy = false; }
  };
  bindEditor(async values => {
    const next = {id:guideId,title:values.get("guide-title").trim(),prompts:readPrompts(values)};
    await write(current => {
      assertCurrent(current.guides.find(item => item.id === guideId),stored);
      return {...current,guides:[...current.guides.filter(item => item.id !== guideId),next]};
    });
    return [back,"Guide saved on this device."];
  }, values => [values.get("guide-title"), ...readPrompts(values).map(prompt => prompt.text)].join("\n\n"),
  (values,errorBox) => {
    if (!values.get("guide-title").trim()) {
      errorBox.textContent = "Enter a name for the guide.";
      title.focus();
      return false;
    }
    const blank = readPrompts(values).find(prompt => !prompt.text);
    if (blank) {
      errorBox.textContent = "Write a prompt or remove the empty one.";
      $("#prompt-" + blank.id).focus();
      return false;
    }
    return true;
  });
}

function settingsPage() {
  main.innerHTML = '<div class="settings-page">' + head("Settings") + '<div class="settings-grid">' +
    '<section class="panel"><h2>Appearance</h2>' + select("theme","Theme",journal.themes,state.preferences.theme) +
    '<label class="inline-check"><input id="quiet-default" type="checkbox"' + (state.preferences.quietMode ? " checked" : "") +
    '> Start meditations in quiet mode</label>' + problem("appearance-error") + '</section>' +
    '<section class="panel"><h2>Meditation guides</h2><p class="prewrap">Preview, use, or edit the prompt sets you can choose when you meditate.</p>' +
    link("guides","Manage guides") + '</section>' +
    '<section class="panel"><h2>Back up your journal</h2><p class="prewrap">Export your journal, weekly selections, guides, and settings as a JSON file. Keep backups somewhere private.</p>' +
    '<div class="actions">' + button("Export data","export") + button("Import data","import") +
    '<input type="file" id="backup-file" accept=".json,application/json" hidden></div>' + problem("backup-error") + '</section>' +
    '<section class="panel"><h2>Device storage</h2><p class="prewrap">Your journal stays in this browser. Anyone with access to your browser profile may be able to read it. Clearing site data or browser storage eviction can remove entries.</p>' +
    '<p class="small-text" id="storage"></p><div class="actions">' +
    (navigator.storage?.persist ? button("Request persistent storage","persistence") : "") +
    button("Delete all data","delete-data","button danger") + '</div>' + problem("storage-error") + '</section></div></div>';

  const savePreferences = async () => {
    if (busy) return;
    const appearance = $("#theme");
    const quietDefault = $("#quiet-default");
    const theme = appearance.value;
    const quietMode = quietDefault.checked;
    const errorBox = $("#appearance-error");
    errorBox.textContent = "";
    busy = true;
    appearance.disabled = quietDefault.disabled = true;
    try {
      await write(current => ({...current, preferences:{...current.preferences,theme,quietMode}}));
      syncAppearance();
      notify("Preferences saved.");
    } catch {
      appearance.value = state.preferences.theme;
      quietDefault.checked = state.preferences.quietMode;
      errorBox.textContent = "Couldn’t save preferences. Choose your preference again to retry.";
    } finally {
      busy = false;
      appearance.disabled = quietDefault.disabled = false;
    }
  };
  $("#theme").onchange = $("#quiet-default").onchange = savePreferences;
  $("#export").onclick = async () => {
    if (busy) return;
    busy = true;
    const errorBox = $("#backup-error");
    errorBox.textContent = "";
    try {
      const data = await journal.access();
      const backup = {schemaVersion:journal.schemaVersion, exportedAt:new Date().toISOString(), data};
      const blob = new Blob([JSON.stringify(backup,null,2)], {type:"application/json"});
      const url = URL.createObjectURL(blob);
      const download = document.createElement("a");
      download.href = url;
      download.download = "abide-journal-" + backup.exportedAt.slice(0,10) + ".json";
      document.body.append(download);
      download.click();
      download.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify("Backup prepared.");
    } catch {
      errorBox.textContent = "Couldn’t read your journal for export. Try again.";
    } finally { busy = false; }
  };
  const fileInput = $("#backup-file");
  $("#import").onclick = () => { if (!busy) fileInput.click(); };
  fileInput.onchange = async () => {
    const file = fileInput.files[0];
    fileInput.value = "";
    if (!file || busy) return;
    busy = true;
    const errorBox = $("#backup-error");
    errorBox.textContent = "";
    try {
      if (file.size > backupLimitMiB * 1024 * 1024) {
        throw new Error(`Choose a JSON backup of ${backupLimitMiB} MiB or less.`);
      }
      const incoming = journal.parseBackup(await file.text());
      journal.merge(await journal.access(), incoming);
      const message = "This backup contains " + incoming.passages.length + " passage(s), " + incoming.sessions.length +
        " reflection(s), and " + incoming.drafts.length + " draft(s). Matching records are skipped and settings from the backup are restored.";
      if (!await confirmAction("Import this backup?",message,"Import backup")) return;
      await write(current => journal.merge(current,incoming));
      render();
      $("#import").focus();
      notify("Backup imported on this device.");
    } catch (error) {
      errorBox.textContent = "Couldn’t import this backup. " + error.message;
    } finally { busy = false; }
  };
  $("#delete-data").onclick = async () => {
    if (busy) return;
    busy = true;
    const errorBox = $("#storage-error");
    errorBox.textContent = "";
    try {
      const message = "All passages, drafts, reflections, commitments, weekly selections, guide edits, and preferences in this browser will be permanently deleted.";
      if (!await confirmAction("Delete all journal data?",message,"Delete all data")) return;
      await write(journal.fresh);
      go("today",true);
      notify("Journal data deleted.");
    } catch {
      errorBox.textContent = "Couldn’t delete journal data. Try again.";
    } finally { busy = false; }
  };
  if (navigator.storage?.estimate) {
    const target = $("#storage");
    navigator.storage.estimate().then(({usage,quota}) => {
      const size = bytes => new Intl.NumberFormat(undefined,{style:"unit",unit:"megabyte",maximumFractionDigits:2}).format(bytes / 1_000_000);
      if (usage != null && quota != null) target.textContent = "Estimated browser storage usage: " + size(usage) + " of " + size(quota) + ".";
    }).catch(() => { target.textContent = "Storage estimates are unavailable."; });
  }
  const persistence = $("#persistence");
  if (persistence) persistence.onclick = async () => {
    try {
      const granted = await navigator.storage.persist();
      notify(granted ? "Persistent browser storage is enabled." : "The browser declined the request.");
    } catch { notify("Persistent storage is unavailable."); }
  };
}

function render(focus = false) {
  const [page,id,origin,week] = route.split("/");
  const review = (page === "session" || page === "follow-up") && origin === "review" &&
    journal.validWeek(week) ? reviewRoute(week) : undefined;
  const session = state.sessions.find(item => item.id === id);
  const passage = state.passages.find(item => item.id === (page === "session" ? session?.passageId : id));
  const selection = review ? "today" : {
    "new":"today", "new-passage":"passages", "edit-passage":"passages", passage:"passages",
    meditate:"passages", session:"history", "follow-up":"history", drafts:"today", "weekly-review":"today",
    guides:"settings", "new-guide":"settings", "edit-guide":"settings", "start-meditation":"today",
  }[page] ?? page;
  for (const tab of document.querySelectorAll("[data-nav]")) {
    if (tab.dataset.nav === selection) tab.setAttribute("aria-current","page");
    else tab.removeAttribute("aria-current");
  }
  quiet = (page === "session" || page === "meditate") && Boolean(passage) && state.preferences.quietMode;
  document.body.classList.toggle("quiet",quiet);
  syncAppearance();
  switch (page) {
    case "today": main.innerHTML = today(); break;
    case "weekly-review": weeklyReview(id); break;
    case "passages": case "history": collection(page,id); break;
    case "start-meditation": choosePassage(findGuide(id)); break;
    case "drafts": main.innerHTML = draftsPage(); break;
    case "new": case "new-passage": passageEditor(undefined,page === "new",page === "new" ? findGuide(id) : undefined); break;
    case "edit-passage": if (passage) passageEditor(passage,false); else missing(); break;
    case "passage": passageDetails(passage); break;
    case "meditate": case "session": meditation(passage,session,review,origin === "guide" ? findGuide(week) : undefined); break;
    case "follow-up": followUp(session,review); break;
    case "guides": guidesPage(guideContext(id,origin)); break;
    case "new-guide": guideEditor(undefined,guideContext(id,origin)); break;
    case "edit-guide": {
      const guide = findGuide(id);
      if (guide) guideEditor(guide,guideContext(origin,week));
      else missing();
      break;
    }
    case "settings": settingsPage(); break;
    default: missing();
  }
  document.body.classList.toggle("editing", Boolean($(".editor-actions", main)));
  if (focus) {
    window.scrollTo(0,0);
    main.scrollTo(0,0);
    $("#page-title")?.focus({preventScroll:true});
  }
}

async function canLeave() {
  if (busy) return false;
  await pendingDraftWrite;
  return !busy && (!dirty || window.confirm("Discard the unsaved changes in this editor?"));
}
async function onLocationChange() {
  if (!route) return;
  const destination = location.hash.slice(1) || "today";
  if (destination === route || destination === "main") return;
  if (await canLeave()) {
    if ((location.hash.slice(1) || "today") !== destination || route === destination) return;
    dirty = false;
    go(destination);
  } else {
    history.pushState(null,"","#" + route);
  }
}
document.addEventListener("click",async event => {
  const anchor = event.target.closest('a[href^="#"]');
  if (!route || !anchor || anchor.classList.contains("skip") || event.button ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const target = anchor.getAttribute("href").slice(1);
  const source = route;
  if (target === source || !await canLeave() || route !== source) return;
  dirty = false;
  go(target);
});
$(".skip").addEventListener("click", event => {
  event.preventDefault();
  main.focus();
  main.scrollIntoView();
});
window.addEventListener("popstate",onLocationChange);
window.addEventListener("hashchange",onLocationChange);
window.addEventListener("beforeunload",event => {
  if (!dirty && !busy) return;
  event.preventDefault();
  event.returnValue = "";
});

if (updates) updates.onmessage = async () => {
  try {
    const latestState = await journal.access();
    if (busy || dirty || $(".editor-actions",main)) return;
    state = latestState;
    // Keep active fields in place while a user searches or adjusts settings.
    if (!main.contains(document.activeElement)) render();
  } catch { /* The current view remains readable. */ }
};

function connectivity() { $("#offline").hidden = navigator.onLine; }
window.addEventListener("offline",connectivity);
window.addEventListener("online",connectivity);
connectivity();

function serviceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const workers = navigator.serviceWorker;
  let controller = workers.controller;
  let needsReload = false;
  let requestedActivation = false;
  const reload = async () => {
    if (!await canLeave()) return;
    dirty = false;
    location.reload();
  };
  workers.register("./sw.js").then(registration => {
    const showUpdate = () => {
      $("#update").hidden = !(needsReload || (workers.controller && registration.waiting));
    };
    workers.addEventListener("controllerchange",() => {
      needsReload ||= Boolean(controller && controller !== workers.controller);
      controller = workers.controller;
      showUpdate();
      if (requestedActivation && needsReload) {
        requestedActivation = false;
        void reload();
      }
    });
    showUpdate();
    registration.addEventListener("updatefound",() => {
      registration.installing?.addEventListener("statechange",showUpdate);
    });
    $("#refresh").onclick = async () => {
      if (needsReload) {
        await reload();
      } else if (!busy && registration.waiting) {
        requestedActivation = true;
        registration.waiting.postMessage("activate");
      }
    };
  }).catch(() => { notify("Offline startup is unavailable in this browser."); });
}

async function start() {
  try {
    state = await journal.access();
    go(location.hash.slice(1) || "today", true, false);
  } catch {
    main.innerHTML = head("The journal couldn’t open", "Browser storage is unavailable. Check your browser’s site settings and try again.") +
      button("Try again","retry","button primary");
    $("#retry").onclick = start;
  }
}
serviceWorker();
start();
