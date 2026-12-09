/* Master data (sample values, configurable in the real system) and demo seed */
(function () {
    const A = window.AMS;

    A.master = {
        departments: {
            "Press Shop": ["R. Mehta", "A. Kumar"],
            "Weld Shop": ["S. Patil", "K. Nair"],
            "Paint Shop": ["S. Joshi", "D. Singh"],
            "Assembly": ["V. Rao", "P. Joshi"],
            "Quality Lab": ["A. Iyer", "N. Shah"],
            "Maintenance": ["M. Desai", "T. Kulkarni"],
            "Logistics": ["R. Pawar", "L. Fernandes"]
        },
        hierarchy: {
            "Press Shop": { "Press Line 1": { "Blanking": ["PRS-01", "PRS-02"], "Die Change": ["PRS-05"] }, "Press Line 2": { "Blanking": ["PRS-11"], "Die Change": ["PRS-15"] } },
            "Weld Shop": { "BIW Line 1": { "Weld Gun Systems": ["WLD-01", "WLD-02", "WLD-03"], "Fixtures": ["FIX-01", "FIX-02"] }, "BIW Line 2": { "Weld Gun Systems": ["WLD-11", "WLD-12"], "Fixtures": ["FIX-11"] } },
            "Paint Shop": { "Paint Line 1": { "Pretreatment": ["PT-01"], "Clear Coat": ["CC-01", "CC-02"], "Oven": ["OV-01"] } },
            "Assembly": { "Trim Line": { "Torque Tools": ["TRM-05", "TRM-07"], "Wiring": ["TRM-12"] }, "Chassis Line": { "Underbody": ["CHS-03"], "Water Test": ["WT-01"] } }
        },
        vehicles: ["JSW Combat", "Sample Model B"],
        imsProcesses: ["Production", "Purchasing", "Maintenance", "Calibration & Testing", "Training & Competence", "Logistics & Warehouse", "Environment & Safety", "Document Control"],
        processAuditTypes: ["System Audit", "Customer-Focused Audit", "Regulatory Audit", "Process Parameters Audit", "Manufacturing Readiness Audit"],
        productAuditTypes: ["Project Audit", "Regular Audit"],
        imsClass: [
            { v: "Major NC", tone: "red", hint: "Major non-conformity" },
            { v: "Minor NC", tone: "amb", hint: "Minor non-conformity" },
            { v: "OFI", tone: "grn", hint: "Opportunity for improvement" }
        ],
        priorities: [{ v: "Priority 1", tone: "red", hint: "Red" }, { v: "Priority 2", tone: "amb", hint: "Yellow" }, { v: "Priority 3", tone: "grn", hint: "Green" }],
        cat4m: ["Man", "Method", "Machine", "Material", "Environment", "Product"],
        defectTypes: ["Appearance", "Static Functional", "Dynamic Functional", "End-of-Line", "Extended Drive", "Water Test"],
        defectCats: ["Fitment", "Missing Part", "Paint", "Contact / Rubbing", "Clamping / Clipping", "Routing", "Inoperative", "Intermittent", "Panel Gap", "Flushness", "Alignment", "Noise", "Vibration"],
        severities: [{ v: "Critical", tone: "red" }, { v: "Major", tone: "amb" }, { v: "Minor", tone: "grn" }],
        auditors: ["Rajiv Sharma", "A. Iyer", "V. Verma"]
    };

    A.seed = function () {
        const iso = n => A.iso(A.addDays(n));
        const ts = (n, h, m) => { const x = A.addDays(n); x.setHours(h || 10, m || 0, 0, 0); return x.getTime(); };
        const seq = { IMS: 41, Process: 388, Product: 96, F: 311 };
        const out = [];
        const P = { Rajiv: "Rajiv Sharma" };

        function add(s) {
            const type = s.t;
            const n = ++seq.F;
            const pre = type === "IMS" ? "AMS-IA" : type === "Process" ? "AMS-PA" : "AMS-PR";
            const f = {
                id: "AMS-2026-" + String(n).padStart(4, "0"),
                auditNo: s.audit || (pre + "-2026-" + String(++seq[type]).padStart(4, "0")),
                type, subtype: s.sub || "",
                auditDate: iso(s.ad), auditor: s.au || P.Rajiv, auditee: s.ae, dept: s.dept,
                loc: s.loc ? { shop: s.loc[0], line: s.loc[1], system: s.loc[2], station: s.loc[3] } : null,
                vehicle: s.veh || "", process: s.proc || "", clause: s.clause || "", requirement: s.req || "",
                part: s.part || "", partNo: s.partNo || "", defectLoc: s.dloc || "",
                title: s.title, description: s.desc, evidenceText: s.ev || "",
                cls: s.cls, target: iso(s.tgt), origTarget: iso(s.tgt), targetHistory: [],
                status: s.st, rejected: false,
                files: s.files || [], response: null, draft: null, review: null, closure: null, extReq: null,
                history: []
            };
            f.history.push({ at: ts(s.ad, 9, 30), who: f.auditor, role: "Auditor", a: "Finding raised", n: "Assigned to " + f.auditee + " (" + f.dept + ")", kind: "new" });
            if (s.resp) {
                f.response = Object.assign({ owner: f.auditee, files: [{ name: "evidence-photos.jpg", size: 412000, by: f.auditee, at: ts(s.rOff) }], submittedAt: ts(s.rOff, 14, 20), submittedBy: f.auditee, cycle: 1 }, s.resp);
                f.history.push({ at: f.response.submittedAt, who: f.auditee, role: "Auditee", a: "Response submitted to Auditor", n: "Cycle 1 · RCA, corrective action and evidence attached", kind: "submit" });
            }
            if (s.st === "Returned") {
                f.review = { decision: "Return", comments: s.ret, at: ts(s.rOff + 1, 11, 5), by: f.auditor };
                f.history.push({ at: f.review.at, who: f.auditor, role: "Auditor", a: "Returned for improvement", n: s.ret, kind: "return" });
            }
            if (s.st === "Closed") {
                f.closure = { at: ts(s.cOff, 16, 40), by: f.auditor, comments: s.cc || "Corrective action verified on the shop floor. Closed.", effDate: iso(s.cOff - 1) };
                f.review = { decision: "Accept", comments: f.closure.comments, at: f.closure.at, by: f.auditor };
                f.history.push({ at: f.closure.at, who: f.auditor, role: "Auditor", a: "Closed after verification", n: f.closure.comments, kind: "close" });
            }
            out.push(f);
            return f;
        }

        const why = (a, b, c, d, e) => [a, b, c, d, e].filter(Boolean);

        add({ t: "IMS", dept: "Quality Lab", ae: "N. Shah", proc: "Calibration & Testing", clause: "7.1.5.2", req: "Measurement traceability: equipment shall be calibrated at specified intervals.", title: "Calibration records missing for CMM", desc: "Calibration certificate for the coordinate measuring machine could not be produced for the last cycle.", ev: "CMM ID QL-CMM-02, last certificate dated before the defined interval.", cls: { ims: "Major NC" }, ad: -40, tgt: -12, st: "Open" });
        add({ t: "IMS", dept: "Maintenance", ae: "M. Desai", proc: "Environment & Safety", clause: "8.2", req: "Emergency preparedness and response shall be maintained.", title: "Emergency exit signage obstructed", desc: "Material was stacked in front of the emergency exit signage in the paint shop corridor.", ev: "Photo taken during walk-through, 3 pallets in front of exit.", cls: { ims: "Minor NC" }, ad: -9, tgt: 4, st: "Open" });
        add({ t: "IMS", dept: "Logistics", ae: "R. Pawar", proc: "Logistics & Warehouse", clause: "8.1", req: "Operational control of hazardous waste shall be documented.", title: "Hazardous waste disposal log not maintained", desc: "The disposal log has no entries for the last quarter.", ev: "Log book reviewed, blank pages from September.", cls: { ims: "Minor NC" }, ad: -26, tgt: -3, st: "Returned", rOff: -6,
            resp: { ica: "Missing entries reconstructed from gate pass records for the quarter.", whys: why("Log was not filled", "Nobody was assigned to fill it", "Duty was not listed in the shift roster"), rootCause: "Responsibility for the disposal log was not defined in the shift roster.", ca: "Add the log entry to the shift supervisor checklist.", completion: iso(-7), remarks: "Entries reconstructed." },
            ret: "Root cause stops at the roster. Please explain why the earlier owner was not replaced after the transfer, and attach the updated checklist." });
        add({ t: "IMS", dept: "Press Shop", ae: "R. Mehta", proc: "Production", clause: "8.5.1", req: "Storage and identification shall prevent mix-up.", title: "Standardise die storage labelling", desc: "Die rack labels differ between Line 1 and Line 2. Improvement is possible by using one format.", ev: "Rack photos on both lines.", cls: { ims: "OFI" }, ad: -18, tgt: 25, st: "Under Auditor Review", rOff: -2,
            resp: { ica: "Labels on Line 2 racks re-printed in the Line 1 format.", whys: why("Two label formats in use", "Line 2 labels were made locally", "No common template existed"), rootCause: "No approved label template for die racks.", ca: "Approved a single die rack label template and issued it to both lines.", completion: iso(-3), remarks: "Both lines now use the same label." } });
        add({ t: "IMS", dept: "Assembly", ae: "V. Rao", proc: "Training & Competence", clause: "7.2", req: "Competence records shall be retained.", title: "Training records not available for new operators", desc: "Competence records for two new operators on the trim line were not available at audit.", ev: "Skill matrix gap for 2 operators.", cls: { ims: "Major NC" }, ad: -60, tgt: -20, st: "Closed", rOff: -24, cOff: -8,
            resp: { ica: "Training records for both operators prepared and signed.", whys: why("Records not filed", "Joining formalities completed late", "HR intimation to the line was delayed", "No trigger in the induction checklist"), rootCause: "Induction checklist had no step to create the competence record.", ca: "Added the competence record to the induction checklist.", completion: iso(-22), remarks: "Checklist revised and communicated." }, cc: "Revised induction checklist seen in use. Records complete for the last 3 joiners." });

        add({ t: "Process", sub: "System Audit", dept: "Weld Shop", ae: "S. Patil", loc: ["Weld Shop", "BIW Line 1", "Weld Gun Systems", "WLD-03"], title: "Weld parameter log not signed off at handover", desc: "Shift handover logs for WLD-02 and WLD-03 were not signed by the outgoing supervisor for 3 consecutive shifts.", ev: "Logs for 26 to 30 of last month reviewed. No supervisor signature.", cls: { priority: "Priority 2", cat: "Method" }, ad: -12, tgt: 2, st: "Returned", rOff: -5,
            resp: { ica: "All unsigned logs were reviewed and countersigned by the shift supervisor. Affected batches placed on hold and released after verification.", whys: why("Operators did not sign the log", "They were unaware of the updated requirement", "The training memo was not cascaded", "No acknowledgement mechanism exists"), rootCause: "No acknowledgement process for revised procedures.", ca: "Handover checklist updated with a log sign-off field.", completion: iso(-6), remarks: "Checklist v02 issued." },
            ret: "RCA is insufficient. The 5-Why does not reach a systemic root cause. Please add evidence of the training cascade and resubmit." });
        add({ t: "Process", sub: "Process Parameters Audit", dept: "Weld Shop", ae: "S. Patil", loc: ["Weld Shop", "BIW Line 1", "Weld Gun Systems", "WLD-01"], title: "Weld gun tip dress frequency not followed", desc: "Tip dressing interval on WLD-01 exceeds the defined frequency. Last dressing record is older than the limit.", ev: "Tip dress record reviewed at the station.", cls: { priority: "Priority 1", cat: "Machine" }, ad: -4, tgt: 5, st: "Open" });
        add({ t: "Process", sub: "System Audit", dept: "Weld Shop", ae: "S. Patil", loc: ["Weld Shop", "BIW Line 1", "Fixtures", "FIX-02"], title: "Fixture clamp wear not recorded in PM checklist", desc: "Clamp wear check is not part of the weekly PM checklist for fixture FIX-02.", ev: "PM checklist reviewed for the last 6 weeks.", cls: { priority: "Priority 3", cat: "Method" }, ad: -3, tgt: 20, st: "Open" });
        add({ t: "Process", sub: "Process Parameters Audit", dept: "Paint Shop", ae: "D. Singh", loc: ["Paint Shop", "Paint Line 1", "Oven", "OV-01"], title: "Oven temperature profile deviation not recorded", desc: "A temperature deviation on the cure oven was observed on the chart but no deviation note was raised.", ev: "Chart of the previous shift reviewed.", cls: { priority: "Priority 1", cat: "Machine" }, ad: -21, tgt: -6, st: "Open" });
        add({ t: "Process", sub: "Regulatory Audit", dept: "Assembly", ae: "V. Rao", loc: ["Assembly", "Trim Line", "Torque Tools", "TRM-07"], title: "Torque wrench calibration certificate expired", desc: "The calibration certificate of the torque wrench in use at TRM-07 had expired.", ev: "Tool tag shows expiry 9 days ago.", cls: { priority: "Priority 1", cat: "Machine" }, ad: -17, tgt: -9, st: "Open" });
        add({ t: "Process", sub: "Manufacturing Readiness Audit", dept: "Assembly", ae: "P. Joshi", loc: ["Assembly", "Trim Line", "Wiring", "TRM-12"], title: "Work instruction revision not available at station", desc: "The latest work instruction revision was not displayed at TRM-12. The previous revision was in use.", ev: "Rev B displayed, Rev C issued.", cls: { priority: "Priority 2", cat: "Method" }, ad: -14, tgt: 8, st: "Under Auditor Review", rOff: -1,
            resp: { ica: "Rev C displayed at the station and Rev B removed.", whys: why("Old revision displayed", "Station copy was not replaced", "Document control did not confirm the replacement", "No replacement confirmation step"), rootCause: "Document issue process has no step to confirm replacement at the station.", ca: "Added a station confirmation signature to the document issue note.", completion: iso(-2), remarks: "New issue note format in use." } });
        add({ t: "Process", sub: "System Audit", dept: "Press Shop", ae: "A. Kumar", loc: ["Press Shop", "Press Line 1", "Blanking", "PRS-02"], title: "Coil batch tag missing on staging rack", desc: "Two coils on the staging rack had no batch traceability tag.", ev: "Photo of staging rack.", cls: { priority: "Priority 3", cat: "Material" }, ad: -50, tgt: -30, st: "Closed", rOff: -36, cOff: -26,
            resp: { ica: "Tags attached after checking the delivery challan.", whys: why("Tag missing", "Tag removed during uncoiling", "No rule to re-attach"), rootCause: "No rule to re-attach the tag after uncoiling.", ca: "Rule added to the coil handling instruction.", completion: iso(-33), remarks: "Instruction revised." } });
        add({ t: "Process", sub: "System Audit", dept: "Paint Shop", ae: "S. Joshi", loc: ["Paint Shop", "Paint Line 1", "Pretreatment", "PT-01"], title: "Booth humidity checks missed on night shift", desc: "Humidity records are missing for 4 night shifts.", ev: "Humidity sheet reviewed.", cls: { priority: "Priority 2", cat: "Environment" }, ad: -75, tgt: -45, st: "Closed", rOff: -40, cOff: -35,
            resp: { ica: "Missing readings explained and the booth checked for deviation.", whys: why("Checks missed", "Night staff were new", "Check was not in the night checklist"), rootCause: "Night shift checklist was not aligned with the day shift.", ca: "Night checklist aligned and training given.", completion: iso(-41), remarks: "Done." } });

        add({ t: "Product", sub: "Regular Audit", dept: "Paint Shop", ae: "S. Joshi", loc: ["Paint Shop", "Paint Line 1", "Clear Coat", "CC-02"], veh: "JSW Combat", part: "Body panel", partNo: "BP-2244", dloc: "RH fender", title: "Surface finish deviation on body panel batch", desc: "Surface roughness exceeds the specification on 7 of 12 sampled panels.", ev: "Measured Ra 1.8 µm against the specified limit of 1.2 µm.", cls: { defect: "Appearance", defCat: "Paint", severity: "Major" }, ad: -7, tgt: 7, st: "Under Auditor Review", rOff: -1,
            resp: { ica: "All 12 panels of the batch quarantined. Clear coat application halted on the zone until the cause was found.", whys: why("Roughness above limit", "Clear coat film was uneven", "Spray gun pressure drifted", "Pressure was not checked at start of shift", "No pressure check in the start-up list"), rootCause: "Start-up checklist has no spray pressure verification.", ca: "Pressure check added to the start-up checklist and the gauge calibrated.", completion: iso(-1), remarks: "Re-inspection of the batch is within limit.", qty: { checked: 12, affected: 7, corrected: 7, rejected: 0, observation: 0 } } });
        add({ t: "Product", sub: "Regular Audit", dept: "Assembly", ae: "P. Joshi", loc: ["Assembly", "Trim Line", "Wiring", "TRM-12"], veh: "JSW Combat", part: "Rear door", partNo: "RD-1180", dloc: "LH rear door", title: "Door panel gap exceeds specification", desc: "The gap between the LH rear door and the body side is above the limit at the top corner.", ev: "Gauge reading 6.2 mm against 4.5 ± 1 mm.", cls: { defect: "Appearance", defCat: "Panel Gap", severity: "Minor" }, ad: -5, tgt: 6, st: "Open" });
        add({ t: "Product", sub: "Project Audit", dept: "Weld Shop", ae: "S. Patil", loc: ["Weld Shop", "BIW Line 2", "Fixtures", "FIX-11"], veh: "JSW Combat", part: "Wiper harness clamp", partNo: "WH-0412", dloc: "Rear hatch", title: "Rear wiper harness clamp missing", desc: "One clamp on the rear wiper harness was not fitted, so the harness can rub against the hatch frame.", ev: "Found at inspection of 3 vehicles.", cls: { defect: "Static Functional", defCat: "Missing Part", severity: "Major" }, ad: -9, tgt: -2, st: "Open" });
        add({ t: "Product", sub: "Regular Audit", dept: "Assembly", ae: "V. Rao", loc: ["Assembly", "Chassis Line", "Underbody", "CHS-03"], veh: "JSW Combat", part: "Instrument panel", partNo: "IP-2210", dloc: "Cockpit", title: "Rattle noise from instrument panel", desc: "A rattle was heard from the instrument panel during the road test on a rough patch.", ev: "Road test log, vehicle 3 of 5.", cls: { defect: "Dynamic Functional", defCat: "Noise", severity: "Minor" }, ad: -45, tgt: -28, st: "Closed", rOff: -33, cOff: -20,
            resp: { ica: "Loose clip re-seated on the affected vehicle.", whys: why("Noise on rough road", "Panel clip not engaged", "Clip engagement not verified"), rootCause: "No audible click check for the clip.", ca: "Click check added to the station standard.", completion: iso(-31), remarks: "Road test repeated, no noise.", qty: { checked: 5, affected: 1, corrected: 1, rejected: 0, observation: 0 } } });
        add({ t: "Product", sub: "Regular Audit", dept: "Assembly", ae: "V. Rao", loc: ["Assembly", "Chassis Line", "Water Test", "WT-01"], veh: "JSW Combat", part: "Tailgate seal", partNo: "TG-0098", dloc: "Tailgate", title: "Water ingress at tailgate seal", desc: "Water was found inside the tailgate trim after the water test.", ev: "Water test report WT-01.", cls: { defect: "Water Test", defCat: "Fitment", severity: "Critical" }, ad: -3, tgt: 1, st: "Open" });

        /* Notifications */
        const notes = [];
        out.forEach(f => {
            if (f.status === "Open" || f.status === "Returned") notes.push({ to: "Auditee", who: f.auditee, text: (f.status === "Returned" ? "Returned for improvement: " : "New finding assigned: ") + f.title, fid: f.id, at: f.history[f.history.length - 1].at, read: f.status === "Open" && A.diff(f.auditDate, A.todayIso()) < -8 });
            if (f.status === "Under Auditor Review") notes.push({ to: "Auditor", who: "", text: f.auditee + " submitted a response: " + f.title, fid: f.id, at: f.response.submittedAt, read: false });
        });
        notes.sort((a, b) => b.at - a.at).forEach((n, i) => n.id = "seed" + i);
        return { findings: out, notes, seq: { IMS: seq.IMS, Process: seq.Process, Product: seq.Product, F: seq.F } };
    };
})();
