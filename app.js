// The screen: loads and saves jobs, asks Claude, and draws the board.
{
const $ = id => document.getElementById(id);
const hot = window.claude?.hot;
let sample = null, jobsAt = null, agentsAt = null, castAt = null, assets = null, loaded = false;
let view = "jobs", desk = "manager", sel = "", editing = "", reply = "", toastUndo = null, toastTimer = 0, managerCtl = null;
let drafts = {};                // everything typed but not saved, by field id
const jobs = new Map(), saved = new Map(), cast = new Map(), running = new Map(), errors = {}, queue = {}, pending = {};

const agents = () => [...BUILT_IN.map(a => ({ ...a, ...saved.get(a.id), builtIn: true })), ...[...saved.values()].filter(a => !BUILT_IN.some(b => b.id === a.id))];
const sorted = () => [...jobs.values()].sort((a, b) => b.created - a.created);
// The benches in order: the manager, every agent, then any deleted agent this job still uses.
const desks = () => { const f = [{ id: "manager", name: "Manager" }, ...agents()]; for (const s of jobs.get(sel)?.steps || []) if (!f.some(x => x.id === s.agent)) f.push({ id: s.agent, name: s.name }); return f.map(x => { const c = cast.get(x.id) || {}; return { ...x, hero: c.name || HEROES[x.id]?.hero || x.name, look: c.look || "", pic: c.pic || "", songs: (c.songs ?? HEROES[x.id]?.songs?.join("\n") ?? "").split("\n").map(t => t.trim().slice(0, 80)).filter(Boolean).slice(0, 20) }; }); };
const heroOf = id => desks().find(f => f.id === id)?.hero || "this agent";
const boss = () => esc(heroOf("manager"));
const nowAt = j => j?.steps.find(s => s.status === "todo" || s.status === "review")?.agent;
const key = (id, i) => id + "-" + i;
const busy = j => j.steps.some((_, i) => running.has(key(j.id, i)));
const val = (id, d = "") => drafts[id] ?? d;
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function why(e) {
  const c = e?.code;
  if (c === "not_granted") return "Claude wasn't allowed for this page. Reload the page and choose Allow when it asks.";
  if (c === "rate_limited") return "You've reached a Claude usage limit. Wait a while, then try again.";
  if (c === "session_expired") return "You've been signed out. Sign in to Claude again, then retry.";
  if (c === "refused") return "Claude declined this request. Change the wording and try again.";
  if (c === "prompt_too_large") return "There is too much text for one step. Shorten the numbers or an earlier step.";
  if (c === "invalid_json") return "The manager's plan came back unreadable. Send it again.";
  if (["sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(c)) return "Claude isn't available on this page for your account.";
  return "The connection to Claude failed. Try again.";
}

// Saves run one at a time for each item, in order.
function write(col, id, value) {
  if (!col) return;
  const copy = value && JSON.parse(JSON.stringify(value));
  pending[id] = (pending[id] || 0) + 1;
  queue[id] = (queue[id] || Promise.resolve()).then(() => copy ? col.doc(id).set(copy) : col.doc(id).delete())
    .catch(() => notice("Your last change couldn't be saved. Copy your work before you close this page."))
    .finally(() => { pending[id]--; });
}
function saveJob(j) { j.updated = Date.now(); jobs.set(j.id, j); write(jobsAt, j.id, j); }
function notice(t) { $("notice").textContent = t; $("notice").hidden = !t; }
function toast(t, undo) {
  clearTimeout(toastTimer); toastUndo = undo || null;
  $("toast").innerHTML = `<span>${esc(t)}</span>${undo ? '<button class="bare" data-a="undo">Undo</button>' : ""}`;
  $("toast").hidden = false; toastTimer = setTimeout(() => { $("toast").hidden = true; }, 8000);
}
async function copy(t) { try { await navigator.clipboard.writeText(t); toast("Copied."); } catch { toast("Copying was blocked. Select the text and copy it instead."); } }

function funnelView(j) {
  const f = readFunnel(j.data);
  const edit = `<details id="d-${j.id}"${drafts["data-" + j.id] != null ? " open" : ""}><summary>${j.data ? "Edit the numbers" : "Add numbers"}</summary>
    <label for="data-${j.id}">One step per line: step name, users</label><textarea id="data-${j.id}" rows="6">${esc(val("data-" + j.id, j.data))}</textarea>
    <div class="row"><button data-a="savedata">Save numbers</button></div></details>`;
  if (!f) return (j.data ? '<p class="small soft">These numbers aren\'t in the "step, users" layout, so there is no chart. The agents still get them as you wrote them.</p>' : "") + edit;
  const w = f.rate && f.rows[f.rate];
  return `<h3>${w ? `Highest loss rate: ${pct(w.lossRate)} leave between “${esc(f.rows[f.rate - 1].name)}” and “${esc(w.name)}”` : "Your numbers"}</h3>
    ${w && f.count !== f.rate ? `<p class="small soft">The most people are lost between “${esc(f.rows[f.count - 1].name)}” and “${esc(f.rows[f.count].name)}”: ${f.rows[f.count].lost.toLocaleString("en-IN")}.</p>` : ""}
    ${f.rows.map((r, i) => `<div class="bar${w && i === f.rate ? " worst" : ""}"><b>${esc(r.name)}</b><span>${r.users.toLocaleString("en-IN")}${i ? `, ${r.lost < 0 ? "up " + pct(-r.lossRate) : "lost " + pct(r.lossRate)}` : ""}</span><i><u style="width:${Math.min(100, r.ofFirst * 100)}%"></u></i></div>`).join("")}
    ${f.rises ? '<p class="small warn">One step has more users than the step before it. Check that these numbers are a funnel.</p>' : ""}
    ${f.skipped ? `<p class="small warn">${f.skipped} ${f.skipped === 1 ? "line" : "lines"} couldn't be read as "step, users" and ${f.skipped === 1 ? "isn't" : "aren't"} in the chart.</p>` : ""}${edit}`;
}

function stepView(j, s, i) {
  const k = key(j.id, i), r = running.get(k), wait = j.steps.slice(0, i).find(x => x.status === "todo" || x.status === "review");
  const stale = s.out && j.steps.slice(0, i).some(x => x.at > s.at && x.status === "approved") || s.out && j.dataAt > s.at;
  const status = r ? "running" : s.status;
  let body;
  if (r) body = `<div class="out" id="live-${k}">${r.text ? md(r.text) : "<p>Thinking…</p>"}</div><div class="row"><button data-a="stop" data-i="${i}">Stop</button></div>`;
  else if (editing === k) body = `<label for="edit-${k}">Edit the text</label><textarea id="edit-${k}" rows="18">${esc(val("edit-" + k, s.out))}</textarea>
    <div class="row"><button class="go" data-a="saveedit" data-i="${i}">Save changes</button><button data-a="canceledit" data-i="${i}">Cancel</button></div>`;
  else if (s.out && s.status !== "skipped") body = `<div class="out" tabindex="0" aria-label="${esc(s.name)} result">${md(s.out)}</div>
    <div class="row">${s.status === "approved" ? `<button data-a="reopen" data-i="${i}">Reopen</button>` : `<button class="go" data-a="approve" data-i="${i}">${j.steps[i + 1] ? `Approve and send to ${esc(heroOf(j.steps[i + 1].agent))}` : "Approve and finish"}</button>`}
    <button data-a="edit" data-i="${i}">Edit</button><button data-a="copy" data-i="${i}">Copy</button>${s.prev ? `<button data-a="restore" data-i="${i}">Swap with previous version</button>` : ""}</div>
    ${s.status === "approved" ? "" : `<label for="fb-${k}">What should change?</label><textarea id="fb-${k}" rows="2">${esc(val("fb-" + k))}</textarea>
    <div class="row"><button data-a="redo" data-i="${i}"${sample && !wait ? "" : " disabled"}>Redo with this feedback</button></div>`}`;
  else body = `<div class="row">${s.status === "skipped" ? `<button data-a="unskip" data-i="${i}">Bring this step back</button>`
    : `<button class="${wait ? "" : "go"}" data-a="run" data-i="${i}"${sample && !wait ? "" : " disabled"}>Start ${esc(heroOf(s.agent))}</button><button data-a="skip" data-i="${i}">Skip</button>`}
    ${wait && s.status !== "skipped" ? `<span class="small soft">Approve or skip ${esc(wait.name)} first.</span>` : ""}</div>`;
  return `<section class="step"><div class="top"><h3>${esc(s.name)}</h3><span class="${s.status === "review" ? "warn" : "soft"}">${NEEDS[status]}</span></div>
    <p class="soft">${esc(s.brief)}</p>${stale && !r ? '<p class="small warn">The numbers or an earlier step changed after this was written. Reopen it and redo it if that matters.</p>' : ""}
    ${errors[k] ? `<p class="warn" role="alert">${esc(errors[k])}</p>` : ""}${body}</section>`;
}

function managerView() {
  const all = sorted();
  if (!loaded) return '<p class="soft">Opening your jobs…</p>';
  if (!all.length) return `<section class="step"><h3>No jobs yet</h3><p>Send ${boss()} a request to plan the job. Each agent then works at their own bench and carries the job to the next one once you approve it.</p></section>`;
  const q = val("find").toLowerCase(), shown = all.filter(x => (x.title + " " + x.goal).toLowerCase().includes(q)), n = all.filter(x => x.steps.some(s => s.status === "review")).length;
  return `<section class="step"><h3>${all.length} ${all.length === 1 ? "job" : "jobs"}${n ? `, ${n} to review` : ""}</h3>
    <label for="find" class="small">Search jobs</label><input id="find" type="search" value="${esc(val("find"))}">
    <div id="list">${shown.map(x => `<button data-a="open" data-id="${esc(x.id)}" aria-current="${x.id === sel}"><b>${esc(x.title)}</b><span class="small ${x.steps.some(s => s.status === "review") ? "warn" : "soft"}">${esc(jobStatus(x, busy(x)))}</span></button>`).join("") || '<p class="soft">No job matches that search.</p>'}</div></section>
    ${jobs.get(sel) ? jobFoot(jobs.get(sel)) : ""}`;
}
const jobFoot = j => { const at = nowAt(j); return `<section class="step"><h3>${esc(j.title)}</h3><p>${esc(j.goal)}</p>
  <div class="row">${at ? `<button class="go" data-a="desk" data-f="${esc(at)}">Go to ${esc(heroOf(at))}'s bench</button>` : ""}<button data-a="copyall"${j.steps.some(s => s.out) ? "" : " disabled"}>Copy the whole job</button><button data-a="deljob"${busy(j) ? " disabled" : ""}>Delete job</button></div></section>`; };

function agentView() {
  const all = sorted(), j = jobs.get(sel);
  if (!loaded) return '<p class="soft">Opening your jobs…</p>';
  if (!j) return `<p>There is no job on this bench yet.</p><div class="row"><button class="go" data-a="desk" data-f="manager">Give ${boss()} a request</button></div>`;
  const mine = j.steps.map((s, i) => [s, i]).filter(([s]) => s.agent === desk);
  return `<label for="pick">Job</label><select id="pick">${all.map(x => `<option value="${esc(x.id)}"${x.id === sel ? " selected" : ""}>${esc(x.title)}</option>`).join("")}</select>
    ${mine.some(([, i]) => i === 0) ? `<section class="step">${funnelView(j)}</section>` : ""}
    ${mine.map(([s, i]) => stepView(j, s, i)).join("") || `<p>${esc(heroOf(desk))} isn't needed for this job.</p>${nowAt(j) ? `<div class="row"><button data-a="desk" data-f="${esc(nowAt(j))}">Go to ${esc(heroOf(nowAt(j)))}'s bench</button></div>` : ""}`}
    ${nowAt(j) ? "" : `<section class="step"><h3>Job complete</h3><p>Every step is finished.</p><div class="row"><button class="go" data-a="copyall">Copy the whole job</button></div></section>`}`;
}

let built = "";
const lastWords = t => t.replace(/[#*|`_-]+/g, " ").replace(/\s+/g, " ").trim().slice(-46);
// A drawing fault must never take the working part of the page down with it.
function drawLab() { try { drawBenches(); } catch (e) { console.error(e); } }
function drawBenches() {
  const list = desks(), j = jobs.get(sel), sig = JSON.stringify(list.map(f => [f.id, f.name, f.hero, f.look, f.pic, f.songs]));
  if (sig !== built) { buildLab($("lab"), list); built = sig; }
  const waiting = sorted().filter(x => x.steps.some(s => s.status === "review")).length;
  const states = list.map(f => {
    const selected = view === "jobs" && f.id === desk;
    if (f.id === "manager") return { selected, state: managerCtl ? "running" : "idle", label: managerCtl ? "Planning" : waiting ? `${waiting} to review` : "Ready", say: managerCtl ? "Planning your jobs…" : "" };
    const here = (j?.steps || []).map((s, i) => [s, i]).filter(([s]) => s.agent === f.id);
    const live = here.find(([, i]) => running.has(key(j.id, i)));
    if (live) { const t = running.get(key(j.id, live[1])).text; return { selected, state: "running", label: "Working", say: t ? "…" + lastWords(t) : "Thinking…" }; }
    const other = sorted().find(x => x !== j && x.steps.some((s, i) => s.agent === f.id && running.has(key(x.id, i))));
    if (other) return { selected, state: "running", label: "On another job", say: other.title };
    const s = (here.find(([s]) => s.status === "review" || s.status === "todo") || here.at(-1))?.[0];
    return s ? { selected, state: s.status, label: s.status === "review" ? "Review" : NEEDS[s.status], say: s.status === "review" ? "Check my work!" : "" } : { selected, state: "off", label: j ? "Not needed" : "Resting" };
  });
  updateLab(states, managerCtl ? "manager" : nowAt(j), managerCtl ? "" : j?.id, j && !managerCtl && !nowAt(j));
}
const ROLE = { manager: "Splits your request into jobs and sends each step to the right bench." };

const castForm = id => { const f = desks().find(x => x.id === id), look = lookFor(f); return `<div class="pair">
  <div><label for="cn-${id}">Character name</label><input id="cn-${id}" data-cast="${id}" maxlength="24" value="${esc(val("cn-" + id, f.hero))}"></div>
  <div><label for="cl-${id}">Look</label><select id="cl-${id}" data-cast="${id}">${f.pic ? '<option value="pic" selected>My picture</option>' : ""}${Object.entries(LOOKS).map(([k, n]) => `<option value="${k}"${!f.pic && k === look ? " selected" : ""}>${n}</option>`).join("")}</select></div></div>
  ${assets ? `<label for="cp-${id}">Use my own picture</label><input type="file" id="cp-${id}" data-cast="${id}" accept="image/png,image/jpeg,image/webp,image/gif">` : ""}
  <details id="ds-${id}"><summary>DJ songs</summary><label for="cs-${id}">Songs they play at the DJ booth between jobs, one per line. Only the title is shown, no sound. Leave this empty if they aren't a DJ.</label><textarea id="cs-${id}" data-cast="${id}" rows="5">${esc(val("cs-" + id, f.songs.join("\n")))}</textarea></details>
  ${cast.has(id) ? `<div class="row"><button class="bare" data-a="resetcast" data-id="${id}">Reset character</button></div>` : ""}`; };
const agentForm = (a, isNew) => `<section><h3>${isNew ? "Add an agent" : esc(a.name)}</h3>
  ${isNew ? `<p>Give ${boss()} another specialist, such as release notes or a stakeholder update.</p><label for="an-new">Name</label><input id="an-new" maxlength="40" value="${esc(val("an-new"))}">` : ""}
  ${isNew ? "" : castForm(a.id)}<label for="ad-${a.id}">What it does</label><textarea id="ad-${a.id}" rows="2">${esc(val("ad-" + a.id, a.does))}</textarea>
  <label for="ah-${a.id}">Instructions it follows</label><textarea id="ah-${a.id}" rows="9">${esc(val("ah-" + a.id, a.how))}</textarea>
  <div class="row"><button class="${isNew ? "go" : ""}" data-a="saveagent" data-id="${a.id}">${isNew ? "Add agent" : "Save"}</button>${isNew ? "" : a.builtIn ? `<button data-a="resetagent" data-id="${a.id}"${saved.has(a.id) ? "" : " disabled"}>Reset to original</button>` : `<button data-a="resetagent" data-id="${a.id}">Delete agent</button>`}</div></section>`;

function render() {
  if (loaded && !desks().some(f => f.id === desk)) desk = "manager";
  const f = document.activeElement, id = f?.id, at = f?.selectionStart, end = f?.selectionEnd;
  const open = [...document.querySelectorAll("#main details[open]")].map(d => d.id);
  const scrolls = [...document.querySelectorAll("#main .out, #list")].map(e => e.scrollTop);
  $("main").innerHTML = view === "jobs" ? (desk === "manager" ? managerView() : agentView()) : loaded ? `<h2>Edit the team</h2><p>Make the characters your own: give them new names, change their look or add your own pictures. Pictures are turned into pixel art. A full-body picture with a transparent background looks best. Changes to instructions apply the next time an agent runs.</p><div class="agents"><section><h3>Manager</h3>${castForm("manager")}</section>${agents().map(a => agentForm(a)).join("")}${agentForm({ id: "new", does: "", how: "" }, true)}</div>` : '<p class="soft">Opening your agents…</p>';
  open.forEach(d => { if ($(d)) $(d).open = true; });
  const now = document.querySelectorAll("#main .out, #list"); if (now.length === scrolls.length) now.forEach((e, i) => { e.scrollTop = scrolls[i]; });
  if (id && $(id) && $(id) !== document.activeElement) { $(id).focus({ preventScroll: true }); if (at != null) try { $(id).setSelectionRange(at, end); } catch {} }
    drawLab();
  const f0 = desks().find(x => x.id === desk) || { name: "" };
  $("who").innerHTML = view === "jobs" ? `<h2>${esc(heroOf(desk))}</h2><p class="soft">${esc(f0.hero !== f0.name ? f0.name + ". " : "")}${esc(ROLE[desk] || f0.does || "This agent was deleted from the team.")}</p>` : "";
  $("composer").hidden = view !== "jobs" || desk !== "manager";
  for (const v of ["jobs", "agents"]) $("v-" + v).className = v === view ? "go" : "", $("v-" + v).setAttribute("aria-pressed", v === view);
  $("reply").textContent = reply; $("reply").hidden = !reply;
  $("send").disabled = !!managerCtl || !sample || !loaded; $("send").textContent = managerCtl ? "Planning…" : "Send to " + heroOf("manager"); $("asklabel").textContent = `Tell ${heroOf("manager")} what you need`; $("stopm").hidden = !managerCtl;
}

async function send() {
  const request = $("req").value.trim(), numbers = $("num").value.trim();
  if (!request) { reply = "Write what you need first."; render(); $("req").focus(); return; }
  managerCtl = new AbortController(); reply = heroOf("manager") + " is reading your request…"; render();
  try {
    const list = agents();
    const plan = readPlan(await sample.json(managerPrompt(request, numbers, list, sorted()), { signal: managerCtl.signal, cache: false }), list, numbers, request);
    const now = Date.now();
    plan.jobs.forEach((j, n) => saveJob({ ...j, id: newId(), created: now - n, dataAt: 0 }));
    reply = plan.reply;
    if (plan.jobs.length) { sel = sorted()[0].id; for (const f of ["req", "num"]) { $(f).value = ""; delete drafts[f]; } }
  } catch (e) { reply = e?.code === "cancelled" ? "Stopped. Your request is still here." : why(e); if (!e?.code) console.error(e); }
  managerCtl = null; render();
}

async function run(j, i, feedback) {
  const k = key(j.id, i), s = j.steps[i], agent = agents().find(a => a.id === s.agent);
  if (running.has(k)) return;
  if (!agent) { errors[k] = "This agent was deleted. Skip the step, or add the agent again and create a new job."; return render(); }
  const r = { text: "", ctl: new AbortController() }; running.set(k, r); delete errors[k]; render();
  try {
    const res = await sample(stepPrompt(j, i, agent, feedback), { signal: r.ctl.signal, cache: false, onText: ({ text }) => { r.text = text; const el = $("live-" + k); if (el) el.innerHTML = md(text); drawLab(); } });
    const live = jobs.get(j.id);
    if (live) {
      const t = live.steps[i]; t.prev = t.out; t.out = res.text; t.status = "review"; t.at = Date.now();
      delete drafts["fb-" + k]; if (res.truncated) errors[k] = "This was cut short. Ask for a shorter version in the feedback box.";
      saveJob(live);
    }
  } catch (e) { errors[k] = e?.code === "cancelled" ? "Stopped. Nothing was changed." : why(e); if (!e?.code) console.error(e); }
  running.delete(k); render();
}

// On a phone the panel sits under the lab, so bring it into view.
const show = el => { if (innerWidth <= 860) $(el).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); };
function setCast(id, change) { const c = { ...cast.get(id), ...change, id }; cast.set(id, c); write(castAt, id, c); }
// Pictures are shrunk before they are uploaded; only the picture's id is kept with the character.
async function setPicture(id, file) {
  try {
    const img = await createImageBitmap(file), k = Math.min(1, 480 / Math.max(img.width, img.height)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, "image/png")); toast("Adding your picture…");
    const up = await assets.upload(blob); setCast(id, { pic: up.id }); toast("Picture added.");
  } catch (e) { console.error(e); toast("That picture couldn't be added. Try a PNG or JPEG file."); }
  render();
}
const act = {
  desk: b => { view = "jobs"; desk = b.dataset.f; editing = ""; waveFrom(desk); setTimeout(() => show("panel")); },
  back: () => show("lab"),
  view: b => { view = b.dataset.v; if (view === "agents") setTimeout(() => show("panel")); },
  fill: () => { for (const f of ["req", "num"]) { $(f).value = drafts[f] = SAMPLE[f]; } reply = "Sample request and made-up numbers added. Send it when you're ready."; },
  send, stopm: () => managerCtl?.abort(),
  open: b => { sel = b.dataset.id; editing = ""; },
  run: (b, j, i) => run(j, i),
  redo: (b, j, i) => { const f = val("fb-" + key(j.id, i)).trim(); if (!f) { errors[key(j.id, i)] = "Say what should change first."; return; } return run(j, i, f); },
  stop: (b, j, i) => running.get(key(j.id, i))?.ctl.abort(),
  approve: (b, j, i) => { j.steps[i].status = "approved"; delete errors[key(j.id, i)]; saveJob(j); if (nowAt(j)) desk = nowAt(j); else toast("Job complete. Every step is finished."); setTimeout(() => show("lab")); },
  reopen: (b, j, i) => { j.steps[i].status = "review"; saveJob(j); },
  skip: (b, j, i) => { j.steps[i].status = "skipped"; saveJob(j); if (nowAt(j)) desk = nowAt(j); },
  unskip: (b, j, i) => { j.steps[i].status = j.steps[i].out ? "review" : "todo"; saveJob(j); },
  edit: (b, j, i) => { editing = key(j.id, i); },
  canceledit: (b, j, i) => { delete drafts["edit-" + editing]; editing = ""; },
  saveedit: (b, j, i) => { const s = j.steps[i], t = $("edit-" + editing).value; if (t.trim() && t !== s.out) { s.prev = s.out; s.out = t; s.at = Date.now(); s.status = "review"; saveJob(j); } delete drafts["edit-" + editing]; editing = ""; },
  restore: (b, j, i) => { const s = j.steps[i]; [s.out, s.prev] = [s.prev, s.out]; s.at = Date.now(); s.status = "review"; saveJob(j); },
  copy: (b, j, i) => copy(j.steps[i].out),
  copyall: (b, j) => copy(`# ${j.title}\n\n${j.goal}\n\n` + j.steps.filter(s => s.out && s.status !== "skipped").map(s => `# ${s.name}${s.status === "approved" ? "" : " (draft)"}\n\n${s.out}`).join("\n\n")),
  savedata: (b, j) => { j.data = $("data-" + j.id).value.trim(); j.dataAt = Date.now(); delete drafts["data-" + j.id]; $("d-" + j.id).open = false; saveJob(j); },
  deljob: (b, j) => { jobs.delete(j.id); write(jobsAt, j.id, null); sel = sorted()[0]?.id || ""; toast("Job deleted.", () => { saveJob(j); sel = j.id; }); },
  saveagent: b => {
    const id = b.dataset.id, isNew = id === "new", does = $("ad-" + id).value.trim(), how = $("ah-" + id).value.trim();
    const name = isNew ? $("an-new").value.trim() : agents().find(a => a.id === id).name;
    if (!name || !does || !how) return toast("Fill in every box first.");
    const a = { id: isNew ? "a" + newId() : id, name, does, how }; saved.set(a.id, a); write(agentsAt, a.id, a);
    for (const p of ["an-", "ad-", "ah-"]) { delete drafts[p + id]; } toast(isNew ? `${name} added. ${heroOf("manager")} can use it now.` : "Saved.");
  },
  resetagent: b => { const a = saved.get(b.dataset.id); if (!a) return; saved.delete(a.id); write(agentsAt, a.id, null); for (const p of ["ad-", "ah-"]) delete drafts[p + a.id]; toast(BUILT_IN.some(x => x.id === a.id) ? "Reset to original." : "Agent deleted.", () => { saved.set(a.id, a); write(agentsAt, a.id, a); }); },
  resetcast: b => { const c = cast.get(b.dataset.id); if (!c) return; cast.delete(c.id); delete drafts["cn-" + c.id]; delete drafts["cs-" + c.id]; write(castAt, c.id, null); toast("Character reset.", () => setCast(c.id, c)); },
  undo: () => { toastUndo?.(); toastUndo = null; $("toast").hidden = true; }
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-a]"); if (!b || b.disabled) return;
  act[b.dataset.a](b, jobs.get(sel), Number(b.dataset.i)); render();
});
document.addEventListener("input", e => { if (!e.target.id || e.target.type === "file" || e.target.tagName === "SELECT") return; drafts[e.target.id] = e.target.value; if (e.target.id === "find") render(); });

document.addEventListener("change", e => { const who = e.target.dataset?.cast;
  if (who) {
    const v = e.target.value.trim();
    if (e.target.type === "file") { if (e.target.files[0]) setPicture(who, e.target.files[0]); return; }
    if (e.target.id.startsWith("cn-")) setCast(who, { name: v });
    else if (e.target.id.startsWith("cs-")) setCast(who, { songs: v });
    else if (v !== "pic") setCast(who, { look: v, pic: "" });
    // Wait a moment, so a click that moved the focus still lands on its button.
    delete drafts[e.target.id]; drawLab(); setTimeout(render, 250);
  }
  if (e.target.id === "pick") { sel = e.target.value; editing = ""; const j = jobs.get(sel); if (!j.steps.some(s => s.agent === desk)) desk = nowAt(j) || j.steps[0].agent; render(); } });

// Another tab or device may change a job. Skip anything this page is still working on.
function follow(col, map, done) {
  col.onSnapshot(snap => {
    const ids = new Set();
    for (const d of snap.docs) { ids.add(d.id); if (!pending[d.id]) { const v = JSON.parse(JSON.stringify(d.data())); if (map !== jobs || Array.isArray(v.steps) && !(v.updated <= map.get(d.id)?.updated)) map.set(d.id, v); } }
    if (!snap.metadata?.fromCache) for (const id of [...map.keys()]) if (!ids.has(id) && !pending[id]) map.delete(id);
    done();
  }, () => { notice("Saved jobs couldn't be opened. Reload the page to try again."); done(); });
}
async function start(d) {
  d = d || {}; drafts = d.drafts || {}; view = d.view || "jobs"; desk = d.desk || "manager"; sel = d.sel || ""; editing = d.editing || ""; reply = d.reply || "";
  for (const f of ["req", "num"]) if (drafts[f]) $(f).value = drafts[f];
  render();
  const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
  use("sample").then(s => { sample = s; if (!s) notice("Claude isn't available here. Open this page on claude.ai while signed in."); render(); });
  const slow = setTimeout(() => { if (!loaded) notice("Your saved jobs are taking a while to open. Check your connection, then reload."); }, 10000);
  use("assets").then(x => { assets = x; render(); });
  const [db, user] = await Promise.all([use("db"), use("user")]);
  const me = user && await user.id();
  if (!db || !me) { clearTimeout(slow); loaded = true; notice("Saving isn't available here, so jobs disappear when you close this page."); return render(); }
  jobsAt = db.collection(`data/users/${me}/lists/jobs`); agentsAt = db.collection(`data/users/${me}/lists/agents`); castAt = db.collection(`data/users/${me}/lists/cast`);
  let a = false, b = false, c = false;
  const done = () => { if (a && b && c) { if (!loaded) { clearTimeout(slow); loaded = true; notice(""); } if (!jobs.has(sel)) sel = sorted()[0]?.id || ""; render(); } };
  follow(jobsAt, jobs, () => { a = true; done(); }); follow(agentsAt, saved, () => { b = true; done(); }); follow(castAt, cast, () => { c = true; done(); });
}
hot?.snapshot?.(() => ({ drafts, view, desk, sel, editing, reply: managerCtl ? "" : reply }));
// What was open before an update comes back; if it can't be read, start fresh.
const open = async d => { try { await start(d); } catch (e) { console.error(e); try { await start({}); } catch (e2) { console.error(e2); window.showFault?.(); } } };
// The artists must be credited where people see their work, so this list stays on the page.
if (typeof CREDITS !== "undefined") $("credits").innerHTML = `<details><summary>Character art credits</summary><p>The crew is built from open-licensed Liberated Pixel Cup art, collected in the <a href="https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator" target="_blank" rel="noopener">Universal LPC character generator</a>. The parts were layered, recoloured and trimmed for this app. The finished characters are shared under <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>.</p><ul>${CREDITS.map(c => `<li><b>${esc(c.name)}</b> (${esc(c.for.join(", "))}) by ${esc(c.authors.join(", "))}. Licences: ${esc(c.licenses.join(", "))}. Sources: ${c.urls.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener">${i + 1}</a>`).join(" ")}${c.notes.length ? `. Notes: ${esc(c.notes.join(" "))}` : ""}</li>`).join("")}</ul></details>`;
if (hot?.ready) hot.ready(open); else open(hot?.data);
}
