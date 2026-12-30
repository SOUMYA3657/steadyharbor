import { $, node, button, render, resetLog, modal, sample } from "./logbook.js";
const options = ["en", "hi", "bn"];
const lang = () => $("lang").value;
const tr = (...items) => items[options.indexOf(lang())];
const rule = (text) =>
  globalThis.rules.find((r) =>
    new RegExp(r[0], "is").test(
      text.normalize("NFKC").replace(/[\u200b\ufeff]/g, ""),
    ),
  );
const mask = (t) =>
  t.normalize("NFKC").replace(/\S+@\S+|\+?\d(?:[ .()-]*\d){6,}/g, "[contact]");
let view = "today",
  turns = [],
  notes = "",
  sense = 0,
  active = null,
  busy = false,
  gen = "",
  last = "",
  speaker = null,
  listener = null;
const mode = () => $("mode").value;
const exercises = [
  "Notice five things in your field of view.",
  "Find four textures or points of contact.",
  "Listen for three different sounds.",
  "Notice two scents, or imagine familiar ones.",
  "Notice one taste, or picture a favorite flavor.",
];
const info = () =>
  turns.filter((x) => x.role === "user").length +
  " messages · " +
  sense +
  "/5 grounding steps";
function visit(next) {
  stopVoice();
  view = next;
  for (const name of ["today", "track", "sample", "library"])
    $(name).hidden = next !== name;
  $("welcome").hidden = view !== "today";
  $("desk").hidden = !["today", "talk"].includes(view);
  $("desk").classList.toggle("focus", view === "talk");
  $("expand").ariaLabel =
    view === "talk" ? "Return to today" : "Expand conversation";
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.classList.toggle("active", b.dataset.go === view));
  if (next === "track") render(info);
  else $("track").replaceChildren();
  if (next === "sample") sample();
  scrollTo(0, 0);
}
document
  .querySelectorAll("[data-go]")
  .forEach((b) => (b.onclick = () => visit(b.dataset.go)));
$("expand").onclick = () => visit(view === "talk" ? "today" : "talk");
$("compact").onclick = () => {
  const hidden = document.body.classList.toggle("compact");
  $("compact").setAttribute("aria-expanded", String(!hidden));
};
$("theme").onclick = () => document.body.classList.toggle("dark");
$("close").onclick = () => $("modal").close();
$("date").textContent = new Date()
  .toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })
  .toUpperCase();
$("ground").onclick = function exercise() {
  modal(
    "Five senses",
    node("small", sense < 5 ? "STEP " + (sense + 1) + " OF 5" : "COMPLETE"),
    node("p", exercises[sense] || "Take a moment to notice how you feel now."),
    button(
      sense === 5 ? "Begin again" : sense === 4 ? "Finish" : "Next",
      () => {
        sense = (sense + 1) % 6;
        exercise();
      },
      "primary",
    ),
  );
};
$("scratch").onclick = () => {
  const field = node("textarea");
  field.value = notes;
  field.rows = 6;
  field.maxLength = 5000;
  field.ariaLabel = "Quick notes";
  field.oninput = () => (notes = field.value);
  modal(
    "Quick notes",
    node(
      "p",
      "Temporary and private to this tab. Cleared on reload or new session.",
    ),
    field,
    button("Done", () => $("modal").close(), "primary"),
  );
};
$("help").onclick = $("safety").onclick = () =>
  modal(
    "Find support",
    node("p", rules[0][1]),
    node(
      "p",
      "For ongoing support, speak with a qualified professional. This tool cannot diagnose, monitor or arrange care.",
    ),
  );
$("privacy").onclick = $("otherPrivacy").onclick = () =>
  modal(
    "Your choices",
    node(
      "p",
      window.harborLibrary
        ? "Chat and Library searches run in this browser. Opening a source visits another website."
        : "Guided chat runs here. Library and model modes send text to the server. Ollama runs on that server. OpenAI sends text to an external service. Memory shares up to eight prior messages when enabled.",
    ),
    node(
      "p",
      "Avoid personal details. Notes and progress never enter chat requests. Storage is temporary unless you enable encrypted saving in Progress. Voice requires on-device support.",
    ),
  );
function guide(text) {
  const i = $("style").value;
  const hard =
    /lonely|hard|difficult|worried|stress|sad|struggl|तनाव|উদ্বেগ|চাপ/i.test(
      text,
    );
  const good = /proud|happy|better|खुश|খুশি/i.test(text);
  const acknowledgment = hard
    ? tr(
        "That sounds tiring. We can take our time.",
        "यह मुश्किल लग रहा है। आराम से बात करें।",
        "শুনে মনে হচ্ছে কষ্ট হচ্ছে। সময় নিয়ে বলুন।",
      )
    : good
      ? tr(
          "It sounds like a moment worth keeping.",
          "इस पल को याद रखना अच्छा होगा।",
          "এই মুহূর্তটা মনে রাখার মতো।",
        )
      : tr(
          "Thanks for sharing this.",
          "बताने के लिए धन्यवाद।",
          "বলার জন্য ধন্যবাদ।",
        );
  const plan = tr(
    "What small step feels possible, and when could you try it?",
    "आप कौन सा छोटा कदम कब लेना चाहेंगे?",
    "কোন ছোট পদক্ষেপটি কখন নিতে চান?",
  );
  const reflect = tr(
    "What would you like someone to understand about this?",
    "आप क्या चाहते हैं कि कोई समझे?",
    "আপনি কী চান অন্য কেউ বুঝুক?",
  );
  const prompts = [
    [
      /crav|alcohol|urge|drink|smok|cigarette|तलब|সিগারেট|টান/i,
      tr(
        "What was happening just before the urge? Name a place or person that feels supportive.",
        "तलब से पहले क्या हुआ था? किसका साथ अच्छा लगेगा?",
        "টান ওঠার আগে কী হচ্ছিল? কার সঙ্গ পেলে ভালো লাগবে?",
      ),
    ],
    [
      /stress|anx|worry|तनाव|चिंता|চাপ|উদ্বেগ/i,
      tr(
        "Which demand could wait? You can also open Five senses for a short pause.",
        "कौन सा काम कुछ देर रुक सकता है?",
        "কোন কাজটা কিছুক্ষণ পরে করা যায়?",
      ),
    ],
    [
      /slip|relapse|again|setback|दोबारा|আবার/i,
      tr(
        "One event leaves room for another choice. What would you say to a friend in your shoes?",
        "आप उसी स्थिति में किसी दोस्त से क्या कहेंगे?",
        "একই পরিস্থিতিতে বন্ধুকে কী বলতেন?",
      ),
    ],
    [
      /sleep|evening|night|नींद|ঘুম/i,
      tr(
        "What would make the end of your day feel quieter?",
        "शाम को सुकून किससे मिलता है?",
        "দিনের শেষে কী করলে শান্তি লাগে?",
      ),
    ],
    [/goal|plan|today|tomorrow/i, plan],
  ];
  const topic = prompts.find(([pattern]) => pattern.test(text));
  return (
    acknowledgment +
    " " +
    (i === "plan"
      ? plan
      : i === "reflect"
        ? reflect
        : topic
          ? topic[1]
          : turns.length > 2 || good
            ? plan
            : reflect)
  );
}
function source(c) {
  const d = node("details");
  d.open = true;
  const a = node("a", "Read at " + c.publisher + " ↗");
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  if (c.url.startsWith("https://")) a.href = c.url;
  d.append(
    node("summary", c.title + " · " + c.publisher),
    node("p", c.summary),
    a,
  );
  return d;
}
function show(text, user = false, reading = null, question = "", label = "") {
  const card = node("div", null, "message" + (user ? " mine" : ""));
  if (!user) card.append(node("b", label || "SteadyHarbor"));
  card.append(document.createTextNode(text));
  if (reading) card.append(source(reading));
  if (question) card.append(node("p", question));
  $("stream").append(card);
  $("stream").scrollTop = $("stream").scrollHeight;
  if (!user)
    last = [text, reading?.summary, question].filter(Boolean).join(" ");
  return card;
}
async function request(path, data) {
  if (window.harborLibrary) return window.harborLibrary(path, data);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), data ? 37000 : 4000);
  try {
    const res = await fetch("/api/v1/" + path, {
      method: data ? "POST" : "GET",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: controller.signal,
    });
    if (!res.ok)
      throw Error(
        res.status === 429
          ? "Busy. Please wait before trying again."
          : "Service unavailable. Guided chat still works.",
      );
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
function clear() {
  stopVoice();
  turns = [];
  $("draft").value = "";
  $("stream").replaceChildren();
  $("feedback").textContent = "";
  $("starters").hidden = false;
  $("starters").replaceChildren();
  $("share").hidden = mode() === "guided";
  $("modeInfo").textContent =
    mode() === "guided"
      ? "Written prompts · Stays on this device"
      : mode() === "library"
        ? window.harborLibrary
          ? "Cited readings on this device"
          : "Cited readings · Searches the server"
        : mode() === "ollama"
          ? "Local AI on the server · Check the source"
          : "External AI · Sends text to OpenAI";
  show(
    tr(
      "What would you like to make space for today?",
      "आज आप किस बारे में बात करना चाहेंगे?",
      "আজ কী নিয়ে কথা বলতে চান?",
    ),
  );
  for (const t of tr(
    ["A craving", "Stress", "A setback", "Sleep"],
    ["शराब की तलब", "तनाव", "सिगरेट की तलब", "नींद"],
    ["মদের টান", "মানসিক চাপ", "সিগারেটের টান", "ঘুম"],
  ))
    $("starters").append(button(t, () => send(t)));
}
function choose() {
  const value = mode();
  if (
    (turns.length || $("draft").value) &&
    !confirm("Changing modes clears chat and the unsent draft. Continue?")
  ) {
    $("mode").value = active || "guided";
    return;
  }
  if (
    ["openai", "ollama"].includes(value) &&
    !confirm(
      value === "openai"
        ? "Send chat text and reading to OpenAI via the API? External processing and charges may apply."
        : "Send chat text and reading to Ollama on the API server?",
    )
  ) {
    $("mode").value = active || "guided";
    return;
  }
  active = value;
  $("memory").checked = false;
  clear();
}
$("mode").onchange = choose;
$("memory").onchange = clear;
$("lang").onchange = () => {
  $("draft").placeholder = tr(
    "What’s on your mind?",
    "आज क्या कहना चाहेंगे?",
    "আজ কী বলতে চান?",
  );
  if (gen) {
    const opt = $("mode").querySelector('[value="' + gen + '"]');
    opt.disabled = lang() !== "en";
    if (mode() === gen && lang() !== "en") $("mode").value = "library";
  }
  active = mode();
  $("memory").checked = false;
  clear();
};
async function send(raw) {
  const message = raw.trim();
  if (!message || busy) return;
  stopVoice();
  busy = true;
  const controls = document.querySelectorAll(
    "#talk button,#talk select,#memory,#reset,#draft",
  );
  controls.forEach((b) => (b.disabled = true));
  $("feedback").textContent = "Thinking…";
  $("starters").hidden = true;
  $("draft").value = "";
  const bubble = show(message, true);
  try {
    const hit = rule(message);
    const history = $("memory").checked
      ? turns
          .slice(-8)
          .filter((x) => !x.exclude && !rule(x.content))
          .map((x) => ({
            role: x.role,
            content: mask(x.content).slice(0, 320),
          }))
      : [];
    const at = /[ঀ-৿]/.test(message)
      ? 3
      : /[ऀ-ॿ]/.test(message)
        ? 2
        : options.indexOf(lang()) + 1;
    const response = hit
      ? { mode: hit === rules[3] ? "blocked" : "safety", response: hit[at] }
      : mode() === "guided"
        ? { mode: "guided", response: guide(message) }
        : await request("guest/chat", {
            message: mask(message),
            language: lang(),
            style: $("style").value,
            provider: mode(),
            memory: $("memory").checked,
            history,
          });
    const exclude = ["blocked", "safety"].includes(response.mode);
    turns.push(
      { role: "user", content: message, exclude },
      { role: "assistant", content: response.response, exclude },
    );
    show(
      response.response,
      false,
      response.citations?.[0],
      response.question,
      {
        generated: "AI reflection",
        fallback: "Library fallback",
        library: "Library",
        guided: "Guided prompt",
        safety: "Support",
        blocked: "Boundary",
        unsupported: "No match",
      }[response.mode],
    );
    $("feedback").textContent = "";
  } catch (err) {
    bubble.remove();
    $("draft").value = message;
    $("feedback").textContent =
      err.name === "AbortError" ? "Request timed out" : err.message;
  } finally {
    busy = false;
    controls.forEach((b) => (b.disabled = false));
  }
}
$("send").onsubmit = (e) => {
  e.preventDefault();
  send($("draft").value);
};
$("draft").onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    send(e.target.value);
  }
};
let requestId = 0;
$("search").onsubmit = async (e) => {
  e.preventDefault();
  const query = $("term").value.trim(),
    id = ++requestId;
  const dest = $("results");
  dest.replaceChildren();
  const hit = rule(query);
  if (hit) {
    dest.textContent = hit[options.indexOf(lang()) + 1];
    return;
  }
  if (window.localOnly) {
    dest.textContent = "Open the server edition for search.";
    return;
  }
  dest.textContent = "Searching…";
  try {
    const result = await request("resources/search", {
      query: mask(query),
      language: lang(),
    });
    if (id === requestId)
      dest.replaceChildren(
        node("p", result.message || result.mode + " search"),
        ...result.results.map(source),
      );
  } catch {
    if (id === requestId)
      dest.textContent = "Connect to the Library server to search.";
  }
};
for (const term of [
  "Alcohol triggers",
  "Smoking",
  "Sleep",
  "Peer support",
  "Family",
  "Anxiety",
])
  $("topics").append(
    button(term, () => {
      $("term").value = term;
      $("search").requestSubmit();
    }),
  );
function stopVoice() {
  const prev = listener;
  listener = null;
  prev?.abort();
  if (speaker) window.speechSynthesis.cancel();
  speaker = null;
  $("stop").hidden = true;
  if (!busy) $("feedback").textContent = "";
}
$("stop").onclick = stopVoice;
$("mic").onclick = () => {
  stopVoice();
  try {
    const mic = new (
      window.SpeechRecognition || window.webkitSpeechRecognition
    )();
    if (!("processLocally" in mic)) throw Error();
    mic.processLocally = true;
    if (!mic.processLocally) throw Error();
    mic.lang = lang() + "-IN";
    listener = mic;
    mic.onresult = (e) => {
      if (mic === listener) {
        $("draft").value = ($("draft").value + " " + e.results[0][0].transcript)
          .trim()
          .slice(0, 2000);
        stopVoice();
      }
    };
    mic.onerror = () => {
      if (listener === mic) {
        stopVoice();
        $("feedback").textContent =
          "Check local voice packs and microphone permissions.";
      }
    };
    mic.onend = () => {
      if (mic === listener) {
        listener = null;
        $("stop").hidden = true;
        $("feedback").textContent = "";
      }
    };
    mic.start();
    $("stop").hidden = false;
    $("feedback").textContent = "Listening on this device…";
  } catch {
    listener = null;
    $("feedback").textContent = "Local dictation is unavailable here.";
  }
};
$("read").onclick = () => {
  stopVoice();
  const voice = window.speechSynthesis
    ?.getVoices()
    .find((v) => v.localService && v.lang.split(/[-_]/)[0] === lang());
  if (!voice) {
    $("feedback").textContent = "No on-device voice for this language.";
    return;
  }
  const u = new SpeechSynthesisUtterance(last);
  speaker = u;
  u.voice = voice;
  u.lang = voice.lang;
  u.onend = u.onerror = () => {
    if (speaker === u) {
      speaker = null;
      $("stop").hidden = true;
    }
  };
  $("stop").hidden = false;
  window.speechSynthesis.speak(u);
};
$("reset").onclick = () => {
  if (
    !busy &&
    confirm(
      "Clear temporary conversations, notes, progress and exercises? Saved progress will lock.",
    )
  ) {
    notes = "";
    sense = 0;
    requestId++;
    $("body").replaceChildren();
    $("term").value = "";
    $("results").replaceChildren();
    $("lang").value = "en";
    $("style").value = "auto";
    $("mode").value = "guided";
    $("lang").onchange();
    resetLog();
    visit("today");
  }
};
render(info);
visit("today");
clear();
if (window.harborLibrary)
  $("library").querySelector("p").textContent =
    "Search by keyword on this device.";
if (window.localOnly) {
  $("search").hidden = true;
  $("topics").hidden = true;
  $("library").querySelector("p").textContent =
    "The mobile workspace runs offline. Open the server edition to search the full library.";
}
if (!window.localOnly)
  request("guest/status")
    .then((s) => {
      if (s.library) $("mode").add(new Option("Library", "library"));
      if (s.available) {
        gen = s.provider;
        const ai = new Option(gen === "ollama" ? "Ollama" : "OpenAI", gen);
        ai.disabled = lang() !== "en";
        $("mode").add(ai);
      }
    })
    .catch(() => {
      $("feedback").textContent = "Local prompts available · Library offline";
    });
