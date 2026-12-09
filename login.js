/* Studio views, colours, remember me and forgot password */
(function () {
    const stage = document.getElementById("srStage");
    const viewButtons = [...document.querySelectorAll("#srViews button")];
    const colourButtons = [...document.querySelectorAll("#srColours button")];
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const views = ["front", "side", "rear"];
    let view = "front", colour = "green", timer, startX = null, request = 0;
    let top = document.getElementById("srA"), under = document.getElementById("srB");

    /* There is no rear photo in Sage Green */
    const available = () => views.filter(v => !(v === "rear" && colour === "green"));

    function show() {
        if (!available().includes(view)) view = "front";
        const src = `combat-${view}-${colour}.jpg`;
        const ticket = ++request;
        const next = new Image();
        next.onload = () => {
            if (ticket !== request || top.getAttribute("src") === src) return;
            under.src = src;
            under.alt = "JSW Combat, " + view + " view";
            under.classList.add("on");
            top.classList.remove("on");
            top.alt = "";
            [top, under] = [under, top];
        };
        next.src = src;
        viewButtons.forEach(b => {
            b.classList.toggle("on", b.dataset.view === view);
            b.disabled = !available().includes(b.dataset.view);
        });
        colourButtons.forEach(b => {
            const on = b.dataset.colour === colour;
            b.classList.toggle("on", on);
            b.setAttribute("aria-pressed", on);
            b.setAttribute("aria-label", b.dataset.name);
            b.title = b.dataset.name;
            if (on) document.getElementById("srName").textContent = b.dataset.name;
        });
    }

    function step(direction) {
        const list = available();
        view = list[(list.indexOf(view) + direction + list.length) % list.length];
        show();
    }

    function play() {
        clearInterval(timer);
        if (!still) timer = setInterval(() => { if (!document.getElementById("loginPage").classList.contains("hidden")) step(1); }, 4500);
    }

    viewButtons.forEach(b => b.onclick = () => { view = b.dataset.view; show(); play(); });
    colourButtons.forEach(b => b.onclick = () => { colour = b.dataset.colour; show(); play(); });

    stage.addEventListener("pointerdown", e => {
        if (e.target.closest(".sr-bar")) return;
        startX = e.clientX;
        stage.setPointerCapture(e.pointerId);
        clearInterval(timer);
    });
    stage.addEventListener("pointermove", e => {
        if (startX === null || Math.abs(e.clientX - startX) < 80) return;
        step(e.clientX < startX ? 1 : -1);
        startX = e.clientX;
    });
    const release = () => { if (startX !== null) { startX = null; play(); } };
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);
    stage.addEventListener("keydown", e => {
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
    });

    show();
    play();

    /* Role, remember me, forgot password and sign in */
    const email = document.getElementById("username");
    const pass = document.getElementById("password");
    const remember = document.getElementById("rememberMe");
    const msg = document.getElementById("loginMessage");
    const roleBtns = [...document.querySelectorAll("#srRoles button")];
    const users = { Auditor: "rajiv.sharma@example.com", Auditee: "s.patil@example.com" };
    let role = "Auditor";
    const pick = r => {
        role = r;
        roleBtns.forEach(b => b.classList.toggle("on", b.dataset.role === r));
        email.value = users[r];
        msg.textContent = "";
    };
    roleBtns.forEach(b => b.onclick = () => pick(b.dataset.role));
    const restore = () => {
        const saved = localStorage.getItem("rememberedEmail") || "";
        const match = Object.keys(users).find(k => users[k] === saved);
        pick(match || "Auditor");
        remember.checked = !!saved;
        pass.value = "";
    };
    restore();

    document.getElementById("loginForm").addEventListener("submit", e => {
        e.preventDefault();
        if (!email.value.trim() || !pass.value) {
            msg.textContent = "Please enter your email and password.";
            return;
        }
        if (remember.checked) localStorage.setItem("rememberedEmail", email.value.trim());
        else localStorage.removeItem("rememberedEmail");
        const A = window.AMS, need = [];
        if (!A) need.push("core.js");
        else {
            if (!A.seed) need.push("data.js");
            ["dashboard", "findings", "create", "review", "reports"].forEach((v, i) => { if (!A.views[v]) need.push(["dashboard.js", "findings.js", "wizard.js", "review.js", "reports.js"][i]); });
        }
        if (need.length) {
            msg.textContent = "Cannot sign in: these files are missing or outdated on the site: " + need.join(", ") + ". Upload them and refresh with Ctrl+F5.";
            return;
        }
        clearInterval(timer);
        try { A.signIn(role); } catch (err) { msg.textContent = "Sign in failed: " + err.message; }
    });
    document.addEventListener("ams:signout", () => { restore(); play(); });
    document.getElementById("forgotBtn").addEventListener("click", () => {
        msg.textContent = "Password reset is not available in this demo. Please contact your QMS admin.";
    });
})();
