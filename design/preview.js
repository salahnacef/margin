const stage = document.querySelector("#stage");
const picker = document.querySelector("#switch");
const names = ["Timetable", "Listening queue", "Journal"];
let theme = Math.max(0, ["a", "b", "c"].indexOf(location.hash.slice(1)));
let page = "Practice",
  order = [0, 1, 2],
  focus = 0,
  quiz = false,
  pos = 0,
  phase = 0,
  marked = [],
  answers = [],
  guess = false,
  paused = false,
  results = [];
const tabNames = ["Practice", "Revise", "Missed", "Library"];
const button = (act, body, cls = "", attrs = "") =>
  `<button type="button" class="${cls}" data-do="${act}" ${attrs}>${body}</button>`;
const num = (n) => String(n).padStart(2, "0");
const time = (seconds) =>
  num(Math.floor(seconds / 60)) + ":" + num(seconds % 60);
const total = () => order.length * 2;
const duration = () => total() * (quiz ? 60 : 100);
const mins = () => Math.ceil(duration() / 60);
const checked = (on) =>
  `<span class="box ${on ? "on" : ""}">${on ? icon("check") : ""}</span>`;
const current = () => order[Math.floor(pos / 2)];
const card = () => packs[current()].cards[pos % 2];
const toggle = (a, i) => (a.includes(i) ? a.filter((x) => x !== i) : [...a, i]);
function nav() {
  const links = tabNames
    .map((t) =>
      button(
        t,
        (theme === 1 ? icon(t) : "") +
          t +
          (t === "Missed" && results.some((x) => x.weak)
            ? " (" + results.filter((x) => x.weak).length + ")"
            : ""),
        "",
        page === t || (page === "Study" && t === "Practice")
          ? 'aria-current="page"'
          : "",
      ),
    )
    .join("");
  return `<header>${button("Practice", "Margin", "brand")}<nav>${links}</nav><small>Sample session</small>${button("Library", "Study packs " + icon("right"), "packs")}</header>`;
}
const launch = () =>
  button(
    "start",
    icon(theme === 1 ? "play" : "right") +
      (paused ? "Resume" : quiz ? "Start quiz" : "Start session"),
    "start",
    total() ? "" : "disabled",
  );
function mode() {
  return `<div class="modes">${["Mixed practice", "Focused quiz"].map((n, i) => button("mode " + i, n, "", `aria-pressed="${Number(quiz) === i}"`)).join("")}</div>`;
}
function topics() {
  const list = [
    ...order,
    ...packs.map((_, i) => i).filter((i) => !order.includes(i)),
  ];
  return `<div class="list"><div class="legend"><span>${quiz ? "Lessons" : "Topics"} (${order.length})</span>${button("all", order.length === 3 ? "Clear all" : "Select all")}</div>
 ${list
   .map((i, n) => {
     const p = packs[i],
       on = order.includes(i);
     const title = quiz ? p.lesson : p.topic;
     const prefix =
       theme === 0
         ? `<span class="timing">${on ? time(n * (quiz ? 120 : 200)) : ""}</span>`
         : theme === 1
           ? cover(i)
           : `<span class="roman">${["I", "II", "III"][n]}.</span>`;
     return `<div class="row ${on ? "selected" : ""}" data-topic="${i}">
 ${button("pick " + i, prefix + `<span class="topic">${title}<small>${quiz ? p.course : p.lesson}</small></span><small class="available">2 ${quiz ? "questions" : "cards"}</small>` + checked(on), "pick", `aria-pressed="${on}"`)}
 <div class="moves">${["up", "down"].map((d, j) => button("move " + n + " " + (j ? 1 : -1), icon(d), "", `aria-label="Move ${p.topic} ${d}" ${!on || (!j && !n) || (j && n === order.length - 1) ? "disabled" : ""}`)).join("")}</div></div>`;
   })
   .join("")}</div>`;
}
function home() {
  const sum = total()
    ? total() +
      (quiz ? " scenarios" : " recall cards and " + total() + " scenarios")
    : "Choose a topic to begin";
  const head =
    theme === 0
      ? `<div class="title"><h1>Study session</h1>${mode()}</div>`
      : theme === 1
        ? `<div class="title"><h1>Practice queue</h1>${mode()}</div>`
        : `<h1>Today’s practice</h1>${mode()}`;
  const meta = `<div class="meta"><strong>${mins()} min</strong><small>${sum}</small></div>`;
  const bar =
    theme === 1
      ? `<div class="player">${launch()}${waveform(total(), total())}<span>${time(duration())}</span></div>`
      : `<div class="plan">${theme === 0 ? dial(mins()) : ""}${meta}${launch()}</div>`;
  if (theme === 2)
    return `<div class="spread"><section>${head}${topics()}${bar}</section><aside class="illustration">${figure(focus)}${button("Revise", "Study this diagram " + icon("right"))}</aside></div>`;
  return (
    head +
    bar +
    topics() +
    `<div class="bottom">${theme === 1 ? sum : "Estimated times from the start of practice"}${button("Library", "Browse lessons " + icon("right"))}</div>`
  );
}
function study() {
  const p = packs[current()],
    c = card(),
    q = c.questions[0];
  const progress =
    theme === 1
      ? waveform(total(), pos + 1)
      : `<div class="track">${repeat(total(), (n) => `<i class="${n <= pos ? "done" : ""}"></i>`)}</div>`;
  const details = c.details
    .map((d, i) =>
      button(
        "mark " + i,
        checked(marked.includes(i)) + d.text,
        "answer",
        `aria-pressed="${marked.includes(i)}"`,
      ),
    )
    .join("");
  const options = q.options
    .map((o, i) =>
      button(
        "answer " + i,
        checked(answers.includes(i)) +
          `<span>${o.text}${phase === 3 ? `<small>${o.correct ? "Correct. " : ""}${o.why}</small>` : ""}</span>`,
        "answer" + (phase === 3 && o.correct ? " right" : ""),
        phase === 3 ? "disabled" : `aria-pressed="${answers.includes(i)}"`,
      ),
    )
    .join("");
  const body = [
    `<p>Answer in your head, then check the details.</p>` +
      button("reveal", "Reveal answer " + icon("right"), "cta"),
    `<p>${c.summary}</p><p>Mark what you missed</p>${details}` +
      button("scenario", "Try the scenario " + icon("right"), "cta"),
    options +
      button("guess", checked(guess) + "I guessed", "guess") +
      button("check", "Check answer", "cta", answers.length ? "" : "disabled"),
    `<p>${results.at(-1)?.ok ? "Correct" : "Not quite"}</p>` +
      options +
      button(
        "next",
        pos + 1 === total() ? "See results" : "Next question",
        "cta",
      ),
  ][phase];
  return `<section class="study"><div class="crumb"><span>${p.topic} &nbsp; / &nbsp; ${pos + 1} of ${total()}</span>${button("Practice", icon("pause") + " Pause")}</div>${progress}<div class="question"><div>${theme === 1 ? cover(current()) : ""}<small>${p.lesson}</small></div><article><h1>${phase < 2 ? c.prompt : q.prompt}</h1>${body}</article></div></section>`;
}
function extra() {
  if (page === "Revise")
    return `<div class="spread"><section><h1>Revision boards</h1><select aria-label="Lesson">${packs.map((p, i) => `<option value="${i}" ${i === focus ? "selected" : ""}>${p.lesson}</option>`).join("")}</select>${packs[focus].cards.map((c) => `<details><summary>${c.label}</summary><p>${c.summary}</p></details>`).join("")}</section>${figure(focus)}</div>`;
  if (page === "Library")
    return `<h1>Study packs</h1><p>Sample lessons in this preview</p>${packs.map((p, i) => button("book " + i, p.topic + " / " + p.lesson + icon("right"), "answer")).join("")}`;
  const list = page === "Missed" ? results.filter((x) => x.weak) : results;
  return `<h1>${page === "Missed" ? "Details I missed" : "Session complete"}</h1>${list.length ? list.map((x) => `<p>${x.label} / ${x.ok ? "Correct" : "Incorrect"}${x.guess ? " (guessed)" : ""}</p>${x.details.map((d) => `<p>${d}</p>`).join("")}`).join("") : "<p>No missed details in this preview yet.</p>"}${button("Practice", "Back to practice", "cta")}`;
}
function render() {
  document.body.className = "v" + theme;
  stage.innerHTML =
    nav() +
    `<div class="content">${page === "Practice" ? home() : page === "Study" ? study() : extra()}</div>`;
  picker.innerHTML = names
    .map((n, i) =>
      button(
        "theme " + i,
        "ABC"[i] + `<span>${n}</span>`,
        "",
        `aria-label="${n}" aria-pressed="${i === theme}"`,
      ),
    )
    .join("");
}
function step(n) {
  pos = n;
  phase = quiz ? 2 : 0;
  answers = [];
  marked = [];
  guess = false;
  page = "Study";
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-do]");
  if (!el) return;
  const [action, arg, by] = el.dataset.do.split(" "),
    i = Number(arg),
    prev = page;
  if (page === "Study" && tabNames.includes(action)) paused = true;
  if (["move", "pick", "all", "mode"].includes(action)) paused = false;
  switch (action) {
    case "theme":
      theme = i;
      history.replaceState(null, "", "#" + "abc"[i]);
      break;
    case "mode":
      quiz = !!i;
      break;
    case "all":
      order = order.length === 3 ? [] : [0, 1, 2];
      break;
    case "pick":
      order = toggle(order, i);
      focus = order[0] ?? 0;
      break;
    case "move":
      order.splice(i + Number(by), 0, ...order.splice(i, 1));
      focus = order[0];
      break;
    case "book":
      focus = i;
      page = "Revise";
      break;
    case "start":
      if (paused) {
        page = "Study";
        paused = false;
        break;
      }
      results = [];
      step(0);
      break;
    case "reveal":
      phase = 1;
      break;
    case "mark":
      marked = toggle(marked, i);
      break;
    case "scenario":
      phase = 2;
      break;
    case "answer":
      answers =
        card().questions[0].options.filter((o) => o.correct).length > 1
          ? toggle(answers, i)
          : [i];
      break;
    case "guess":
      guess = !guess;
      break;
    case "check": {
      const c = card(),
        q = c.questions[0],
        ok = q.options.every((o, n) => o.correct === answers.includes(n));
      results.push({
        label: c.label,
        ok,
        guess,
        weak: !ok || guess || marked.length,
        details: c.details
          .filter(
            (d, n) =>
              marked.includes(n) || ((!ok || guess) && d.id === q.target),
          )
          .map((d) => d.text),
      });
      phase = 3;
      break;
    }
    case "next":
      if (pos + 1 === total()) page = "Results";
      else step(pos + 1);
      break;
    default:
      page = action;
  }
  render();
  if (prev !== page || action === "next") {
    stage.scrollTo(0, 0);
    scrollTo(0, 0);
  } else if (e.detail === 0)
    document.querySelector('[data-do="' + el.dataset.do + '"]')?.focus();
});
stage.addEventListener("change", (e) => {
  focus = Number(e.target.value);
  render();
});
stage.addEventListener("pointerover", (e) => {
  const row = e.target.closest(".row");
  if (theme === 2 && row && focus !== Number(row.dataset.topic)) {
    focus = Number(row.dataset.topic);
    stage.querySelector("figure").outerHTML = figure(focus);
  }
});
render();
