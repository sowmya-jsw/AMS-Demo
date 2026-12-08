/* =====================================================
   INTERACTIVE DASHBOARD ADD-ON
   Load after script.js. Existing workflow is unchanged.
===================================================== */
(function () {
    const $ = id => document.getElementById(id);
    const esc = v => String(v ?? "").replace(/[&<>"']/g, c =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const KEYS = ["imsAuditRecords", "processAuditRecords", "productAuditRecords"];
    const STAGES = ["With Auditee", "With Auditor", "Closed"];

    const stageOf = r => {
        if (dashboardStatus(r) === "Closed") return "Closed";
        return /review|verification/i.test(r.currentStage || "") ? "With Auditor" : "With Auditee";
    };
    const textOf = r => r.statement || r.finding || "No description";
    const idOf = r => r.observationId || r.auditId || r.observationNumber || "-";
    const dueOf = r => r.actionTargetDate || r.targetDate || "";

    function ageing(r) {
        if (stageOf(r) === "Closed") return { cls: "done", label: "Closed" };
        if (!dueOf(r)) return { cls: "none", label: "No target date" };
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const days = Math.round((new Date(dueOf(r) + "T00:00:00") - today) / 86400000);
        if (days < 0) return { cls: "late", label: `${-days} day${days === -1 ? "" : "s"} overdue` };
        if (days <= 3) return { cls: "soon", label: days === 0 ? "Due today" : `Due in ${days} day${days === 1 ? "" : "s"}` };
        return { cls: "ok", label: `Due in ${days} days` };
    }

    /* ---------- extra dashboard blocks ---------- */
    const grid = document.querySelector("#dashboardPage .summary-grid");
    grid.insertAdjacentHTML("beforebegin", `
        <div class="fx-pulse">
            <div class="fx-ring" id="fxRing"><b id="fxPercent">0%</b></div>
            <div class="fx-pulse-text"><h2 id="fxHeadline"></h2><p id="fxSubline"></p></div>
            <button type="button" class="fx-btn" id="fxDemo"></button>
        </div>`);
    grid.insertAdjacentHTML("afterend", `
        <div class="dashboard-card fx-board-card">
            <div class="card-header"><div><h2>Findings Board</h2><p>Click a card to see its journey</p></div>
                <input type="search" id="fxSearch" placeholder="Search findings..." aria-label="Search findings"></div>
            <div class="fx-board" id="fxBoard"></div>
        </div>`);
    document.body.insertAdjacentHTML("beforeend", `
        <div class="fx-shade" id="fxShade"></div>
        <aside class="fx-drawer" id="fxDrawer" aria-label="Details">
            <header><h2 id="fxTitle"></h2><button type="button" id="fxClose" aria-label="Close">×</button></header>
            <div id="fxBody"></div>
        </aside>
        <div class="fx-toasts" id="fxToasts" aria-live="polite"></div>`);
    document.querySelector(".header-right").insertAdjacentHTML("afterbegin",
        `<button type="button" class="fx-bell" id="fxBell" aria-label="Alerts">🔔<i id="fxBadge"></i></button>`);

    /* ---------- side drawer ---------- */
    let shown = [];
    function openDrawer(title, html) {
        $("fxTitle").textContent = title;
        $("fxBody").innerHTML = html;
        $("fxDrawer").classList.add("open");
        $("fxShade").classList.add("open");
    }
    function closeDrawer() {
        $("fxDrawer").classList.remove("open");
        $("fxShade").classList.remove("open");
    }
    const card = (r, i) => `
        <button type="button" class="fx-item fx-${ageing(r).cls}" data-i="${i}">
            <span><b>${esc(idOf(r))}</b><em>${esc(r.source)}</em></span>
            <p>${esc(textOf(r))}</p>
            <small>${esc(ageing(r).label)}</small>
        </button>`;

    function showList(title, records) {
        shown = records;
        openDrawer(`${title} (${records.length})`,
            records.length ? records.map(card).join("") : `<p class="fx-empty">Nothing here yet.</p>`);
    }

    function showRecord(r) {
        const stage = stageOf(r);
        const at = STAGES.indexOf(stage);
        const returned = /returned/i.test(r.currentStage || "");
        const steps = ["Finding raised", "Action submitted", "Auditor review", "Closed"];
        const done = stage === "Closed" ? 4 : at === 1 ? 2 : 1;
        const rows = [
            ["Finding", textOf(r)], ["Audit date", r.auditDate], ["Auditor", r.auditor || r.auditorName],
            ["Auditee", r.auditee], ["Department / Shop", r.department || r.responsibleDepartment || r.shop],
            ["Immediate action", r.immediateAction || r.ica], ["Root cause", r.rootCause],
            ["Corrective action", r.correctiveAction], ["Target date", dueOf(r)]
        ].filter(row => row[1]);
        openDrawer(`${idOf(r)} · ${r.source} Audit`, `
            <ol class="fx-timeline">${steps.map((s, i) =>
                `<li class="${i < done ? "done" : i === done ? "now" : ""}">${s}</li>`).join("")}</ol>
            ${returned ? `<p class="fx-note">Sent back to auditee for rework.</p>` : ""}
            <p class="fx-chip fx-${ageing(r).cls}">${esc(ageing(r).label)}</p>
            <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`);
    }

    /* ---------- render ---------- */
    function countUp(el, target, suffix = "") {
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = target + suffix; return; }
        const start = performance.now();
        const step = now => {
            const p = Math.min((now - start) / 600, 1);
            el.textContent = Math.round(target * p) + suffix;
            if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }

    let board = [];
    function renderBoard() {
        const q = $("fxSearch").value.trim().toLowerCase();
        board = getAllAuditRecords().filter(r =>
            !q || [idOf(r), textOf(r), r.source, r.auditee, r.department, r.shop].join(" ").toLowerCase().includes(q));
        $("fxBoard").innerHTML = STAGES.map(stage => {
            const items = board.map((r, i) => [r, i]).filter(([r]) => stageOf(r) === stage);
            return `<div class="fx-column"><h3>${stage}<i>${items.length}</i></h3>
                ${items.map(([r, i]) => card(r, i)).join("") || `<p class="fx-empty">No findings</p>`}</div>`;
        }).join("");
    }

    function render() {
        const records = getAllAuditRecords();
        const total = records.length;
        const closed = records.filter(r => stageOf(r) === "Closed").length;
        const late = records.filter(r => ageing(r).cls === "late").length;
        const percent = total ? Math.round(closed / total * 100) : 0;

        $("fxRing").style.setProperty("--p", percent);
        countUp($("fxPercent"), percent, "%");
        $("fxHeadline").textContent = !total ? "No findings yet" : late ? `${late} finding${late > 1 ? "s" : ""} overdue`
            : closed === total ? "All findings closed" : "No overdue findings";
        $("fxSubline").textContent = total ? `${closed} of ${total} findings closed` : "Create an audit or load sample data to try the dashboard.";
        const hasDemo = records.some(r => r.demo);
        $("fxDemo").textContent = hasDemo ? "Remove sample data" : "Load sample data";
        $("fxDemo").hidden = total > 0 && !hasDemo;
        $("fxBadge").textContent = late || "";

        ["totalAudits", "openFindings", "progressFindings", "closedFindings"]
            .forEach(id => countUp($(id), Number(dashboardData[{
                totalAudits: "totalAudits", openFindings: "openFindings",
                progressFindings: "progressFindings", closedFindings: "closedFindings"
            }[id]])));
        renderBoard();
    }

    const originalUpdate = updateDashboard;
    updateDashboard = function () { originalUpdate(); render(); };

    /* ---------- sample data (marked, removable) ---------- */
    function toggleDemo() {
        const has = getAllAuditRecords().some(r => r.demo);
        const day = n => { const d = new Date(Date.now() + n * 86400000); return d.toLocaleDateString("en-CA"); };
        const make = (extra) => ({ demo: true, auditee: "Sample Auditee", ...extra });
        const samples = {
            imsAuditRecords: [
                make({ observationNumber: "SAMPLE-IMS-1", auditDate: day(-20), auditor: "Sample Auditor", department: "Production", statement: "Work instruction not displayed at station", targetDate: day(-4), currentStage: "Awaiting Auditee Action" }),
                make({ observationNumber: "SAMPLE-IMS-2", auditDate: day(-30), auditor: "Sample Auditor", department: "Quality", statement: "Calibration label expired on gauge", rootCause: "Due date not tracked", ncStatus: "Closed", currentStage: "Closed" })
            ],
            processAuditRecords: [
                make({ auditNumber: "SAMPLE-PA-1", auditDate: day(-6), auditorName: "Sample Auditor", shop: "Paint Shop", category: "Method", finding: "Torque check sheet not filled", targetDate: day(2), currentStage: "Awaiting Auditee Action" }),
                make({ auditNumber: "SAMPLE-PA-2", auditDate: day(-9), auditorName: "Sample Auditor", shop: "BIW Shop", category: "Machine", finding: "Weld gun cooling hose leaking", ica: "Hose replaced", targetDate: day(8), currentStage: "Awaiting Auditor Review" })
            ],
            productAuditRecords: [
                make({ auditNumber: "SAMPLE-PD-1", observationId: "SAMPLE-PD-1-01", auditDate: day(-3), auditorName: "Sample Auditor", shop: "Trim", station: "T4", finding: "Door trim gap out of limit", targetDate: day(10), currentStage: "Awaiting Auditee Action" })
            ]
        };
        KEYS.forEach(key => {
            const kept = readStoredRecords(key).filter(r => !r.demo);
            localStorage.setItem(key, JSON.stringify(has ? kept : [...kept, ...samples[key]]));
        });
        updateDashboard();
        toast(has ? "Sample data removed" : "Sample data loaded");
    }

    /* ---------- live notifications ---------- */
    function toast(message) {
        const el = document.createElement("div");
        el.textContent = message;
        $("fxToasts").appendChild(el);
        setTimeout(() => el.remove(), 3500);
    }
    const snapshot = () => new Map(getAllAuditRecords().map(r => [r.source + idOf(r), r]));
    let last = snapshot();
    function checkChanges() {
        const now = snapshot();
        now.forEach((r, key) => {
            if (r.demo) return;
            const before = last.get(key);
            if (!before) toast(`New finding raised: ${idOf(r)}`);
            else if (before.currentStage !== r.currentStage) toast(`${idOf(r)}: ${r.currentStage}`);
        });
        last = now;
    }

    /* ---------- events ---------- */
    document.addEventListener("click", () => setTimeout(checkChanges, 50));
    window.addEventListener("storage", () => { checkChanges(); updateDashboard(); });
    $("fxClose").onclick = $("fxShade").onclick = closeDrawer;
    document.addEventListener("keydown", e => { if (e.key === "Escape") closeDrawer(); });
    $("fxDemo").onclick = toggleDemo;
    $("fxSearch").oninput = renderBoard;
    $("fxBoard").onclick = e => { const b = e.target.closest("[data-i]"); if (b) showRecord(board[b.dataset.i]); };
    $("fxBody").onclick = e => { const b = e.target.closest("[data-i]"); if (b) showRecord(shown[b.dataset.i]); };
    $("fxBell").onclick = () => showList("Overdue and due soon",
        getAllAuditRecords().filter(r => ["late", "soon"].includes(ageing(r).cls)));

    function clickable(el, title, filter) {
        el.classList.add("fx-click");
        el.tabIndex = 0;
        el.setAttribute("role", "button");
        el.onclick = () => showList(title, getAllAuditRecords().filter(filter));
        el.onkeydown = e => { if (e.key === "Enter") el.onclick(); };
    }
    const summary = grid.querySelectorAll(".summary-card");
    clickable(summary[0], "All findings", () => true);
    ["Open", "In Progress", "Closed"].forEach((s, i) =>
        clickable(summary[i + 1], s, r => dashboardStatus(r) === s));
    document.querySelectorAll("#dashboardPage .overview-row").forEach((row, i) => {
        const source = ["IMS", "Process", "Product"][i];
        clickable(row, `${source} Audit`, r => r.source === source);
    });

    render();
})();

/* =====================================================
   MOVING CAR
   Save your photo as assets/car.png (side view, facing
   right, transparent background). Until then a simple
   placeholder car is shown.
===================================================== */
(function () {
    const PHOTO = "assets/car.png";
    const placeholder = `
        <svg viewBox="0 0 200 80" aria-hidden="true">
            <path d="M8 58 V44 Q10 36 28 34 L56 14 Q62 10 74 10 H118 Q130 10 142 22 L156 34 L182 40 Q194 43 194 52 V58 Z" fill="#f5d79e"/>
            <path d="M48 33 L66 18 H94 V33 Z M102 18 H120 L138 33 H102 Z" fill="#163a5c"/>
            ${[50, 154].map(x => `<g class="fx-wheel"><circle cx="${x}" cy="60" r="15" fill="#111c28" stroke="#fff" stroke-width="3"/>
                <path d="M${x - 9} 60 H${x + 9} M${x} 51 V69" stroke="#9fb2c4" stroke-width="3"/></g>`).join("")}
        </svg>`;
    const road = `<div class="fx-road" aria-hidden="true"><div class="fx-car">${placeholder}</div></div>`;

    document.querySelector(".login-visual").insertAdjacentHTML("beforeend", road);
    document.querySelector(".fx-pulse").insertAdjacentHTML("afterend", road);

    const photo = new Image();
    photo.onload = () => document.querySelectorAll(".fx-car").forEach(car => {
        car.innerHTML = `<img src="${PHOTO}" alt="">`;
    });
    photo.src = PHOTO;
})();
