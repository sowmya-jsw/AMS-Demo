/* Create Audit wizard (auditor) */
(function () {
    const A = window.AMS, esc = A.esc, M = () => A.master;
    const STEPS = ["Audit details", "Finding", "Classification", "Ownership", "Target date", "Evidence", "Review & submit"];
    let W = null;

    const fresh = () => ({ step: 0, maxStep: 0, d: { type: "", subtype: "", auditDate: A.todayIso(), auditor: A.user.name, files: [] } });

    const opts = (arr, cur, ph) => `<option value="">${ph || "Select…"}</option>` + arr.map(v => `<option ${v === cur ? "selected" : ""}>${esc(v)}</option>`).join("");
    const field = (label, key, inner, req, hint) => `<div class="field" data-k="${key}"><label for="w_${key}">${label}${req ? ' <span class="req">*</span>' : ""}</label>${inner}${hint ? `<div class="hint">${hint}</div>` : ""}<div class="err">${req ? "This field is required." : ""}</div></div>`;
    const sel = (key, arr, ph, dep) => `<select class="sel" id="w_${key}" data-b="${key}" ${dep ? 'data-dep="1"' : ""}>${opts(arr, W.d[key], ph)}</select>`;
    const inp = (key, type, ph, extra) => `<input class="inp" id="w_${key}" data-b="${key}" type="${type || "text"}" value="${esc(W.d[key] || "")}" placeholder="${ph || ""}" ${extra || ""}>`;
    const txt = (key, ph, h) => `<textarea class="txt" id="w_${key}" data-b="${key}" placeholder="${ph || ""}" ${h ? `style="min-height:${h}px"` : ""}>${esc(W.d[key] || "")}</textarea>`;

    function auditNoPreview() {
        const t = W.d.type; if (!t) return "";
        const pre = t === "IMS" ? "AMS-IA" : t === "Process" ? "AMS-PA" : "AMS-PR";
        return pre + "-2026-" + String((A.state.seq[t] || 0) + 1).padStart(4, "0");
    }

    function optCards(key, list, mode) {
        return `<div class="opt-cards" data-oc="${key}">${list.map(o => `<button type="button" class="opt ${o.tone || ""} ${W.d[key] === o.v ? "on" : ""}" data-v="${esc(o.v)}"><small>${esc(o.small || "")}</small><b>${esc(o.v)}</b><span>${esc(o.hint || "")}</span></button>`).join("")}</div>`;
    }

    const body = {
        0() {
            const d = W.d, H = M().hierarchy;
            const typeCards = optCards("type", [{ v: "IMS", small: "IMS", hint: "Quality management system", label: "" }, { v: "Process", small: "Process", hint: "Manufacturing operations" }, { v: "Product", small: "Product", hint: "Product quality verification" }].map(o => ({ v: o.v, small: o.small, hint: o.hint })));
            const t = d.type;
            const names = { IMS: "IMS Audit", Process: "Process Audit", Product: "Product Audit" };
            const cards = `<div class="opt-cards" data-oc="type">${["IMS", "Process", "Product"].map(v => `<button type="button" class="opt ${d.type === v ? "on" : ""}" data-v="${v}"><small>${v}</small><b>${names[v]}</b><span>${{ IMS: "Quality management system", Process: "Manufacturing operations", Product: "Product quality verification" }[v]}</span></button>`).join("")}</div>`;
            let loc = "";
            if (t === "IMS") loc = `<div class="fg">${field("Process audited", "process", sel("process", M().imsProcesses), true)}</div>`;
            if (t === "Process" || t === "Product") {
                const shops = Object.keys(H), lines = d.shop ? Object.keys(H[d.shop] || {}) : [], systems = d.shop && d.line ? Object.keys((H[d.shop] || {})[d.line] || {}) : [], stations = d.shop && d.line && d.system ? (((H[d.shop] || {})[d.line] || {})[d.system] || []) : [];
                loc = `<h3 style="margin:8px 0 12px;font-size:15px">Location details</h3>${t === "Product" ? `<div class="fg">${field("Vehicle model", "vehicle", sel("vehicle", M().vehicles), true)}</div>` : ""}<div class="fg">${field("Shop", "shop", sel("shop", shops, "Select shop", true), true)}${field("Line", "line", `<select class="sel" id="w_line" data-b="line" data-dep="1" ${d.shop ? "" : "disabled"}>${opts(lines, d.line, d.shop ? "Select line" : "Select shop first")}</select>`, true)}${field("System / process", "system", `<select class="sel" id="w_system" data-b="system" data-dep="1" ${d.line ? "" : "disabled"}>${opts(systems, d.system, d.line ? "Select system" : "Select line first")}</select>`, true)}${field("Station", "station", `<select class="sel" id="w_station" data-b="station" ${d.system ? "" : "disabled"}>${opts(stations, d.station, d.system ? "Select station" : "Select system first")}</select>`, true)}</div>`;
            }
            const sub = t === "Process" ? field("Process audit type", "subtype", sel("subtype", M().processAuditTypes), true) : t === "Product" ? field("Product audit type", "subtype", sel("subtype", M().productAuditTypes), true) : "";
            return `<h2 style="margin:0 0 4px">Audit details</h2><p class="sub" style="margin-bottom:18px">Step 1 of 7</p>
                <div class="field" data-k="type"><label>Audit type <span class="req">*</span></label>${cards}<div class="err">Choose an audit type.</div></div>
                ${t ? `<div class="card" style="margin-bottom:16px"><h3 style="margin-bottom:12px">Audit information</h3><div class="fg">${field("Audit number", "auditNo", `<input class="inp" id="w_auditNo" value="${auditNoPreview()}" readonly>`, false, "Auto-generated · read-only")}${field("Auditor", "auditor", sel("auditor", M().auditors), true)}${field("Audit date", "auditDate", inp("auditDate", "date", "", `max="${A.todayIso()}"`), true)}${sub}</div></div><div class="card">${loc}</div>` : ""}`;
        },
        1() {
            const d = W.d, t = d.type;
            const spec = t === "IMS" ? `<div class="fg">${field("Applicable clause / sub-clause", "clause", inp("clause", "text", "e.g. 7.1.5.2"), true)}${field("Clause requirement", "requirement", inp("requirement", "text", "Requirement text"), true)}</div>` : t === "Product" ? `<div class="fg">${field("Part / component name", "part", inp("part", "text", "e.g. Rear door"), true)}${field("Part number", "partNo", inp("partNo", "text", "Where applicable"))}${field("Defect location", "defectLoc", inp("defectLoc", "text", "e.g. LH rear door"))}</div>` : "";
            return `<h2 style="margin:0 0 4px">Finding</h2><p class="sub" style="margin-bottom:18px">Step 2 of 7 · ${A.typeName(t)}</p>
                <div class="card">${field("Finding title", "title", inp("title", "text", "Short summary, one line"), true)}${field("Finding description / observation", "description", txt("description", "What was observed? Be specific.", 110), true)}${field("Objective evidence", "evidenceText", txt("evidenceText", "What did you see, measure or review that proves it?", 80), true)}${spec}</div>`;
        },
        2() {
            const d = W.d, t = d.type;
            if (t === "IMS") return `<h2 style="margin:0 0 4px">Classification</h2><p class="sub" style="margin-bottom:18px">Step 3 of 7 · only the auditor classifies an IMS finding</p><div class="field" data-k="ims"><label>Finding classification <span class="req">*</span></label>${optCards("ims", M().imsClass.map(o => Object.assign({ small: "IMS" }, o)))}<div class="err">Choose a classification.</div></div>`;
            if (t === "Process") return `<h2 style="margin:0 0 4px">Classification</h2><p class="sub" style="margin-bottom:18px">Step 3 of 7</p><div class="field" data-k="priority"><label>Priority <span class="req">*</span></label>${optCards("priority", M().priorities.map(o => Object.assign({ small: "Process" }, o)))}<div class="err">Choose a priority.</div></div><div class="card">${field("Finding category (4M)", "cat", sel("cat", M().cat4m), true)}</div>`;
            return `<h2 style="margin:0 0 4px">Classification</h2><p class="sub" style="margin-bottom:18px">Step 3 of 7</p><div class="field" data-k="severity"><label>Severity <span class="req">*</span></label>${optCards("severity", M().severities.map(o => ({ v: o.v, tone: o.tone, small: "Product", hint: "" })))}<div class="err">Choose a severity.</div></div><div class="card"><div class="fg">${field("Defect type", "defect", sel("defect", M().defectTypes), true)}${field("Defect category", "defCat", sel("defCat", M().defectCats), true)}</div></div>`;
        },
        3() {
            const d = W.d, people = d.dept ? M().departments[d.dept] : [];
            return `<h2 style="margin:0 0 4px">Ownership</h2><p class="sub" style="margin-bottom:18px">Step 4 of 7 · the responsible person gets a notification when you submit</p>
                <div class="card"><div class="fg">${field("Responsible department", "dept", sel("dept", Object.keys(M().departments), "Select department", true), true)}${field(d.type === "IMS" ? "Auditee" : "Responsible person", "auditee", `<select class="sel" id="w_auditee" data-b="auditee" ${d.dept ? "" : "disabled"}>${opts(people, d.auditee, d.dept ? "Select person" : "Select department first")}</select>`, true)}</div></div>`;
        },
        4() {
            const d = W.d;
            const chips = [7, 15, 30, 60].map(n => `<button type="button" class="chip" data-add="${n}">+${n} days</button>`).join("");
            const info = d.target ? `Due in ${A.diff(d.target, A.todayIso())} days · ${A.parse(d.target).toLocaleDateString("en-GB", { weekday: "long" })}` : "";
            return `<h2 style="margin:0 0 4px">Target date</h2><p class="sub" style="margin-bottom:18px">Step 5 of 7 · completion is tracked against this date</p>
                <div class="card">${field("Target date for completion", "target", inp("target", "date", "", `min="${A.todayIso()}"`), true, `<span id="tInfo">${info}</span>`)}<div class="lbl">Quick pick</div><div class="chips">${chips}</div></div>`;
        },
        5() {
            return `<h2 style="margin:0 0 4px">Evidence</h2><p class="sub" style="margin-bottom:18px">Step 6 of 7 · optional but recommended</p>
                <div class="card"><div class="drop" id="wDrop" tabindex="0" role="button">Drop photographs or documents here, or click to browse<br><small>Images, inspection records, test reports, measurement records</small></div><input type="file" id="wFile" multiple hidden><ul class="files" id="wFiles"></ul></div>`;
        },
        6() {
            const d = W.d, row = (k, v) => v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "";
            const edit = n => `<button type="button" class="link" data-go="${n}">Edit</button>`;
            const loc = [d.shop, d.line, d.system, d.station].filter(Boolean).join(" › ");
            return `<h2 style="margin:0 0 4px">Review &amp; submit</h2><p class="sub" style="margin-bottom:18px">Step 7 of 7 · check the details before you submit</p><div class="sum">
                <div class="card"><div class="card-h"><h3>Audit details</h3>${edit(0)}</div><dl>${row("Audit type", A.typeName(d.type) + (d.subtype ? " · " + d.subtype : ""))}${row("Audit number", auditNoPreview())}${row("Auditor", d.auditor)}${row("Audit date", A.fmt(d.auditDate))}${row("Process", d.process)}${row("Vehicle model", d.vehicle)}${row("Location", loc)}</dl></div>
                <div class="card"><div class="card-h"><h3>Finding</h3>${edit(1)}</div><dl>${row("Title", d.title)}${row("Description", d.description)}${row("Objective evidence", d.evidenceText)}${row("Clause", d.clause)}${row("Requirement", d.requirement)}${row("Part", d.part + (d.partNo ? " (" + d.partNo + ")" : ""))}${row("Defect location", d.defectLoc)}</dl></div>
                <div class="card"><div class="card-h"><h3>Classification</h3>${edit(2)}</div><dl>${row("Classification", d.ims)}${row("Priority", d.priority)}${row("Category", d.cat)}${row("Severity", d.severity)}${row("Defect type", d.defect)}${row("Defect category", d.defCat)}</dl></div>
                <div class="card"><div class="card-h"><h3>Ownership &amp; target</h3>${edit(3)}</div><dl>${row("Department", d.dept)}${row("Responsible", d.auditee)}${row("Target date", A.fmt(d.target))}${row("Evidence files", String(d.files.length))}</dl></div></div>`;
        }
    };

    /* validation: returns array of missing keys for a step */
    function missing(step) {
        const d = W.d, t = d.type, m = [];
        const need = (...ks) => ks.forEach(k => { if (!d[k]) m.push(k); });
        if (step === 0) { need("type"); if (t) { need("auditor", "auditDate"); if (t === "IMS") need("process"); else { need("subtype", "shop", "line", "system", "station"); if (t === "Product") need("vehicle"); } if (d.auditDate > A.todayIso()) m.push("auditDate"); } }
        if (step === 1) { need("title", "description", "evidenceText"); if (t === "IMS") need("clause", "requirement"); if (t === "Product") need("part"); }
        if (step === 2) { if (t === "IMS") need("ims"); else if (t === "Process") need("priority", "cat"); else need("severity", "defect", "defCat"); }
        if (step === 3) need("dept", "auditee");
        if (step === 4) { need("target"); if (d.target && d.target < A.todayIso()) m.push("target"); }
        return m;
    }

    function stepper() {
        return STEPS.map((s, i) => `<button type="button" class="st ${i === W.step ? "on" : i < W.step ? "done" : ""}" data-s="${i}" ${i > W.maxStep ? "disabled" : ""}><i>${i < W.step ? "✓" : i + 1}</i><span>${s}</span></button>${i < STEPS.length - 1 ? `<div class="ln-s ${i < W.step ? "done" : ""}"></div>` : ""}`).join("");
    }

    function draw(root) {
        A.$("#wStepper", root).innerHTML = stepper();
        const b = A.$("#wBody", root);
        b.innerHTML = body[W.step]();
        if (W.shown !== W.step) { b.classList.remove("wiz-body"); void b.offsetWidth; b.classList.add("wiz-body"); W.shown = W.step; }
        A.$("#wBack", root).style.visibility = W.step ? "visible" : "hidden";
        const next = A.$("#wNext", root);
        next.textContent = W.step === 6 ? "Submit finding" : "Next →";
        next.className = "btn " + (W.step === 6 ? "ok" : "primary");
        if (W.step === 5) bindFiles(root);
        if (W.scrolled !== W.step) { A.$(".main").scrollTop = 0; W.scrolled = W.step; }
    }

    function bindFiles(root) {
        const list = A.$("#wFiles", root), input = A.$("#wFile", root);
        const paint = () => { list.innerHTML = W.d.files.map(x => A.fileLi(x, true)).join(""); };
        paint();
        A.wireDrop(A.$("#wDrop", root), input);
        input.onchange = () => A.pickFiles(input, W.d.files, A.user.name, paint);
        list.onclick = e => { const b = e.target.closest("[data-rm]"); if (!b) return; W.d.files.splice([...list.children].indexOf(b.closest("li")), 1); paint(); };
    }

    function flag(root, keys) {
        A.$$(".field[data-k]", root).forEach(el => el.classList.toggle("bad", keys.includes(el.dataset.k)));
        const first = A.$(".field.bad", root);
        if (first) { first.scrollIntoView({ behavior: "smooth", block: "center" }); const i = A.$("input,select,textarea,button", first); if (i) i.focus({ preventScroll: true }); }
    }

    function submit() {
        const d = W.d, t = d.type;
        const no = A.nextNo(t), n = A.nextNo("F");
        const pre = t === "IMS" ? "AMS-IA" : t === "Process" ? "AMS-PA" : "AMS-PR";
        const cls = t === "IMS" ? { ims: d.ims } : t === "Process" ? { priority: d.priority, cat: d.cat } : { defect: d.defect, defCat: d.defCat, severity: d.severity };
        const f = {
            id: "AMS-2026-" + String(n).padStart(4, "0"), auditNo: pre + "-2026-" + String(no).padStart(4, "0"), type: t, subtype: d.subtype || "",
            auditDate: d.auditDate, auditor: d.auditor, auditee: d.auditee, dept: d.dept,
            loc: t === "IMS" ? null : { shop: d.shop, line: d.line, system: d.system, station: d.station },
            vehicle: d.vehicle || "", process: d.process || "", clause: d.clause || "", requirement: d.requirement || "", part: d.part || "", partNo: d.partNo || "", defectLoc: d.defectLoc || "",
            title: d.title, description: d.description, evidenceText: d.evidenceText, cls, target: d.target, origTarget: d.target, targetHistory: [],
            status: "Open", rejected: false, files: d.files.map(x => Object.assign({}, x)), response: null, draft: null, review: null, closure: null, extReq: null, history: []
        };
        f.history.push({ at: Date.now(), who: A.user.name, role: "Auditor", a: "Finding raised", n: "Assigned to " + f.auditee + " (" + f.dept + ")", kind: "new" });
        A.state.findings.unshift(f);
        A.notify("Auditee", f.auditee, "New finding assigned: " + f.title + " · target " + A.fmt(f.target), f.id);
        A.state.draft = null; A.save(); W = null;
        const ov = document.createElement("div");
        ov.className = "success";
        ov.innerHTML = `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/><path d="M30 52l14 14 27-30"/></svg><h2 style="margin:6px 0 0">Finding submitted</h2><p class="sub">${esc(f.id)} sent to ${esc(f.auditee)}</p>`;
        document.body.appendChild(ov);
        setTimeout(() => { ov.remove(); location.hash = "#/finding/" + f.id; }, A.still ? 300 : 1700);
    }

    A.views.create = function () {
        if (!W) { W = A.state.draft ? JSON.parse(JSON.stringify(A.state.draft)) : fresh(); if (A.state.draft) setTimeout(() => A.toast("Your saved draft was restored", "info"), 400); }
        A.afterRender = root => {
            draw(root);
            const view = root;
            const refresh = () => draw(view);
            A.$("#wStepper", root).onclick = e => { const b = e.target.closest("[data-s]"); if (b && !b.disabled) { W.step = +b.dataset.s; refresh(); } };
            A.$("#wBack", root).onclick = () => { W.step = Math.max(0, W.step - 1); refresh(); };
            A.$("#wNext", root).onclick = () => {
                const m = missing(W.step);
                if (m.length) { flag(root, m); A.toast("Please complete the required fields.", "err"); return; }
                if (W.step === 6) {
                    for (let s = 0; s < 5; s++) { const mm = missing(s); if (mm.length) { W.step = s; refresh(); setTimeout(() => flag(root, mm), 50); A.toast("A required field is missing.", "err"); return; } }
                    return submit();
                }
                W.step++; W.maxStep = Math.max(W.maxStep, W.step); refresh();
            };
            A.$("#wSave", root).onclick = () => { A.state.draft = JSON.parse(JSON.stringify(W)); A.save(); A.toast("Draft saved", "ok"); };
            A.$("#wCancel", root).onclick = () => { W = null; location.hash = "#/dashboard"; };
            const b = A.$("#wBody", root);
            b.addEventListener("input", e => {
                const k = e.target.dataset.b; if (!k) return;
                W.d[k] = e.target.value;
                e.target.closest(".field")?.classList.remove("bad");
                if (k === "target") { const i = A.$("#tInfo", b); if (i) i.textContent = W.d.target ? "Due in " + A.diff(W.d.target, A.todayIso()) + " days · " + A.parse(W.d.target).toLocaleDateString("en-GB", { weekday: "long" }) : ""; }
            });
            b.addEventListener("change", e => {
                const k = e.target.dataset.b; if (!k) return;
                W.d[k] = e.target.value;
                const clear = { shop: ["line", "system", "station"], line: ["system", "station"], system: ["station"], dept: ["auditee"] }[k];
                if (clear) { clear.forEach(c => W.d[c] = ""); refresh(); }
            });
            b.addEventListener("click", e => {
                const o = e.target.closest(".opt"), box = e.target.closest("[data-oc]");
                if (o && box) { const k = box.dataset.oc; W.d[k] = o.dataset.v; if (k === "type") { W.d.subtype = ""; } refresh(); return; }
                const add = e.target.closest("[data-add]");
                if (add) { W.d.target = A.iso(A.addDays(+add.dataset.add)); refresh(); return; }
                const go = e.target.closest("[data-go]");
                if (go) { W.step = +go.dataset.go; refresh(); }
            });
        };
        return `<div class="crumbs rise"><a href="#/dashboard">Dashboard</a> / Create audit</div>
        <div class="page-head rise"><div><h1>Create Audit</h1><p class="sub">Raise a finding and assign it to the responsible person</p></div><div class="actions"><button class="btn" id="wCancel">Cancel</button></div></div>
        <div class="wiz"><div class="stepper rise" id="wStepper"></div><div id="wBody"></div>
        <div class="wiz-foot"><button class="btn" id="wSave">Save draft</button><div class="actions"><button class="btn" id="wBack">← Back</button><button class="btn primary" id="wNext">Next →</button></div></div></div>`;
    };
})();
