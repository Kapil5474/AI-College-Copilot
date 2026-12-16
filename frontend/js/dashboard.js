// Premium dashboard: overrides pages.home, then starts the app
const tile = (label, value, hint, page) => `<div class="col-6 col-xl-3"><button class="panel stat h-100" onclick="go('${page}')">
  <span class="text-secondary">${label}</span><strong>${value}</strong><small class="text-secondary">${hint}</small></button></div>`;
const day = d => d.toLocaleDateString("en-CA"); // YYYY-MM-DD in local time

function drawCharts(days) {
  if (!window.Chart || !$("#week")) return;
  Object.values(Chart.instances).forEach(c => c.destroy());
  Chart.defaults.color = "#8b95b5";
  const options = max => ({ maintainAspectRatio: false, plugins: { legend: { display: false } },
    scales: { x: { grid: { display: false } }, y: { beginAtZero: true, max, ticks: { precision: 0 }, grid: { color: "#8b95b522" } } } });
  new Chart($("#week"), { type: "bar", options: options(), data: {
    labels: days.map(d => d.toLocaleDateString("en", { weekday: "short" })),
    datasets: [{ label: "Items added", backgroundColor: "#6d6cff", borderRadius: 8,
      data: days.map(d => data.activity.filter(a => a.at.slice(0, 10) === day(d)).length) }] } });
  if ($("#scores")) new Chart($("#scores"), { type: "line", options: options(100), data: {
    labels: data.quizzes.map((_, i) => "Quiz " + (i + 1)),
    datasets: [{ label: "Score %", borderColor: "#2f8cff", backgroundColor: "#2f8cff33", fill: true, tension: .35,
      data: data.quizzes.map(q => Math.round(q.score / q.total * 100)) }] } });
}

pages.home = () => {
  const now = new Date(), today = day(now), q = data.quizzes;
  const open = data.tasks.filter(t => !t.done).sort((a, b) => (a.due || "9").localeCompare(b.due || "9"));
  const done = data.tasks.length - open.length;
  const dueToday = data.tasks.filter(t => t.due === today);
  const pct = dueToday.length ? Math.round(dueToday.filter(t => t.done).length / dueToday.length * 100) : 0;
  const avg = q.length ? Math.round(q.reduce((a, x) => a + x.score / x.total, 0) / q.length * 100) + "%" : "–";
  const hello = now.getHours() < 12 ? "Good morning" : now.getHours() < 17 ? "Good afternoon" : "Good evening";
  const days = [...Array(7)].map((_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i));
  const actions = [["Ask the assistant", "Clear a doubt", "chat"], ["Upload notes", "Add a PDF", "notes"],
    ["Take a quiz", "Test yourself", "quiz"], ["Plan study", "Set a deadline", "plan"]];
  const next = !data.notes.length ? ["Start your library", "Upload one PDF to unlock summaries and note quizzes.", "notes"]
    : !q.length ? ["Try your first quiz", "Make a quiz from your notes and see where you stand.", "quiz"]
    : ["Keep revising", "Take another quiz to compare your score.", "quiz"];
  requestAnimationFrame(() => drawCharts(days));
  return `<section class="banner mb-3"><div>
      <p class="mb-1">${now.toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" })}</p>
      <h1>${hello}, ${esc(localStorage.name)}</h1>
      <p>${open.length ? `${open.length} task${open.length > 1 ? "s" : ""} waiting. Next: ${esc(open[0].title)}` : "No pending tasks."}</p>
      <button class="btn btn-light" onclick="go('plan')">Open planner</button></div>
    <div class="ring" style="--p:${pct}"><div><strong>${dueToday.length ? pct + "%" : "–"}</strong><small>${dueToday.length ? "of today’s tasks" : "nothing due today"}</small></div></div></section>
  <div class="row g-3 mb-3">${tile("Notes", data.notes.length, "in your library", "notes")}${tile("Quizzes", q.length, "completed", "quiz")}
    ${tile("Average score", avg, "across quizzes", "quiz")}${tile("Tasks done", done, `of ${data.tasks.length}`, "plan")}</div>
  <div class="row g-3 mb-3">${actions.map(a => `<div class="col-6 col-xl-3"><button class="panel action h-100" onclick="go('${a[2]}')"><b>${a[0]}</b><br><small class="text-secondary">${a[1]}</small></button></div>`).join("")}</div>
  <div class="row g-3">
    <div class="col-lg-6"><div class="panel h-100"><h2 class="h5">Your week</h2><div class="chart"><canvas id="week"></canvas></div></div></div>
    <div class="col-lg-6"><div class="panel h-100"><h2 class="h5">Quiz performance</h2>${q.length ? '<div class="chart"><canvas id="scores"></canvas></div>' : empty("Finish a quiz to see your score trend.")}</div></div>
    <div class="col-lg-7"><div class="panel h-100"><h2 class="h5">Upcoming tasks</h2>${open.slice(0, 5).map(taskRow).join("") || empty("Add a task in the planner.")}</div></div>
    <div class="col-lg-5"><div class="panel h-100"><h2 class="h5">Recent activity</h2>${data.activity.slice(0, 5).map(a => `<div class="feed"><b>${esc(a.title)}</b><small class="text-secondary d-block">${a.kind}, ${new Date(a.at).toLocaleDateString("en", { day: "numeric", month: "short" })}</small></div>`).join("") || empty("Your activity will show here.")}</div></div>
    <div class="col-12"><button class="panel next" onclick="go('${next[2]}')"><b>Recommended: ${next[0]}</b><br><span class="text-secondary">${next[1]}</span></button></div>
  </div>`;
};

if (token) run(null, refresh).then(() => { if (!data) landing(); }); else landing();
