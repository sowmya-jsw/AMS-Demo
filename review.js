/* Auditor review queue and review screen */
(function () {
    const A = window.AMS, esc = A.esc;

    function queue() {
        const list = A.state.findings.filter(f => f.status === "Under Auditor Review").sort((a, b) => a.response.submittedAt - b.response.submittedAt);
        const cards = list.map(f => {
            const tm = A.timeliness(f);
            return `<div class="qcard rise"><div><div class="badges">${A.typePill(f.type)} ${A.badge(A.clsLabel(f), A.clsTone(f))} ${A.badge("Cycle " + f.response.cycle, "vio")} ${A.badge(tm.label, tm.tone)}</div>
                <h4>${esc(f.title)}</h4><div class="qmeta"><span>${esc(f.id)}</span><span>${esc(f.dept)}</span><span>Submitted by ${esc(f.response.submittedBy)}</span><span>${A.ago(f.response.submittedAt)}</span><span>Target ${A.fmt(f.target)}</span></div></div>
                <a class="btn primary" href="#/review/${f.id}">Review</a></div>`;
        }).join("");
        return `<div class="page-head rise"><div><h1>Auditor Review</h1><p class="sub">${list.length} response${list.length === 1 ? "" : "s"} waiting · oldest first</p></div></div>
            ${cards || `<div class="empty rise"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#27c995" stroke-width="5"/><path d="M30 52l14 14 27-30" fill="none" stroke="#27c995" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg><h2>All caught up</h2><p>No responses are waiting for review.</p><a class="btn" href="#/dashboard">Back to dashboard</a></div>`}`;
    }

    A.views.review = function ([id]) {
        if (!id) return queue();
        const f = A.find(id);
        if (!f) return `<div class="empty"><h2>Finding not found</h2><a class="btn" href="#/review">Back to queue</a></div>`;
        if (f.status !== "Under Auditor Review") {
            return `<div class="empty rise"><h2>${esc(f.id)} is not waiting for review</h2><p>Current status: ${esc(f.status)}</p><a class="btn" href="#/finding/${f.id}">Open finding</a> <a class="btn" href="#/review">Review queue</a></div>`;
        }
        const r = f.response, tm = A.timeliness(f), isIMS = f.type === "IMS";
        const w = (r.whys || []).map(x => `<div class="why">${esc(x)}</div>`).join("");
        const loc = f.loc ? [f.loc.shop, f.loc.line, f.loc.system, f.loc.station].filter(Boolean).join(" › ") : "";
        const prev = (f.responseHistory || []).length ? `<div class="card rise"><h3>Review cycle history</h3><ul class="tl" style="margin-top:12px">${f.history.filter(h => ["submit", "return"].includes(h.kind)).map(h => `<li class="${h.kind}"><b>${esc(h.a)}</b><small>${esc(h.who)} · ${A.fmtTime(h.at)}</small>${h.n ? `<p>${esc(h.n)}</p>` : ""}</li>`).join("")}</ul></div>` : "";
        const qty = r.qty ? `<dl class="kv"><dt>Checked</dt><dd>${r.qty.checked}</dd><dt>Affected</dt><dd>${r.qty.affected}</dd><dt>Corrected</dt><dd>${r.qty.corrected}</dd><dt>Rejected</dt><dd>${r.qty.rejected}</dd></dl>` : "";

        A.afterRender = root => {
            const st = { time: "", c1: false, c2: false, c3: false };
            const $ = s => A.$(s, root);
            const status = () => {
                const effOk = !isIMS || ($("#eDate").value && $("#eRem").value.trim());
                const comments = $("#rvC").value.trim();
                const acceptOk = st.time && st.c1 && st.c2 && st.c3 && effOk;
                $("#bAcc").disabled = !acceptOk;
                $("#bRet").disabled = !comments;
                $("#bRej").disabled = !comments;
                const need = [];
                if (!st.time) need.push("timeliness");
                if (!(st.c1 && st.c2 && st.c3)) need.push("adequacy checklist");
                if (!effOk) need.push("effectiveness check");
                const box = $("#unlock");
                box.className = "unlock" + (acceptOk ? " ready" : "");
                box.textContent = acceptOk ? "Checklist complete. You can accept and close this finding." : "To accept: complete " + need.join(", ") + ". Return and Reject need review comments.";
            };
            A.$$("input[name=time]", root).forEach(i => i.onchange = () => { st.time = i.value; A.$$("input[name=time]", root).forEach(x => x.closest(".ck").classList.toggle("on", x.checked)); status(); });
            A.$$(".ck input[data-c]", root).forEach(i => i.onchange = () => { st[i.dataset.c] = i.checked; i.closest(".ck").classList.toggle("on", i.checked); status(); });
            ["#eDate", "#eRem", "#rvC"].forEach(s => { const e = $(s); if (e) e.oninput = status; });
            /* suggest timeliness from dates, auditor still confirms */
            const sug = A.$(`input[name=time][value="${tm.key}"]`, root);
            if (sug) sug.closest(".ck").insertAdjacentHTML("beforeend", '<small style="color:var(--blu);margin-left:auto">suggested</small>');

            const decide = (kind) => {
                const comments = $("#rvC").value.trim();
                const label = { Accept: "Accept and close", Return: "Return for improvement", Reject: "Reject response" }[kind];
                A.modal({
                    title: label + "?",
                    body: kind === "Accept" ? `<p>${esc(f.id)} will be closed with your sign-off as <b>${esc(A.user.name)}</b>. This cannot be undone.</p>` : `<p>${esc(f.auditee)} will be notified with your comments and the finding returns to them for ${kind === "Return" ? "revision" : "a new response"}.</p>`,
                    actions: [{ label: "Cancel" }, {
                        label: label, cls: kind === "Accept" ? "ok" : kind === "Return" ? "warn" : "danger", onClick: () => {
                            const now = Date.now();
                            f.review = { decision: kind, comments: comments || "Verified and accepted.", at: now, by: A.user.name, timeliness: st.time };
                            if (kind === "Accept") {
                                f.status = "Closed"; f.rejected = false;
                                f.closure = { at: now, by: A.user.name, comments: f.review.comments, effDate: isIMS ? $("#eDate").value : ($("#eDate") && $("#eDate").value) || "", effRemarks: $("#eRem") ? $("#eRem").value.trim() : "" };
                                A.addHist(f, A.user.name, "Auditor", "Closed after verification", f.review.comments, "close");
                                A.notify("Auditee", f.auditee, "Closed: " + f.title, f.id);
                                A.toast(f.id + " closed", "ok");
                            } else if (kind === "Return") {
                                f.status = "Returned";
                                A.addHist(f, A.user.name, "Auditor", "Returned for improvement", comments, "return");
                                A.notify("Auditee", f.auditee, "Returned for improvement: " + f.title, f.id);
                                A.toast("Returned to " + f.auditee, "ok");
                            } else {
                                f.status = "Open"; f.rejected = true;
                                A.addHist(f, A.user.name, "Auditor", "Response rejected", comments, "return");
                                A.notify("Auditee", f.auditee, "Response rejected: " + f.title, f.id);
                                A.toast("Response rejected. Finding stays open.", "ok");
                            }
                            A.save();
                            location.hash = "#/review";
                        }
                    }]
                });
            };
            $("#bAcc").onclick = () => decide("Accept");
            $("#bRet").onclick = () => decide("Return");
            $("#bRej").onclick = () => decide("Reject");
            status();
        };

        return `<div class="crumbs rise"><a href="#/review">Auditor Review</a> / ${esc(f.id)}</div>
        <div class="fd-head rise"><div><h1>${esc(f.id)}</h1><p class="sub" style="font-size:16px;color:var(--tx);margin-top:6px">${esc(f.title)}</p><div class="badges">${A.typePill(f.type)} ${A.badge(A.clsLabel(f), A.clsTone(f))} ${A.badge("Under Auditor Review", "vio")} ${A.badge("Cycle " + r.cycle, "vio")} ${A.badge(tm.label, tm.tone)}</div></div><div class="actions"><a class="btn" href="#/review">← Queue</a><a class="btn" href="#/finding/${f.id}">Full record</a></div></div>
        <div class="rv">
            <div class="stack-col sticky">
                <div class="card rise"><h3>Original finding</h3><p class="cap">Read-only reference</p><p class="prose" style="margin:0">${esc(f.description)}</p>
                    <dl class="kv"><dt>Audit no.</dt><dd>${esc(f.auditNo)}</dd><dt>Department</dt><dd>${esc(f.dept)}</dd><dt>Responsible</dt><dd>${esc(f.auditee)}</dd>${loc ? `<dt>Location</dt><dd>${esc(loc)}</dd>` : ""}${f.clause ? `<dt>Clause</dt><dd>${esc(f.clause)}</dd>` : ""}${f.part ? `<dt>Part</dt><dd>${esc(f.part)}</dd>` : ""}<dt>Raised</dt><dd>${A.fmt(f.auditDate)}</dd><dt>Target</dt><dd>${A.fmt(f.target)}</dd></dl>
                    <div class="lbl" style="margin-top:14px">Objective evidence</div><p class="prose" style="margin:0">${esc(f.evidenceText || "—")}</p></div></div>
            <div class="stack-col">
                <div class="card rise"><div class="card-h"><div><h3>Submitted response</h3><p class="cap">By ${esc(r.submittedBy)} · ${A.fmtTime(r.submittedAt)}</p></div></div>
                    <div class="lbl">Immediate action / correction</div><p class="prose">${esc(r.ica)}</p>
                    <div class="lbl" style="margin-top:14px">Root cause analysis · 5-Why</div><div class="whys">${w}</div><div class="rootbox"><small>Root cause</small>${esc(r.rootCause)}</div>
                    <div class="lbl" style="margin-top:14px">Corrective action plan</div><p class="prose">${esc(r.ca)}</p>
                    <dl class="kv"><dt>Action owner</dt><dd>${esc(r.owner)}</dd><dt>Completed</dt><dd>${A.fmt(r.completion)} ${A.badge(tm.label, tm.tone)}</dd><dt>Remarks</dt><dd>${esc(r.remarks)}</dd></dl>${qty}
                    <div class="lbl" style="margin-top:14px">Evidence (${(r.files || []).length})</div><ul class="files">${(r.files || []).map(x => A.fileLi(x)).join("") || "<li><small>No files</small></li>"}</ul></div>${prev}</div>
            <div class="stack-col sticky"><div class="card rise"><h3>Auditor decision</h3><p class="cap">Complete the sections to unlock Accept</p>
                <div class="lbl">1. Timeliness</div>
                ${["Completed before target date", "Completed on target date", "Completed after target date"].map(t => `<label class="ck"><input type="radio" name="time" value="${t}"><span>${t}</span></label>`).join("")}
                <div class="lbl" style="margin-top:14px">2. Adequacy checklist</div>
                <label class="ck"><input type="checkbox" data-c="c1"><span>Corrective action is adequate and proportionate</span></label>
                <label class="ck"><input type="checkbox" data-c="c2"><span>Supporting evidence is sufficient and verifiable</span></label>
                <label class="ck"><input type="checkbox" data-c="c3"><span>Root cause has been properly identified and addressed</span></label>
                <div class="lbl" style="margin-top:14px">3. Effectiveness check ${isIMS ? '<span class="req">*</span>' : "(optional)"}</div>
                <div class="field"><input type="date" class="inp" id="eDate" max="${A.todayIso()}" aria-label="Verification date"></div><div class="field"><textarea class="txt" id="eRem" style="min-height:64px" placeholder="Remarks on effectiveness"></textarea></div>
                <div class="lbl">4. Review comments</div><div class="field"><textarea class="txt" id="rvC" style="min-height:80px" placeholder="Required for Return and Reject"></textarea></div>
                <div class="unlock" id="unlock"></div>
                <div class="dec"><button class="btn ok" id="bAcc" disabled>Accept</button><button class="btn warn" id="bRet" disabled>Return</button><button class="btn danger" id="bRej" disabled>Reject</button></div></div></div>
        </div>`;
    };
})();
