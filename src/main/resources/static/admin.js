const trigger = document.querySelector(".menu-trigger");
const menu = trigger
    ? document.getElementById(trigger.getAttribute("aria-controls"))
    : null;
if (menu && trigger) {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    // The drawer slides back out before the dialog actually closes.
    const closeMenu = () => {
        if (!menu.open || menu.classList.contains("is-closing")) return;
        if (reducedMotion.matches) {
            menu.close();
            return;
        }
        menu.classList.add("is-closing");
        const finish = () => {
            clearTimeout(fallback);
            menu.removeEventListener("animationend", onEnd);
            menu.classList.remove("is-closing");
            menu.close();
        };
        // Only the drawer's own slide-out ends the close; item animations bubble up too.
        const onEnd = (event) => {
            if (event.target === menu) finish();
        };
        const fallback = setTimeout(finish, 400);
        menu.addEventListener("animationend", onEnd);
    };
    trigger.addEventListener("click", () => {
        menu.showModal();
        trigger.setAttribute("aria-expanded", "true");
    });
    menu.querySelector(".menu-close").addEventListener("click", closeMenu);
    menu.addEventListener("cancel", (event) => {
        event.preventDefault();
        closeMenu();
    });
    menu.addEventListener("click", (event) => {
        const box = menu.getBoundingClientRect();
        if (
            event.target === menu &&
            (event.clientX < box.left ||
                event.clientX > box.right ||
                event.clientY < box.top ||
                event.clientY > box.bottom)
        )
            closeMenu();
    });
    menu.addEventListener("close", () =>
        trigger.setAttribute("aria-expanded", "false"),
    );
}

// Menu groups slide their sub-items open below the parent; closed groups stay out of the tab order.
document.querySelectorAll("[data-menu-group]").forEach((group) => {
    const toggle = group.querySelector(".menu-group-toggle");
    const sub = group.querySelector(".menu-sub");
    toggle.addEventListener("click", () => {
        const open = !group.classList.contains("is-open");
        group.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", String(open));
        sub.inert = !open;
    });
});
