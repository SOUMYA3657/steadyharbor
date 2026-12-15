import {
  storageKey,
  empty,
  day,
  shift,
  totals,
  keys,
  encrypt,
  decrypt,
} from "./vault.js";
export const $ = (id) => document.getElementById(id);
export function node(tag, text, cls) {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
export function button(label, fn, cls) {
  const b = node("button", label, cls);
  b.type = "button";
  b.onclick = fn;
  return b;
}
export function modal(title, ...children) {
  $("body").replaceChildren(node("h2", title), ...children);
  $("modal").showModal();
}
const feelings = ["Heavy", "Low", "Okay", "Good", "Bright"];
let book = empty(),
  pair = null,
  version = null,
  revision = 0;
let tab = "Overview",
  end = day(),
  selected = end,
  notice = "";
let stats = () => "",
  dateOfMood = day();
function stored() {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}
version = stored();
export function resetLog() {
  revision++;
  book = empty();
  pair = null;
  version = stored();
  notice = "";
  end = selected = dateOfMood = day();
  tab = "Overview";
  render();
}
window.addEventListener("storage", (e) => {
  if ((e.key === storageKey || e.key === null) && stored() !== version) {
    resetLog();
    $("modal").close();
    notice = "Storage changed in another tab. Reopen your saved log.";
    render();
  }
});
function status() {
  return (
    notice ||
    (pair
      ? "Encrypted saving on"
      : version
        ? "Saved log locked · Temporary entries only"
        : "Temporary · This tab only")
  );
}
async function save() {
  const id = ++revision;
  notice = pair ? "Saving…" : "";
  render();
  if (!pair) return;
  try {
    const blob = await encrypt(book, pair);
    if (id !== revision) return;
    if (stored() !== version) throw Error("Changed");
    localStorage.setItem(storageKey, blob);
    version = blob;
    notice = "";
  } catch {
    if (id === revision) notice = "Not saved. Export before leaving.";
  }
  if (id === revision) render();
}
function faces(key, container) {
  container.replaceChildren();
  feelings.forEach((label, i) => {
    const b = button(label, () => {
      book.days[key] = i;
      save();
    });
    b.setAttribute("aria-pressed", book.days[key] === i);
    const curve = 18 + (i - 2) * 4;
    b.innerHTML =
      `<svg aria-hidden="true" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="${["#c0cedc", "#ecd1cb", "#f5dea1", "#c1dfc9", "#96d5c1"][i]}"/><g fill="#20444a"><circle cx="11" cy="13" r="1.6"/><circle cx="21" cy="13" r="1.6"/></g><path d="M10 19Q16 ${curve} 22 19" fill="none" stroke="#20444a" stroke-linecap="round" stroke-width="2"/></svg>` +
      label;
    container.append(b);
  });
}
function week(container, values, finish, choose) {
  const row = node("div", null, "grid chart");
  for (let j = -6; j <= 0; j++) {
    const key = shift(finish, j),
      m = values[key];
    const b = button("", () => choose(key));
    const height = (m + 1) * 16 || 0;
    b.innerHTML = `<svg aria-hidden="true" viewBox="0 0 22 90"><rect width="22" height="${height}" y="${90 - height}" rx="7"/></svg>`;
    b.append(node("span", key.slice(5)), node("span", feelings[m] || "–"));
    b.title = key;
    row.append(b);
  }
  container.append(row);
}
export function sample() {
  const area = $("sample"),
    result = node("p"),
    example = empty();
  const notes = [
    "I made time for breakfast.",
    "It was hard to concentrate.",
    "I took the long route home.",
    "I asked a friend to join me.",
    "An early night helped.",
    "I enjoyed my drawing class.",
    "I planned another quiet morning.",
  ];
  const finish = day();
  [2, 0, 1, 3, 2, 4, 3].forEach(
    (v, i) => (example.days[shift(finish, i - 6)] = v),
  );
  area.replaceChildren(
    node("small", "FICTIONAL WEEK"),
    node("h1", "Meet Robin"),
    node(
      "p",
      "Pick a day to see a sample reflection. This view uses no personal records.",
    ),
  );
  week(
    area,
    example.days,
    finish,
    (key) =>
      (result.textContent =
        key + " · " + notes[Object.keys(example.days).indexOf(key)]),
  );
  result.textContent = notes[6];
  area.append(
    result,
    button("Sample note", () =>
      modal("Robin’s note", node("p", "Ask Sam about the art group.")),
    ),
    button("Sample exercise", () =>
      modal(
        "A grounding example",
        node("p", "Robin notices a lamp, a leaf, a mug, a scarf and a door."),
      ),
    ),
    button(
      "Return to today",
      () => document.querySelector(".brand").click(),
      "primary",
    ),
  );
}
function input(type, value = "") {
  const field = node("input");
  field.type = type;
  field.value = value;
  return field;
}
function label(text, field) {
  const l = node("label", text);
  l.append(field);
  return l;
}
function edit(kind, existing) {
  const date = input("date", existing?.date || selected);
  date.required = true;
  const description = node("textarea");
  description.value = existing?.text || "";
  description.required = true;
  description.rows = 4;
  description.maxLength = 5000;
  const intensity = input("number", existing?.level || 5);
  intensity.min = 1;
  intensity.max = 10;
  intensity.required = true;
  const coping = input("text", existing?.coping || "");
  coping.maxLength = 500;
  const form = node("form");
  form.append(
    label("Date", date),
    label(
      kind === "Cravings" ? "Situation or trigger" : "Description",
      description,
    ),
  );
  if (kind === "Cravings")
    form.append(
      label("Intensity (1–10)", intensity),
      label("What helped?", coping),
    );
  const submit = node("button", "Save entry", "primary");
  form.append(submit);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!description.value.trim()) return;
    const entry = existing || { id: crypto.randomUUID(), kind };
    entry.text = description.value.trim();
    entry.date = date.value;
    if (kind === "Cravings") {
      entry.level = +intensity.value;
      entry.coping = coping.value;
    }
    if (!existing) book.items.push(entry);
    selected = entry.date;
    $("modal").close();
    save();
  };
  modal(kind, form);
}
function storage(section) {
  section.append(
    node(
      "p",
      "Only recorded progress is saved. The key stays in this tab. Losing your passphrase or clearing browser data can permanently remove access. Exports are readable JSON.",
    ),
  );
  if (!pair) {
    const form = node("form"),
      pw = input("password"),
      err = node("p");
    pw.required = true;
    pw.minLength = 12;
    pw.autocomplete = version ? "current-password" : "new-password";
    const go = node(
      "button",
      version ? "Unlock" : "Enable encrypted saving",
      "primary",
    );
    form.append(label("Passphrase · 12+ characters", pw), go, err);
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (
        version &&
        (book.items.length || Object.keys(book.days).length) &&
        !confirm("Replace the temporary log with your saved copy?")
      )
        return;
      const id = ++revision;
      go.disabled = true;
      try {
        const loaded = version
          ? await decrypt(version, pw.value)
          : { book, pair: await keys(pw.value) };
        if (id !== revision || stored() !== version || !form.isConnected)
          return;
        pair = loaded.pair;
        book = loaded.book;
        pw.value = "";
        await save();
      } catch {
        err.textContent =
          "Cannot open storage. Check your passphrase and browser support.";
      } finally {
        go.disabled = false;
      }
    };
    section.append(form);
  } else
    section.append(
      button("Lock log", () => {
        if (!notice || confirm("Discard unsaved progress?")) resetLog();
      }),
    );
  section.append(
    button("Export current log", () => {
      if (!confirm("This downloads unencrypted progress. Continue?")) return;
      const link = node("a");
      link.download = "my-log.json";
      link.href = URL.createObjectURL(
        new Blob([JSON.stringify(book)], { type: "application/json" }),
      );
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }),
    button("Delete all progress", () => {
      if (confirm("Erase temporary and saved progress in this browser?")) {
        try {
          localStorage.removeItem(storageKey);
          resetLog();
        } catch {
          notice = "Browser denied deletion.";
          render();
        }
      }
    }),
  );
}
export function render(info) {
  if (info) stats = info;
  const now = day();
  faces(now, $("faces"));
  $("moodMsg").textContent =
    [
      "Name one thing that could make today gentler.",
      "What would be kind to yourself right now?",
      "What feels steady today?",
      "What made a difference?",
      "Which moment would you keep?",
    ][book.days[now]] || "A single check-in is enough.";
  const area = $("track");
  if (area.hidden) {
    area.replaceChildren();
    return;
  }
  const tabs = node("div", null, "row tabs"),
    section = node("div", null, "panel");
  for (const t of [
    "Overview",
    "Goals",
    "Habits",
    "Journal",
    "Cravings",
    "Milestones",
    "Storage",
  ]) {
    tabs.append(
      button(
        t,
        () => {
          tab = t;
          render();
        },
        t === tab ? "chosen" : "",
      ),
    );
  }
  area.replaceChildren(
    node("small", "PERSONAL LOGBOOK"),
    node("h1", "My progress"),
    node("p", status()),
    tabs,
    section,
  );
  section.append(node("h2", tab));
  if (tab === "Storage") {
    storage(section);
    return;
  }
  if (tab === "Overview") {
    section.append(node("p", stats()));
    const controls = node("div", null, "row");
    controls.append(
      button("← Week", () => {
        end = shift(end, -7);
        render();
      }),
      node("b", shift(end, -6) + " – " + end),
      button("Week →", () => {
        end = shift(end, 7);
        render();
      }),
      button("Today", () => {
        end = dateOfMood = day();
        render();
      }),
    );
    section.append(controls);
    week(section, book.days, end, (k) => {
      dateOfMood = k;
      render();
    });
    const numbers = node("div", null, "row");
    totals(book, end).forEach((v, i) => {
      const s = node(
        "div",
        [
          "Check-ins",
          "Goals met",
          "Habit checks",
          "Journal",
          "Cravings",
          "Milestones",
        ][i],
        "stat",
      );
      s.prepend(node("b", v));
      numbers.append(s);
    });
    const picker = node("div", null, "row");
    faces(dateOfMood, picker);
    section.append(
      numbers,
      node("p", "Edit mood · " + dateOfMood),
      picker,
      button(
        "Remove check-in",
        () => {
          delete book.days[dateOfMood];
          save();
        },
        "link",
      ),
    );
    return;
  }
  const when = input("date", selected);
  when.onchange = () => {
    if (when.value) {
      selected = when.value;
      render();
    }
  };
  section.append(
    label(tab === "Habits" ? "Check habits for" : "Entry date", when),
  );
  if (tab === "Milestones") {
    const grid = node("div", null, "grid");
    const start = selected.slice(0, 8) + "01";
    for (let j = 0; j < new Date(start + "T12:00:00").getDay(); j++)
      grid.append(node("span"));
    for (let k = start; k.slice(0, 7) === start.slice(0, 7); k = shift(k, 1)) {
      grid.append(
        button(
          +k.slice(8) +
            (book.items.some((r) => r.kind === tab && r.date === k)
              ? " •"
              : ""),
          () => {
            selected = k;
            render();
          },
          k === selected ? "chosen" : "",
        ),
      );
    }
    section.append(grid);
  }
  section.append(button("Add entry", () => edit(tab), "primary"));
  const rows = book.items
    .filter(
      (r) => r.kind === tab && (tab !== "Milestones" || r.date === selected),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!rows.length) section.append(node("p", "No entries here yet."));
  for (const r of rows) {
    const item = node("div", null, "record");
    item.append(node("b", r.date), node("p", r.text));
    if (tab === "Cravings")
      item.append(node("p", r.level + "/10 · " + r.coping));
    if (tab === "Goals")
      item.append(
        button(r.done ? "Reopen · " + r.done : "Complete", () => {
          r.done = r.done ? null : day();
          save();
        }),
      );
    if (tab === "Habits") {
      const checked = (r.checks || []).includes(selected);
      item.append(
        button(checked ? "Undo check" : "Check day", () => {
          r.checks = checked
            ? r.checks.filter((k) => k !== selected)
            : [...(r.checks || []), selected];
          save();
        }),
      );
    }
    item.append(
      button("Edit", () => edit(tab, r)),
      button("Delete", () => {
        if (confirm("Delete this entry?")) {
          book.items = book.items.filter((v) => v !== r);
          save();
        }
      }),
    );
    section.append(item);
  }
}
