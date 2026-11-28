// The illustration fades in only once it has decoded, so a slow connection never shows it half painted.
const art = document.querySelector("[data-signin-art]");
const image = art?.querySelector("img");
if (art && image) {
    const reveal = () => art.classList.add("is-ready");
    if (image.complete && image.naturalWidth > 0) {
        image.decode().then(reveal, reveal);
    } else {
        image.addEventListener("load", () => image.decode().then(reveal, reveal), { once: true });
        image.addEventListener("error", reveal, { once: true });
    }
}

// The form stays put while the browser waits for the next page; only its contents swap to a loading line.
const form = document.querySelector("[data-signin-form]");
const loading = document.querySelector("[data-signin-loading]");
const showSigninError = () => {
    document.querySelectorAll("[data-signin-toast]").forEach((toast) => toast.remove());
    const toast = document.createElement("p");
    toast.className = "signin-toast is-error";
    toast.setAttribute("role", "alert");
    toast.dataset.signinToast = "";
    toast.textContent = "이름 또는 비밀번호를 확인해주세요.";
    document.body.prepend(toast);
    document.body.classList.add("has-error");
};
if (form && loading) {
    form.addEventListener("submit", (event) => {
        const empty = [...form.querySelectorAll("input[required]")].find((input) => !input.value.trim());
        if (empty) {
            event.preventDefault();
            showSigninError();
            empty.focus();
            return;
        }
        loading.hidden = false;
        document.body.classList.add("is-signing-in");
        form.querySelector("button[type=submit]").disabled = true;
    });
    window.addEventListener("pageshow", (event) => {
        if (!event.persisted) return;
        document.body.classList.remove("is-signing-in");
        loading.hidden = true;
        form.querySelector("button[type=submit]").disabled = false;
    });
}

// A refresh after a failed attempt should not raise the same popup again.
if (document.querySelector("[data-signin-toast]")) {
    history.replaceState(null, "", location.pathname);
}
