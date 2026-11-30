const journal = (() => {
  const name = "scripture-meditation-companion";
  const schemaVersion = 4;
  const recordTypes = ["passages", "sessions", "commitments", "drafts", "weeklyPicks", "guides"];
  const firstSchema = {drafts:2, weeklyPicks:3, guides:4};
  const fresh = () => ({
    passages: [], sessions: [], commitments: [], drafts: [], weeklyPicks: [], guides: [],
    preferences: {theme: "light", quietMode: false, onboardingCompleted: false},
  });
  const originalPrompts = {
    meaning: "What does this passage communicate?",
    notice: "What stands out to me?",
    reveals: "What does this reveal about God, humanity, or faithful living?",
    action: "How might this teaching influence my actions?",
    remember: "What would I like to remember or pray about?",
  };
  const starter = (id,title,prompts) => ({
    id,title,prompts:Object.entries(prompts).map(([id,text]) => ({id,text})),
  });
  const studyGuide = starter("5229ad5c-c471-44f7-bb3f-04b2f63f1dac","Deeper study",originalPrompts);
  const starters = [
    studyGuide,
    starter("678bd9ef-817c-4380-a92f-3a910902e02e","Morning reflection",{
      morningNotice:"What phrase do I want to keep in mind today?",
      morningAction:"Where could I put this into practice today?",
    }),
    starter("b7ad0c5b-d68f-4977-93fe-6f30e3498d34","Prayerful reflection",{
      prayerGod:"What does this passage show me about God?",
      prayerResponse:"What would I like to say to God in response?",
      prayerCarry:"Who or what would I like to hold in prayer today?",
    }),
  ];
  const starterPromptIds = new Set(starters.flatMap(guide => guide.prompts.map(prompt => prompt.id)));
  function availableGuides(state) {
    const guides = new Map(starters.map(guide => [guide.id,guide]));
    for (const guide of state.guides) guides.set(guide.id,guide);
    return [...guides.values()];
  }
  const statuses = ["pending", "completed", "dismissed"];
  const themes = ["light", "dark", "system"];
  const text = value => typeof value === "string";
  const object = value => value && typeof value === "object" && !Array.isArray(value);
  const id = value => text(value) && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  const stamp = value => text(value) && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));
  const fields = (value, expected) => object(value) && Object.keys(value).length === expected.length
    && expected.every(key => Object.hasOwn(value, key));
  const tagKey = tag => tag.toLowerCase();
  function validWeek(value) {
    if (!text(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const day = new Date(value + "T00:00:00Z");
    return day.getUTCDay() === 1 && day.toISOString().slice(0,10) === value;
  }
  function parseTags(value) {
    const tags = new Map();
    for (const raw of value.split(",")) {
      const tag = raw.trim();
      if (tag && !tags.has(tagKey(tag))) tags.set(tagKey(tag), tag);
    }
    return [...tags.values()];
  }

  function migrate(state) {
    return {
      ...state,
      passages: state.passages.map(record => ({tags:[], favorite:false, reviewAt:null, ...record})),
      commitments: state.commitments.map(record => ({followUp:"", ...record})),
      sessions: state.sessions.map(record => ({guide:studyGuide,...record})),
      drafts: (state.drafts ?? []).map(record => ({guide:studyGuide,...record})),
      weeklyPicks: state.weeklyPicks ?? [],
      guides: state.guides ?? [],
    };
  }
  const database = () => new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("journal");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Close other tabs using this journal, then try again."));
  });

  async function access(change) {
    const db = await database();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction("journal", change ? "readwrite" : "readonly");
        const store = tx.objectStore("journal");
        const request = store.get("state");
        let result;
        let failure;
        request.onsuccess = () => {
          try {
            result = request.result ? migrate(request.result) : fresh();
            if (change) {
              result = change(result);
              store.put(result, "state");
            }
          } catch (error) {
            failure = error;
            tx.abort();
          }
        };
        tx.oncomplete = () => resolve(result);
        tx.onabort = () => reject(failure ?? tx.error ?? new Error("Browser storage rejected the update."));
      });
    } finally {
      db.close();
    }
  }

  const passageFields = ["id", "reference", "text", "createdAt", "updatedAt"];
  const commitmentFields = ["id", "sessionId", "description", "status", "createdAt", "updatedAt"];
  const validPassage = record => id(record.id) && text(record.reference) && record.reference.trim() && text(record.text)
    && stamp(record.createdAt) && stamp(record.updatedAt);
  const validCommitment = record => id(record.id) && id(record.sessionId) && text(record.description) && record.description.trim()
    && statuses.includes(record.status) && stamp(record.createdAt) && stamp(record.updatedAt);
  const sessionFields = ["id", "passageId", "responses", "notes", "startedAt", "updatedAt"];
  const draftFields = [...sessionFields,"commitment"];
  const validGuide = guide => fields(guide, ["id","title","prompts"]) && id(guide.id)
    && text(guide.title) && guide.title.trim() && Array.isArray(guide.prompts) && guide.prompts.length > 0
    && guide.prompts.every(prompt => fields(prompt,["id","text"]) && (id(prompt.id) || starterPromptIds.has(prompt.id))
      && text(prompt.text) && prompt.text.trim())
    && new Set(guide.prompts.map(prompt => prompt.id)).size === guide.prompts.length;
  const validReflection = (record, guide) => id(record.id) && id(record.passageId) && object(record.responses)
    && Object.entries(record.responses).every(([key, value]) => guide.prompts.some(prompt => prompt.id === key) && text(value))
    && text(record.notes) && stamp(record.startedAt) && stamp(record.updatedAt);
  const valid = {
    passages: record => fields(record, [...passageFields, "tags", "favorite", "reviewAt"])
      && validPassage(record)
      && Array.isArray(record.tags) && record.tags.every(tag => text(tag) && tag.trim() === tag && tag && !tag.includes(","))
      && new Set(record.tags.map(tagKey)).size === record.tags.length
      && typeof record.favorite === "boolean" && (record.reviewAt === null || stamp(record.reviewAt)),
    sessions: record => fields(record, [...sessionFields,"guide"])
      && validGuide(record.guide) && validReflection(record,record.guide),
    commitments: record => fields(record, [...commitmentFields, "followUp"])
      && validCommitment(record) && text(record.followUp),
    drafts: record => fields(record, [...draftFields,"guide"])
      && validGuide(record.guide) && validReflection(record,record.guide) && text(record.commitment),
    weeklyPicks: record => fields(record, ["id", "passageId"]) && validWeek(record.id) && id(record.passageId),
    guides: validGuide,
    preferences: record => fields(record, ["theme", "quietMode", "onboardingCompleted"])
      && themes.includes(record.theme) && typeof record.quietMode === "boolean"
      && typeof record.onboardingCompleted === "boolean",
  };

  function equal(first, second) {
    if (first === second) return true;
    if (Array.isArray(first)) {
      return Array.isArray(second) && first.length === second.length &&
        first.every((item, index) => equal(item, second[index]));
    }
    if (!object(first) || !object(second)) return false;
    const keys = Object.keys(first);
    return keys.length === Object.keys(second).length &&
      keys.every(key => Object.hasOwn(second, key) && equal(first[key], second[key]));
  }

  function distinct(records, type) {
    const map = new Map();
    for (const record of records) {
      const existing = map.get(record.id);
      if (existing && !equal(existing, record)) throw new Error("The backup contains a conflicting " + type + " record.");
      map.set(record.id, record);
    }
    return [...map.values()];
  }

  function checkRelationships(state) {
    const passageIds = new Set(state.passages.map(record => record.id));
    const sessionIds = new Set(state.sessions.map(record => record.id));
    const committed = new Set();
    if (state.sessions.some(record => !passageIds.has(record.passageId))) {
      throw new Error("A reflection is missing its passage.");
    }
    for (const record of state.commitments) {
      if (!sessionIds.has(record.sessionId)) throw new Error("An application commitment is missing its reflection.");
      if (committed.has(record.sessionId)) throw new Error("A reflection has more than one application commitment.");
      committed.add(record.sessionId);
    }
    const drafted = new Set();
    for (const record of state.drafts) {
      if (!passageIds.has(record.passageId)) throw new Error("A draft is missing its passage.");
      if (sessionIds.has(record.id) || drafted.has(record.passageId)) {
        throw new Error("A draft conflicts with another draft or saved reflection.");
      }
      drafted.add(record.passageId);
    }
    if (state.weeklyPicks.some(record => !passageIds.has(record.passageId))) {
      throw new Error("A weekly selection is missing its passage.");
    }
    return state;
  }

  function parseBackup(source) {
    let backup;
    try { backup = JSON.parse(source); } catch { throw new Error("Choose a valid Abide Journal JSON backup."); }
    if (!object(backup) || ![1, 2, 3, schemaVersion].includes(backup.schemaVersion) || !object(backup.data)) {
      throw new Error("This backup format or version is incompatible.");
    }
    const legacy = backup.schemaVersion === 1;
    const state = backup.data;
    const records = {};
    const legacyValidators = {
      passages: record => fields(record, passageFields) && validPassage(record),
      commitments: record => fields(record, commitmentFields) && validCommitment(record),
    };
    const legacyReflections = {
      sessions:record => fields(record,sessionFields) && validReflection(record,studyGuide),
      drafts:record => fields(record,draftFields) && validReflection(record,studyGuide) && text(record.commitment),
    };
    for (const type of recordTypes) {
      if (backup.schemaVersion < (firstSchema[type] ?? 1)) continue;
      const validator = (legacy && legacyValidators[type]) || (backup.schemaVersion < 4 && legacyReflections[type]) || valid[type];
      if (!Array.isArray(state[type]) || !state[type].every(validator)) {
        throw new Error("The backup contains invalid " + type + ".");
      }
      records[type] = distinct(state[type], type);
    }
    if (!valid.preferences(state.preferences)) throw new Error("The backup contains invalid preferences.");
    return checkRelationships(migrate({...records, preferences: state.preferences}));
  }

  function merge(current, incoming) {
    const merged = {};
    for (const type of recordTypes) {
      const records = new Map(current[type].map(record => [record.id, record]));
      for (const record of incoming[type]) {
        const existing = records.get(record.id);
        if (existing && !equal(existing, record)) throw new Error("A backup record conflicts with a local " + type + " record.");
        if (!existing) records.set(record.id, record);
      }
      merged[type] = [...records.values()];
    }
    return checkRelationships({...merged, preferences: incoming.preferences});
  }

  return {fresh, schemaVersion, starters, availableGuides, statuses, themes, equal, parseBackup, parseTags, tagKey, validWeek, merge, access};
})();
