/* AMS core: helpers, store, router, shell */
(function () {
    const A = window.AMS = { views: {}, filters: { type: "All", dept: "All", status: "All", period: "all" } };
    const DAY = 864e5;

    A.$ = (s, r = document) => r.querySelector(s);
    A.$$ = (s, r = document) => [...r.querySelectorAll(s)];
    A.esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    A.still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ---------- dates ---------- */
    A.today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
    A.iso = d => { const x = new Date(d); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
    A.parse = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
    A.addDays = (n, from) => { const d = new Date(from || A.today()); d.setDate(d.getDate() + n); return d; };
    A.diff = (a, b) => Math.round((A.parse(a) - A.parse(b)) / DAY);
    A.todayIso = () => A.iso(A.today());
    A.fmt = s => {
        if (!s) return "—";
        const d = typeof s === "string" && s.length <= 10 ? A.parse(s) : new Date(s);
        return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    };
    A.fmtTime = ts => new Date(ts).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
    A.ago = ts => {
        const m = Math.max(1, Math.round((Date.now() - ts) / 60000));
        if (m < 60) return m + " min ago";
        const h = Math.round(m / 60);
        if (h < 24) return h + " h ago";
        const d = Math.round(h / 24);
        return d + (d === 1 ? " day ago" : " days ago");
    };

    /* ---------- users ---------- */
    A.users = {
        Auditor: { role: "Auditor", name: "Rajiv Sharma", initials: "RS", title: "Lead Auditor · Quality", email: "rajiv.sharma@example.com" },
        Auditee: { role: "Auditee", name: "S. Patil", initials: "SP", title: "Responsible Person · Weld Shop", email: "s.patil@example.com", dept: "Weld Shop" }
    };
    A.user = null;

    /* ---------- store ---------- */
    const KEY = "amsV2.data.v1";
    A.state = null;
    A.load = () => {
        try { A.state = JSON.parse(localStorage.getItem(KEY)); } catch (e) { A.state = null; }
        if (!A.state || !A.state.findings) { A.state = A.seed(); A.save(); }
    };
    A.save = () => { try { localStorage.setItem(KEY, JSON.stringify(A.state)); } catch (e) { /* storage unavailable */ } };
    A.resetDemo = () => { try { localStorage.removeItem(KEY); } catch (e) { } A.state = A.seed(); A.save(); };

    /* ---------- finding helpers ---------- */
    A.visible = () => A.user && A.user.role === "Auditee" ? A.state.findings.filter(f => f.auditee === A.user.name) : A.state.findings;
    A.find = id => A.state.findings.find(f => f.id === id);
    A.isPending = f => f.status === "Open" || f.status === "Returned";
    A.dueIn = f => A.diff(f.target, A.todayIso());
    A.isOverdue = f => A.isPending(f) && A.dueIn(f) < 0;
    A.isDueSoon = f => A.isPending(f) && A.dueIn(f) >= 0 && A.dueIn(f) <= 7;
    A.clsLabel = f => f.type === "IMS" ? f.cls.ims : f.type === "Process" ? f.cls.priority : f.cls.severity;
    A.clsTone = f => {
        const v = A.clsLabel(f);
        if (["Major NC", "Priority 1", "Critical"].includes(v)) return "red";
        if (["Minor NC", "Priority 2", "Major"].includes(v)) return "amb";
        return "grn";
    };
    A.statusTone = s => ({ "Open": "blu", "Under Auditor Review": "vio", "Returned": "amb", "Closed": "grn" }[s] || "mut");
    A.ageing = f => {
        if (f.status === "Closed") return A.timeliness(f).label;
        if (f.status === "Under Auditor Review") return "With auditor";
        const d = A.dueIn(f);
        return d < 0 ? Math.abs(d) + "d overdue" : d === 0 ? "Due today" : "Due in " + d + "d";
    };
    A.ageTone = f => {
        if (f.status === "Closed") return A.timeliness(f).tone;
        if (f.status === "Under Auditor Review") return "vio";
        return A.isOverdue(f) ? "red" : A.isDueSoon(f) ? "amb" : "mut";
    };
    A.timeliness = f => {
        const done = f.response && f.response.completion;
        if (!done) return { label: "—", tone: "mut", key: "" };
        const d = A.diff(done, f.target);
        if (d < 0) return { label: Math.abs(d) + "d early", tone: "grn", key: "Completed before target date" };
        if (d === 0) return { label: "On target date", tone: "grn", key: "Completed on target date" };
        return { label: d + "d late", tone: "red", key: "Completed after target date" };
    };
    A.nextNo = type => {
        const s = A.state.seq;
        s[type] = (s[type] || 0) + 1;
        return s[type];
    };
    A.addHist = (f, who, role, a, n, kind) => {
        f.history.push({ at: Date.now(), who, role, a, n: n || "", kind: kind || "info" });
    };
    A.notify = (to, who, text, fid) => {
        A.state.notes.unshift({ id: "n" + Date.now() + Math.random().toString(36).slice(2, 5), to, who, text, fid, at: Date.now(), read: false });
    };
    A.myNotes = () => A.state.notes.filter(n => n.to === A.user.role && (n.to === "Auditor" || n.who === A.user.name));

    /* ---------- UI helpers ---------- */
    A.toast = (msg, kind) => {
        const root = A.$("#toasts");
        const t = document.createElement("div");
        t.className = "toast " + (kind || "info");
        t.innerHTML = `<span class="ti">${kind === "ok" ? "✓" : kind === "err" ? "!" : "i"}</span><span>${A.esc(msg)}</span>`;
        root.appendChild(t);
        requestAnimationFrame(() => t.classList.add("in"));
        setTimeout(() => { t.classList.remove("in"); setTimeout(() => t.remove(), 300); }, 4200);
    };
    A.modal = ({ title, body, actions, wide }) => {
        const root = A.$("#modalRoot");
        const back = document.createElement("div");
        back.className = "modal-back";
        back.innerHTML = `<div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true" aria-label="${A.esc(title)}">
            <h3>${A.esc(title)}</h3><div class="modal-body">${body}</div><div class="modal-actions"></div></div>`;
        root.appendChild(back);
        const close = () => { back.classList.remove("in"); setTimeout(() => back.remove(), 200); document.removeEventListener("keydown", esc); };
        const esc = e => { if (e.key === "Escape") close(); };
        document.addEventListener("keydown", esc);
        back.addEventListener("mousedown", e => { if (e.target === back) close(); });
        const bar = A.$(".modal-actions", back);
        (actions || [{ label: "Close", cls: "ghost" }]).forEach(a => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "btn " + (a.cls || "ghost");
            b.textContent = a.label;
            b.onclick = () => { if (!a.onClick || a.onClick(back, close) !== false) close(); };
            bar.appendChild(b);
        });
        requestAnimationFrame(() => back.classList.add("in"));
        const first = A.$("input,select,textarea", back);
        if (first) setTimeout(() => first.focus(), 60);
        return { close, el: back };
    };

    A.badge = (text, tone) => `<span class="badge ${tone || "mut"}">${A.esc(text)}</span>`;
    A.typePill = t => `<span class="tpill ${t}">${t === "IMS" ? "IMS" : t === "Process" ? "PA" : "PDA"}</span>`;
    A.typeName = t => t === "IMS" ? "IMS Audit" : t === "Process" ? "Process Audit" : "Product Audit";
    A.initials = n => n.replace(/[^A-Za-z ]/g, " ").trim().split(/\s+/).slice(-2).map(s => s[0]).join("").toUpperCase();

    /* animate numbers, bars and rings after a view renders */
    A.animate = root => {
        A.$$("[data-count]", root).forEach(el => {
            const end = parseFloat(el.dataset.count), suffix = el.dataset.suffix || "";
            if (A.still || end === 0) { el.textContent = end + suffix; return; }
            const t0 = performance.now(), dur = 900;
            const tick = t => {
                const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
                el.textContent = Math.round(end * e) + suffix;
                if (p < 1) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        });
        requestAnimationFrame(() => requestAnimationFrame(() => {
            A.$$("[data-w]", root).forEach(el => { el.style.width = el.dataset.w; });
            A.$$(".draw", root).forEach(el => el.classList.add("go"));
        }));
        A.$$(".rise", root).forEach((el, i) => el.style.setProperty("--i", Math.min(i, 14)));
    };

    /* ---------- charts ---------- */
    A.donut = (segs, total, centerLabel) => {
        const R = 70, C = 2 * Math.PI * R;
        let off = 0;
        const arcs = segs.map(s => {
            const len = total ? (s.v / total) * C : 0;
            const el = `<circle class="seg draw" cx="90" cy="90" r="${R}" fill="none" stroke="${s.c}" stroke-width="22" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 90 90)" data-tip="${A.esc(s.l)}: ${s.v}" ${s.href ? `data-href="${s.href}"` : ""} tabindex="0"><title>${A.esc(s.l)}: ${s.v}</title></circle>`;
            off += len;
            return len > 0 ? arcs2(el) : "";
        });
        function arcs2(x) { return x; }
        return `<svg viewBox="0 0 180 180" class="donut" role="img" aria-label="${A.esc(centerLabel)} distribution">
            <circle cx="90" cy="90" r="${R}" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="22"/>
            ${arcs.join("")}
            <text x="90" y="88" text-anchor="middle" class="dn">${total}</text>
            <text x="90" y="108" text-anchor="middle" class="dl">${A.esc(centerLabel)}</text></svg>`;
    };

    /* ---------- CSV ---------- */
    A.csv = list => {
        const head = ["Finding ID", "Audit No", "Audit Type", "Audit Date", "Auditor", "Department", "Auditee / Responsible", "Classification", "Target Date", "Status", "Closure Date", "Finding"];
        const rows = list.map(f => [f.id, f.auditNo, A.typeName(f.type), f.auditDate, f.auditor, f.dept, f.auditee, A.clsLabel(f), f.target, f.status, f.closure ? A.iso(f.closure.at) : "", f.title]);
        const q = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
        const blob = new Blob([[head, ...rows].map(r => r.map(q).join(",")).join("\r\n")], { type: "text/csv" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "AMS-findings-" + A.todayIso() + ".csv";
        document.body.appendChild(a); a.click(); a.remove();
        A.toast("Exported " + list.length + " findings to CSV", "ok");
    };

    /* ---------- router ---------- */
    A.route = () => {
        if (!A.user) return;
        const h = location.hash.slice(1) || "/dashboard";
        const [path, qs] = h.split("?");
        const parts = path.split("/").filter(Boolean);
        const name = parts[0] || "dashboard";
        const q = Object.fromEntries(new URLSearchParams(qs || ""));
        const auditorOnly = ["create", "review"];
        let view = A.views[name];
        if (!view || (auditorOnly.includes(name) && A.user.role !== "Auditor")) {
            if (view) A.toast("That section is available to auditors only.", "err");
            location.hash = "#/dashboard";
            return;
        }
        const el = A.$("#view");
        el.classList.remove("enter");
        el.innerHTML = view(parts.slice(1), q) || "";
        void el.offsetWidth;
        el.classList.add("enter");
        window.scrollTo({ top: 0 });
        A.$(".main").scrollTop = 0;
        if (A.afterRender) { const fn = A.afterRender; A.afterRender = null; fn(el); }
        A.animate(el);
        A.renderShell(name);
        A.$("#side").classList.remove("open");
        document.title = "AMS · JSW Motors";
    };

    /* ---------- shell ---------- */
    A.nav = () => {
        const u = A.user, st = A.state.findings;
        const mine = A.visible();
        const reviewCount = st.filter(f => f.status === "Under Auditor Review").length;
        const pending = mine.filter(A.isPending).length;
        const ic = {
            dash: '<path d="M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z"/>',
            plus: '<path d="M12 5v14M5 12h14"/>',
            list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
            check: '<path d="M20 6 9 17l-5-5"/>',
            chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
            bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'
        };
        const items = u.role === "Auditor" ? [
            ["dashboard", "Dashboard", ic.dash],
            ["create", "Create Audit", ic.plus],
            ["findings", "Findings & NCs", ic.list],
            ["review", "Auditor Review", ic.check, reviewCount],
            ["reports", "Reports & Analytics", ic.chart]
        ] : [
            ["dashboard", "My Dashboard", ic.dash],
            ["findings", "My Actions", ic.bolt, pending],
            ["reports", "Reports & Analytics", ic.chart]
        ];
        return items;
    };
    A.renderShell = active => {
        const u = A.user;
        const nav = A.nav();
        const activeKey = ["finding"].includes(active) ? "findings" : active;
        A.$("#navList").innerHTML = nav.map(([k, label, svg, badge]) =>
            `<a href="#/${k}" class="nav-item ${k === activeKey ? "on" : ""}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${svg}</svg><span>${label}</span>${badge ? `<b class="nb">${badge}</b>` : ""}</a>`).join("");
        A.$("#userName").textContent = u.name;
        A.$("#userRole").textContent = u.title;
        A.$("#userAvatar").textContent = u.initials;
        A.$("#roleChip").textContent = u.role;
        A.$("#roleChip").className = "role-chip " + u.role.toLowerCase();
        const unread = A.myNotes().filter(n => !n.read).length;
        const b = A.$("#bellCount");
        b.textContent = unread;
        b.style.display = unread ? "" : "none";
    };
    A.renderBell = () => {
        const notes = A.myNotes().slice(0, 8);
        A.$("#bellList").innerHTML = notes.length ? notes.map(n => `<a class="bn ${n.read ? "" : "unread"}" href="#/finding/${n.fid}" data-nid="${n.id}"><i></i><div><p>${A.esc(n.text)}</p><small>${A.ago(n.at)} · ${A.esc(n.fid)}</small></div></a>`).join("") : '<div class="empty-sm">No notifications</div>';
    };

    A.signIn = role => {
        A.user = A.users[role];
        try { sessionStorage.setItem("amsUser", role); } catch (e) { }
        A.load();
        const boot = A.$("#boot");
        A.$("#loginPage").classList.add("hidden");
        boot.classList.remove("hidden");
        A.$("#bootName").textContent = "Welcome, " + A.user.name;
        A.$("#bootRole").textContent = A.user.title;
        setTimeout(() => {
            A.$("#app").classList.remove("hidden");
            A.enterApp();
            boot.classList.add("out");
            setTimeout(() => { boot.classList.add("hidden"); boot.classList.remove("out"); }, 500);
        }, A.still ? 100 : 1100);
    };
    A.enterApp = () => {
        if (!location.hash || location.hash === "#/") location.hash = "#/dashboard";
        A.route();
    };
    A.signOut = () => {
        try { sessionStorage.removeItem("amsUser"); } catch (e) { }
        A.user = null;
        A.$("#app").classList.add("hidden");
        A.$("#loginPage").classList.remove("hidden");
        location.hash = "";
        document.dispatchEvent(new Event("ams:signout"));
    };

    A.initShell = () => {
        window.addEventListener("hashchange", A.route);
        A.$("#menuBtn").onclick = () => A.$("#side").classList.toggle("open");
        A.$("#scrim").onclick = () => A.$("#side").classList.remove("open");
        const bell = A.$("#bellBtn"), bellPanel = A.$("#bellPanel"), userBtn = A.$("#userBtn"), userPanel = A.$("#userPanel");
        const closeAll = () => { bellPanel.classList.remove("on"); userPanel.classList.remove("on"); A.$("#searchRes").classList.remove("on"); };
        bell.onclick = e => { e.stopPropagation(); const on = !bellPanel.classList.contains("on"); closeAll(); if (on) { A.renderBell(); bellPanel.classList.add("on"); } };
        userBtn.onclick = e => { e.stopPropagation(); const on = !userPanel.classList.contains("on"); closeAll(); if (on) userPanel.classList.add("on"); };
        document.addEventListener("click", e => { if (!e.target.closest(".dd")) closeAll(); });
        A.$("#markRead").onclick = () => { A.myNotes().forEach(n => n.read = true); A.save(); A.renderBell(); A.renderShell(location.hash.split("/")[1] || "dashboard"); };
        A.$("#bellList").addEventListener("click", e => {
            const a = e.target.closest("a[data-nid]");
            if (!a) return;
            const n = A.state.notes.find(x => x.id === a.dataset.nid);
            if (n) { n.read = true; A.save(); }
            closeAll();
        });
        A.$("#logoutBtn").onclick = A.signOut;
        A.$("#resetBtn").onclick = () => {
            A.modal({
                title: "Reset demo data?",
                body: "<p>This restores the sample findings and removes anything you created in this browser.</p>",
                actions: [{ label: "Cancel", cls: "ghost" }, { label: "Reset", cls: "danger", onClick: () => { A.resetDemo(); A.toast("Demo data restored", "ok"); closeAll(); A.route(); } }]
            });
        };
        /* global search */
        const input = A.$("#globalSearch"), res = A.$("#searchRes");
        const run = () => {
            const v = input.value.trim().toLowerCase();
            if (!v) { res.classList.remove("on"); return; }
            const hits = A.visible().filter(f => (f.id + " " + f.auditNo + " " + f.title + " " + f.dept + " " + f.auditee).toLowerCase().includes(v)).slice(0, 6);
            res.innerHTML = hits.length ? hits.map(f => `<a href="#/finding/${f.id}">${A.typePill(f.type)}<div><b>${A.esc(f.id)}</b><span>${A.esc(f.title)}</span></div></a>`).join("") + `<a class="all" href="#/findings?q=${encodeURIComponent(v)}">See all results →</a>` : '<div class="empty-sm">No matching findings</div>';
            res.classList.add("on");
        };
        input.addEventListener("input", run);
        input.addEventListener("focus", run);
        input.addEventListener("keydown", e => { if (e.key === "Enter" && input.value.trim()) { location.hash = "#/findings?q=" + encodeURIComponent(input.value.trim()); res.classList.remove("on"); } });
        res.addEventListener("click", () => { res.classList.remove("on"); input.value = ""; });
        document.addEventListener("keydown", e => { if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && A.user) { e.preventDefault(); input.focus(); } });
        /* delegated drill-down for svg segments */
        A.$("#view").addEventListener("click", e => {
            const s = e.target.closest("[data-href]");
            if (s) location.hash = s.dataset.href;
        });
    };

    document.addEventListener("DOMContentLoaded", () => {
        A.initShell();
        let saved = null;
        try { saved = sessionStorage.getItem("amsUser"); } catch (e) { }
        if (saved && A.users[saved]) {
            A.user = A.users[saved];
            A.load();
            A.$("#loginPage").classList.add("hidden");
            A.$("#app").classList.remove("hidden");
            A.enterApp();
        }
    });
})();
