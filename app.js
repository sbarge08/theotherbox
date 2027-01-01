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
const [directory, rules, guides, opportunities, tuition, contacts] =
  await Promise.all(
    ["schools", "rules", "guides", "opportunities", "tuition", "contacts"].map(
      (x) =>
        fetch(x + ".json")
          .then((r) => r.json())
          .catch((e) => {
            if (x === "contacts") return {};
            throw e;
          }),
    ),
  ).catch(() => {
    main.textContent =
      "Open this project through a web server so your browser can read the school files.";
    throw Error("School files unavailable");
  });
const regions = Object.fromEntries(
  "AL Alabama|AK Alaska|AS American Samoa|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|GU Guam|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|MP Northern Mariana Islands|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|PR Puerto Rico|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VI US Virgin Islands|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming"
    .split("|")
    .map((s) => [s.slice(0, 2), s.slice(3)]),
);
const safe = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const count = Object.keys(directory).length.toLocaleString("en-US");
function loadCustom() {
  for (const [k, v] of Object.entries(profile.custom || {}))
    if (/^[1-9]\d{12}$/.test(k) && Object.hasOwn(regions, v[2]))
      directory[k] = [v[0], "", v[2], 0, "", null];
}
loadCustom();
const schools = {},
  shortNames = {},
  searchIndex = {};
const norm = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
function indexCampus(k) {
  const [name, city, state, , alias] = directory[k];
  schools[k] = safe(name);
  shortNames[k] =
    [
      "Rutgers–NB",
      "NJIT",
      "Montclair",
      "Stockton",
      "TCNJ",
      "Kean",
      "Ramapo",
      "William Paterson",
    ][k] || schools[k];
  searchIndex[k] = norm(
    [
      name,
      city,
      state,
      alias,
      shortNames[k],
      name
        .split(/\W+/)
        .map((v) => v[0])
        .join(""),
    ].join(" "),
  );
}
Object.keys(directory).forEach(indexCampus);
const stateOptions = (v, all) =>
  '<option value="">' +
  all +
  "</option>" +
  Object.entries(regions)
    .map(
      ([code, name]) =>
        `<option value="${code}" ${v === code ? "selected" : ""}>${name}</option>`,
    )
    .join("");
function picker(multi = false) {
  return `<div class=locations><label>Home state<select id=homeState>${stateOptions(profile.home, "Prefer to skip")}</select></label><label>School location<select id=location>${stateOptions("", "All states & territories")}</select></label></div>
 <label>Find a college<input id=lookup type=search placeholder="Name, city or abbreviation" autocomplete=off></label><label>Campus<select id=campus name=school ${multi ? "" : "required"}></select></label><small id=matches aria-live=polite></small>
 <button id=showAll type=button>Show all matches</button>
 ${multi ? "<button type=button id=addSchool>Add to comparison +</button>" : ""}
 <details class=custom><summary>Can’t find your school?</summary><label>School name<input id=customName maxlength=100></label><p>Set the school location above, then add it to this browser. Custom schools get a general checklist.</p><button type=button id=customAdd>Add my school</button><p role=status id=customError></p></details>`;
}
function wirePicker(multi = false) {
  const current = multi ? undefined : profile.school;
  function refresh(id, expand = false) {
    const q = norm($("#lookup").value),
      state = $("#location").value;
    const keys = Object.keys(directory).filter(
      (k) =>
        (!state || directory[k][2] === state) &&
        (!q || q.split(" ").every((t) => searchIndex[k].includes(t))),
    );
    const rank = (k) =>
      !q
        ? 0
        : norm(directory[k][0]) === q
          ? 0
          : searchIndex[k].startsWith(q)
            ? 1
            : searchIndex[k].includes(" " + q + " ")
              ? 2
              : 3;
    keys.sort(
      (a, b) => rank(a) - rank(b) || schools[a].localeCompare(schools[b]),
    );
    const shown = expand ? keys : keys.slice(0, 100);
    $("#showAll").hidden = expand || keys.length <= 100;
    if (id != null && directory[id] && !shown.includes(String(id)))
      shown.unshift(String(id));
    $("#campus").innerHTML =
      '<option value="">Choose a campus</option>' +
      shown
        .map(
          (k) =>
            `<option value="${k}">${schools[k]} · ${safe(directory[k][1])} ${directory[k][2]}</option>`,
        )
        .join("");
    $("#campus").value = id ?? (keys.length === 1 ? keys[0] : "");
    $("#matches").textContent =
      !expand && keys.length > 100
        ? "Showing the first 100 of " +
          keys.length.toLocaleString() +
          " matches. Type to narrow."
        : keys.length + " matches";
  }
  $("#showAll").onclick = () => {
    refresh($("#campus").value || undefined, true);
    $("#campus").focus();
  };
  $("#lookup").oninput = () => refresh();
  $("#location").onchange = () => refresh();
  $("#homeState").onchange = () => {
    profile.home = $("#homeState").value;
    save();
    if (multi)
      $("#category").dispatchEvent(new Event("change", { bubbles: true }));
  };
  $("#customAdd").onclick = () => {
    const name = $("#customName").value.trim(),
      state = $("#location").value;
    if (!state || !name) {
      $("#customError").textContent =
        "Choose a school location and enter a name.";
      return;
    }
    const id = Date.now();
    profile.custom ??= {};
    profile.custom[id] = [name, "", state];
    loadCustom();
    indexCampus(id);
    save();
    $("#lookup").value = name;
    refresh(id);
    $(".custom").open = false;
    $("#campus").focus();
  };
  refresh(current);
}
function tuitionLink(id) {
  const [, , state, control] = directory[id];
  return control <= 1 && tuition[state]
    ? `<a href="#tuition/${state}/${id}">${regions[state]} tuition guide →</a>`
    : "";
}
function tuitionGuide(code, id, selection) {
  const state = Object.hasOwn(tuition, code) ? code : "";
  const campus =
    /^\d+$/.test(id) && directory[id]?.[2] === state && directory[id][3] <= 1
      ? id
      : null;
  const record = tuition[state];
  const overdue = today > "2027-03-30";
  page(
    "In-state <mark>tuition</mark>",
    `
 <p>Choose where you plan to study. Public colleges can use different rules for tuition, admission and financial aid. Private college? Ask for the cost after institutional grants.</p>
 <div class=locations><label>College location<select id=tuState><option value="">Select a state or DC</option>${Object.entries(
   regions,
 )
   .filter(([k]) => tuition[k])
   .map(
     ([k, n]) =>
       `<option value="${k}" ${state === k ? "selected" : ""}>${n}</option>`,
   )
   .join("")}</select></label>
 <label>Dependent child<select id=tuVisa>${["Both statuses", "H-4", "L-2"].map((v) => `<option ${profile.status === v ? "selected" : ""}>${v}</option>`).join("")}</select></label></div>
 ${
   !record
     ? `<p>All 50 states and DC · Choose a location to see a source, what it covers and a message to send.</p>${tuition[profile.home] ? `<a href="#tuition/${profile.home}">Explore ${regions[profile.home]} →</a>` : ""}`
     : `
 <section><small>${record.scope} / ${regions[state]}</small><h2>${record.name}</h2>
 <p>${record.scope === "Campus example" ? "This example covers the named school only." : record.scope === "University system" ? "Check that your campus belongs to this system." : "Confirm which public colleges and terms this source covers."} A visa category alone cannot determine your rate.</p>
 <div id=tuFacts aria-live=polite></div>
 ${link(record.url, "Read the source")}<p><small>Collected Dec 30, 2026 · Review by Mar 30, 2027 · No legal review</small></p>
 <details><summary>What does domicile mean?</summary><p>Your permanent home. Ask whose home counts, how long it must be established and which documents show intent to stay. A waiver can reduce a bill without changing residency.</p></details></section>
 <div id=tuCampus></div><section><h2>Ask before you commit</h2>
 <p>Send this to ${campus ? schools[campus] + "’s" : "your college’s"} residency office or registrar. Leave out document numbers and scans.</p>
 <label>Your draft<textarea id=tuDraft rows=9></textarea></label>
 <button id=tuCopy>Copy question</button> <span id=tuNotice role=status></span>
 <p>Before budgeting, request a written rate for your entry term. Ask whether turning 21 or changing status triggers another review.</p>
 <div class=actions>${campus ? `<a href="#check/${campus}">Back to campus →</a>` : ""}<a href="#compare">Compare costs →</a><a href="#report">Report a change →</a></div></section>`
 }`,
  );
  $("#tuState").onchange = (e) => {
    location.hash =
      "tuition/" +
      e.target.value +
      "/" +
      ($("#tuVisa").selectedIndex === 0 ? "" : $("#tuVisa").value);
  };
  const visa = $("#tuVisa");
  if (statuses.slice(0, 2).includes(id)) visa.value = id;
  if (selection === "both") visa.selectedIndex = 0;
  else if (statuses.slice(0, 2).includes(selection)) visa.value = selection;
  if (!record) return;
  function refresh() {
    const all = visa.selectedIndex === 0;
    const choices = all ? statuses.slice(0, 2) : [visa.value];
    $("#tuFacts").innerHTML = overdue
      ? "<p class=late>Review overdue. Check the current policy with your school.</p>"
      : choices
          .map(
            (v) =>
              `<p><b>${v} child · </b>${record[v] || "Unconfirmed here. Ask whether this child status and the parent’s category qualify for consideration."}</p>`,
          )
          .join("");
    const matching = rules.filter(
      (r) =>
        r.topic === "tuition" &&
        r.state === state &&
        choices.some((v) => r.statuses.includes(v)) &&
        r.schoolId !== null,
    );
    const ids = [
      ...new Set(matching.flatMap((r) => r.schoolIds || [r.schoolId])),
    ]
      .filter((n) => directory[n][3] === 1 && (!campus || n === Number(campus)))
      .sort((a, b) => schools[a].localeCompare(schools[b]));
    $("#tuCampus").innerHTML = ids.length
      ? "<section><h2>" +
        (campus ? "Your college" : "Find your campus") +
        "</h2><p>Selected schools with a campus or system source. Other colleges may have different policies.</p>" +
        ids
          .map((n) => {
            const records = matching.filter(
              (r) => r.schoolId === n || r.schoolIds?.includes(n),
            );
            const url = record.campusLinks?.[n];
            return (
              "<details " +
              (campus ? "open" : "") +
              "><summary>" +
              schools[n] +
              "</summary>" +
              records
                .map(
                  (r) =>
                    "<p><b>" +
                    r.statuses.join(" / ") +
                    "</b> " +
                    (today > r.recheckBy
                      ? "Review overdue. Check with the school."
                      : r.plainText) +
                    "</p>" +
                    link(r.sourceUrl, r.sourceType),
                )
                .join("") +
              "<div class=actions>" +
              (url ? link(url, "Campus residency") : "") +
              (campus
                ? ""
                : '<a href="#tuition/' +
                  state +
                  "/" +
                  n +
                  "/" +
                  (all ? "both" : visa.value) +
                  '">Draft a question for this school</a>') +
              "</div></details>"
            );
          })
          .join("") +
        "</section>"
      : "";
    $("#tuDraft").value =
      "Hello, I’m considering " +
      (campus ? directory[campus][0] : "your college") +
      (regions[profile.home] ? " and live in " + regions[profile.home] : "") +
      ". " +
      (all
        ? "How do you assess H-4 and L-2 dependent children separately?"
        : "I’m an " + visa.value + " dependent child.") +
      "\n\n" +
      (campus
        ? all
          ? "Which residency or waiver routes apply at your campus, and what evidence of parental domicile do you require?"
          : currentTuitionQuestion(campus, visa.value)
        : record.ask) +
      "\n\nCould you send the policy for my entry term, any tuition waiver options, the required documents and the deadlines for initial review and appeal? Thank you.";
    $("#tuNotice").textContent = "";
  }
  visa.onchange = refresh;
  refresh();
  composeControls($("#tuDraft"), campus, "tuition", "Residency review inquiry");
  $("#tuCopy").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("#tuDraft").value);
      $("#tuNotice").textContent = "Copied.";
    } catch {
      $("#tuDraft").select();
      $("#tuNotice").textContent = "Select Copy on your device.";
    }
  };
}
function campusLinks(id) {
  const [name, city, state, control, , unit, website, admissions, aid, price] =
    directory[id];
  return `<div class=campus><b>${[safe(city), regions[state], ["Student added", "Public", "Private nonprofit", "Private for-profit"][control]].filter(Boolean).join(" · ")}</b><div class=actions>${[
    [website, "Website"],
    [tuition[state]?.campusLinks?.[id], "Campus residency"],
    [admissions, "Admissions"],
    [aid, "Financial aid"],
    [price, "Net price"],
    [
      unit ? "https://nces.ed.gov/collegenavigator/?id=" + unit : null,
      "College Navigator",
    ],
  ]
    .filter(([url]) => url)
    .map(([url, label]) => link(url, label))
    .join(
      "",
    )}${tuitionLink(id)}<a href="#state-aid/${id}">State aid planner →</a></div><small>${unit ? "IPEDS 2024 · Campus links can change." : "Custom entry · No verified campus record."}</small></div>`;
}
function promptFor(id, i) {
  if (topics[i] === "federal")
    return "How can I verify federal aid eligibility, and which other funding applications should I submit?";
  if (topics[i] === "college")
    return "Which institutional grants or merit awards consider my status? What forms and renewal requirements apply?";
  if (!directory[id]) return guides[i].ask;
  const dest = regions[directory[id][2]],
    home = regions[profile.home],
    out = home && home !== dest,
    priv = directory[id][3] > 1;
  if (i === 0)
    return (
      "Which application category should I use at " +
      directory[id][0] +
      "? If I attended a US high school, what English testing, transcript or funding documents do you require?"
    );
  if (i === 1)
    return priv
      ? "Does your tuition vary by residency or status? Please send the full cost of attendance, required insurance and any international fees."
      : (out
          ? "I live in " +
            home +
            ". Are there nonresident waivers or reciprocity options for study in " +
            dest +
            "? "
          : "How do you evaluate my family’s domicile and dependent status in " +
            dest +
            "? ") +
          "What proof, deadlines and appeals apply? Could a status change affect my rate?";
  if (i === 2)
    return (
      (out
        ? "Can I use aid from " + home + " at your school in " + dest + "? "
        : "Which " + dest + " grants should I check? ") +
      "Which institutional scholarships consider dependent students? If I cannot use FAFSA, what alternative forms and deadlines apply?"
    );
  return guides[i].ask;
}

const statuses = ["H-4", "L-2", "Unsure"],
  stages = [
    "In high school",
    "Applying to college",
    "In college",
    "Graduating college",
  ];
const topics = ["apply", "tuition", "aid", "work", "college", "federal"],
  names = [
    "Admissions",
    "Tuition",
    "State aid",
    "Work",
    "College aid",
    "Federal aid",
  ];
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
function currentTuitionQuestion(school, status) {
  const { r, result } = resolveRule({ school: Number(school), status }, 1);
  return r && result !== "late" ? r.draftQuestion : promptFor(school, 1);
}
function messageQuestion(i) {
  if (i > 2 || !directory[profile.school]) return guides[i].ask;
  if (!profile.status || profile.status === "Unsure") {
    const index = [0, 1, 4][i],
      qs = [
        ...new Set(
          ["H-4", "L-2"]
            .map((status) => resolveRule({ ...profile, status }, index))
            .filter((x) => x.r && x.result !== "late")
            .map((x) => x.r.draftQuestion)
            .filter(Boolean),
        ),
      ];
    if (qs.length)
      return (
        "Could you explain how your policy works for H-4 and L-2 dependent children separately? " +
        qs.join(" ")
      );
  }
  if (i === 1) return currentTuitionQuestion(profile.school, profile.status);
  const specific = (t) => {
    const { r, result } = resolveRule(profile, t);
    return r && result !== "late" ? r.draftQuestion : "";
  };
  if (i === 0) return specific(0) || promptFor(profile.school, 0);
  return [specific(4), specific(2) || promptFor(profile.school, 2)]
    .filter(Boolean)
    .join("\n\n");
}
function questionIndex(t) {
  return t === 4 || t === 5 ? 2 : t;
}
function resolveRule(p, i) {
  const [, , state, control] = directory[p.school];
  const matching = rules.filter(
    (x) => x.topic === topics[i] && x.statuses.includes(p.status),
  );
  const r =
    matching.find(
      (x) =>
        (x.schoolId === p.school || x.schoolIds?.includes(p.school)) &&
        x.state === state &&
        !(
          x.sourceType === "Published budget" &&
          control === 1 &&
          matching.some((y) => y.schoolId === null && y.state === state)
        ),
    ) ??
    matching.find(
      (x) =>
        x.schoolId === null &&
        (x.state === null ||
          (x.state === state &&
            control === 1 &&
            directory[p.school][5] &&
            (i !== 2 || !profile.home || profile.home === state))),
    );
  let result = r && today > r.recheckBy ? "late" : r?.result || "not_found";
  let body =
    result === "late"
      ? "The review date passed. Check the source before relying on this rule."
      : r?.plainText ||
        (p.status === "Unsure"
          ? "Confirm your dependent category before relying on status-specific rules."
          : "No reviewed policy yet. " + safe(promptFor(p.school, i)));
  const badge = {
    late: "! Needs recheck",
    not_found: "□ Not found",
    depends: "◩ Depends",
    confirmed: "■ Confirmed",
  };
  return { r, result, body, badge };
}
// Only approved public summaries belong here. Never add originals or private notes.
const publishedReplies = [];
function officeAnswers(p, i) {
  return publishedReplies
    .filter(
      (a) =>
        a.schoolId === p.school &&
        a.topic === topics[i] &&
        a.statuses.includes(p.status) &&
        a.permission === "granted" &&
        a.officeVerified === true &&
        a.office &&
        a.date &&
        a.term &&
        a.summary,
    )
    .map((a) => {
      const image =
        a.imagePermission === "granted" &&
        a.redacted === true &&
        /^replies\/[a-z0-9_-]+\.(png|webp|jpg)$/.test(a.image)
          ? `<a href="${a.image}" target="_blank" rel="noopener"><img style="max-width:100%;height:auto" loading="lazy" alt="Redacted reply from ${safe(a.office)}. Summary above." src="${a.image}">Open redacted reply ↗</a>`
          : "";
      return `<details class=officeReply><summary>Office reply · ${safe(a.date)}</summary><b>${safe(a.office)} · ${safe(a.term)} · ${safe(p.status)}</b><p>${safe(a.summary)}</p>${image}<small>Shared with permission. This answer concerns the circumstances and term shown. Confirm it for your own case.</small></details>`;
    })
    .join("");
}
function evidenceLabel(r) {
  if (!r) return "No published answer on file";
  if (["State law", "System announcement"].includes(r.sourceType))
    return r.sourceType;
  if (r.sourceType === "Unresolved") return "Ask the registrar";
  if (r.sourceType === "Campus blog") return "Campus blog";
  if (r.schoolIds || r.sourceType === "UC system") return "Shared policy";
  if (r.schoolId === null) return "State source";
  return r.sourceType === "Published budget"
    ? "Published budget"
    : "Campus source";
}
function policyIndex() {
  page(
    "College <mark>sources</mark>",
    `<p>Browse colleges with published guidance on admissions, tuition or institutional aid. A source may cover only one requirement. Status labels show who the guidance is for. Some sources do not name the visa or confirm eligibility. Office replies appear separately when shared with permission.</p>
 <label>Search by college or city<input id=sourceQuery type=search></label>
 <div class=locations><label>State<select id=sourceLoc>${stateOptions("", "All locations")}</select></label>
 <label>Dependent child<select id=sourceVisa><option value="">Both statuses</option><option>H-4</option><option>L-2</option></select></label><label>Show<select id=sourceFilter><option value="">Any topic</option><option value="all">All three topics</option><option value="apply">Admissions</option><option value="tuition">Tuition</option><option value="college">College aid</option></select></label></div>
 <label>Source type<select id=sourceScope><option value="">All sources</option><option value="campus">Campus sources only</option><option value="shared">Shared guidance only</option></select></label><label><input type=checkbox id=sourceEmail> Only show colleges with a published email for the selected topic</label><p id=sourceTotal role=status></p><div id=sourceList></div>`,
  );
  const categories = ["apply", "tuition", "college"];
  const groups = new Map();
  for (const r of rules) {
    if (!categories.includes(r.topic)) continue;
    for (const id of r.schoolIds ?? (r.schoolId == null ? [] : [r.schoolId])) {
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(r);
    }
  }
  const list = [...groups.keys()].sort((a, b) =>
    schools[a].localeCompare(schools[b]),
  );
  function show() {
    const term = norm($("#sourceQuery").value),
      loc = $("#sourceLoc").value,
      f = $("#sourceFilter").value;
    const visa = $("#sourceVisa").value;
    const scope = $("#sourceScope").value;
    const selectedRules = (id) =>
      groups
        .get(id)
        .filter(
          (r) =>
            (!scope || (scope === "shared") === !!r.schoolIds) &&
            (!visa || r.statuses.includes(visa)),
        );
    const matches = list.filter((id) => {
      const [name, city, state, , alias] = directory[id],
        items = selectedRules(id);
      return (
        items.length &&
        (!$("#sourceEmail").checked ||
          (f === "all"
            ? categories.every((t) => contacts[id + "/" + t])
            : items.some(
                (r) => (!f || f === r.topic) && contacts[id + "/" + r.topic],
              ))) &&
        (!loc || loc === state) &&
        norm([name, city, alias].join(" ")).includes(term) &&
        (!f ||
          (f === "all"
            ? categories.every((t) => items.some((r) => r.topic === t))
            : items.some((r) => r.topic === f)))
      );
    });
    $("#sourceTotal").textContent =
      matches.length +
      " of " +
      list.length +
      " campuses with campus or shared sources";
    $("#sourceList").innerHTML =
      matches
        .map((id) => {
          const entries = selectedRules(id);
          return `<details class=custom><summary>${schools[id]} · ${directory[id][2]}</summary>${categories
            .map((t) => {
              const rs = entries.filter((r) => r.topic === t);
              return (
                `<h3>${names[topics.indexOf(t)]}</h3>` +
                (rs.length
                  ? rs
                      .map(
                        (r) =>
                          `<p><b>${r.statuses.join(" / ")} · ${evidenceLabel(r)}</b><br>${today > r.recheckBy ? "Review overdue. Check the current source." : safe(r.plainText)}<br>${link(r.sourceUrl, "Read source")} · Checked ${r.checkedOn}</p>${r.draftQuestion ? "<p><b>Ask the office</b><br>" + safe(r.draftQuestion) + "</p>" : ""}`,
                      )
                      .join("")
                  : "<p>No source matches these filters for this topic.</p>") +
                (rs.length
                  ? `<p>${contacts[id + "/" + t] ? safe(contacts[id + "/" + t][0]) + " · " : ""}<a href="#ask/${categories.indexOf(t)}/${id}${visa ? "/" + visa : ""}">Draft a question →</a></p>`
                  : "")
              );
            })
            .join(
              "",
            )}<a href="#check/${id}${visa ? "/" + visa : ""}">Use this school${visa ? " and " + visa : ""} in my plan →</a></details>`;
        })
        .join("") ||
      '<p>No published match here. <a href="#home">Search the full directory</a> for college links and questions.</p>';
  }
  $("#sourceEmail").onchange =
    $("#sourceScope").onchange =
    $("#sourceVisa").onchange =
    $("#sourceQuery").oninput =
    $("#sourceLoc").onchange =
    $("#sourceFilter").onchange =
      show;
  show();
}
function answer(p, i, sample = false) {
  const { r, result, body, badge } = resolveRule(p, i);
  return `<div class=row><h3>${names[i]}</h3><strong class="${result}">${badge[result]}</strong><p>${body}</p>${sample ? "" : officeAnswers(p, i)}<details><summary>${r ? "Source & question" : "Get a question"}</summary>${r ? link(r.sourceUrl, r.sourceType + " guidance") + "<br><small>Checked " + r.checkedOn + " · Review by " + r.recheckBy + " · " + (r.reviewer || "Not legally reviewed") + "</small>" : ""}<p>${r?.draftQuestion || safe(promptFor(p.school, i))}</p>${sample ? "" : '<a href="#ask/' + questionIndex(i) + '">Draft a message →</a> · '}<a href="#report/'+(r?.id||'gap')+'">Report a problem</a></details></div>`;
}
function home() {
  main.innerHTML = `<div class=hero><div><small>01 / COLLEGE ON A DEPENDENT VISA</small><h1>Grew up here.<br><mark>Which box</mark><br>are you?</h1><p>Search ${count} US colleges and training schools. Compare costs, find campus offices and prepare questions about your status.</p></div>
<form><fieldset><legend>My status as a dependent child</legend><div class=choices>${statuses.map((s) => `<label><input required type=radio name=status value="${s}" ${profile.status === s ? "checked" : ""}>${s}</label>`).join("")}</div></fieldset>
${picker()}<label>Where I am now<select name=stage>${options(stages, profile.stage ?? 1)}</select></label>
<button class=primary>Check my situation <span>→</span></button><small>Saved in this browser · No account</small></form></div>
<div class="quick"><a href="#compare">Compare colleges →</a><a href="#funding">Find scholarships →</a><a href="#stories">Student stories →</a></div><div class=line><h2>What has your college published?</h2><a href="#sources">Browse college sources →</a></div><div class=line><h2>Could you pay in-state tuition?</h2><a href="#tuition">Check all 50 states & DC →</a></div><div class=line><h2>Turning 21 soon?</h2><a href="#timeline">Plan backwards from your birthday →</a></div>
<section><small>SAMPLE CHECK / H-4 CHILD</small><h2>Rutgers University</h2><p>New Jersey example · General information · No legal review</p>${topics.map((_, i) => answer({ school: 0, status: "H-4" }, i, true)).join("")}</section>`;
  wirePicker();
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
  if (!profile.status || !directory[profile.school]) return home();
  const p = profile,
    idx = [3, 0, 3, 8][p.stage];
  main.innerHTML = `<div class=actions><a href="#home">← Change school or status</a><a href="#compare">Compare schools</a><button onclick="print()">Print my plan</button></div>
<small>${regions[directory[p.school][2]]} / ${p.status} / ${stages[p.stage]}</small><h1>${schools[p.school]}</h1>
${campusLinks(p.school)}<p>${profile.home ? "Home · " + regions[profile.home] + " / School · " + regions[directory[p.school][2]] + ". " : ""}General information. Confirm work and status decisions with qualified counsel. No legal review.</p>
${topics.map((_, i) => answer(p, i)).join("")}
<div class=actions><a href="#funding">Explore scholarships →</a><a href="#ask/2">Ask financial aid →</a></div><section><h2>Do this next</h2><p>${p.status === "Unsure" ? "Confirm your current status with family and counsel using your latest admission and approval records." : ["Ask a counselor which programs require work placements.", "Ask admissions to confirm your category before you submit.", "Get a written role description before accepting a placement.", "Review professional licensing and employment timing with your adviser."][p.stage]}</p><p>${safe(messageQuestion(idx))}</p><a href="#ask/${idx}">Open message →</a></section>
<details><summary>Compare annual tuition costs</summary><label>Annual net cost · estimate A ($)<input type=number min=0 id=low></label><label>Annual net cost · estimate B ($)<input type=number min=0 id=high></label><output>Use the same year and include only confirmed grants.</output></details>`;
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
        ? "Annual difference (B minus A) $" + (b - a).toLocaleString()
        : "Enter both annual costs using only confirmed grants.";
  };
  main.oninput();
}
function composeControls(box, school, topic, subject) {
  const contact = contacts[school + "/" + topic],
    row = directory[school];
  const fallback =
    row && (topic === "college" ? row[8] : topic === "apply" ? row[7] : row[6]);
  const area = document.createElement("div");
  area.className = "compose";
  area.innerHTML =
    "<p>" +
    (contact
      ? "<b>" +
        safe(contact[2] || "Published office email") +
        "</b><br>" +
        safe(contact[0]) +
        " · " +
        link(contact[1], "Check address")
      : "No email on file. Add the recipient in Gmail." +
        (fallback ? " " + link(fallback, "Find the office") : "")) +
    '</p><small>Opening Gmail puts this message in a Google link that may stay in browser history. Leave out IDs, documents and private details. Check your sending account before you send.</small><div class="actions"><button type="button">Open Gmail draft ↗</button></div><small role="status"></small>';
  box.after(area);
  const notice = area.querySelector("[role=status]");
  area.querySelector("button").onclick = () => {
    const body = box.value.trim();
    if (!body) {
      notice.textContent = "Enter your question first.";
      return;
    }
    const url = new URL("https://mail.google.com/mail/");
    url.search = new URLSearchParams({
      view: "cm",
      fs: "1",
      to: contact?.[0] || "",
      su: subject,
      body,
    }).toString();
    if (url.href.length > 7500) {
      notice.textContent = "This message is long. Copy it into Gmail instead.";
      return;
    }
    window.open(url.href, "_blank", "noopener,noreferrer");
    notice.textContent =
      "Send from Gmail after review. If the draft didn’t open, copy the message instead.";
  };
}
function ask(i) {
  if (!guides[i]) i = 0;
  const g = guides[i],
    tag = [profile.school, profile.status, i].join("-");
  main.innerHTML = `<article><small>QUESTION BOOK / ${schools[profile.school] || "GENERAL"}</small><h1>Ask the right office.</h1>
<label>Topic<select>${options(
    guides.map((x) => x.title),
    i,
  )}</select></label><h3>${g.office}</h3><p>Edit your question here. Your notes below stay separate from the message.</p><label>Message<textarea rows=8 id=msg></textarea></label><button id=copy>Copy message</button>
<label>What I learned<textarea id=note></textarea></label><label>Follow-up date<input type=date></label><p>Notes stay on this browser, grouped by school, status and topic.</p><a href="#check">Back to plan →</a></article>`;
  $("select").onchange = (e) => (location.hash = "ask/" + e.target.value);
  $("#msg").value =
    "Hello,\n\n" +
    (profile.status && profile.status !== "Unsure"
      ? "I’m a dependent child in " + profile.status + " status. "
      : "") +
    (schools[profile.school]
      ? "My question concerns " + directory[profile.school][0] + ". "
      : "") +
    messageQuestion(i) +
    "\n\nCould you share the current written guidance? Thank you!";
  composeControls(
    $("#msg"),
    profile.school,
    ["apply", "tuition", "college"][i],
    i === 1 ? "Residency review inquiry" : g.title,
  );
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
function selected() {
  return profile.list ?? (profile.school === undefined ? [] : [profile.school]);
}
function compare() {
  main.innerHTML = `<div class="line"><div><small>UNITED STATES / ${count} INSTITUTIONS</small><h1>Compare <mark>schools</mark></h1></div><a href="#plan">My plan →</a></div>
 <div class="tools"><label>Dependent child status<select id="category">${options(statuses, statuses.indexOf(profile.status || "Unsure"))}</select></label>
 </div>${picker(true)}<div class="schoolList"></div><p id=feedback role=status></p><div id="matrix"></div>`;
  wirePicker(true);
  $("#addSchool").onclick = () => {
    const id = $("#campus").value,
      list = selected();
    if (!id || list.includes(+id) || list.length >= 5) {
      $("#feedback").textContent = !id
        ? "Choose a campus first."
        : list.includes(+id)
          ? "Already selected."
          : "Remove a campus to compare another. Five is the maximum.";
      return;
    }
    profile.list = [...list, +id];
    save();
    draw();
  };
  function draw() {
    const list = selected(),
      status = profile.status || "Unsure";
    $("#feedback").textContent = list.length + " of 5 selected";
    $(".schoolList").innerHTML = list
      .map(
        (k) =>
          `<button data-remove="${k}" aria-label="Remove ${schools[k]}">${shortNames[k]} ×</button>`,
      )
      .join("");
    $(".schoolList").onclick = (e) => {
      if (e.target.dataset.remove !== undefined) {
        profile.list = list.filter((k) => k !== +e.target.dataset.remove);
        save();
        draw();
      }
    };
    if (!list.length) {
      $("#matrix").innerHTML = "<p>Select a school to start comparing.</p>";
      return;
    }
    const row = (title, cell) =>
      `<tr><th scope=row>${title}</th>${list.map((i) => "<td>" + cell(i) + "</td>").join("")}</tr>`;
    $("#matrix").innerHTML =
      `<p>${status === "Unsure" ? "Choose H-4 or L-2 to see guidance for that status. " : ""}Open a label for details and sources. “Not found” means we lack an answer. <a href="#method">How we check</a></p>
 <div class="sheet" tabindex=0 role=region aria-label="School comparison, scroll sideways for more schools"><table><thead><tr><th scope=col>College</th>${list.map((i) => `<th scope=col><a href="#check/${i}">${shortNames[i]} ↗</a></th>`).join("")}</tr></thead>
 <tbody>${row("State funding", (id) => '<a href="#state-aid/' + id + '">Check state aid</a>')}${row("Public tuition", (id) => tuitionLink(id) || "Check with campus")}${row("Campus", (id) => safe(directory[id][1]) + ", " + directory[id][2] + " · " + ["Custom", "Public", "Private", "Private"][directory[id][3]])}${row(
   "Resources",
   (id) =>
     [
       [7, "Admissions"],
       [8, "Aid"],
       [9, "Price calculator"],
     ]
       .map(([j, name]) =>
         directory[id][j] ? link(directory[id][j], name) : "",
       )
       .join(" "),
 )}${topics
   .map((_, t) =>
     row(names[t], (school) => {
       const { result, body, r, badge } = resolveRule({ school, status }, t);
       return `<details><summary><b class="${result}">${badge[result]}</b></summary>${body}${officeAnswers({ school, status }, t)}<br>${r ? link(r.sourceUrl, r.sourceType) + "<br><small>Checked " + r.checkedOn + " · Review by " + r.recheckBy + "</small>" : ""}<br><a href="#ask/${questionIndex(t)}/${school}">Ask about this</a></details>`;
     }),
   )
   .join("")}
 ${["Estimate A", "Estimate B"].map((label, t) => row(label + " ($)", (s) => `<input type=number min=0 step=0.01 placeholder="—" aria-label="${schools[s]} ${label} annual net cost" data-price="${s}-${t}">`)).join("")}
 ${row("Yearly gap", (s) => `<output id="gap${s}">—</output>`)}
 </tbody></table></div><p>Enter your own annual net costs for the same year, including fees and only confirmed grants. Compare resident vs nonresident costs or two funding scenarios. Gap = B minus A. Estimates stay on this device.</p><small>General information · No legal review</small>`;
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
  for (const school of new Set(
    Object.keys(profile)
      .filter((k) => /^\d+-/.test(k))
      .map((k) => Number(k.split("-")[0]))
      .filter((k) => schools[k]),
  ))
    guides.forEach((g, i) => {
      const tag = [school, status, i].join("-"),
        due = profile[tag + "date"];
      if (due || profile[tag + "textarea"]) tasks.push({ due, school, i, g });
    });
  tasks.sort((a, b) => (a.due || "z").localeCompare(b.due || "z"));
  main.innerHTML = `<small>${regions[profile.home] || "UNITED STATES"} / ${status}</small><h1>My <mark>plan</mark></h1>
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
function stateAid(id) {
  const campus =
    /^\d+$/.test(id) && Object.hasOwn(directory, id) ? directory[id] : null;
  const shortlist = [
    ...new Set([
      ...selected(),
      profile.school,
      ...(campus ? [Number(id)] : []),
    ]),
  ].filter((k) => directory[k]);
  page(
    "Can my aid <mark>travel?</mark>",
    `
 <p>Start with where you live and where you want to study. A tuition rate, a state grant and a college scholarship can each have different rules.</p>
 <div class=locations><label>Home state<select id=grantHome>${stateOptions(profile.home, "Choose home")}</select></label>
 <label>College state<select id=grantDest>${stateOptions(campus?.[2], "Choose destination")}</select></label></div>
 <div class=locations><label>College<select id=grantSchool><option value="">Any college</option>${shortlist.map((k) => '<option value="' + k + '" ' + (campus === directory[k] ? "selected" : "") + ">" + schools[k] + "</option>").join("")}</select></label>
 <label>Dependent child<select id=grantVisa>${options(statuses, Math.max(0, statuses.indexOf(profile.status || "Unsure")))}</select></label></div>
 <small>Try a different pair without changing your saved plan.</small>
 <div id=grantResults aria-live=polite></div>
 <p>One starting point per state and DC. A program can cover only certain schools. Ask for a written answer for your entry year. No legal review.</p>
 ${link("https://www.nasfaa.org/state_financial_aid_programs", "State aid directory")} · <a href="#funding">Find scholarships</a>`,
  );
  const home = $("#grantHome"),
    dest = $("#grantDest"),
    school = $("#grantSchool"),
    visa = $("#grantVisa");
  const late = today > "2027-03-31";
  function refresh() {
    const h = home.value,
      d = dest.value,
      s = school.value,
      stat = statuses[visa.selectedIndex];
    const away = h && d && h !== d;
    const program = (k, label) => {
      if (!k) return "";
      const a = tuition[k]?.aid;
      return `<section><small>${label} / ${regions[k]}</small>${a ? `<h2>${a.title}</h2><p>${late ? "Review overdue. Check current rules with the agency." : a.note}</p>${a.scope ? "<small>" + a.scope + "</small><br>" : ""}${link(a.url, a.issuer || "Program source")}${k === "ND" ? " · " + link(rules.find((x) => x.topic === "federal").sourceUrl, "Federal eligibility") : ""}<p><small>${a.directoryOnly ? "Directory lead · Full page unverified" : "Source reviewed Dec 31, 2026"} · Review by Mar 31, 2027</small></p>` : "<p>Local aid guidance is unavailable here. Ask your school for its territory contact.</p>"}</section>`;
    };
    const askAbout = (code) =>
      !late && tuition[code]?.aid?.ask ? tuition[code].aid.ask + " " : "";
    const target = s
      ? directory[s][0]
      : d
        ? "a college in " + regions[d]
        : "college";
    const opening =
      "Hello, " +
      (stat === "Unsure"
        ? "I’m confirming my dependent status"
        : "I’m a dependent child in " + stat + " status") +
      (h ? " living in " + regions[h] : "") +
      ". I’m considering " +
      target +
      ". ";
    const question = (title, txt, n) =>
      `<label>${title}<textarea id=letter${n} rows=6>${safe(opening + txt + " Could you send the current requirements and deadlines in writing? Thank you.")}</textarea></label><button data-letter="${n}">Copy question</button> <span role=status id=copied${n}></span>`;
    $("#grantResults").innerHTML =
      !h && !d
        ? "<section><h2>Choose a location above</h2><p>Use either state to start. Choose both to see what to ask about taking aid across state lines.</p></section>"
        : `<p class=aidRoute>${regions[h] || "Home undecided"} → ${regions[d] || "College undecided"}</p>
 ${program(h, h === d ? "Home and college" : "Home")}
 ${away ? question("Ask your home aid office", askAbout(h) + "Which grants can I use in " + regions[d] + "? Does the college have to participate in an agreement, and can I renew the award out of state?", 1) : ""}
 ${d !== h ? program(d, "College location") : ""}
 ${d ? `<section><h2>Ask the college</h2>${s && directory[s][8] ? link(directory[s][8], "Financial aid office") : ""}${question("Message to financial aid", (away ? "I live outside the college’s state. Can I use funding from " + regions[h] + "? " : "") + (askAbout(d) || "Can you confirm which state programs cover my status and school? ") + (s && stat !== "Unsure" && !(resolveRule({ school: +s, status: stat }, 4).result === "late") ? resolveRule({ school: +s, status: stat }, 4).r?.draftQuestion || promptFor(s, 4) : promptFor(s, 4)), 2)}</section>` : question("Ask your home aid office", askAbout(h) + "Which grants cover my status? What restrictions apply if I study elsewhere?", 1)}`;
    for (const b of document.querySelectorAll("#grantResults textarea"))
      composeControls(
        b,
        b.id === "letter2" ? s : null,
        "college",
        "Financial aid eligibility inquiry",
      );
  }
  home.onchange = visa.onchange = refresh;
  dest.onchange = () => {
    school.value = "";
    refresh();
  };
  school.onchange = () => {
    if (school.value) dest.value = directory[school.value][2];
    refresh();
  };
  $("#grantResults").onclick = async (e) => {
    const key = e.target.dataset.letter;
    if (!key) return;
    const box = $("#letter" + key),
      notice = $("#copied" + key);
    try {
      await navigator.clipboard.writeText(box.value);
      notice.textContent = "Copied.";
    } catch {
      box.select();
      notice.textContent = "Select Copy on your device.";
    }
  };
  refresh();
}
function aidOffices(shortlist) {
  const schoolsToAsk = [...shortlist].filter((id) => directory[id]);
  if (!schoolsToAsk.length)
    return '<p><a href="#compare">Choose colleges</a> to get financial aid office links and a question for each school.</p>';
  return (
    '<details class="custom"><summary>Contact your schools about funding (' +
    schoolsToAsk.length +
    ")</summary><p>Ask for a written estimate before counting a grant. Check whether changing status affects renewal.</p>" +
    schoolsToAsk
      .map((id) => {
        const [, , , , , , site, , aid, cost] = directory[id];
        const links = [
          aid
            ? link(aid, "Financial aid office")
            : site
              ? link(site, "School website")
              : "",
          cost ? link(cost, "Net price calculator") : "",
          '<a href="#ask/2/' + id + '">Draft a question</a>',
        ].join("");
        return (
          '<div class="task"><b>' +
          schools[id] +
          '</b><div class="actions">' +
          links +
          "</div></div>"
        );
      })
      .join("") +
    "</details>"
  );
}
function finder(funding = false) {
  const shortlist = new Set(
    [...selected(), profile.school].filter(Number.isInteger),
  );
  const directory = opportunities
    .filter((o) => (o.type === "Funding") === funding)
    .sort(
      (a, b) =>
        Number(shortlist.has(b.school)) - Number(shortlist.has(a.school)) ||
        Number(Boolean(a.end && a.end < today)) -
          Number(Boolean(b.end && b.end < today)),
    );
  main.innerHTML = `<div class=line><div><small>STUDENT DIRECTORY / 01</small><h1>${funding ? "Scholarships & <mark>prizes</mark>" : "Find an <mark>opportunity</mark>"}</h1></div><a href="#plan">My plan →</a></div>
<p>${funding ? "Find national programs or awards at your selected schools. A listing is a lead, not an eligibility decision. Confirm visa requirements and renewal terms before budgeting." : "Explore programs by school stage and interest."} The filters describe the audience. Confirm your eligibility with the organizer and check work or payment questions with qualified counsel.</p>
${funding ? '<p><a href="#state-aid">Check home and college state aid →</a></p>' : ""}${funding ? aidOffices(shortlist) : ""}<div class="filters ${funding ? "fundingFilters" : ""}">${[
    ["level", "School stage", "High school", "College"],
    ["field", "Interest", ...new Set(directory.map((o) => o.field))],
    ...(funding
      ? [
          [
            "scope",
            "Where to apply",
            "National programs",
            "My schools",
            "All campus awards",
          ],
          ["cycle", "Timing", "Exclude closed", "Closed only"],
        ]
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
      if (funding) {
        const scope = $("#scope").value;
        if (
          (scope === "National programs" && o.school != null) ||
          (scope === "My schools" && !shortlist.has(o.school)) ||
          (scope === "All campus awards" && o.school == null)
        )
          return false;
      }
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
            `<section id="${o.id}" class=program><div><small>${o.field} / ${o.type}</small><h2>${o.title}</h2>${timing(o)}<p>${o.level === "Both" ? "High school & college" : o.level}</p><button data-save="${o.id}" aria-pressed="${!!profile.bookmarks?.includes(o.id)}">${profile.bookmarks?.includes(o.id) ? "✓ Saved · Remove" : "+ Save to my plan"}</button></div><div><p>${o.info}</p><p><b>What to check</b> · ${today > o.review ? "Review overdue. Confirm current criteria and dates with the organizer." : o.check}</p>${link(o.url, "Official details")} ${o.extra ? link(o.extra, "Age groups") : ""}<br><small>Checked ${o.checked} · Review by ${o.review}</small><details><summary>What to ask</summary><p>I’m interested in ${o.title}. ${statuses.slice(0, 2).includes(profile.status) ? "I have " + profile.status + " dependent child status. " : ""}${funding ? "Can a dependent child apply for this award? Do you need proof of residency, a separate aid form or a renewal application?" : "Can I participate? Are there separate eligibility or documentation requirements for awards, stipends or travel?"} Could you share your current written policy?</p></details></div></section>`,
        )
        .join("") ||
      (funding && $("#scope").value === "My schools"
        ? '<p>No matching awards listed for your schools. Try national programs or <a href="#compare">add colleges to your list</a>. Ask each aid office about unlisted awards.</p>'
        : "<p>No matches. Try resetting the filters.</p>");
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
  const requestedStatus = location.hash.split("/")[3];
  if (
    route === "ask" &&
    target &&
    schools[+target] &&
    ["H-4", "L-2"].includes(requestedStatus)
  )
    profile.status = requestedStatus;
  const school = route === "check" ? arg : route === "ask" ? target : undefined;
  if (school && schools[Number(school)]) {
    profile.school = Number(school);
    if (route === "check" && ["H-4", "L-2"].includes(target))
      profile.status = target;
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
    case "tuition":
      tuitionGuide(arg, target, location.hash.split("/")[3]);
      break;
    case "compare":
      compare();
      break;
    case "stories":
      stories();
      break;
    case "sources":
      policyIndex();
      break;
    case "state-aid":
      stateAid(arg);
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
        '<p>Confirmed means a source expressly supports the narrow statement. Depends means conditions need checking. Not found means we lack a specific answer, not that you are ineligible. Needs recheck means our review date passed.</p><p>School guidance applies only to that school. Campus directory from <a href="https://nces.ed.gov/ipeds/datacenter/data/HD2024.zip">NCES IPEDS 2024 (ZIP)</a>. Listing an institution does not verify its current policies or links. Tuition results distinguish individual college policies from system and state guidance mapped to selected campuses. A source about applying for residency cannot establish your personal rate. Other schools receive planning questions and directory links. The tuition guide includes one starting source per state and DC. Only some explicitly address dependent children. Campus examples do not establish statewide rules. The aid planner lists a program or resource in every state and DC. Some are campus examples. Sources can confirm a specific program requirement while leaving H-4 or L-2 eligibility unresolved. College sources describe the named institution’s guidance. School results use selected program examples. Confirm that your campus participates. College aid entries address specific programs or application steps. The federal note covers 2026–27 and does not determine eligibility for a particular award. Federal work guidance concerns dependent children. No individual eligibility decisions or legal review.</p><h2>College correspondence</h2><p>Published sources and direct responses are separate. When a college permits sharing, its dated response is labeled by campus, office, topic, entry term and dependent status. A redacted image is included only with permission. A response does not guarantee an individual outcome.</p><a href="#sources">Browse college sources →</a><h2>Change log</h2><p>December 31, 2026 · Expanded admissions, tuition and institutional aid records. Added a searchable source index.</p><p>December 31, 2026 · Reviewed the remaining ten aid sources and added program questions for LA, MD, ND, OH, PA, SD, TN, UT, VA and WV.</p><p>December 31, 2026 · Added home and college state funding questions and program sources.</p><p>December 30, 2026 · Separated federal, state and college aid. Added admissions guidance and scholarship filters.</p><p>December 30, 2026 · Added tuition guidance for 52 more campuses and linked campus residency instructions where available.</p><p>December 30, 2026 · Added national campus search alongside eight NJ schools and six opportunities, six funding leads, separate work sources and a local question log.</p><a href="#report">Prepare a correction →</a>',
      );
      break;
    case "privacy":
      page(
        "Your data",
        "<p>This prototype saves your home state, custom school names, saved programs, cost estimates, selections, follow-up dates and notes in this browser without encryption. Anyone using this browser profile may see them. Use Clear my data before leaving a shared computer. Printed copies and clipboard contents remain separate.</p><p>No accounts, analytics or document uploads. Birth month stays on the timeline screen. External links have their own privacy policies.</p>",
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
  for (const k of Object.keys(profile.custom || {})) {
    delete directory[k];
    delete schools[k];
    delete shortNames[k];
    delete searchIndex[k];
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
