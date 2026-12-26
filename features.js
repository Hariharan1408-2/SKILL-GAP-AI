let X = {xp: 0, scores: [], days: [], jobs: []};
try { X = JSON.parse(localStorage.getItem("sgx")) || X; } catch {}
const keep = () => { try { localStorage.setItem("sgx", JSON.stringify(X)); } catch {} };

function addPage(id, html) {
  const s = document.createElement("section"); s.id = id; s.innerHTML = html; document.querySelector("main").append(s);
  tabs.push(id);
  const b = document.createElement("button"); b.textContent = id; b.onclick = () => { show(id); if (id === "Dashboard") dash(); };
  document.querySelector("nav")[id === "Dashboard" ? "prepend" : "append"](b);
}

addPage("Dashboard", "");
function dash() {
  let streak = 0; const d = new Date();
  while (X.days.includes(d.toDateString())) { streak++; d.setDate(d.getDate() - 1); }
  const stat = (v, t) => `<div class="box"><div class="big">${v}</div>${t}</div>`;
  $("Dashboard").innerHTML = `<h2>Your placement dashboard</h2><div class="grid">${stat((+S.readiness || 0) + "%", "Job readiness")}${stat(S.gaps.filter(g => g.score >= 70).length + "/" + S.gaps.length, "Gaps mastered")}${stat(X.xp, "XP, level " + (1 + Math.floor(X.xp / 500)))}${stat(streak, "Day quiz streak")}</div>
  <div class="box"><h3>Recent quiz scores</h3>${X.scores.length ? `<div class="bars">${X.scores.slice(-14).map(s => `<i style="height:${s || 2}%" title="${s}%"></i>`).join("")}</div>` : "Take a quiz to see your progress."}</div>
  <div class="box"><h3>Next step</h3>${S.gaps.length ? "Open Coach and clear your next weak topic." : "Upload your resume in the Resume tab."}</div>`;
}
const baseQuiz = quiz;
quiz = (el, qs, done) => baseQuiz(el, qs, score => {
  X.scores.push(score); X.xp += score; const t = new Date().toDateString(); if (!X.days.includes(t)) X.days.push(t); keep(); done && done(score);
});

const tools = {ats: ["ATS resume score", "Paste the job description (choose your resume in the Resume tab first)"], interview: ["Mock interview", "Type your target role, then answer each question"], company: ["Company prep", "Company name, for example TCS"], roadmap: ["Learning roadmap", "Goal and number of weeks"], planner: ["Study planner", "Subjects, exam date, hours per day"], coding: ["Coding practice", "Topic, for example arrays"], review: ["Code review", "Paste your code"], projects: ["Project ideas", "Your interest area"], cover: ["Cover letter", "Company, role and your highlights"], linkedin: ["LinkedIn profile", "Your education, skills and projects"], email: ["Referral email", "Person, company and role"], gd: ["Group discussion", "Topic, or type: any"], cards: ["Flashcards", "Topic or notes"]};
addPage("Tools", `<h2>Career toolbox</h2><input id="find" placeholder="Search tools"><div class="grid" id="tiles"></div>
<div id="panel" hidden class="box"><h3 id="tname"></h3><textarea id="tin" rows="5"></textarea><button id="trun">Generate</button> <button id="mic">Speak</button> <button id="copy">Copy</button><div class="out" id="tout"></div></div>`);
let tool, talk = [];
Object.entries(tools).forEach(([k, [name, hint]]) => {
  const b = document.createElement("button"); b.className = "tile"; b.textContent = name;
  b.onclick = () => { tool = k; talk = []; $("panel").hidden = false; $("tname").textContent = name; $("tin").placeholder = hint; $("tin").value = $("tout").textContent = ""; $("panel").scrollIntoView(); };
  $("tiles").append(b);
});
$("find").oninput = e => [...$("tiles").children].forEach(b => b.hidden = !b.textContent.toLowerCase().includes(e.target.value.toLowerCase()));
$("trun").onclick = e => busy(e.target, $("tout"), async () => {
  const text = $("tin").value.trim(); if (!text) throw new Error("Type something first.");
  const file = tool === "ats" ? await readFile($("resume")) : undefined;
  if (tool === "interview") talk.push("Student: " + text);
  const out = await ask("tool", {tool, skills: (S.skills || []).join(", "), input: tool === "interview" ? talk.slice(-8).join("\n") : text}, file);
  if (tool === "interview") { talk.push("Interviewer: " + out); $("tin").value = ""; }
  $("tout").innerHTML = md(out); X.xp += 10; keep();
});
$("mic").onclick = () => {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) return $("tout").textContent = "Voice input is not supported in this browser. Try Chrome.";
  const r = new R(); r.lang = "en-IN"; r.onresult = e => $("tin").value += " " + e.results[0][0].transcript; r.start();
};
$("copy").onclick = () => navigator.clipboard.writeText($("tout").innerText);

const stages = ["Saved", "Applied", "Interview", "Offer", "Closed"];
addPage("Tracker", `<h2>Application tracker</h2><input id="job" placeholder="Company and role"><button id="addJob">Add application</button><div id="jobs"></div>`);
function jobs() {
  $("jobs").innerHTML = X.jobs.map((j, i) => `<div class="box"><b>${esc(j.name)}</b><select data-i="${i}">${stages.map(s => `<option ${s === j.stage ? "selected" : ""}>${s}</option>`).join("")}</select><button data-d="${i}">Remove</button></div>`).join("");
}
$("addJob").onclick = () => { if ($("job").value.trim()) { X.jobs.push({name: $("job").value, stage: "Saved"}); $("job").value = ""; keep(); jobs(); } };
$("jobs").onchange = e => { X.jobs[e.target.dataset.i].stage = e.target.value; keep(); };
$("jobs").onclick = e => { if (e.target.dataset.d) { X.jobs.splice(e.target.dataset.d, 1); keep(); jobs(); } };

const fields = ["Name", "Email and phone", "Objective", "Education", "Skills", "Projects", "Certifications"];
addPage("Builder", `<h2>Resume builder</h2>${fields.map(f => `<textarea rows="2" data-f="${f}" placeholder="${f}"></textarea>`).join("")}<button id="pdf">Save as PDF</button><div class="box" id="cv"></div>`);
$("Builder").oninput = () => {
  $("cv").innerHTML = [...$("Builder").querySelectorAll("textarea")].filter(t => t.value).map((t, i) => (t.dataset.f === "Name" ? `<h2>${esc(t.value)}</h2>` : `<h3>${t.dataset.f}</h3><p>${esc(t.value).replace(/\n/g, "<br>")}</p>`)).join("");
};
$("pdf").onclick = () => print();

addPage("Focus", `<h2>Focus timer</h2><div class="big" id="clock">25:00</div><button id="timer">Start 25 minutes</button>`);
let tick;
$("timer").onclick = () => {
  if (tick) { clearInterval(tick); tick = null; $("timer").textContent = "Start 25 minutes"; return; }
  const end = Date.now() + 15e5; $("timer").textContent = "Stop";
  tick = setInterval(() => {
    const s = Math.max(0, Math.round((end - Date.now()) / 1000));
    $("clock").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    if (!s) { clearInterval(tick); tick = null; X.xp += 50; keep(); $("clock").textContent = "Done. Take a break."; $("timer").textContent = "Start 25 minutes"; }
  }, 500);
};

const theme = document.createElement("button"); theme.textContent = "Light / dark";
theme.onclick = () => { const r = document.documentElement; r.dataset.theme = r.dataset.theme === "light" ? "dark" : "light"; };
document.querySelector("aside").append(theme);
jobs(); show("Dashboard"); dash();
