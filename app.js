const $ = (s) => document.querySelector(s),
  main = $("main");
const key = "other-box-v1";
let profile = {},
  blocked = false;
try {
  profile = JSON.parse(localStorage.getItem(key)) || {};
} catch {
  blocked = true;
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(profile));
  } catch {
    blocked = true;
  }
  $("#notice").textContent = blocked
    ? "Storage unavailable. Changes last only this visit."
    : "Saved on this browser only. Clear your data on shared devices.";
}
const [schools, rules, guides, opportunities] = await Promise.all(
  ["schools", "rules", "guides", "opportunities"].map((x) =>
    fetch(x + ".json").then((r) => r.json()),
  ),
).catch(() => {
  main.textContent =
    "Open this project through a web server so your browser can read the school files.";
  throw Error("School files unavailable");
});
const statuses = ["H-4", "L-2", "Unsure"],
  stages = [
    "In high school",
    "Applying to college",
    "In college",
    "Graduating college",
  ];
const topics = ["apply", "tuition", "aid", "work"],
  names = ["Admissions", "Tuition", "State aid", "Work"];
const options = (items, v) =>
  items
    .map(
      (x, i) =>
        `<option value="${i}" ${i === v ? "selected" : ""}>${x}</option>`,
    )
    .join("");
const date = new Date();
const today = [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, "0"),
  String(date.getDate()).padStart(2, "0"),
].join("-");
const link = (url, label) =>
  `<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
const counsel = link(
  "https://www.uscis.gov/avoid-scams/find-legal-services",
  "Find qualified legal help",
);
function resolveRule(p, i) {
  const r = rules.find(
    (x) =>
      x.topic === topics[i] &&
      x.statuses.includes(p.status) &&
      (x.schoolId === null || x.schoolId === p.school),
  );
  let result = r && today > r.recheckBy ? "late" : r?.result || "not_found";
  let body =
    result === "late"
      ? "The review date passed. Check the source before relying on this rule."
      : r?.plainText ||
        (p.status === "Unsure"
          ? "Confirm your dependent category before relying on status-specific rules."
          : "No verified answer in this guide yet. Ask for the written policy before making a decision.");
  const badge = {
    late: "! Needs recheck",
    not_found: "□ Not found",
    depends: "◩ Depends",
    confirmed: "■ Confirmed",
  };
  return { r, result, body, badge };
}
function answer(p, i, sample = false) {
  const { r, result, body, badge } = resolveRule(p, i);
  return `<div class=row><h3>${names[i]}</h3><strong class="${result}">${badge[result]}</strong><p>${body}</p><details><summary>${r ? "Source & question" : "Get a question"}</summary>${r ? link(r.sourceUrl, r.sourceType + " guidance") + "<br><small>Checked " + r.checkedOn + " · Review by " + r.recheckBy + " · " + (r.reviewer || "Not legally reviewed") + "</small>" : ""}<p>${r?.draftQuestion || guides[i].ask}</p>${sample ? "" : '<a href="#ask/' + i + '">Draft a message →</a> · '}<a href="#report/'+(r?.id||'gap')+'">Report a problem</a></details></div>`;
}
function home() {
  main.innerHTML = `<div class=hero><div><small>01 / COLLEGE ON A DEPENDENT VISA</small><h1>Grew up here.<br><mark>Which box</mark><br>are you?</h1><p>One school can have different answers for admissions, tuition, aid and work. Check each one before you decide.</p></div>
<form><fieldset><legend>My status as a dependent child</legend><div class=choices>${statuses.map((s) => `<label><input required type=radio name=status value="${s}" ${profile.status === s ? "checked" : ""}>${s}</label>`).join("")}</div></fieldset>
<label>College in New Jersey<select name=school required><option value="">Choose one of 8 schools</option>${options(schools, profile.school)}</select></label>
<label>Where I am now<select name=stage>${options(stages, profile.stage ?? 1)}</select></label>
<button class=primary>Check my situation <span>→</span></button><small>Saved in this browser · No account</small></form></div>
<div class="quick"><a href="#compare">Compare colleges →</a><a href="#funding">Find scholarships →</a><a href="#stories">Student stories →</a></div><div class=line><h2>Turning 21 soon?</h2><a href="#timeline">Plan backwards from your birthday →</a></div>
<section><small>SAMPLE CHECK / H-4 CHILD</small><h2>Rutgers University</h2><p>New Jersey pilot · General information · No legal review</p>${topics.map((_, i) => answer({ school: 0, status: "H-4" }, i, true)).join("")}</section>`;
  $("form").onsubmit = (e) => {
    e.preventDefault();
    let f = new FormData(e.target);
    Object.assign(profile, {
      status: f.get("status"),
      school: +f.get("school"),
      stage: +f.get("stage"),
    });
    if ((profile.list?.length ?? 0) < 5)
      profile.list = [...new Set([...(profile.list || []), profile.school])];
    save();
    location.hash = "check";
  };
}
function check() {
  if (!profile.status) return home();
  const p = profile,
    idx = [3, 0, 3, 8][p.stage];
  main.innerHTML = `<div class=actions><a href="#home">← Change school or status</a><a href="#compare">Compare schools</a><button onclick="print()">Print my plan</button></div>
<small>NEW JERSEY / ${p.status} / ${stages[p.stage]}</small><h1>${schools[p.school]}</h1>
<p>General information. Confirm work and status decisions with qualified counsel. No legal review.</p>
${topics.map((_, i) => answer(p, i)).join("")}
<section><h2>Do this next</h2><p>${p.status === "Unsure" ? "Confirm your current status with family and counsel using your latest admission and approval records." : ["Ask a counselor which programs require work placements.", "Ask admissions to confirm your category before you submit.", "Get a written role description before accepting a placement.", "Review professional licensing and employment timing with your adviser."][p.stage]}</p><p>${guides[idx].ask}</p><a href="#ask/${idx}">Open message →</a></section>
<details><summary>Compare annual tuition costs</summary><label>Resident net cost ($)<input type=number min=0 id=low></label><label>Nonresident net cost ($)<input type=number min=0 id=high></label><output>Use the same year and include only confirmed grants.</output></details>`;
  $("#low").value = profile["cost" + p.school + "-0"] ?? "";
  $("#high").value = profile["cost" + p.school + "-1"] ?? "";
  main.oninput = () => {
    for (const [i, id] of ["#low", "#high"].entries()) {
      profile["cost" + p.school + "-" + i] =
        $(id).valueAsNumber >= 0 ? $(id).value : "";
    }
    save();
    let a = $("#low").valueAsNumber,
      b = $("#high").valueAsNumber;
    $("output").textContent =
      a >= 0 && b >= 0
        ? "Annual difference (nonresident minus resident) $" +
          (b - a).toLocaleString()
        : "Enter both annual costs using only confirmed grants.";
  };
  main.oninput();
}
function ask(i) {
  if (!guides[i]) i = 0;
  const g = guides[i],
    tag = [profile.school, profile.status, i].join("-");
  main.innerHTML = `<article><small>QUESTION BOOK / ${schools[profile.school] || "GENERAL"}</small><h1>Ask the right office.</h1>
<label>Topic<select>${options(
    guides.map((x) => x.title),
    i,
  )}</select></label><h3>${g.office}</h3><p>Keep names, case numbers and scans out of these notes. Copy the draft into your own email.</p><label>Message<textarea rows=8 id=msg></textarea></label><button id=copy>Copy message</button>
<label>What I learned<textarea id=note></textarea></label><label>Follow-up date<input type=date></label><p>Notes stay on this browser, grouped by school, status and topic.</p><a href="#check">Back to plan →</a></article>`;
  $("select").onchange = (e) => (location.hash = "ask/" + e.target.value);
  $("#msg").value =
    "Hello,\n\n" +
    (profile.status && profile.status !== "Unsure"
      ? "I’m a dependent child in " + profile.status + " status. "
      : "") +
    (schools[profile.school]
      ? "My question concerns " + schools[profile.school] + ". "
      : "") +
    g.ask +
    "\n\nCould you share the current written guidance? Thank you!";
  $("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("#msg").value);
      $("#copy").textContent = "Copied";
    } catch {
      $("#msg").select();
      $("#copy").textContent = "Use your device’s copy command";
    }
  };
  for (let f of [$("#note"), $("input")]) {
    let k = tag + f.type;
    f.value = profile[k] || "";
    f.oninput = () => {
      profile[k] = f.value;
      save();
    };
  }
}
function page(title, body) {
  main.innerHTML =
    '<article><a href="#home">← School check</a><h1>' +
    title +
    "</h1>" +
    body +
    "</article>";
}
function timeline() {
  page(
    "The line to 21",
    `<p>H-4 and L-2 child eligibility ends at 21 and can end sooner. Review your documents with counsel now. F-1 is one possibility to discuss. These reminders are planning suggestions, never filing deadlines.</p>
${link(rules.find((r) => r.topic === "work" && r.statuses.includes("H-4")).sourceUrl, "USCIS H-4")} · ${link(rules.find((r) => r.topic === "work" && r.statuses.includes("L-2")).sourceUrl, "USCIS L-2")}
<p>Sources checked Dec 30, 2026 · No legal review</p>${roadmap()}<h2>Work back from 21</h2><label>Birth month and year (optional)<input type=month min="1900-01" max="${today.slice(0, 7)}"></label><p>Used only on this screen. No birth date is saved.</p><div aria-live=polite id=dates></div>${counsel}<br><a href="#ask/4">Prepare questions for counsel →</a>`,
  );
  $("input").oninput = (e) => {
    const [y, m] = e.target.value.split("-").map(Number);
    const when = (n) => new Date(y + 21, m - 1 - n, 1);
    $("#dates").innerHTML =
      !y || !m || !e.target.validity.valid
        ? "Enter a valid past month."
        : (when(0) <= date
            ? "<strong>Birthday month reached. Seek individual advice promptly.</strong>"
            : "") +
          [
            "Review the earliest relevant status date with counsel.",
            "Ask your school about enrollment, funding and backup plans.",
            "Your 21st birthday month. Review the exact day with counsel well beforehand.",
          ]
            .map(
              (s, i) =>
                `<section class="stop"><small>${when([12, 6, 0][i]) < date ? "Review now · " : ""}` +
                when([12, 6, 0][i]).toLocaleString("en-US", {
                  month: "long",
                  year: "numeric",
                }) +
                "</small><p>" +
                s +
                "</p></section>",
            )
            .join("");
  };
}
const shortNames = [
  "Rutgers",
  "NJIT",
  "Montclair",
  "Stockton",
  "TCNJ",
  "Kean",
  "Ramapo",
  "William Paterson",
];
function selected() {
  return (
    profile.list ?? (profile.school === undefined ? [0, 1] : [profile.school])
  );
}
function compare() {
  main.innerHTML = `<div class="line"><div><small>NEW JERSEY / EIGHT PUBLIC COLLEGES</small><h1>Compare <mark>schools</mark></h1></div><a href="#plan">My plan →</a></div>
 <div class="tools"><label>Dependent child status<select id="category">${options(statuses, statuses.indexOf(profile.status || "Unsure"))}</select></label>
 <fieldset><legend>Choose up to five schools · Uncheck one to swap</legend><div class="schoolList">${schools.map((s, i) => `<label title="${s}"><input type=checkbox value="${i}" ${selected().includes(i) ? "checked" : ""}> ${shortNames[i]}</label>`).join("")}</div></fieldset></div>
 <div id="matrix"></div>`;
  function draw() {
    const list = selected(),
      status = profile.status || "Unsure";
    document
      .querySelectorAll(".schoolList input")
      .forEach((c) => (c.disabled = !c.checked && list.length >= 5));
    if (!list.length) {
      $("#matrix").innerHTML = "<p>Select a school to start comparing.</p>";
      return;
    }
    const row = (title, cell) =>
      `<tr><th scope=row>${title}</th>${list.map((i) => "<td>" + cell(i) + "</td>").join("")}</tr>`;
    $("#matrix").innerHTML =
      `<p>${status === "Unsure" ? "Choose H-4 or L-2 to see guidance for that status. " : ""}Open a label for details and sources. “Not found” means we lack an answer. <a href="#method">How we check</a></p>
 <div class="sheet" tabindex=0 role=region aria-label="School comparison, scroll sideways for more schools"><table><thead><tr><th scope=col>College</th>${list.map((i) => `<th scope=col><a href="#check/${i}">${shortNames[i]} ↗</a></th>`).join("")}</tr></thead>
 <tbody>${topics
   .map((_, t) =>
     row(names[t], (school) => {
       const { result, body, r, badge } = resolveRule({ school, status }, t);
       return `<details><summary><b class="${result}">${badge[result]}</b></summary>${body}<br>${r ? link(r.sourceUrl, r.sourceType) + "<br><small>Checked " + r.checkedOn + " · Review by " + r.recheckBy + "</small>" : ""}<br><a href="#ask/${t}/${school}">Ask about this</a></details>`;
     }),
   )
   .join("")}
 ${["Resident", "Nonresident"].map((label, t) => row(label + " ($)", (s) => `<input type=number min=0 step=0.01 placeholder="—" aria-label="${schools[s]} ${label} annual net cost" data-price="${s}-${t}">`)).join("")}
 ${row("Yearly gap", (s) => `<output id="gap${s}">—</output>`)}
 </tbody></table></div><p>Enter your own annual net costs for the same year, including fees and only confirmed grants. Gap = nonresident minus resident. Estimates stay on this device.</p><small>General information · No legal review</small>`;
    for (const input of document.querySelectorAll("[data-price]")) {
      const k = "cost" + input.dataset.price;
      input.value = profile[k] ?? "";
      input.oninput = () => {
        profile[k] = input.validity.valid ? input.value : "";
        save();
        gaps();
      };
    }
    function gaps() {
      for (const s of list) {
        const [a, b] = [0, 1].map((t) => profile["cost" + s + "-" + t]);
        $("#gap" + s).textContent =
          a && b
            ? (b - a).toLocaleString("en-US", {
                style: "currency",
                currency: "USD",
              })
            : "—";
      }
    }
    gaps();
  }
  $(".tools").onchange = () => {
    profile.status = statuses[+$("#category").value];
    profile.list = Array.from(
      document.querySelectorAll(".schoolList input:checked"),
      (x) => +x.value,
    );
    profile.stage ??= 1;
    save();
    draw();
  };
  draw();
}
function timing(o) {
  if (!o.timing) return "";
  const closed = o.end && o.end < today;
  return `<p class="${closed ? "late" : "mono"}">${closed ? "Closed · " : today > o.review ? "Recheck dates · " : ""}${o.timing}</p>`;
}
const milestones = [
  [
    "High school",
    "Check requirements before picking a program",
    "Ask which courses involve clinical hours, research or an outside placement.",
    3,
  ],
  [
    "Applications",
    "Confirm how each school classifies you",
    "Get the admissions category in writing and request a separate tuition review.",
    0,
  ],
  [
    "In college",
    "Check an offer before committing",
    "Gather the duties, schedule and compensation details for individual review.",
    3,
  ],
  [
    "Graduation",
    "Map the transition after your degree",
    "Discuss licensing, future status and backup dates with advisers.",
    8,
  ],
];
function roadmap() {
  const stage = profile.stage ?? 1;
  return `<div class="road"><h2>Through school</h2>${milestones.map(([name, title, body, i], n) => `<details ${n === stage ? "open" : ""}><summary>${name} · ${title}</summary><p>${body}</p><a href="#ask/${i}">Draft my question →</a></details>`).join("")}</div>`;
}
function stories() {
  const base = "https://improvethedream.org/stories/";
  const entries = [
    [
      "An international label after a US childhood",
      "Tanuj",
      "Tanuj remembers little of life before moving to the US at four. Continuing school meant navigating an international student classification in the country where he grew up.",
      base,
      0,
      "Check my application category",
    ],
    [
      "The internship gap",
      "Maria Isabel Campos",
      "After attending middle and high school in Texas, Maria studied at UT Austin as an L-2 dependent. She describes struggling to get internship experience during her first two undergraduate years.",
      "https://improvethedream.org/wp-content/uploads/2025/09/Collection-of-Stories-from-Members-of-Improve-The-Dream-for-SJC-Hearing.pdf#page=7",
      3,
      "Prepare for a placement",
    ],
    [
      "Where home is",
      "Mannie",
      "Mannie came to the US from Zambia in 2007 and describes the distance between feeling American and having that identity reflected in official paperwork.",
      base,
      9,
      "Ask for support",
    ],
  ];
  page(
    "Growing up here",
    `<p>Three personal accounts published by Improve The Dream, summarized here. Each describes one experience. Check current policies separately.</p>${entries.map(([title, name, text, url, i, action], n) => `<section class=story><small>0${n + 1} / ${name}</small><h2>${title}</h2><p>${text}</p><div class=actions>${link(url, "Read the original")}<a href="#ask/${i}">${action} →</a></div></section>`).join("")}`,
  );
}
function overview(tasks, stage) {
  const due = tasks.find((t) => t.due);
  const school = profile.school ?? selected()[0];
  const [, title, body, i] = milestones[stage];
  return `<div class=overview><div><small>${due ? "NEXT FOLLOW-UP · " + due.due : "START HERE · " + stages[stage]}</small><h2>${due ? due.g.title : title}</h2><p>${due ? schools[due.school] + " · " + due.g.office : body}</p><a href="#ask/${due?.i ?? i}/${due?.school ?? school ?? ""}">Open question →</a></div><div><a href="#compare">Compare schools <b>${selected().length}</b></a><a href="#funding">Saved funding options <b>${savedPrograms().filter((o) => o.type === "Funding").length}</b></a><a href="#timeline">Plan for 21 →</a></div></div>`;
}
function dashboard() {
  const status = profile.status || "Unsure",
    stage = profile.stage ?? 1;
  const tasks = [];
  for (const school of schools.keys())
    guides.forEach((g, i) => {
      const tag = [school, status, i].join("-"),
        due = profile[tag + "date"];
      if (due || profile[tag + "textarea"]) tasks.push({ due, school, i, g });
    });
  tasks.sort((a, b) => (a.due || "z").localeCompare(b.due || "z"));
  main.innerHTML = `<small>NEW JERSEY / ${status}</small><h1>My <mark>plan</mark></h1>
 ${overview(tasks, stage)}<label>My stage<select id="myStage">${options(stages, stage)}</select></label>
 <div class=line><h2>My schools</h2><a href="#compare">Edit comparison →</a></div>
 ${
   selected()
     .map(
       (s) =>
         `<div class="task"><a href="#check/${s}">${schools[s]}</a><a href="#ask/${[3, 0, 3, 8][stage]}/${s}">${["Ask about placements", "Check admissions", "Review an internship", "Discuss graduation"][stage]} →</a></div>`,
     )
     .join("") || "<p>Add schools in Compare.</p>"
 }
 <section><h2>Notes & follow-ups</h2><p>All schools for this status. Dates are your own reminders.</p>
 ${tasks.map(({ due, school, i, g }) => `<div class=task><small class="${due && due <= today ? "late" : ""}">${due ? (due < today ? "Past due · " : due === today ? "Today · " : "") + due : "Note"} · ${shortNames[school]}</small><a href="#ask/${i}/${school}">${g.title} →</a></div>`).join("") || "<p>Choose a school above and add a follow-up date or note to see it here.</p>"}</section>
 <section><h2>Saved opportunities & funding</h2>${
   savedPrograms()
     .map(
       (o) =>
         `<div class=task><div>${o.title}${timing(o)}</div>${link(o.url, "Official details")}</div>`,
     )
     .join("") || "<p>Save a course, competition or project to see it here.</p>"
 }<div class=actions><a href="#find">Explore programs →</a><a href="#funding">Find funding →</a></div></section><div class=line><h2>Planning ahead</h2><a href="#timeline">Explore the timeline to 21 →</a></div>`;
  $("#myStage").onchange = (e) => {
    profile.stage = +e.target.value;
    save();
    dashboard();
    $("#myStage").focus();
  };
}
function savedPrograms() {
  return opportunities.filter((o) => profile.bookmarks?.includes(o.id));
}
function finder(funding = false) {
  const directory = opportunities
    .filter((o) => (o.type === "Funding") === funding)
    .sort(
      (a, b) =>
        Number(selected().includes(b.school)) -
        Number(selected().includes(a.school)),
    );
  main.innerHTML = `<div class=line><div><small>STUDENT DIRECTORY / 01</small><h1>${funding ? "Scholarships & <mark>prizes</mark>" : "Find an <mark>opportunity</mark>"}</h1></div><a href="#plan">My plan →</a></div>
<p>${funding ? "School awards for your shortlist appear first. Check eligibility, timing and renewal terms before budgeting." : "Explore programs by school stage and interest."} The filters describe the audience. Confirm your eligibility with the organizer and check work or payment questions with qualified counsel.</p>
<div class="filters">${[
    ["level", "School stage", "High school", "College"],
    ["field", "Interest", ...new Set(directory.map((o) => o.field))],
    ...(funding
      ? [["cycle", "Timing", "Exclude closed", "Closed only"]]
      : [["type", "Activity", ...new Set(directory.map((o) => o.type))]]),
  ]
    .map(
      ([id, name, ...values]) =>
        `<label>${name}<select id="${id}"><option value="">All</option>${values.map((v) => "<option>" + v + "</option>").join("")}</select></label>`,
    )
    .join("")}<button id=resetFilters>Reset filters</button></div>
<div id=total aria-live=polite></div><div id=programs></div>`;
  if (!funding && profile.stage != null)
    $("#level").value = profile.stage < 2 ? "High school" : "College";
  function show() {
    const matches = directory.filter((o) => {
      const closed = Boolean(o.end && o.end < today);
      if (
        funding &&
        $("#cycle").value &&
        closed !== ($("#cycle").value === "Closed only")
      )
        return false;
      return (funding ? ["level", "field"] : ["level", "type", "field"]).every(
        (k) =>
          !$("#" + k).value || o[k] === "Both" || o[k] === $("#" + k).value,
      );
    });
    $("#total").textContent =
      matches.length + " of " + directory.length + " listings";
    $("#programs").innerHTML =
      matches
        .map(
          (o) =>
            `<section id="${o.id}" class=program><div><small>${o.field} / ${o.type}</small><h2>${o.title}</h2>${timing(o)}<p>${o.level === "Both" ? "High school & college" : o.level}</p><button data-save="${o.id}" aria-pressed="${!!profile.bookmarks?.includes(o.id)}">${profile.bookmarks?.includes(o.id) ? "✓ Saved · Remove" : "+ Save to my plan"}</button></div><div><p>${o.info}</p><p><b>What to check</b> · ${today > o.review ? "Review overdue. Confirm current criteria and dates with the organizer." : o.check}</p>${link(o.url, "Official details")} ${o.extra ? link(o.extra, "Age groups") : ""}<br><small>Checked ${o.checked} · Review by ${o.review}</small><details><summary>What to ask</summary><p>I’m interested in ${o.title}. ${statuses.slice(0, 2).includes(profile.status) ? "I have " + profile.status + " dependent child status. " : ""}Can I participate? Are there separate eligibility or documentation requirements for awards, stipends or travel? Could you share your current written policy?</p></details></div></section>`,
        )
        .join("") ||
      "<p>No matches in this pilot. Try resetting the filters.</p>";
  }
  $(".filters").onchange = show;
  $("#resetFilters").onclick = () => {
    document.querySelectorAll(".filters select").forEach((s) => (s.value = ""));
    show();
  };
  $("#programs").onclick = (e) => {
    const id = e.target.dataset.save;
    if (!id) return;
    const saved = new Set(profile.bookmarks);
    saved.has(id) ? saved.delete(id) : saved.add(id);
    profile.bookmarks = [...saved];
    save();
    show();
    $("#" + id + " button").focus({ preventScroll: true });
  };
  show();
}
function menu(open) {
  $("#links").classList.toggle("expanded", open);
  $("#menu").setAttribute("aria-expanded", String(open));
  $("#menu").textContent = open ? "Close −" : "Menu +";
}
$("#menu").onclick = () => menu(!$("#links").classList.contains("expanded"));
$("#links").onclick = () => menu(false);
function render() {
  menu(false);
  main.oninput = null;
  let [route, arg, target] = location.hash.slice(1).split("/");
  const school = route === "check" ? arg : route === "ask" ? target : undefined;
  if (school && schools[Number(school)]) {
    profile.school = Number(school);
    profile.status ??= "Unsure";
    profile.stage ??= 1;
    save();
  }
  document.querySelectorAll("nav a").forEach((a) => {
    a.removeAttribute("aria-current");
    if (a.hash === "#" + (route === "check" ? "home" : route || "home"))
      a.setAttribute("aria-current", "page");
  });
  switch (route) {
    case "compare":
      compare();
      break;
    case "stories":
      stories();
      break;
    case "funding":
      finder(true);
      break;
    case "find":
      finder();
      break;
    case "plan":
      dashboard();
      break;
    case "check":
      check();
      break;
    case "ask":
      ask(Number(arg));
      break;
    case "timeline":
      timeline();
      break;
    case "guides":
      page(
        "Questions by topic",
        "<label>Search the guides<input type=search></label><div id=list></div>",
      );
      $("input").oninput = () => {
        $("#list").innerHTML =
          guides
            .map((g, i) =>
              JSON.stringify(g)
                .toLowerCase()
                .includes($("input").value.toLowerCase())
                ? `<section><h3>${g.title}</h3><p>${g.ask}</p><a href="#ask/${i}">Ask · ${g.office} →</a></section>`
                : "",
            )
            .join("") || "No match. Try tuition, SSN or work.";
      };
      $("input").oninput();
      break;
    case "adults":
      page(
        "For parents & counselors",
        `<button onclick="print()">Print this handout</button><section><h2>At home</h2><p>Review each family member’s latest admission and approval dates privately. Ask counsel about job changes and turning 21. Compare both tuition rates before committing.</p>${counsel}</section><section><h2>In a counseling meeting</h2><p>Ask what the student wants help with before requesting details. Separate admissions from tuition, state grants and federal aid. Check eligible noncitizen criteria before advising a student to file FAFSA. Ask about alternative aid forms.</p>${link("https://studentaid.gov/understand-aid/eligibility/requirements/non-us-citizens", "Federal Student Aid")}<p>Check placement requirements early. Refer authorization questions to qualified counsel. Offer a private follow-up and a written list of contacts.</p></section>`,
      );
      break;
    case "method":
      page(
        "How we check facts",
        '<p>Confirmed means a source expressly supports the narrow statement. Depends means conditions need checking. Not found means we lack a specific answer, not that you are ineligible. Needs recheck means our review date passed.</p><p>School guidance applies only to that school. State grant information covers NJ TAG only. Federal work guidance concerns dependent children. No individual eligibility decisions or legal review.</p><h2>Change log</h2><p>December 30, 2026 · Expanded to eight NJ schools and six opportunities, six funding leads, separate work sources and a local question log.</p><a href="#report">Prepare a correction →</a>',
      );
      break;
    case "privacy":
      page(
        "Your data",
        "<p>This prototype saves your saved programs, cost estimates, selections, follow-up dates and notes in this browser without encryption. Anyone using this browser profile may see them. Use Clear my data before leaving a shared computer. Printed copies and clipboard contents remain separate.</p><p>No accounts, analytics or document uploads. Birth month stays on the timeline screen. External links have their own privacy policies.</p>",
      );
      break;
    case "report":
      page(
        "Report a problem",
        "<p>Private reporting is not connected yet. Save this draft for the project owner. Include only the public policy and source link.</p><label>Correction draft<textarea rows=7></textarea></label>",
      );
      $("textarea").value =
        "Record " +
        (rules.find((r) => r.id === arg)?.id || "missing information") +
        "\nSchool or topic\n\nSuggested correction\n\nOfficial source URL\n";
      break;
    default:
      home();
  }
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
$("#clear").onclick = () => {
  try {
    localStorage.removeItem(key);
  } catch {
    blocked = true;
  }
  profile = {};
  $("#notice").textContent = blocked
    ? "Browser storage inaccessible. Clear site data in browser settings."
    : "Local plan and notes cleared.";
  history.replaceState(null, "", location.pathname);
  render();
};
window.onhashchange = render;
save();
render();
