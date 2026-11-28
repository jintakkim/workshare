(() => {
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

    // Picking a preference saves in place: only the chosen button changes and a toast confirms it.
    const preferenceForm = document.querySelector(".shop-preference-form");
    if (preferenceForm) {
        const buttons = [...preferenceForm.querySelectorAll("button[name=timePreference]")];
        const markCurrent = (current) => {
            for (const button of buttons) {
                button.classList.toggle("is-current", button === current);
                button.setAttribute("aria-pressed", String(button === current));
            }
        };
        preferenceForm.addEventListener("submit", async (event) => {
            const chosen = event.submitter;
            if (!chosen) return;
            event.preventDefault();
            const previous = buttons.find((button) => button.classList.contains("is-current"));
            if (chosen === previous) return;
            const body = new URLSearchParams(new FormData(preferenceForm, chosen));
            markCurrent(chosen);
            buttons.forEach((button) => (button.disabled = true));
            try {
                const response = await fetch(preferenceForm.action, {
                    method: "POST",
                    body,
                    credentials: "same-origin",
                });
                const page = new DOMParser().parseFromString(await response.text(), "text/html");
                const error = page.querySelector("[data-app-toast].is-error");
                if (response.url.includes("/login")) throw new Error("다시 로그인해 주세요.");
                if (!response.ok || error) throw new Error(error?.textContent || "저장하지 못했어요. 다시 시도해 주세요.");
                showToast(page.querySelector("[data-app-toast]")?.textContent || "선호 시간대를 저장했어요.");
            } catch (failure) {
                if (previous) markCurrent(previous);
                showToast(failure.message, true);
            } finally {
                buttons.forEach((button) => (button.disabled = false));
            }
        });
    }
    document.querySelectorAll("[data-app-toast]").forEach((toast) => toast.addEventListener("animationend", () => toast.remove()));

})();
