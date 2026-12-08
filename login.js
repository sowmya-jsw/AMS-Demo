/* Showroom rotation, remember me and forgot password */
(function () {
    const stage = document.getElementById("srStage");
    const views = [...stage.querySelectorAll(".sr-view")];
    const dots = document.getElementById("srDots");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let current = 0, timer, startX = null;

    views.forEach((view, i) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.setAttribute("aria-label", view.dataset.name);
        dot.onclick = () => { show(i, i > current ? 1 : -1); play(); };
        dots.appendChild(dot);
    });

    function show(index, direction) {
        const next = (index + views.length) % views.length;
        stage.style.setProperty("--dir", direction);
        views.forEach((v, i) => {
            v.classList.toggle("leaving", i === current && i !== next);
            v.classList.toggle("active", i === next);
            dots.children[i].classList.toggle("on", i === next);
        });
        current = next;
        document.getElementById("srName").textContent = views[next].dataset.name;
    }

    function play() {
        clearInterval(timer);
        if (!still) timer = setInterval(() => show(current + 1, 1), 4000);
    }

    stage.addEventListener("pointerdown", e => {
        startX = e.clientX;
        stage.setPointerCapture(e.pointerId);
        clearInterval(timer);
    });
    stage.addEventListener("pointermove", e => {
        if (startX === null) return;
        const moved = e.clientX - startX;
        stage.style.setProperty("--turn", Math.max(-25, Math.min(25, moved / 4)) + "deg");
        if (Math.abs(moved) > 80) {
            show(current + (moved < 0 ? 1 : -1), moved < 0 ? 1 : -1);
            startX = e.clientX;
        }
    });
    const release = () => { startX = null; stage.style.setProperty("--turn", "0deg"); play(); };
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);
    stage.addEventListener("keydown", e => {
        if (e.key === "ArrowRight") show(current + 1, 1);
        if (e.key === "ArrowLeft") show(current - 1, -1);
    });

    show(0, 1);
    play();

    /* Remember me keeps only the email, never the password */
    const email = document.getElementById("username");
    const remember = document.getElementById("rememberMe");
    const restore = () => {
        const saved = localStorage.getItem("rememberedEmail") || "";
        email.value = saved;
        remember.checked = !!saved;
    };
    restore();

    document.getElementById("loginForm").addEventListener("submit", () => {
        if (document.getElementById("appPage").classList.contains("hidden")) return;
        const value = email.value.trim();
        if (remember.checked) localStorage.setItem("rememberedEmail", value);
        else localStorage.removeItem("rememberedEmail");
        document.getElementById("loggedUser").textContent = value.split("@")[0];
        clearInterval(timer);
    });
    document.getElementById("logoutBtn").addEventListener("click", () => { restore(); play(); });
    document.getElementById("forgotBtn").addEventListener("click", () => {
        document.getElementById("loginMessage").textContent =
            "Password reset is not available in this demo. Please contact your QMS admin.";
    });
})();
