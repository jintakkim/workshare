(() => {
    const week = document.querySelector("[data-shop-week]");
    if (!week) return;
    const days = [...week.querySelectorAll(".shop-day")];
    const view = document.querySelector("[data-day-content]");
    const dateHeading = document.querySelector("[data-shop-date]");
    const todayButton = document.querySelector("[data-shop-today]");
    const me = week.dataset.me ? Number(week.dataset.me) : null;
    const todayIndex = Math.max(0, days.findIndex((day) => day.dataset.date === week.dataset.today));
    const cache = new Map();
    let loading = false,
        shown = -1,
        active = -1,
        serverOffset = 0,
        refreshTimer,
        controller,
        retries = 0;

    const createElement = (tag, className, text) => {
        const result = document.createElement(tag);
        if (className) result.className = className;
        if (text !== undefined) result.textContent = text;
        return result;
    };
    const getProfileUrl = (person) => week.dataset.photoBase + encodeURIComponent(person.id);
    const isMe = (person) => me !== null && person.id === me;

    function createAvatar(person, className) {
        const avatar = createElement("span", className);
        avatar.setAttribute("aria-hidden", "true");
        avatar.textContent = person.name.slice(0, 1);
        if (person.photoVersion != null) {
            const image = createElement("img");
            image.src = getProfileUrl(person) + "/photo?v=" + person.photoVersion;
            image.alt = "";
            image.decoding = "async";
            avatar.append(image);
        }
        return avatar;
    }
    function createMemberRow(person) {
        const row = createElement("li", "shop-member");
        if (isMe(person)) row.classList.add("is-me");
        const link = createElement("a", "shop-member-link");
        link.href = getProfileUrl(person);
        const name = createElement("span", "shop-member-name", person.name);
        if (isMe(person)) name.append(createElement("span", "shop-me-tag", "나"));
        link.append(createAvatar(person, "shop-avatar"), name);
        if (person.attendance && person.attendance !== "정상 출근") link.append(createElement("span", "shop-member-note", person.attendance));
        row.append(link);
        return row;
    }
    function createRoster(title, people, { tone = "", note = "", empty = "해당 직원이 없어요." } = {}) {
        const box = createElement("section", "shop-roster " + tone);
        const heading = createElement("div", "shop-roster-heading");
        const label = createElement("h3", "", title);
        label.append(createElement("span", "shop-roster-count", people.length + "명"));
        heading.append(label);
        if (note) heading.append(createElement("span", "shop-roster-note", note));
        const list = createElement("ul", "shop-members");
        if (people.length) people.forEach((person) => list.append(createMemberRow(person)));
        else list.append(createElement("li", "shop-member-empty", empty));
        box.append(heading, list);
        return box;
    }
    // Staffing warnings sit behind a red "!" beside the date and open in a dialog, so the lists stay in front.
    const alertDot = document.querySelector("[data-shop-alerts]");
    const alertDialog = document.querySelector("[data-shop-alert-dialog]");
    const alertTitle = alertDialog.querySelector("h2");
    const alertList = alertDialog.querySelector("[data-shop-alert-list]");
    function showAlerts(warnings) {
        alertDot.hidden = !warnings.length;
        if (!warnings.length) return;
        alertDot.setAttribute("aria-label", "경고 " + warnings.length + "건 보기");
        alertTitle.textContent = "경고 " + warnings.length + "건";
        alertList.replaceChildren(
            ...warnings.map((text) => {
                const match = text.match(/^(오전|오후)?\s*([^:]+?)\s*:\s*(.+)$/);
                const item = match ? { shift: match[1] || "", title: match[2], detail: match[3] } : { shift: "", title: text, detail: "" };
                const row = createElement("li");
                if (item.shift) row.append(createElement("span", "shop-alerts-shift " + (item.shift === "오전" ? "is-morning" : "is-evening"), item.shift));
                const body = createElement("span", "shop-alerts-body");
                body.append(createElement("strong", "", item.title));
                if (item.detail) body.append(createElement("span", "", item.detail));
                row.append(body);
                return row;
            }),
        );
    }
    alertDot.addEventListener("click", () => alertDialog.showModal());
    alertDialog.querySelector("[data-shop-alert-close]").addEventListener("click", () => alertDialog.close());
    alertDialog.addEventListener("click", (event) => {
        if (event.target === alertDialog) alertDialog.close();
    });
    function createState({ label = "", title = "", sub = "", moon = false, countdown = false }) {
        const state = createElement("section", "shop-state");
        if (moon) state.append(createElement("span", "shop-state-moon", "☾"));
        if (label) state.append(createElement("span", "shop-state-label", label));
        if (countdown) state.append(createElement("strong", "shop-countdown", "--:--:--"));
        if (title) state.append(createElement("strong", "shop-state-title", title));
        if (sub) state.append(createElement("p", "shop-state-sub", sub));
        return state;
    }
    function render(day) {
        view.replaceChildren();
        showAlerts(day.phase === "OFF" ? [] : day.warnings);
        if (day.phase === "OFF") {
            view.append(createState({ moon: true, title: "쉬는 날이에요", sub: day.offReason }));
            return;
        }
        if (!day.participants.length && !day.leaves.length && !day.excluded?.length) {
            view.append(createState({ title: "나눔가게 인원이 등록되지 않았습니다." }));
            return;
        }
        if (day.phase === "MISSING") view.append(createState({ title: "저장된 배정 기록이 없어요." }));
        if (day.phase === "WAITING") view.append(createState({ label: "배정 결과 공개까지", countdown: true, sub: week.dataset.resultTime + "에 오전·오후 담당이 공개돼요." }));
        if (day.phase === "PREPARING") view.append(createState({ title: "결과를 확인하는 중", sub: "준비되면 바로 보여드릴게요." }));
        const rosters = createElement("div", "shop-rosters");
        if (day.phase === "READY") {
            rosters.append(
                createRoster("오전", day.morning, { tone: "is-morning" }),
                createRoster("오후", day.evening, { tone: "is-evening" }),
            );
        } else {
            rosters.append(createRoster("참여 예정", day.participants, { note: "오전 " + day.morningSlots + "명 · 오후 " + day.eveningSlots + "명 배정 예정" }));
        }
        if (day.leaves.length) rosters.append(createRoster("휴가", day.leaves, { tone: "is-leave" }));
        if (day.excluded?.length) rosters.append(createRoster("다른 업무로 제외", day.excluded, { tone: "is-leave" }));
        view.append(rosters);

        tick();
    }
    function tick() {
        const counter = view.querySelector(".shop-countdown");
        const day = shown >= 0 ? cache.get(days[shown].dataset.date) : null;
        if (!counter || !day) return;
        let seconds = Math.max(0, Math.ceil((Date.parse(day.refreshAt) - (Date.now() + serverOffset)) / 1000));
        const wholeDays = Math.floor(seconds / 86400);
        seconds %= 86400;
        counter.textContent =
            (wholeDays ? wholeDays + "일 " : "") +
            [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
                .map((value) => String(value).padStart(2, "0"))
                .join(":");
    }
    function schedule(delay) {
        clearTimeout(refreshTimer);
        if (!document.hidden) refreshTimer = setTimeout(loadActive, Math.max(0, delay));
    }
    async function fetchDay(date, signal) {
        const response = await fetch(week.dataset.apiBase + encodeURIComponent(date), {
            signal,
            cache: "no-store",
            credentials: "same-origin",
            headers: { Accept: "application/json" },
        });
        if (!response.ok)
            throw new Error(response.status === 401 ? "다시 로그인해 주세요." : "결과를 불러오지 못했어요.");
        return response.json();
    }
    function prefetchNeighbors(index) {
        for (const neighbor of [index - 1, index + 1]) {
            const day = days[neighbor];
            if (!day || cache.has(day.dataset.date)) continue;
            fetchDay(day.dataset.date).then((result) => cache.set(day.dataset.date, result)).catch(() => {});
        }
    }
    async function loadActive() {
        if (active < 0) return;
        clearTimeout(refreshTimer);
        controller?.abort();
        controller = new AbortController();
        const index = active,
            date = days[index].dataset.date,
            requestStarted = Date.now(),
            request = controller;
        loading = true;
        try {
            const day = await fetchDay(date, controller.signal);
            if (active !== index) return;
            serverOffset = Date.parse(day.serverNow) + (Date.now() - requestStarted) / 2 - Date.now();
            cache.set(date, day);
            if (shown === index) render(day);
            prefetchNeighbors(index);
            if (day.phase === "WAITING")
                schedule(Math.min(30000, Math.max(50, Date.parse(day.refreshAt) - Date.now() - serverOffset)));
            else if (day.phase === "PREPARING") schedule(retries++ < 15 ? 2000 : 15000);
            else retries = 0;
        } catch (error) {
            if (error.name === "AbortError" || active !== index || shown !== index) return;
            view.replaceChildren(createElement("p", "shop-warning", error.message));
            const retry = createElement("button", "button", "다시 확인");
            retry.type = "button";
            retry.addEventListener("click", loadActive);
            view.append(retry);
            schedule(15000);
        } finally {
            if (controller === request) loading = false;
        }
    }
    // While a day is still on its way, a quiet outline of the list holds its place.
    function createSkeleton() {
        const skeleton = createElement("div", "shop-skeleton");
        skeleton.setAttribute("role", "status");
        skeleton.setAttribute("aria-label", "불러오는 중");
        for (const rows of [2, 2]) {
            skeleton.append(createElement("span", "shop-skeleton-bar is-title"));
            for (let row = 0; row < rows; row++) {
                const line = createElement("div", "shop-skeleton-row");
                line.append(createElement("span", "shop-skeleton-bar is-avatar"), createElement("span", "shop-skeleton-bar is-name"));
                skeleton.append(line);
            }
        }
        return skeleton;
    }
    const pending = new Set();
    // Fetches a day the wheel passes over; if it is still on screen when it lands, it replaces the outline.
    function preload(index) {
        const day = days[index];
        if (!day || cache.has(day.dataset.date) || pending.has(day.dataset.date)) return;
        pending.add(day.dataset.date);
        fetchDay(day.dataset.date)
            .then((result) => {
                cache.set(day.dataset.date, result);
                if (shown === index) render(result);
            })
            .catch(() => {})
            .finally(() => pending.delete(day.dataset.date));
    }
    function showDay(index) {
        shown = index;
        const cached = cache.get(days[index].dataset.date);
        if (cached) render(cached);
        else {
            showAlerts([]);
            view.replaceChildren(createSkeleton());
        }
    }
    function select(index, behavior = "smooth") {
        index = Math.max(0, Math.min(days.length - 1, index));
        if (index !== active) {
            const previous = active;
            active = index;
            retries = 0;
            controller?.abort();
            clearTimeout(refreshTimer);
            days.forEach((day, i) => day.setAttribute("aria-pressed", String(i === index)));
            dateHeading.textContent = days[index].dataset.label;
            todayButton.hidden = index === todayIndex;
            todayButton.dataset.side = index > todayIndex ? "before" : "after";
            view.dataset.direction = index > previous ? "next" : "prev";
            // When the wheel already turned this day's page into view, it only settles; otherwise it slides in.
            const turned = shown === index;
            view.classList.remove("is-dragging");
            view.style.transform = "";
            view.style.opacity = "";
            if (!turned) {
                view.classList.remove("is-entering");
                void view.offsetWidth;
                view.classList.add("is-entering");
                showDay(index);
            }
            const cached = cache.get(days[index].dataset.date);
            if (cached && ["READY", "OFF", "MISSING"].includes(cached.phase)) prefetchNeighbors(index);
            else loadActive();
        }
        userDriven = false;
        centerOn(index, behavior);
        updateWheel();
    }
    // The date strip turns like a wheel: the middle day is largest and in front, the rest shrink and tilt away.
    let userDriven = false,
        wheelFrame = 0,
        settleTimer;
    function updateWheel() {
        wheelFrame = 0;
        const center = week.scrollLeft + week.clientWidth / 2;
        for (const day of days) {
            const distance = (day.offsetLeft + day.offsetWidth / 2 - center) / day.offsetWidth;
            const reach = Math.min(Math.abs(distance), 4);
            const pull = -Math.sign(distance) * reach * reach * 4;
            day.style.transform = "translateX(" + pull + "px) rotateY(" + Math.max(-60, Math.min(60, -distance * 24)) + "deg) scale(" + (1 - Math.min(reach, 3) * 0.2) + ")";
            day.style.opacity = String(Math.max(0.1, 1 - reach * 0.32));
        }
        if (userDriven || stripDrag?.moved) followWheel(center);
    }
    // While a person turns the wheel, the page below moves with it at the same pace, like turning a book page:
    // it slides out as the strip moves, swaps to the next day halfway, and slides in from the other side.
    function followWheel(center) {
        const pitch = days[1].offsetLeft - days[0].offsetLeft;
        const position = (center - (days[0].offsetLeft + days[0].offsetWidth / 2)) / pitch;
        const nearest = Math.max(0, Math.min(days.length - 1, Math.round(position)));
        const offset = nearest - position;
        if (nearest !== shown) {
            view.classList.remove("is-entering");
            showDay(nearest);
            dateHeading.textContent = days[nearest].dataset.label;
            preload(nearest);
            preload(nearest - 1);
            preload(nearest + 1);
        }
        view.classList.add("is-dragging");
        view.style.transform = "translateX(" + offset * view.clientWidth * 0.9 + "px)";
        view.style.opacity = String(Math.max(0, 1 - Math.abs(offset) * 1.4));
    }
    function restoreView() {
        view.classList.remove("is-dragging");
        view.style.transform = "";
        view.style.opacity = "";
        if (shown !== active) showDay(active);
        dateHeading.textContent = days[active].dataset.label;
    }
    function centerOn(index, behavior) {
        const day = days[index];
        week.scrollTo({ left: day.offsetLeft - (week.clientWidth - day.offsetWidth) / 2, behavior });
    }
    function getCenteredIndex() {
        const center = week.scrollLeft + week.clientWidth / 2;
        let nearest = 0;
        days.forEach((day, index) => {
            if (Math.abs(day.offsetLeft + day.offsetWidth / 2 - center) < Math.abs(days[nearest].offsetLeft + days[nearest].offsetWidth / 2 - center)) nearest = index;
        });
        return nearest;
    }
    // When a finger or trackpad lets the strip settle, the day in the middle becomes the selected day.
    // Scrolls started by the page itself only ever end on the day already chosen.
    function settleWheel() {
        const index = getCenteredIndex();
        if (userDriven) {
            userDriven = false;
            if (index !== active) select(index, getScrollBehavior());
            else restoreView();
        } else if (index !== active) centerOn(active, "auto");
    }
    week.addEventListener("scroll", () => {
        if (!wheelFrame) wheelFrame = requestAnimationFrame(updateWheel);
        clearTimeout(settleTimer);
        settleTimer = setTimeout(settleWheel, 160);
    }, { passive: true });
    for (const type of ["pointerdown", "touchstart", "wheel"]) week.addEventListener(type, () => (userDriven = true), { passive: true });
    // A mouse can turn the strip by dragging too; touch screens already scroll it natively.
    let stripDrag = null;
    week.addEventListener("pointerdown", (event) => {
        if (event.pointerType !== "mouse" || event.button !== 0) return;
        stripDrag = { id: event.pointerId, x: event.clientX, left: week.scrollLeft, moved: false };
    });
    week.addEventListener("pointermove", (event) => {
        if (!stripDrag || event.pointerId !== stripDrag.id) return;
        const dx = event.clientX - stripDrag.x;
        if (!stripDrag.moved && Math.abs(dx) < 6) return;
        if (!stripDrag.moved) {
            stripDrag.moved = true;
            week.setPointerCapture(event.pointerId);
            week.classList.add("is-dragging");
        }
        week.scrollLeft = stripDrag.left - dx;
    });
    const endStripDrag = (event) => {
        if (!stripDrag || event.pointerId !== stripDrag.id) return;
        const moved = stripDrag.moved;
        stripDrag = null;
        week.classList.remove("is-dragging");
        if (!moved) return;
        userDriven = true;
        centerOn(getCenteredIndex(), getScrollBehavior());
        week.addEventListener("click", (click) => {
            click.preventDefault();
            click.stopPropagation();
        }, { capture: true, once: true });
    };
    week.addEventListener("pointerup", endStripDrag);
    week.addEventListener("pointercancel", endStripDrag);
    window.addEventListener("resize", updateWheel);

    const getScrollBehavior = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
    days.forEach((day, index) => day.addEventListener("click", () => select(index, getScrollBehavior())));
    todayButton.addEventListener("click", () => select(todayIndex, getScrollBehavior()));
    week.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
        event.preventDefault();
        select(active + (event.key === "ArrowLeft" ? -1 : 1), getScrollBehavior());
        days[active].focus();
    });

    // Dragging the day content sideways (finger, mouse or trackpad) moves one day, like turning a page.
    const SWIPE_DISTANCE = 70;
    let drag = null,
        suppressClick = false,
        wheelDistance = 0,
        wheelLocked = false,
        wheelTimer;
    const canMove = (step) => active + step >= 0 && active + step < days.length;
    view.addEventListener("pointerdown", (event) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, horizontal: null };
    });
    view.addEventListener("pointermove", (event) => {
        if (!drag || event.pointerId !== drag.id) return;
        const dx = event.clientX - drag.x,
            dy = event.clientY - drag.y;
        if (drag.horizontal === null && Math.hypot(dx, dy) > 8) {
            drag.horizontal = Math.abs(dx) > Math.abs(dy);
            if (drag.horizontal) {
                view.setPointerCapture(event.pointerId);
                view.classList.add("is-dragging");
            }
        }
        if (!drag.horizontal) return;
        const step = dx < 0 ? 1 : -1;
        drag.dx = canMove(step) ? dx : dx / 4;
        view.style.transform = "translateX(" + drag.dx + "px)";
        view.style.opacity = String(1 - Math.min(Math.abs(drag.dx) / 600, .35));
    });
    const endDrag = (event) => {
        if (!drag || event.pointerId !== drag.id) return;
        const { dx, horizontal } = drag;
        drag = null;
        view.classList.remove("is-dragging");
        if (!horizontal) return;
        suppressClick = Math.abs(dx) > 8;
        const step = dx < 0 ? 1 : -1;
        if (Math.abs(dx) > SWIPE_DISTANCE && canMove(step)) select(active + step, getScrollBehavior());
        else {
            view.style.transform = "";
            view.style.opacity = "";
        }
    };
    view.addEventListener("pointerup", endDrag);
    view.addEventListener("pointercancel", endDrag);
    view.addEventListener("click", (event) => {
        if (!suppressClick) return;
        suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
    }, true);
    view.addEventListener("wheel", (event) => {
        if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
        event.preventDefault();
        clearTimeout(wheelTimer);
        wheelTimer = setTimeout(() => {
            wheelDistance = 0;
            wheelLocked = false;
        }, 220);
        if (wheelLocked) return;
        wheelDistance += event.deltaX;
        if (Math.abs(wheelDistance) > 90) {
            wheelLocked = true;
            const step = wheelDistance > 0 ? 1 : -1;
            wheelDistance = 0;
            if (canMove(step)) select(active + step, getScrollBehavior());
        }
    }, { passive: false });

    // Leaving the page only pauses the refresh timer; a request already on its way still lands.
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) clearTimeout(refreshTimer);
        else if (!loading) loadActive();
    });
    setInterval(tick, 1000);
    requestAnimationFrame(() => select(todayIndex, "auto"));
})();
