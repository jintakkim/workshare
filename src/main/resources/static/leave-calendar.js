(() => {
    const root = document.querySelector("[data-cal]");
    if (!root) return;
    const monthView = root.querySelector("[data-cal-month-view]");
    const dayView = root.querySelector("[data-cal-day-view]");
    const week = root.querySelector("[data-cal-week]");
    const title = root.querySelector("[data-cal-day-title]");
    const note = root.querySelector("[data-cal-day-note]");
    const backLabel = root.querySelector("[data-cal-back-label]");
    const form = root.querySelector("[data-cal-form]");
    const wheel = root.querySelector("[data-cal-wheel]");
    const wheelItems = wheel ? [...wheel.querySelectorAll(".cal-wheel-item")] : [];
    const saveButton = root.querySelector("[data-cal-save]");
    const cells = new Map([...root.querySelectorAll(".cal-day")].map((cell) => [cell.dataset.date, cell]));
    const dates = [...cells.keys()];
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    let selected = null;

    const showToast = (message, isError = false) => {
        document.querySelectorAll("[data-app-toast]").forEach((toast) => toast.remove());
        const toast = document.createElement("p");
        toast.className = "app-toast" + (isError ? " is-error" : "");
        toast.setAttribute("role", isError ? "alert" : "status");
        toast.dataset.appToast = "";
        toast.textContent = message;
        document.body.append(toast);
        toast.addEventListener("animationend", () => toast.remove());
    };
    document.querySelectorAll("[data-app-toast]").forEach((toast) => toast.addEventListener("animationend", () => toast.remove()));

    const parse = (value) => {
        const [year, month, day] = value.split("-").map(Number);
        return new Date(year, month - 1, day);
    };
    const format = (date) =>
        date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
    const addDays = (value, days) => {
        const date = parse(value);
        date.setDate(date.getDate() + days);
        return format(date);
    };

    // The week row mirrors the month cells, so a saved change shows in both places.
    function buildWeek(value) {
        const start = addDays(value, -parse(value).getDay());
        week.replaceChildren();
        for (let offset = 0; offset < 7; offset++) {
            const date = addDays(start, offset);
            const source = cells.get(date);
            const button = document.createElement("button");
            button.type = "button";
            button.className = "cal-day";
            button.dataset.date = date;
            if (!source) {
                button.disabled = true;
                button.classList.add("is-outside");
                button.append(Object.assign(document.createElement("span"), { className: "cal-num", textContent: parse(date).getDate() }));
            } else {
                button.className = source.className;
                button.innerHTML = source.innerHTML;
                button.setAttribute("aria-label", source.getAttribute("aria-label"));
                button.addEventListener("click", () => openDay(date));
            }
            button.classList.toggle("is-selected", date === value);
            week.append(button);
        }
    }

    function describe(cell) {
        if (cell.dataset.off === "true") {
            if (cell.dataset.holiday !== undefined) return cell.dataset.holiday ? cell.dataset.holiday + "이라 쉬는 날이에요." : "복지관 휴일이에요.";
            return "토·일요일은 쉬는 날이에요.";
        }
        if (cell.dataset.editable !== "true") return "지금은 이 날짜를 바꿀 수 없어요.";
        return "";
    }

    function fillSheet(value) {
        const cell = cells.get(value);
        title.textContent = cell.dataset.label;
        const message = describe(cell);
        note.textContent = message;
        note.hidden = !message;
        if (!form) return;
        form.hidden = cell.dataset.off === "true";
        form.action = form.action.replace(/\/leave\/[^/?#]+/, "/leave/" + value);
        const editable = cell.dataset.editable === "true";
        wheel.classList.toggle("is-locked", !editable);
        wheel.tabIndex = editable ? 0 : -1;
        saveButton.hidden = !editable;
        spinTo(wheelItems.findIndex((item) => item.dataset.value === cell.dataset.attendance), "auto");
    }

    // Status wheel: turning it like an alarm picker only chooses; the save button below commits the change.
    const ITEM_HEIGHT = 48;
    let wheelFrame = 0,
        wheelTimer;
    const withDirection = (word) => {
        const last = word.charCodeAt(word.length - 1);
        if (last < 0xac00 || last > 0xd7a3) return word + "로";
        const ending = (last - 0xac00) % 28;
        return word + (ending === 0 || ending === 8 ? "로" : "으로");
    };
    function getWheelIndex() {
        return Math.max(0, Math.min(wheelItems.length - 1, Math.round(wheel.scrollTop / ITEM_HEIGHT)));
    }
    function paintWheel() {
        wheelFrame = 0;
        const center = wheel.scrollTop / ITEM_HEIGHT;
        wheelItems.forEach((item, index) => {
            const distance = index - center;
            const reach = Math.min(Math.abs(distance), 3);
            item.style.transform = "rotateX(" + Math.max(-70, Math.min(70, -distance * 22)) + "deg) scale(" + (1 - reach * 0.1) + ")";
            item.style.opacity = String(Math.max(0.15, 1 - reach * 0.32));
        });
    }
    function updateSave() {
        const cell = cells.get(selected);
        const chosen = wheelItems[getWheelIndex()];
        wheelItems.forEach((item) => item.setAttribute("aria-selected", String(item === chosen)));
        const changed = chosen.dataset.value !== cell.dataset.attendance;
        saveButton.value = chosen.dataset.value;
        saveButton.disabled = !changed;
        saveButton.textContent = changed ? withDirection(chosen.textContent) + " 바꾸기" : "저장됨";
    }
    function spinTo(index, behavior = "smooth") {
        if (!wheel || index < 0) return;
        wheel.scrollTo({ top: index * ITEM_HEIGHT, behavior: reducedMotion.matches ? "auto" : behavior });
        paintWheel();
        if (behavior === "auto") updateSave();
    }
    if (wheel) {
        wheel.addEventListener("scroll", () => {
            if (!wheelFrame) wheelFrame = requestAnimationFrame(paintWheel);
            clearTimeout(wheelTimer);
            wheelTimer = setTimeout(updateSave, 120);
        }, { passive: true });
        wheelItems.forEach((item, index) => item.addEventListener("click", () => spinTo(index)));
        wheel.addEventListener("keydown", (event) => {
            if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
            event.preventDefault();
            spinTo(getWheelIndex() + (event.key === "ArrowUp" ? -1 : 1));
        });
    }

    function openDay(value, { animate = true } = {}) {
        if (!cells.has(value)) return;
        const opening = dayView.hidden;
        selected = value;
        // The day view is shown before the sheet is filled, so the status wheel can scroll to the saved value.
        if (opening) {
            monthView.hidden = true;
            dayView.hidden = false;
            root.classList.add("is-day");
            if (animate && !reducedMotion.matches) {
                dayView.classList.remove("is-entering");
                void dayView.offsetWidth;
                dayView.classList.add("is-entering");
            }
            window.scrollTo({ top: 0 });
        }
        buildWeek(value);
        fillSheet(value);
        backLabel.textContent = parse(value).getMonth() + 1 + "월";
        history.replaceState(null, "", location.pathname + "?date=" + value);
    }

    function closeDay() {
        dayView.hidden = true;
        monthView.hidden = false;
        root.classList.remove("is-day");
        history.replaceState(null, "", location.pathname);
        const month = root.querySelector('.cal-month[data-month="' + selected.slice(0, 7) + '"]');
        month?.scrollIntoView({ block: "start" });
        cells.get(selected)?.focus({ preventScroll: true });
    }

    cells.forEach((cell, date) => cell.addEventListener("click", () => openDay(date)));
    root.querySelector("[data-cal-back]").addEventListener("click", closeDay);

    // Swiping the week row sideways moves a whole week, like the iPhone calendar.
    let swipe = null;
    week.addEventListener("pointerdown", (event) => (swipe = { id: event.pointerId, x: event.clientX }));
    week.addEventListener("pointerup", (event) => {
        if (!swipe || event.pointerId !== swipe.id) return;
        const dx = event.clientX - swipe.x;
        swipe = null;
        if (Math.abs(dx) < 50) return;
        const target = addDays(selected, dx < 0 ? 7 : -7);
        const fallback = dx < 0 ? dates.find((date) => date >= target) : [...dates].reverse().find((date) => date <= target);
        const next = cells.has(target) ? target : fallback;
        if (!next || next === selected) return;
        week.dataset.direction = dx < 0 ? "next" : "prev";
        week.classList.remove("is-turning");
        void week.offsetWidth;
        week.classList.add("is-turning");
        openDay(next);
    });

    // Choosing a status saves in place and updates the month and week cells without leaving the day.
    form?.addEventListener("submit", async (event) => {
        const chosen = event.submitter;
        if (!chosen) return;
        event.preventDefault();
        const cell = cells.get(selected);
        if (chosen.value === cell.dataset.attendance) return;
        const body = new URLSearchParams(new FormData(form, chosen));
        saveButton.disabled = true;
        saveButton.textContent = "저장하는 중…";
        try {
            const response = await fetch(form.action, { method: "POST", body, credentials: "same-origin" });
            if (response.url.includes("/login")) throw new Error("다시 로그인해 주세요.");
            const page = new DOMParser().parseFromString(await response.text(), "text/html");
            const error = page.querySelector("[data-app-toast].is-error[role=alert]");
            if (!response.ok || error) throw new Error(error?.textContent || "저장하지 못했어요. 다시 시도해 주세요.");
            const saved = page.querySelector('.cal-month-view .cal-day[data-date="' + selected + '"]');
            if (saved) {
                cell.dataset.attendance = saved.dataset.attendance;
                cell.dataset.attendanceLabel = saved.dataset.attendanceLabel;
                cell.setAttribute("aria-label", saved.getAttribute("aria-label"));
                cell.innerHTML = saved.innerHTML;
            }
            const warning = page.querySelector("[data-app-toast].is-error[role=status]");
            const success = page.querySelector("[data-app-toast]:not(.is-error)");
            if (warning) showToast(warning.textContent, true);
            else showToast(success?.textContent || "근무 상태를 저장했어요.");
        } catch (failure) {
            showToast(failure.message, true);
        } finally {
            openDay(selected, { animate: false });
        }
    });

    // The page always opens on today: the month's title if today is early in the month, otherwise today's row
    // with one row above it. The browser's own scroll restoration would otherwise land somewhere else.
    function goToday() {
        const cell = cells.get(root.dataset.today);
        if (!cell || monthView.hidden) return;
        const stickyHeight = root.querySelector(".cal-sticky").offsetHeight;
        const monthTop = cell.closest(".cal-month").getBoundingClientRect().top + window.scrollY - stickyHeight;
        const rowTop = cell.getBoundingClientRect().top + window.scrollY - stickyHeight - cell.offsetHeight - 12;
        window.scrollTo({ top: Math.max(0, monthTop, rowTop) });
    }
    const opened = root.dataset.open;
    if (opened && cells.has(opened)) openDay(opened, { animate: false });
    else {
        history.scrollRestoration = "manual";
        goToday();
        requestAnimationFrame(goToday);
        window.addEventListener("load", goToday, { once: true });
        window.addEventListener("pageshow", (event) => event.persisted && goToday());
    }
})();
