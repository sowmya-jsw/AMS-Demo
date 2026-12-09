/* Findings list and finding detail / auditee response */
(function () {
    const A = window.AMS, esc = A.esc;
    const size = n => n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1000)) + " KB";
    A.size = size;
    const ext = n => (n.split(".").pop() || "file").slice(0, 4).toUpperCase();
    A.fileLi = (f, removable) => `<li><span class="fi">${esc(ext(f.name))}</span><div><b>${esc(f.name)}</b><small>${size(f.size)} · ${esc(f.by)} · ${A.fmtTime(f.at)}</small></div>${removable ? '<button type="button" data-rm aria-label="Remove file">×</button>' : ""}</li>`;
    A.pickFiles = (input, list, by, cb) => {
        [...input.files].forEach(file => list.push({ name: file.name, size: file.size, by, at: Date.now() }));
        input.value = "";
        cb();
    };
    A.wireDrop = (zone, input) => {
        zone.onclick = () => input.click();
        zone.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } };
        ["dragenter", "dragover"].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add("over"); }));
        ["dragleave", "drop"].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove("over"); }));
        zone.addEventListener("drop", e => { input.files = e.dataTransfer.files; input.dispatchEvent(new Event("change")); });
    };

    /* ---------- list ---------- */
    A.views.findings = function (_, q) {
        const isAud = A.user.role === "Auditor";
        let list = A.visible();
        const flags = { pending: A.isPending, overdue: A.isOverdue, duesoon: A.isDueSoon };
        if (q.type) list = list.filter(f => f.type === q.type);
        if (q.status) list = list.filter(f => f.status === q.status);
        if (q.dept) list = list.filter(f => f.dept === q.dept);
        if (q.flag && flags[q.flag]) list = list.filter(flags[q.flag]);
        if (q.q) { const v = q.q.toLowerCase(); list = list.filter(f => (f.id + " " + f.auditNo + " " + f.title + " " + f.description + " " + f.dept + " " + f.auditee).toLowerCase().includes(v)); }
        const sort = q.sort || "target";
        const sorters = { target: (a, b) => a.target.localeCompare(b.target), newest: (a, b) => b.auditDate.localeCompare(a.auditDate), status: (a, b) => a.status.localeCompare(b.status) };
        list = list.slice().sort(sorters[sort] || sorters.target);

        const set = (k, v) => { const p = new URLSearchParams(location.hash.split("?")[1] || ""); if (v) p.set(k, v); else p.delete(k); location.hash = "#/findings?" + p.toString(); };
        const title = isAud ? "Findings & NCs" : "My Actions";
        const flagLabel = { pending: "Pending actions", overdue: "Overdue", duesoon: "Due soon" }[q.flag];

        A.afterRender = root => {
            A.$$("[data-q]", root).forEach(el => el.onchange = () => set(el.dataset.q, el.value));
            const s = A.$("#qSearch", root);
            if (s) s.onkeydown = e => { if (e.key === "Enter") set("q", s.value.trim()); };
            A.$("#qClear", root).onclick = () => location.hash = "#/findings";
        };
        const opt = (arr, cur) => arr.map(v => `<option ${cur === v ? "selected" : ""}>${v}</option>`).join("");
        return `<div class="page-head rise"><div><h1>${title}</h1><p class="sub">${list.length} record${list.length === 1 ? "" : "s"}${flagLabel ? " · " + flagLabel : ""}${q.q ? ' · matching "' + esc(q.q) + '"' : ""}</p></div>
            <div class="actions"><button class="btn" onclick="AMS.csv(${JSON.stringify(list.map(f => f.id))}.map(AMS.find))">Export CSV</button>${isAud ? '<a class="btn primary" href="#/create">+ Create audit</a>' : ""}</div></div>
            <div class="filters rise"><input class="inp" id="qSearch" style="width:220px;padding:7px 10px" placeholder="Search…" value="${esc(q.q || "")}" aria-label="Search">
                <select class="sel" data-q="type" aria-label="Audit type"><option value="">All audit types</option>${["IMS", "Process", "Product"].map(t => `<option value="${t}" ${q.type === t ? "selected" : ""}>${A.typeName(t)}</option>`).join("")}</select>
                <select class="sel" data-q="status" aria-label="Status"><option value="">All statuses</option>${opt(["Open", "Under Auditor Review", "Returned", "Closed"], q.status)}</select>
                <select class="sel" data-q="dept" aria-label="Department"><option value="">All departments</option>${opt(Object.keys(A.master.departments), q.dept)}</select>
                <select class="sel" data-q="flag" aria-label="Due status"><option value="">Any due status</option>${[["pending", "Pending actions"], ["duesoon", "Due soon"], ["overdue", "Overdue"]].map(([v, l]) => `<option value="${v}" ${q.flag === v ? "selected" : ""}>${l}</option>`).join("")}</select>
                <select class="sel" data-q="sort" aria-label="Sort"><option value="target" ${sort === "target" ? "selected" : ""}>Sort: target date</option><option value="newest" ${sort === "newest" ? "selected" : ""}>Sort: newest audit</option><option value="status" ${sort === "status" ? "selected" : ""}>Sort: status</option></select>
                <button class="link" id="qClear">Clear</button></div>
            <div class="card rise"><div class="tbl-wrap"><table><thead><tr><th>Finding ID</th><th>Type</th><th>Finding</th><th>Dept</th><th>Responsible</th><th>Target</th><th>Ageing</th><th>Status</th></tr></thead>
            <tbody>${list.map(A.rowHtml).join("") || '<tr><td colspan="8"><div class="empty-sm">No findings match these filters.</div></td></tr>'}</tbody></table></div></div>`;
    };

    /* ---------- detail ---------- */
    function respView(r, f, label) {
        const w = (r.whys || []).map(x => `<div class="why">${esc(x)}</div>`).join("");
        const q = r.qty ? `<dl class="kv"><dt>Checked</dt><dd>${r.qty.checked}</dd><dt>Affected</dt><dd>${r.qty.affected}</dd><dt>Corrected</dt><dd>${r.qty.corrected}</dd><dt>Rejected</dt><dd>${r.qty.rejected}</dd><dt>Under observation</dt><dd>${r.qty.observation}</dd></dl>` : "";
        return `<div class="card rise"><div class="card-h"><div><h3>${label}</h3><p class="cap">Submitted by ${esc(r.submittedBy)} · ${A.fmtTime(r.submittedAt)} · cycle ${r.cycle}</p></div>${A.badge(A.timeliness(f).label, A.timeliness(f).tone)}</div>
            <div class="lbl">Immediate action / correction</div><p class="prose">${esc(r.ica)}</p>
            <div class="lbl" style="margin-top:14px">Root cause analysis · 5-Why</div><div class="whys">${w}</div>
            <div class="rootbox"><small>Root cause</small>${esc(r.rootCause)}</div>
            <div class="lbl" style="margin-top:14px">Corrective action plan</div><p class="prose">${esc(r.ca)}</p>
            <dl class="kv"><dt>Action owner</dt><dd>${esc(r.owner)}</dd><dt>Completion date</dt><dd>${A.fmt(r.completion)}</dd><dt>Remarks</dt><dd>${esc(r.remarks)}</dd></dl>${q}
            <div class="lbl" style="margin-top:14px">Supporting evidence (${(r.files || []).length})</div><ul class="files">${(r.files || []).map(x => A.fileLi(x)).join("") || '<li><small>No files</small></li>'}</ul></div>`;
    }

    A.views.finding = function ([id]) {
        const f = A.find(id);
        if (!f || (A.user.role === "Auditee" && f.auditee !== A.user.name)) {
            return `<div class="empty rise"><h2>Finding not found</h2><p>It may not exist or is not assigned to you.</p><a class="btn" href="#/findings">Back to findings</a></div>`;
        }
        const isAud = A.user.role === "Auditor";
        const canRespond = !isAud && A.isPending(f);
        const stepIdx = { "Open": 1, "Returned": 1, "Under Auditor Review": 2, "Closed": 4 }[f.status];
        const steps = ["Raised", "Auditee response", "Auditor review", "Closed"];
        const life = steps.map((s, i) => `<div class="ls ${i < stepIdx ? "done" : i === stepIdx ? "now" : ""}"><i>${i < stepIdx ? "✓" : i + 1}</i>${s}${i === 1 && f.status === "Returned" ? " " + A.badge("returned", "amb") : ""}</div>${i < 3 ? `<div class="lb ${i < stepIdx ? "done" : ""}"></div>` : ""}`).join("");

        const loc = f.loc ? `<dt>Location</dt><dd>${esc([f.loc.shop, f.loc.line, f.loc.system, f.loc.station].filter(Boolean).join(" › "))}</dd>` : "";
        const info = `<div class="card rise"><h3>Audit information</h3><dl class="kv"><dt>Audit no.</dt><dd>${esc(f.auditNo)}</dd><dt>Audit type</dt><dd>${A.typeName(f.type)}${f.subtype ? " · " + esc(f.subtype) : ""}</dd><dt>Audit date</dt><dd>${A.fmt(f.auditDate)}</dd><dt>Auditor</dt><dd>${esc(f.auditor)}</dd>${loc}${f.vehicle ? `<dt>Vehicle model</dt><dd>${esc(f.vehicle)}</dd>` : ""}${f.process ? `<dt>Process</dt><dd>${esc(f.process)}</dd>` : ""}</dl></div>`;
        const own = `<div class="card rise"><h3>Ownership</h3><dl class="kv"><dt>Department</dt><dd>${esc(f.dept)}</dd><dt>Responsible</dt><dd>${esc(f.auditee)}</dd></dl></div>`;
        const hist = f.targetHistory.length ? `<div class="lbl" style="margin-top:14px">Target date history</div><ul class="tl">${f.targetHistory.map(h => `<li><b>${A.fmt(h.from)} → ${A.fmt(h.to)}</b><small>Requested by ${esc(h.by)} · approved by ${esc(h.approvedBy)}</small><p>${esc(h.reason)}</p></li>`).join("")}</ul>` : "";
        const req = f.extReq ? `<div class="banner amb" style="margin:14px 0 0;padding:12px"><b>Extension requested</b><p>New date ${A.fmt(f.extReq.to)}. ${esc(f.extReq.reason)}</p>${isAud ? '<div class="formbar" style="justify-content:flex-start"><button class="btn ok sm" id="extOk">Approve</button><button class="btn danger sm" id="extNo">Decline</button></div>' : '<small style="color:var(--mu)">Waiting for auditor approval</small>'}</div>` : "";
        const tgt = `<div class="card rise"><h3>Target date</h3><dl class="kv"><dt>Target</dt><dd><b>${A.fmt(f.target)}</b> ${A.badge(A.ageing(f), A.ageTone(f))}</dd>${f.origTarget !== f.target ? `<dt>Original</dt><dd>${A.fmt(f.origTarget)}</dd>` : ""}${f.response && f.status !== "Open" && f.status !== "Returned" ? `<dt>Completed</dt><dd>${A.fmt(f.response.completion)}</dd>` : ""}</dl>${req}${hist}
            ${canRespond && !f.extReq ? '<button class="btn sm" id="extBtn" style="margin-top:12px">Request target date extension</button>' : ""}</div>`;

        /* finding card */
        const c = f.cls;
        const clsRows = f.type === "IMS" ? `<dt>Classification</dt><dd>${A.badge(c.ims, A.clsTone(f))}</dd>` : f.type === "Process" ? `<dt>Priority</dt><dd>${A.badge(c.priority, A.clsTone(f))}</dd><dt>Category (4M)</dt><dd>${esc(c.cat)}</dd>` : `<dt>Severity</dt><dd>${A.badge(c.severity, A.clsTone(f))}</dd><dt>Defect type</dt><dd>${esc(c.defect)}</dd><dt>Category</dt><dd>${esc(c.defCat)}</dd>`;
        const extra = f.type === "IMS" ? `<dt>Clause</dt><dd>${esc(f.clause)}</dd><dt>Requirement</dt><dd>${esc(f.requirement)}</dd>` : f.type === "Product" ? `<dt>Part</dt><dd>${esc(f.part)} ${f.partNo ? "(" + esc(f.partNo) + ")" : ""}</dd><dt>Defect location</dt><dd>${esc(f.defectLoc)}</dd>` : "";
        const finding = `<div class="card rise"><h3>Finding</h3><p class="prose" style="margin:8px 0 0">${esc(f.description)}</p>
            <div class="lbl" style="margin-top:14px">Objective evidence</div><p class="prose" style="margin:0">${esc(f.evidenceText || "—")}</p>
            <dl class="kv">${clsRows}${extra}</dl>
            ${(f.files || []).length ? `<div class="lbl" style="margin-top:14px">Attachments</div><ul class="files">${f.files.map(x => A.fileLi(x)).join("")}</ul>` : ""}</div>`;

        /* banners */
        let banner = "";
        if (f.status === "Returned" || (f.rejected && f.status === "Open")) {
            banner = `<div class="banner ${f.rejected ? "red" : "amb"} rise"><h4>${f.rejected ? "Response rejected" : "Returned for improvement"}</h4><p><b>${esc(f.review.by)}</b> · ${A.fmtTime(f.review.at)}</p><p style="margin-top:6px">${esc(f.review.comments)}</p></div>`;
        }
        if (f.status === "Closed") banner = `<div class="banner grn rise"><h4>Closed · ${A.fmtTime(f.closure.at)}</h4><p>Signed off by ${esc(f.closure.by)}${f.closure.effDate ? " · effectiveness verified " + A.fmt(f.closure.effDate) : ""}</p><p style="margin-top:6px">${esc(f.closure.comments)}</p></div>`;
        if (f.status === "Under Auditor Review") banner = `<div class="banner vio rise"><h4>Submitted to auditor</h4><p>${isAud ? "This response is waiting for your review." : "Your response is locked while the auditor reviews it."}</p></div>`;

        let body = "";
        if (canRespond) body = respForm(f);
        else if (f.response) body = respView(f.response, f, f.status === "Returned" ? "Previous response" : "Auditee response");
        else body = `<div class="card rise"><h3>Auditee response</h3><p class="cap">Waiting for ${esc(f.auditee)} to respond</p><p class="sub">${esc(A.ageing(f))} · target ${A.fmt(f.target)}</p>${isAud ? '<button class="btn" id="remind">Send reminder</button>' : ""}</div>`;
        if (isAud && f.response && f.status === "Returned") body += `<div class="card rise"><p class="cap" style="margin:0">Waiting for ${esc(f.auditee)} to revise and resubmit.</p></div>`;

        const tl = `<div class="card rise"><h3>Lifecycle activity</h3><ul class="tl" style="margin-top:14px">${f.history.map(h => `<li class="${h.kind}"><b>${esc(h.a)}</b><small>${esc(h.who)} · ${esc(h.role)} · ${A.fmtTime(h.at)}</small>${h.n ? `<p>${esc(h.n)}</p>` : ""}</li>`).join("")}</ul></div>`;

        A.afterRender = root => {
            const rem = A.$("#remind", root);
            if (rem) rem.onclick = () => { A.addHist(f, A.user.name, "Auditor", "Reminder sent", "To " + f.auditee); A.notify("Auditee", f.auditee, "Reminder: please respond to " + f.title, f.id); A.save(); A.toast("Reminder sent to " + f.auditee, "ok"); A.route(); };
            const eb = A.$("#extBtn", root);
            if (eb) eb.onclick = () => extModal(f);
            const ok = A.$("#extOk", root), no = A.$("#extNo", root);
            if (ok) ok.onclick = () => {
                const r = f.extReq;
                f.targetHistory.push({ from: f.target, to: r.to, reason: r.reason, by: r.by, approvedBy: A.user.name, approvedAt: Date.now() });
                f.target = r.to; f.extReq = null;
                A.addHist(f, A.user.name, "Auditor", "Target date extension approved", "New target " + A.fmt(r.to), "info");
                A.notify("Auditee", f.auditee, "Target date extension approved for " + f.title, f.id);
                A.save(); A.toast("Extension approved", "ok"); A.route();
            };
            if (no) no.onclick = () => { A.addHist(f, A.user.name, "Auditor", "Target date extension declined", f.extReq.reason, "return"); A.notify("Auditee", f.auditee, "Extension declined for " + f.title, f.id); f.extReq = null; A.save(); A.toast("Extension declined"); A.route(); };
            if (canRespond) wireForm(root, f);
        };

        return `<div class="crumbs rise"><a href="#/dashboard">Dashboard</a> / <a href="#/findings">${isAud ? "Findings &amp; NCs" : "My Actions"}</a> / ${esc(f.id)}</div>
        <div class="fd-head rise"><div><h1>${esc(f.id)}</h1><p class="sub" style="font-size:16px;color:var(--tx);margin-top:6px">${esc(f.title)}</p><div class="badges">${A.typePill(f.type)} ${A.badge(A.clsLabel(f), A.clsTone(f))} ${A.badge(f.status, A.statusTone(f.status))} ${A.badge(A.ageing(f), A.ageTone(f))}</div></div>
            <div class="actions"><a class="btn" href="#/findings">← Back</a>${isAud && f.status === "Under Auditor Review" ? `<a class="btn primary" href="#/review/${f.id}">Review response</a>` : ""}</div></div>
        <div class="life rise">${life}</div>
        <div class="fd-grid"><div class="stack-col">${info}${own}${tgt}</div><div class="stack-col">${banner}${finding}${body}${tl}</div></div>`;
    };

    function extModal(f) {
        const min = A.iso(A.addDays(1, A.parse(f.target)));
        A.modal({
            title: "Request target date extension",
            body: `<p class="sub" style="margin:0 0 14px">Current target: <b>${A.fmt(f.target)}</b>. The original date is kept in history.</p>
                <div class="field"><label for="exDate">New target date <span class="req">*</span></label><input type="date" class="inp" id="exDate" min="${min}"></div>
                <div class="field"><label for="exWhy">Reason <span class="req">*</span></label><textarea class="txt" id="exWhy" placeholder="Why is more time needed?"></textarea></div>`,
            actions: [{ label: "Cancel" }, {
                label: "Send request", cls: "primary", onClick: m => {
                    const d = A.$("#exDate", m).value, r = A.$("#exWhy", m).value.trim();
                    if (!d || d < min || !r) { A.toast("Enter a later date and a reason.", "err"); return false; }
                    f.extReq = { to: d, reason: r, by: A.user.name, at: Date.now() };
                    A.addHist(f, A.user.name, "Auditee", "Target date extension requested", A.fmt(d) + " · " + r);
                    A.notify("Auditor", "", A.user.name + " requested an extension for " + f.title, f.id);
                    A.save(); A.toast("Extension request sent to the auditor", "ok"); A.route();
                }
            }]
        });
    }

    /* ---------- auditee response form ---------- */
    function respForm(f) {
        const d = f.draft || f.response || {};
        const whys = d.whys || [];
        const q = d.qty || {};
        const owners = A.master.departments[f.dept] || [f.auditee];
        const val = x => esc(x == null ? "" : x);
        return `<form class="card rise" id="rForm" novalidate><div class="card-h"><div><h3>Your response</h3><p class="cap">Complete all sections, then submit to the auditor${f.status === "Returned" ? " (cycle " + ((f.response && f.response.cycle || 1) + 1) + ")" : ""}</p></div><span class="save-ind" id="saveInd">${f.draft ? "Draft saved" : ""}</span></div>
            <div class="compl"><div class="ring" id="ring"><span id="ringN">0%</span></div><div><b>Response completeness</b><div class="sub" id="ringT" style="margin:0"></div></div></div>
            <div class="field" data-k="ica"><label for="rIca">1. Immediate action / correction <span class="req">*</span></label><textarea class="txt" id="rIca" placeholder="What did you do right away to contain the issue?">${val(d.ica)}</textarea><div class="err">Describe the immediate action.</div></div>
            <div class="field" data-k="whys"><label>2. Root cause analysis · 5-Why <span class="req">*</span></label>
                ${[0, 1, 2, 3, 4].map(i => `<div class="whyin"><span>Why ${i + 1}</span><input class="inp rWhy" value="${val(whys[i])}" placeholder="${i === 0 ? "Why did the problem occur?" : "Why did that happen?"}" ${i > 0 ? 'data-opt="1"' : ""}></div>`).join("")}
                <div class="hint">Fill at least three levels. Stop when you reach a cause you can fix.</div><div class="err">Enter at least three Why levels.</div></div>
            <div class="field" data-k="root"><label for="rRoot">3. Root cause statement <span class="req">*</span></label><textarea class="txt" id="rRoot" style="min-height:70px" placeholder="One clear sentence">${val(d.rootCause)}</textarea><div class="err">State the root cause.</div></div>
            <div class="field" data-k="ca"><label for="rCa">4. Corrective action plan <span class="req">*</span></label><textarea class="txt" id="rCa" placeholder="What will prevent this from happening again?">${val(d.ca)}</textarea><div class="err">Describe the corrective action.</div></div>
            <div class="fg"><div class="field"><label for="rOwner">Action owner</label><select class="sel" id="rOwner">${owners.map(o => `<option ${(d.owner || f.auditee) === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></div>
                <div class="field" data-k="comp"><label for="rComp">Action completion date <span class="req">*</span></label><input type="date" class="inp" id="rComp" max="${A.todayIso()}" value="${val(d.completion)}"><div class="err">Enter a completion date (not in the future).</div></div></div>
            <div class="field" data-k="remarks"><label for="rRemarks">Completion remarks <span class="req">*</span></label><textarea class="txt" id="rRemarks" style="min-height:70px" placeholder="Evidence of completion, results of verification">${val(d.remarks)}</textarea><div class="err">Add completion remarks.</div></div>
            ${f.type === "Product" ? `<div class="field"><label>Quantity / containment details</label><div class="qty">${[["checked", "Checked"], ["affected", "Affected"], ["corrected", "Corrected"], ["rejected", "Rejected"], ["observation", "Under observation"]].map(([k, l]) => `<div><input type="number" min="0" class="inp rQty" data-k="${k}" value="${val(q[k])}" aria-label="${l}"><div class="hint">${l}</div></div>`).join("")}</div></div>` : ""}
            <div class="field" data-k="files"><label>5. Supporting evidence <span class="req">*</span></label>
                <div class="drop" id="rDrop" tabindex="0" role="button">Drop files here or click to browse<br><small>Photographs, inspection records, work instructions, training records</small></div>
                <input type="file" id="rFile" multiple hidden><ul class="files" id="rFiles"></ul><div class="err">Attach at least one evidence file.</div></div>
            <div class="formbar"><button type="button" class="btn" id="rSave">Save draft</button><button type="submit" class="btn primary">Submit to auditor</button></div></form>`;
    }

    function wireForm(root, f) {
        const form = A.$("#rForm", root);
        const d0 = f.draft || f.response || {};
        const st = { files: (d0.files || []).map(x => Object.assign({}, x)) };
        const get = id => A.$(id, form);
        const filesEl = get("#rFiles");
        const drawFiles = () => { filesEl.innerHTML = st.files.map(x => A.fileLi(x, true)).join(""); update(); };
        filesEl.onclick = e => { const b = e.target.closest("[data-rm]"); if (!b) return; st.files.splice([...filesEl.children].indexOf(b.closest("li")), 1); drawFiles(); queue(); };
        A.wireDrop(get("#rDrop"), get("#rFile"));
        get("#rFile").onchange = e => { A.pickFiles(e.target, st.files, A.user.name, drawFiles); queue(); };

        const collect = () => {
            const o = {
                ica: get("#rIca").value.trim(), whys: A.$$(".rWhy", form).map(i => i.value.trim()).filter(Boolean),
                rootCause: get("#rRoot").value.trim(), ca: get("#rCa").value.trim(), owner: get("#rOwner").value,
                completion: get("#rComp").value, remarks: get("#rRemarks").value.trim(), files: st.files.map(x => Object.assign({}, x))
            };
            if (f.type === "Product") { o.qty = {}; A.$$(".rQty", form).forEach(i => o.qty[i.dataset.k] = i.value === "" ? 0 : Number(i.value)); }
            return o;
        };
        const checks = o => [["Immediate action", !!o.ica], ["5-Why (3 levels)", o.whys.length >= 3], ["Root cause", !!o.rootCause], ["Corrective action", !!o.ca], ["Completion date", !!o.completion], ["Remarks", !!o.remarks], ["Evidence", o.files.length > 0]];
        function update() {
            const c = checks(collect()), done = c.filter(x => x[1]).length, p = Math.round(done / c.length * 100);
            form.querySelector("#ring").style.setProperty("--p", p);
            form.querySelector("#ringN").textContent = p + "%";
            const miss = c.filter(x => !x[1]).map(x => x[0]);
            form.querySelector("#ringT").textContent = miss.length ? "Still needed: " + miss.join(", ") : "Ready to submit";
        }
        let t;
        const saveDraft = quiet => {
            f.draft = collect(); A.save();
            const s = get("#saveInd"); if (s) s.textContent = "Draft saved " + new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
            if (!quiet) A.toast("Draft saved", "ok");
        };
        const queue = () => { update(); clearTimeout(t); t = setTimeout(() => saveDraft(true), 700); };
        form.addEventListener("input", e => { const fl = e.target.closest(".field"); if (fl) fl.classList.remove("bad"); queue(); });
        get("#rSave").onclick = () => saveDraft(false);
        drawFiles();

        form.addEventListener("submit", e => {
            e.preventDefault();
            const o = collect(), c = checks(o), bad = {};
            bad.ica = !o.ica; bad.whys = o.whys.length < 3; bad.root = !o.rootCause; bad.ca = !o.ca; bad.comp = !o.completion || o.completion > A.todayIso(); bad.remarks = !o.remarks; bad.files = !o.files.length;
            A.$$(".field[data-k]", form).forEach(el => el.classList.toggle("bad", !!bad[el.dataset.k]));
            const first = A.$(".field.bad", form);
            if (first) { first.scrollIntoView({ behavior: "smooth", block: "center" }); A.toast("Please complete the highlighted sections.", "err"); return; }
            A.modal({
                title: "Submit response to auditor?",
                body: "<p>After submission your response is locked. It can be edited only if the auditor returns it.</p>",
                actions: [{ label: "Review again" }, {
                    label: "Submit", cls: "primary", onClick: () => {
                        const cycle = (f.response ? f.response.cycle : 0) + 1;
                        if (f.response) f.responseHistory = (f.responseHistory || []).concat([f.response]);
                        f.response = Object.assign({}, o, { submittedAt: Date.now(), submittedBy: A.user.name, cycle });
                        f.draft = null; f.status = "Under Auditor Review"; f.rejected = false;
                        A.addHist(f, A.user.name, "Auditee", cycle > 1 ? "Response resubmitted to Auditor" : "Response submitted to Auditor", "Cycle " + cycle + " · RCA, corrective action and evidence attached", "submit");
                        A.notify("Auditor", "", A.user.name + " submitted a response: " + f.title, f.id);
                        A.save(); A.toast("Response submitted to " + f.auditor, "ok"); A.route();
                    }
                }]
            });
        });
    }
})();
