const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let token = localStorage.token, data, view = "home";

function toast(text) {
  const t = $("#toast");
  t.textContent = text; t.style.display = "block";
  clearTimeout(t.timer);
  t.timer = setTimeout(() => t.style.display = "none", 4000);
}
async function api(path, method = "GET", body) {
  const form = body instanceof FormData;
  const headers = { Authorization: `Bearer ${token}` };
  if (body && !form) headers["Content-Type"] = "application/json";
  const r = await fetch("/api" + path, { method, headers, body: form ? body : body && JSON.stringify(body) });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    if (r.status === 401 && token) signOut();
    throw Error(typeof e.detail === "string" ? e.detail : "Check the form fields (passwords need 8+ characters).");
  }
  return path.endsWith("/file") ? r.blob() : r.json();
}
// Runs an action with a disabled button and error toast
async function run(el, fn) {
  if (el) el.disabled = true;
  try { await fn(); } catch (e) { toast(e.message); }
  if (el) el.disabled = false;
}
function theme() {
  const h = document.documentElement;
  h.dataset.bsTheme = localStorage.theme = h.dataset.bsTheme === "dark" ? "light" : "dark";
}
document.documentElement.dataset.bsTheme = localStorage.theme || "dark";
function signOut() { token = ""; delete localStorage.token; landing(); }

function landing() {
  const features = [["AI study chat", "Ask for explanations in plain language."], ["PDF summaries", "Turn long notes into key points."],
    ["Practice quizzes", "Get scored and see why each answer is right."], ["Study planner", "Keep deadlines in one list."]];
  $("#app").innerHTML = `<div class="container py-4">
    <nav class="d-flex justify-content-between"><b>AI College Copilot</b><button class="btn btn-sm btn-outline-secondary" onclick="theme()">Theme</button></nav>
    <div class="row g-5 py-5 align-items-center">
      <div class="col-lg-7 hero"><h1>Your notes, ready for exam day.</h1>
        <p class="lead">Upload a PDF, get the key points, quiz yourself and plan the week.</p></div>
      <form class="col-lg-5" id="auth"><div class="panel">
        <h2 class="h4">Log in or create an account</h2>
        <input class="form-control mb-2" name="name" placeholder="Name (new accounts only)">
        <input class="form-control mb-2" name="email" type="email" placeholder="Email" required>
        <div class="input-group mb-3"><input class="form-control" name="password" type="password" placeholder="Password (8+ characters)" minlength="8" required>
          <button type="button" class="btn btn-outline-secondary" id="eye">Show</button></div>
        <button class="btn btn-primary w-100" value="login">Log in</button>
        <button class="btn btn-link w-100" value="register">Create account</button></div></form>
    </div>
    <div class="row g-3">${features.map(f => `<div class="col-md-3"><div class="panel h-100"><h3 class="h5">${f[0]}</h3>${f[1]}</div></div>`).join("")}</div>
    <section class="py-5"><div class="text-center mb-4"><span class="eyebrow">BUILT FOR YOUR NEXT BREAKTHROUGH</span><h2 class="display-6 fw-bold mt-2">One workspace. A better way to learn.</h2><p class="text-secondary">A focused toolkit for planning, practising and understanding your coursework.</p></div>
      <div class="row g-3"><div class="col-md-4"><div class="panel h-100 testimonial"><div class="stars">★★★★★</div><p>“Having notes, practice and my study plan together makes revision feel more organised.”</p><b>Student feedback preview</b><small class="d-block text-secondary">Illustrative sample — not a real customer testimonial</small></div></div>
      <div class="col-md-4"><div class="panel h-100 testimonial"><div class="stars">★★★★★</div><p>“The quiz workflow helps me check what I understood instead of only rereading notes.”</p><b>Student feedback preview</b><small class="d-block text-secondary">Illustrative sample — not a real customer testimonial</small></div></div>
      <div class="col-md-4"><div class="panel h-100 testimonial"><div class="stars">★★★★★</div><p>“A simple place to keep track of learning goals and upcoming tasks.”</p><b>Student feedback preview</b><small class="d-block text-secondary">Illustrative sample — not a real customer testimonial</small></div></div></div></section>
    <footer class="pt-5 text-secondary">AI College Copilot. Built for students.</footer></div>`;
  $("#eye").onclick = e => {
    const p = $("[name=password]"), show = p.type === "password";
    p.type = show ? "text" : "password"; e.target.textContent = show ? "Hide" : "Show";
  };
  $("#auth").onsubmit = e => {
    e.preventDefault();
    run(e.submitter, async () => {
      const res = await api("/auth/" + e.submitter.value, "POST", Object.fromEntries(new FormData(e.target)));
      token = localStorage.token = res.token; localStorage.name = res.name;
      await refresh();
    });
  };
}
const icon = d => `<svg class="ic" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const nav = { home: [icon('M3 11l9-8 9 8v10H3z'), "Dashboard"], chat: [icon('M4 4h16v12H9l-5 4z'), "Assistant"], notes: [icon('M5 3h14v18H5zM9 3v18'), "Notes"], quiz: [icon('M12 3a9 9 0 100 18 9 9 0 000-18zM8 12l3 3 5-6'), "Quizzes"], plan: [icon('M4 5h16v16H4zM4 10h16M8 3v4M16 3v4'), "Planner"],
  courses: [icon('M4 5h16v14H4zM8 9h8M8 13h5'), "Courses"],
  pyq: [icon('M6 3h12v18H6zM9 8h6M9 12h6M9 16h4'), "PYQ Analyzer"],
  analytics: [icon('M4 19V5M4 19h17M8 15l3-4 3 2 5-7'), "Analytics"] };
const empty = text => `<p class="text-secondary">${text}</p>`;
const taskRow = t => `<div class="d-flex gap-2 align-items-center mb-2">
  <input type="checkbox" class="form-check-input" ${t.done ? "checked" : ""} onchange="act(this,'/tasks/${t.id}','PATCH')">
  <span class="flex-grow-1 ${t.done ? "text-decoration-line-through" : ""}">${esc(t.title)} <small class="text-secondary">${esc(t.due)}</small></span>
  <button class="btn btn-sm btn-outline-danger" onclick="act(this,'/tasks/${t.id}','DELETE')">Delete</button></div>`;

const pages = {
  home() {
    const done = data.tasks.filter(t => t.done).length, q = data.quizzes;
    const avg = q.length ? Math.round(q.reduce((a, x) => a + x.score / x.total, 0) / q.length * 100) + "%" : "None yet";
    return `<h1>Welcome, ${esc(localStorage.name)}</h1><div class="row g-3 mb-3">
      ${[["notes", "Notes saved", data.notes.length], ["quiz", "Average quiz score", avg], ["plan", "Tasks completed", `${done} of ${data.tasks.length}`]]
        .map(c => `<div class="col-md-4"><button class="panel" onclick="go('${c[0]}')">${c[1]}<h2>${c[2]}</h2></button></div>`).join("")}</div>
      <div class="panel"><h2 class="h5">Upcoming tasks</h2>${data.tasks.filter(t => !t.done).sort((a, b) => (a.due || "9").localeCompare(b.due || "9")).slice(0, 5).map(taskRow).join("") || empty("Nothing pending. Add a task in the planner.")}</div>`;
  },
  chat: () => `<h1>Study assistant</h1><div class="panel mb-3" id="log">${data.chat.map(m => `<div class="msg ${m.role}">${esc(m.content)}</div>`).join("") || empty("Ask your first question.")}</div>
    <form class="d-flex gap-2" data-post="/chat"><input class="form-control" name="text" maxlength="2000" placeholder="Explain Ohm's law" required><button class="btn btn-primary">Send</button></form>
    <button class="btn btn-link" onclick="act(this,'/chat','DELETE')">Clear conversation</button>`,
  notes: () => `<h1>Notes library</h1><form class="panel d-flex flex-wrap gap-2 mb-3" data-post="/notes">
    <input class="form-control" type="file" name="file" accept=".pdf" required><input class="form-control" name="subject" placeholder="Subject" maxlength="60" required><button class="btn btn-primary">Upload PDF</button></form>
    <input class="form-control mb-3" placeholder="Search by title or subject" oninput="document.querySelectorAll('.note').forEach(n=>n.hidden=!n.dataset.k.includes(this.value.toLowerCase()))">
    ${data.notes.map(n => `<div class="panel note mb-2" data-k="${esc((n.title + " " + n.subject).toLowerCase())}"><b>${esc(n.title)}</b> <span class="badge text-bg-secondary">${esc(n.subject)}</span><div class="mt-2 d-flex gap-2">
      <button class="btn btn-sm btn-primary" onclick="summary(this,${n.id})">Summarize</button><button class="btn btn-sm btn-outline-secondary" onclick="preview(this,${n.id})">Preview</button>
      <button class="btn btn-sm btn-outline-danger" onclick="act(this,'/notes/${n.id}','DELETE')">Delete</button></div></div>`).join("") || empty("Upload a PDF to start your library.")}<div id="out"></div>`,
  quiz: () => `<h1>Quizzes</h1><form class="panel d-flex flex-wrap gap-2 mb-3" id="make">
    <input class="form-control" name="topic" placeholder="Topic (needs an API key if no note is chosen)">
    <select class="form-select" name="note_id"><option value="">No note</option>${data.notes.map(n => `<option value="${n.id}">${esc(n.title)}</option>`).join("")}</select>
    <button class="btn btn-primary">Generate quiz</button></form><div id="out"></div>
    <h2 class="h5 mt-4">History</h2>${data.quizzes.map(q => `<div class="panel mb-2">${esc(q.topic)}: <b>${q.score}/${q.total}</b></div>`).reverse().join("") || empty("Finished quizzes appear here.")}`,
  plan: () => `<h1>Study planner</h1><form class="panel d-flex flex-wrap gap-2 mb-3" data-post="/tasks"><input class="form-control" name="title" placeholder="Task or study goal" required>
    <input class="form-control" type="date" name="due"><button class="btn btn-primary">Add task</button></form><div class="panel">${data.tasks.map(taskRow).join("") || empty("No tasks yet.")}</div>`,
  courses: () => `<div class="d-flex flex-wrap justify-content-between align-items-end mb-4"><div><span class="eyebrow">LEARNING MARKETPLACE</span><h1 class="mb-1">Explore courses</h1><p class="text-secondary mb-0">Curated learning paths for your next skill.</p></div><span class="badge rounded-pill text-bg-primary">${(window.courseData?.courses || []).filter(c=>c.enrolled).length} enrolled</span></div>
    <div class="row g-3">${(window.courseData?.courses || []).map(c=>`<div class="col-md-6 col-xl-4"><article class="panel course-card h-100"><div class="course-art ${esc(c.color)}"><span>${esc(c.category)}</span><strong>${esc(c.title.split(' ').map(x=>x[0]).slice(0,3).join(''))}</strong></div><div class="d-flex justify-content-between gap-2 mt-3"><span class="badge text-bg-secondary">${esc(c.level)}</span><small class="text-secondary">${c.duration} · ${c.lessons} lessons</small></div><h2 class="h5 mt-3">${esc(c.title)}</h2><p class="text-secondary">${esc(c.description)}</p><button class="btn ${c.enrolled?'btn-outline-success':'btn-primary'} w-100 mt-auto" ${c.enrolled?'disabled':''} onclick="enrollCourse('${esc(c.id)}',this)">${c.enrolled?'✓ Enrolled':'Enroll for free'}</button></article></div>`).join('')}</div>`,
  pyq: () => `<span class="eyebrow">EXAM PREPARATION</span><h1>PYQ Analyzer</h1><p class="text-secondary">Upload a text-based previous question paper PDF to extract questions and estimate frequently appearing keywords.</p><form class="panel d-flex flex-wrap gap-2 mb-3" data-post="/pyq"><input class="form-control" type="file" name="file" accept=".pdf,application/pdf" required><input class="form-control" name="subject" placeholder="Subject (e.g. DBMS)" maxlength="60" required><button class="btn btn-primary">Analyze paper</button></form><div id="pyq-out"></div><h2 class="h5 mt-4">Your uploaded papers</h2><div class="row g-3">${(window.pyqData?.papers || []).map(p=>`<div class="col-lg-6"><div class="panel"><div class="d-flex justify-content-between"><div><b>${esc(p.title)}</b><div class="text-secondary small">${esc(p.subject)} · ${p.analysis.question_count} question-like lines detected</div></div><button class="btn btn-sm btn-outline-danger" onclick="deletePyq(${p.id},this)">Delete</button></div>${pyqAnalysisMarkup(p.analysis)}</div></div>`).join('') || '<div class="col-12">'+empty('No papers uploaded yet.')+'</div>'}</div>`,
  analytics: () => { requestAnimationFrame(drawAnalytics); const q=data.quizzes, avg=q.length?Math.round(q.reduce((a,x)=>a+x.score/x.total,0)/q.length*100):0, completed=data.tasks.filter(t=>t.done).length; return `<span class="eyebrow">YOUR LEARNING DATA</span><h1>Performance analytics</h1><p class="text-secondary">Insights based on your activity in AI College Copilot.</p><div class="row g-3 mb-3"><div class="col-md-4"><div class="panel stat"><span class="text-secondary">Average quiz score</span><strong>${q.length?avg+'%':'—'}</strong><small class="text-secondary">${q.length} completed quizzes</small></div></div><div class="col-md-4"><div class="panel stat"><span class="text-secondary">Task completion</span><strong>${data.tasks.length?Math.round(completed/data.tasks.length*100)+'%':'—'}</strong><small class="text-secondary">${completed} of ${data.tasks.length} tasks</small></div></div><div class="col-md-4"><div class="panel stat"><span class="text-secondary">Study resources</span><strong>${data.notes.length}</strong><small class="text-secondary">PDF notes saved</small></div></div></div><div class="row g-3"><div class="col-lg-6"><div class="panel"><h2 class="h5">Activity over last 7 days</h2><div class="chart"><canvas id="analytics-activity"></canvas></div></div></div><div class="col-lg-6"><div class="panel"><h2 class="h5">Quiz score trend</h2><div class="chart"><canvas id="analytics-scores"></canvas></div></div></div><div class="col-12"><div class="panel"><h2 class="h5">Subject-independent learning summary</h2><p class="text-secondary mb-0">Charts use your saved notes, tasks, activity and submitted quizzes. Empty charts mean you have not recorded enough activity yet.</p></div></div></div>`; }
};

async function go(v) {
  view = v;
  if (v === "courses") window.courseData = await api("/courses");
  if (v === "pyq") window.pyqData = await api("/pyq");
  $("#app").innerHTML = `<div class="shell"><aside><button onclick="this.parentNode.classList.toggle('closed')">☰ <span>Copilot</span></button>
    ${Object.entries(nav).map(([k, [i, n]]) => `<button class="${k === v ? "on" : ""}" onclick="go('${k}')" title="${n}">${i} <span>${n}</span></button>`).join("")}
    <button onclick="theme()">${icon('M20 14A8 8 0 1110 4a7 7 0 0010 10z')} <span>Theme</span></button><button onclick="logout()">${icon('M10 4H4v16h6M15 8l4 4-4 4M19 12H9')} <span>Log out</span></button></aside>
    <main>${data.demo ? '<div class="alert alert-warning py-2">Demo mode: add LLM_API_KEY in .env for real AI.</div>' : ""}${pages[v]()}</main></div>`;
  document.querySelectorAll("[data-post]").forEach(f => f.onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(f);
    run(e.submitter, async () => {
      e.submitter.textContent = "Working…";
      try {
        const result = await api(f.dataset.post, "POST", (f.dataset.post === "/notes" || f.dataset.post === "/pyq") ? fd : Object.fromEntries(fd));
        if (f.dataset.post === "/pyq") window.lastPyqResult = result;
      } finally { await refresh(); if (f.dataset.post === "/pyq" && window.lastPyqResult) { const r=window.lastPyqResult; window.lastPyqResult=null; const box=$("#pyq-out"); if(box) box.innerHTML=`<div class="panel mb-3"><h2 class="h5">Analysis: ${esc(r.title)}</h2>${pyqAnalysisMarkup(r.analysis)}</div>`; } }
    });
  });
  if ($("#make")) $("#make").onsubmit = makeQuiz;
}
async function refresh() { data = await api("/overview"); go(view); }
const act = (el, path, method) => run(el, async () => { await api(path, method); await refresh(); });
const logout = () => run(null, async () => { await api("/auth/logout", "POST"); signOut(); });
const summary = (el, id) => run(el, async () => {
  $("#out").innerHTML = '<div class="panel placeholder-glow"><span class="placeholder col-12"></span></div>';
  try {
    const r = await api(`/notes/${id}/summary`, "POST");
    $("#out").innerHTML = `<div class="panel" style="white-space:pre-wrap">${esc(r.summary)}</div>`;
  } catch (e) { $("#out").innerHTML = ""; throw e; }
});
const preview = (el, id) => run(el, async () => {
  const url = URL.createObjectURL(await api(`/notes/${id}/file`));
  $("#out").innerHTML = `<a class="btn btn-link" href="${url}" download="note.pdf">Download PDF</a><iframe class="w-100" style="height:70vh" src="${url}"></iframe>`;
});
function pyqAnalysisMarkup(a) { return `<div class="row g-2 my-2"><div class="col-sm-4"><div class="mini-stat"><strong>${a.question_count}</strong><small>Question-like lines</small></div></div><div class="col-sm-8"><b>Most frequent keywords</b><div class="d-flex flex-wrap gap-2 mt-2">${a.keyword_frequency.map(x=>`<span class="keyword-chip">${esc(x.topic)} <b>${x.mentions}</b></span>`).join('') || '<span class="text-secondary">No keywords found</span>'}</div></div></div><p class="small text-secondary mb-2">${esc(a.note)}</p>${a.questions.length?`<details><summary>View extracted question-like lines</summary><ol class="mt-2">${a.questions.map(q=>`<li class="mb-1">${esc(q)}</li>`).join('')}</ol></details>`:''}`; }
async function enrollCourse(id, el) { await run(el, async()=>{ await api(`/courses/${id}/enroll`, 'POST', {}); toast('Course added to your learning list.'); window.courseData=await api('/courses'); go('courses'); }); }
async function deletePyq(id, el) { await run(el, async()=>{ await api(`/pyq/${id}`, 'DELETE'); window.pyqData=await api('/pyq'); go('pyq'); }); }
function drawAnalytics() { if(!window.Chart) return; ['analytics-activity','analytics-scores'].forEach(id=>{const el=document.getElementById(id); if(!el)return; const old=Chart.getChart(el); if(old)old.destroy();}); const now=new Date(); const days=[...Array(7)].map((_,i)=>new Date(now.getFullYear(),now.getMonth(),now.getDate()-6+i)); const labels=days.map(d=>d.toLocaleDateString('en',{weekday:'short'})); const activity=document.getElementById('analytics-activity'); if(activity)new Chart(activity,{type:'bar',data:{labels,datasets:[{label:'Activities',data:days.map(d=>data.activity.filter(a=>new Date(a.at).toDateString()===d.toDateString()).length),backgroundColor:'#7667ff',borderRadius:8}]},options:{maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,ticks:{precision:0}}}}}); const scores=document.getElementById('analytics-scores'); if(scores)new Chart(scores,{type:'line',data:{labels:data.quizzes.map((_,i)=>`Quiz ${i+1}`),datasets:[{label:'Score %',data:data.quizzes.map(q=>Math.round(q.score/q.total*100)),borderColor:'#35a7ff',backgroundColor:'#35a7ff22',fill:true,tension:.35}]},options:{maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,max:100}}}}); }

function makeQuiz(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  run(e.submitter, async () => {
    const quiz = await api("/quizzes", "POST", { topic: f.get("topic"), note_id: +f.get("note_id") || null });
    $("#out").innerHTML = `<form id="take">${quiz.questions.map((q, i) => `<fieldset class="panel mb-2"><p>${i + 1}. ${esc(q.q)}</p>
      ${q.options.map((o, j) => `<label class="d-block"><input type="radio" name="q${i}" value="${j}" required> ${esc(o)}</label>`).join("")}</fieldset>`).join("")}
      <button class="btn btn-primary">Submit answers</button></form>`;
    $("#take").onsubmit = ev => {
      ev.preventDefault();
      const answers = quiz.questions.map((_, i) => +new FormData(ev.target).get("q" + i));
      run(ev.submitter, async () => {
        const r = await api(`/quizzes/${quiz.id}/submit`, "POST", { answers });
        await refresh();
        $("#out").innerHTML = `<div class="panel"><h2>Score: ${r.score}/${r.results.length}</h2>${r.results.map((q, i) => `<p>${answers[i] === q.answer ? "✅" : "❌"} ${esc(q.q)}<br><b>${esc(q.options[q.answer])}</b>: ${esc(q.why)}</p>`).join("")}</div>`;
      });
    };
  });
}
