/* Dashboard */
(function () {
    const A = window.AMS, esc = A.esc;

    A.applyFilters = (list, skipPeriod) => {
        const F = A.filters;
        return list.filter(f => {
            if (F.type !== "All" && f.type !== F.type) return false;
            if (F.dept !== "All" && f.dept !== F.dept) return false;
            if (F.status !== "All" && f.status !== F.status) return false;
            if (!skipPeriod && F.period !== "all" && A.diff(A.todayIso(), f.auditDate) > Number(F.period)) return false;
            return true;
        });
    };

    A.filterBar = () => {
        const F = A.filters;
        const depts = Object.keys(A.master.departments);
        return `<div class="filters rise" id="fbar">
            <div class="chips">${["All", "IMS", "Process", "Product"].map(t => `<button class="chip ${F.type === t ? "on" : ""}" data-f="type" data-v="${t}">${t === "All" ? "All audits" : A.typeName(t)}</button>`).join("")}</div>
            <select class="sel" data-f="dept" aria-label="Department"><option value="All">All departments</option>${depts.map(d => `<option ${F.dept === d ? "selected" : ""}>${d}</option>`).join("")}</select>
            <select class="sel" data-f="status" aria-label="Status"><option value="All">All statuses</option>${["Open", "Under Auditor Review", "Returned", "Closed"].map(d => `<option ${F.status === d ? "selected" : ""}>${d}</option>`).join("")}</select>
            <select class="sel" data-f="period" aria-label="Period">${[["all", "All time"], ["30", "Last 30 days"], ["90", "Last 90 days"], ["180", "Last 6 months"]].map(([v, l]) => `<option value="${v}" ${F.period === v ? "selected" : ""}>${l}</option>`).join("")}</select>
            <button class="link" data-f="reset">Reset filters</button></div>`;
    };
    A.bindFilters = root => {
        const bar = A.$("#fbar", root);
        if (!bar) return;
        bar.addEventListener("click", e => {
            const b = e.target.closest("[data-f]");
            if (!b) return;
            if (b.dataset.f === "reset") A.filters = { type: "All", dept: "All", status: "All", period: "all" };
            else if (b.tagName === "BUTTON") A.filters[b.dataset.f] = b.dataset.v;
            else return;
            A.route();
        });
        bar.addEventListener("change", e => { const s = e.target.closest("select[data-f]"); if (s) { A.filters[s.dataset.f] = s.value; A.route(); } });
    };

    const link = (q) => "#/findings?" + new URLSearchParams(q).toString();

    function trend(list) {
        const months = [];
        const now = A.today();
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            months.push({ y: d.getFullYear(), m: d.getMonth(), label: d.toLocaleString("en-GB", { month: "short" }), raised: 0, closed: 0, backlog: 0 });
        }
        const idx = (y, m) => months.findIndex(x => x.y === y && x.m === m);
        let before = 0;
        list.forEach(f => {
            const a = A.parse(f.auditDate), i = idx(a.getFullYear(), a.getMonth());
            if (i >= 0) months[i].raised++; else if (a < new Date(months[0].y, months[0].m, 1)) before++;
            if (f.closure) { const c = new Date(f.closure.at), j = idx(c.getFullYear(), c.getMonth()); if (j >= 0) months[j].closed++; else if (c < new Date(months[0].y, months[0].m, 1)) before--; }
        });
        let run = before;
        months.forEach(m => { run += m.raised - m.closed; m.backlog = Math.max(0, run); });
        return months;
    }

    function lineChart(months) {
        const W = 420, H = 190, L = 28, B = 24, T = 10, R = 8;
        const max = Math.max(4, ...months.flatMap(m => [m.raised, m.closed, m.backlog]));
        const nice = Math.ceil(max / 4) * 4;
        const x = i => L + (i * (W - L - R)) / (months.length - 1);
        const y = v => T + (H - T - B) * (1 - v / nice);
        const series = [["raised", "#5b9bff"], ["closed", "#27c995"], ["backlog", "#f5a524"]];
        const grid = [0, 1, 2, 3, 4].map(i => { const v = (nice / 4) * i; return `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 3}" text-anchor="end">${v}</text>`; }).join("");
        const lines = series.map(([k, c]) => `<polyline class="ln draw" pathLength="1" points="${months.map((m, i) => x(i) + "," + y(m[k])).join(" ")}" stroke="${c}"/>${months.map((m, i) => `<circle cx="${x(i)}" cy="${y(m[k])}" r="3" fill="${c}"/>`).join("")}`).join("");
        const labels = months.map((m, i) => `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${m.label}</text>`).join("");
        const hits = months.map((m, i) => `<rect class="hit" x="${x(i) - 22}" y="${T}" width="44" height="${H - T - B}" data-tip="${m.label}: raised ${m.raised} · closed ${m.closed} · open backlog ${m.backlog}"/>`).join("");
        return `<svg class="line" viewBox="0 0 ${W} ${H}" role="img" aria-label="Findings trend, last six months">${grid}${labels}${lines}${hits}</svg>`;
    }

    A.bindTips = root => {
        if (A._tips) return;
        A._tips = true;
        const tip = A.$("#tip");
        root.addEventListener("mousemove", e => {
            const t = e.target.closest("[data-tip]");
            if (!t) { tip.style.display = "none"; return; }
            tip.textContent = t.dataset.tip;
            tip.style.display = "block";
            tip.style.left = Math.min(e.clientX + 14, innerWidth - 260) + "px";
            tip.style.top = e.clientY + 14 + "px";
        });
        root.addEventListener("mouseleave", () => tip.style.display = "none");
    };

    A.rowHtml = f => `<tr data-href="#/finding/${f.id}"><td class="id">${esc(f.id)}</td><td>${A.typePill(f.type)}</td><td class="ttl"><span title="${esc(f.title)}">${esc(f.title)}</span></td><td>${esc(f.dept)}</td><td>${esc(f.auditee)}</td><td>${A.fmt(f.target)}</td><td>${A.badge(A.ageing(f), A.ageTone(f))}</td><td>${A.badge(f.status, A.statusTone(f.status))}</td></tr>`;

    A.rowCompact = f => `<tr data-href="#/finding/${f.id}"><td class="id">${esc(f.id)}</td><td class="ttl"><span title="${esc(f.title)}">${A.typePill(f.type)} ${esc(f.title)}</span></td><td>${esc(f.auditee)}<br><small style="color:var(--mu2)">${esc(f.dept)}</small></td><td>${A.fmt(f.target)}<br>${A.badge(A.ageing(f), A.ageTone(f))}</td><td>${A.badge(f.status, A.statusTone(f.status))}</td></tr>`;
    const THEAD = "<thead><tr><th>Finding ID</th><th>Finding</th><th>Responsible</th><th>Target</th><th>Status</th></tr></thead>";

    A.views.dashboard = function () {
        const u = A.user, isAud = u.role === "Auditor";
        const base = A.visible();
        const list = A.applyFilters(base);
        const n = fn => list.filter(fn).length;
        const total = new Set(list.map(f => f.auditNo)).size;
        const open = n(f => f.status === "Open"), rev = n(f => f.status === "Under Auditor Review"), ret = n(f => f.status === "Returned"),
            closed = n(f => f.status === "Closed"), pend = n(A.isPending), soon = n(A.isDueSoon), over = n(A.isOverdue);
        const rate = list.length ? Math.round((closed / list.length) * 100) : 0;

        const kpis = [
            ["Total Audits", total, "", "#cfd8e6", link({}), "across " + list.length + " findings"],
            ["Open Findings", open, "", "#5b9bff", link({ status: "Open" }), "waiting for a response"],
            ["Under Auditor Review", rev, "", "#a58bff", link({ status: "Under Auditor Review" }), isAud ? "waiting for you" : "with the auditor"],
            ["Pending Actions", pend, "", "#f5a524", link({ flag: "pending" }), "open + returned"],
            ["Due Soon", soon, "", "#f5a524", link({ flag: "duesoon" }), "within 7 days"],
            ["Overdue", over, "", "#e5383b", link({ flag: "overdue" }), "past target date"],
            ["Closed Findings", closed, "", "#27c995", link({ status: "Closed" }), "signed off by auditor"],
            ["Closure Rate", rate, "%", "#27c995", link({ status: "Closed" }), closed + " of " + list.length]
        ];

        const types = ["IMS", "Process", "Product"].map(t => {
            const l = list.filter(f => f.type === t), c = l.filter(f => f.status === "Closed").length;
            return { t, n: l.length, c, o: l.filter(A.isPending).length, od: l.filter(A.isOverdue).length, r: l.length ? Math.round((c / l.length) * 100) : 0 };
        });

        const segs = [["Open", "#5b9bff"], ["Under Auditor Review", "#a58bff"], ["Returned", "#f5a524"], ["Closed", "#27c995"]].map(([l, c]) => ({ l, c, v: list.filter(f => f.status === l).length, href: link({ status: l }) }));

        const attention = list.filter(f => A.isPending(f)).sort((a, b) => A.dueIn(a) - A.dueIn(b)).slice(0, 7);
        const review = list.filter(f => f.status === "Under Auditor Review").sort((a, b) => a.response.submittedAt - b.response.submittedAt);

        const depts = Object.keys(A.master.departments).map(d => {
            const l = list.filter(f => f.dept === d);
            return { d, n: l.length, c: l.filter(f => f.status === "Closed").length, od: l.filter(A.isOverdue).length, ip: l.filter(f => f.status !== "Closed" && !A.isOverdue(f)).length };
        }).filter(x => x.n).sort((a, b) => b.n - a.n);
        const mx = Math.max(1, ...depts.map(d => d.n));

        const events = list.flatMap(f => f.history.map(h => Object.assign({ fid: f.id }, h))).sort((a, b) => b.at - a.at).slice(0, 8);
        const icon = { new: "+", submit: "↑", return: "↩", close: "✓", info: "•" };

        const mine = base.filter(A.isPending);
        const top = mine.sort((a, b) => A.dueIn(a) - A.dueIn(b))[0];
        const mineOver = mine.filter(A.isOverdue).length;
        const awaiting = A.state.findings.filter(f => f.status === "Under Auditor Review");

        const hero = isAud
            ? `<div class="hero rise"><div><h2>${awaiting.length ? awaiting.length + " response" + (awaiting.length > 1 ? "s" : "") + " waiting for your review" : "No responses waiting for review"}</h2><p>${A.state.findings.filter(A.isOverdue).length} findings are overdue across all departments.</p></div><div class="actions">${awaiting.length ? '<a class="btn primary" href="#/review">Open review queue</a>' : ""}<a class="btn" href="#/create">+ New audit</a></div></div>`
            : `<div class="hero rise"><div><h2>${mine.length ? "You have " + mine.length + " pending action" + (mine.length > 1 ? "s" : "") + (mineOver ? " · " + mineOver + " overdue" : "") : "You are all caught up"}</h2><p>${top ? "Most urgent: " + esc(top.title) + " (" + A.ageing(top).toLowerCase() + ")" : "No findings need your response right now."}</p></div>${top ? `<a class="btn primary" href="#/finding/${top.id}">Respond now</a>` : ""}</div>`;

        const rows = attention.length ? attention.map(A.rowCompact).join("") : '<tr><td colspan="5"><div class="empty-sm">Nothing needs attention with these filters.</div></td></tr>';
        const rrows = review.length ? review.map(A.rowCompact).join("") : '<tr><td colspan="5"><div class="empty-sm">No responses waiting for review.</div></td></tr>';

        A.afterRender = root => {
            A.bindFilters(root); A.bindTips(root);
            A.$$(".tabs button", root).forEach(t => t.onclick = () => { A.$$(".tabs button", root).forEach(b => b.classList.toggle("on", b === t)); A.$$(".tab-pane", root).forEach(p => p.classList.toggle("on", p.id === t.dataset.pane)); });
        };

        return `
        <div class="page-head rise"><div><h1>${isAud ? "Audit Management Dashboard" : "My Action Dashboard"}</h1><p class="sub">All figures as of ${A.fmt(A.todayIso())}${A.filters.type !== "All" || A.filters.dept !== "All" || A.filters.status !== "All" || A.filters.period !== "all" ? " · filters applied" : ""}</p></div>
            <div class="actions"><button class="btn" onclick="AMS.csv(AMS.applyFilters(AMS.visible()))">Export CSV</button>${isAud ? '<a class="btn primary" href="#/create">+ Create audit</a>' : ""}</div></div>
        ${hero}
        ${A.filterBar()}
        <h2 class="sec rise">Key metrics</h2>
        <div class="grid g4">${kpis.map(([l, v, s, c, h, cap]) => `<a class="kpi rise" href="${h}" style="--k:${c}"><small>${l}</small><b data-count="${v}" data-suffix="${s}">0${s}</b><span>${cap}</span></a>`).join("")}</div>
        <h2 class="sec rise">Audit type summary</h2>
        <div class="grid g3">${types.map(t => `<a class="tcard rise" href="${link({ type: t.t })}"><div class="row"><div>${A.typePill(t.t)}<h4>${A.typeName(t.t)}</h4></div><b data-count="${t.n}">0</b></div>
            <div class="bar"><i data-w="${t.r}%"></i></div><small style="color:var(--mu)">Closure rate ${t.r}%</small>
            <div class="mini"><div><b>${t.o}</b><small>Open</small></div><div><b>${t.c}</b><small>Closed</small></div><div><b style="color:${t.od ? "var(--red2)" : "inherit"}">${t.od}</b><small>Overdue</small></div><div><b>${t.r}%</b><small>Rate</small></div></div></a>`).join("")}</div>
        <h2 class="sec rise">Finding status &amp; actions</h2>
        <div class="grid split">
            <div class="card rise"><h3>Finding status</h3><p class="cap">Click a segment to drill down</p>${A.donut(segs, list.length, "findings")}
                <ul class="legend">${segs.map(s => `<li data-href="${s.href}"><i style="background:${s.c}"></i>${s.l}<b>${s.v}</b><small>${list.length ? Math.round(s.v / list.length * 100) : 0}%</small></li>`).join("")}</ul></div>
            <div class="card rise"><div class="card-h"><div><h3>Actions requiring attention</h3><p class="cap">Sorted by target date, most urgent first</p></div><a class="link" href="${link({ flag: "pending" })}">View all →</a></div>
                ${isAud ? `<div class="tabs"><button class="on" data-pane="pA">Overdue &amp; due soon</button><button data-pane="pB">Awaiting my review (${review.length})</button></div>` : ""}
                <div class="tab-pane on" id="pA"><div class="tbl-wrap"><table class="cmp">${THEAD}<tbody>${rows}</tbody></table></div></div>
                ${isAud ? `<div class="tab-pane" id="pB"><div class="tbl-wrap"><table class="cmp">${THEAD}<tbody>${rrows}</tbody></table></div></div>` : ""}
            </div>
        </div>
        <h2 class="sec rise">Analysis &amp; activity</h2>
        <div class="grid three">
            <div class="card rise"><h3>Department analysis</h3><p class="cap">Findings by department</p>
                ${depts.length ? depts.map(d => `<div class="hbar" data-href="${link({ dept: d.d })}" data-tip="${esc(d.d)}: ${d.c} closed · ${d.ip} in progress · ${d.od} overdue"><span>${esc(d.d)}</span><div class="stack"><i style="background:var(--grn)" data-w="${d.c / mx * 100}%"></i><i style="background:var(--blu)" data-w="${d.ip / mx * 100}%"></i><i style="background:var(--red)" data-w="${d.od / mx * 100}%"></i></div><em>${d.n}</em></div>`).join("") : '<div class="empty-sm">No data</div>'}
                <div class="key"><span><i style="background:var(--grn)"></i>Closed</span><span><i style="background:var(--blu)"></i>In progress</span><span><i style="background:var(--red)"></i>Overdue</span></div></div>
            <div class="card rise"><h3>Findings trend</h3><p class="cap">Last 6 months</p>${lineChart(trend(A.applyFilters(base, true)))}
                <div class="key"><span><i style="background:#5b9bff"></i>Raised</span><span><i style="background:#27c995"></i>Closed</span><span><i style="background:#f5a524"></i>Open backlog</span></div></div>
            <div class="card rise"><h3>Recent activity</h3><p class="cap">Latest events across audits</p>
                <ul class="feed">${events.map(h => `<li><span class="dot ${h.kind}">${icon[h.kind] || "•"}</span><div><b>${esc(h.a)}</b><small>${esc(h.who)} · ${A.ago(h.at)}</small> <a href="#/finding/${h.fid}">${esc(h.fid)}</a></div></li>`).join("") || '<li class="empty-sm">No activity</li>'}</ul></div>
        </div>`;
    };
})();
