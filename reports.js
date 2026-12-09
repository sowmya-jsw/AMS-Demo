/* Reports & analytics */
(function () {
    const A = window.AMS, esc = A.esc;

    function bars(rows, color) {
        const mx = Math.max(1, ...rows.map(r => r.v));
        return rows.map(r => `<div class="hbar" ${r.href ? `data-href="${r.href}"` : ""} data-tip="${esc(r.l)}: ${r.v}"><span>${esc(r.l)}</span><div class="stack"><i style="background:${r.c || color}" data-w="${r.v / mx * 100}%"></i></div><em>${r.v}</em></div>`).join("") || '<div class="empty-sm">No data</div>';
    }

    A.views.reports = function () {
        const list = A.applyFilters(A.visible());
        const isAud = A.user.role === "Auditor";
        const q = p => "#/findings?" + new URLSearchParams(p).toString();

        const closure = ["IMS", "Process", "Product"].map(t => { const l = list.filter(f => f.type === t); return { t, n: l.length, c: l.filter(f => f.status === "Closed").length }; });
        const overByDept = Object.keys(A.master.departments).map(d => ({ l: d, v: list.filter(f => f.dept === d && A.isOverdue(f)).length, href: q({ dept: d, flag: "overdue" }) })).filter(x => x.v).sort((a, b) => b.v - a.v);
        const closed = list.filter(f => f.status === "Closed");
        const onTime = closed.filter(f => A.diff(f.response.completion, f.target) <= 0).length;
        const delayed = closed.length - onTime;
        const ageing = [["0-7 days", 0, 7], ["8-14 days", 8, 14], ["15+ days", 15, 999]].map(([l, a, b]) => ({ l, v: list.filter(f => A.isOverdue(f) && -A.dueIn(f) >= a && -A.dueIn(f) <= b).length, c: "var(--red)" }));
        const cls = [
            ["IMS", ["Major NC", "Minor NC", "OFI"], f => f.cls.ims, ["var(--red)", "var(--amb)", "var(--grn)"]],
            ["Process", ["Priority 1", "Priority 2", "Priority 3"], f => f.cls.priority, ["var(--red)", "var(--amb)", "var(--grn)"]],
            ["Product", ["Critical", "Major", "Minor"], f => f.cls.severity, ["var(--red)", "var(--amb)", "var(--grn)"]]
        ].map(([t, labs, fn, cols]) => ({ t, rows: labs.map((l, i) => ({ l, v: list.filter(f => f.type === t && fn(f) === l).length, c: cols[i] })) }));
        const resp = [...new Set(list.map(f => f.auditee))].map(p => ({ l: p, v: list.filter(f => f.auditee === p && A.isPending(f)).length })).filter(x => x.v).sort((a, b) => b.v - a.v).slice(0, 6);

        const wk = A.todayIso();
        const week = list.filter(f => A.diff(wk, f.auditDate) <= 7).length;
        const digest = `<ul class="feed"><li><span class="dot new">+</span><div><b>${week} audits created this week</b></div></li><li><span class="dot">•</span><div><b>${list.filter(A.isPending).length} open or returned findings</b></div></li><li><span class="dot return">!</span><div><b>${list.filter(A.isDueSoon).length} actions due soon · ${list.filter(A.isOverdue).length} overdue</b></div></li><li><span class="dot submit">↑</span><div><b>${list.filter(f => f.status === "Under Auditor Review").length} findings under auditor review</b></div></li><li><span class="dot close">✓</span><div><b>${closed.length} findings closed</b></div></li></ul>`;

        A.afterRender = root => { A.bindFilters(root); A.bindTips(root); const b = A.$("#sendDigest", root); if (b) b.onclick = () => A.toast("Digest preview only. Email delivery is not part of this demo.", "info"); };
        return `<div class="page-head rise"><div><h1>Reports &amp; Analytics</h1><p class="sub">${isAud ? "All audits" : "Your findings"} · ${list.length} records</p></div><div class="actions"><button class="btn" onclick="AMS.csv(AMS.applyFilters(AMS.visible()))">Export CSV</button></div></div>
        ${A.filterBar()}
        <div class="grid g2">
            <div class="card rise"><h3>Closure by audit type</h3><p class="cap">Closed vs total findings</p>${closure.map(c => `<div class="hbar" data-href="${q({ type: c.t })}" data-tip="${A.typeName(c.t)}: ${c.c} of ${c.n} closed"><span>${A.typeName(c.t)}</span><div class="stack"><i style="background:var(--grn)" data-w="${c.n ? c.c / c.n * 100 : 0}%"></i></div><em>${c.n ? Math.round(c.c / c.n * 100) : 0}%</em></div>`).join("")}</div>
            <div class="card rise"><h3>On-time vs delayed closure</h3><p class="cap">Completion date against target date</p>${A.donut([{ l: "On time", v: onTime, c: "#1f9d6b" }, { l: "Delayed", v: delayed, c: "#d6393c" }], closed.length, "closed")}<div class="key" style="justify-content:center"><span><i style="background:var(--grn)"></i>On time ${onTime}</span><span><i style="background:var(--red)"></i>Delayed ${delayed}</span></div></div>
            <div class="card rise"><h3>Overdue findings by department</h3><p class="cap">Click a bar to open the list</p>${bars(overByDept, "var(--red)")}</div>
            <div class="card rise"><h3>Overdue ageing</h3><p class="cap">Days past target date</p>${bars(ageing, "var(--red)")}</div>
        </div>
        <h2 class="sec rise">Classification analysis</h2>
        <div class="grid g3">${cls.map(c => `<div class="card rise"><h3>${A.typeName(c.t)}</h3><p class="cap">${c.t === "IMS" ? "Major NC / Minor NC / OFI" : c.t === "Process" ? "Priority-wise" : "Severity-wise"}</p>${bars(c.rows.map(r => Object.assign(r, { href: q({ type: c.t }) })))}</div>`).join("")}</div>
        <div class="grid g2" style="margin-top:14px">
            <div class="card rise"><h3>Responsible person-wise pending</h3><p class="cap">Open and returned actions</p>${bars(resp, "var(--blu)")}</div>
            <div class="card rise"><div class="card-h"><div><h3>Weekly audit digest</h3><p class="cap">Preview of the summary sent to configured recipients</p></div>${isAud ? '<button class="btn sm" id="sendDigest">Send</button>' : ""}</div>${digest}</div>
        </div>`;
    };
})();
