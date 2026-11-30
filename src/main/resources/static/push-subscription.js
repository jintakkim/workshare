(() => {
    const section = document.querySelector("[data-push-settings]");
    if (!section) {
        return;
    }
    const row = section.querySelector("[data-push-row]");
    const status = section.querySelector("[data-push-status]");
    const toggle = section.querySelector("[data-push-toggle]");
    const unavailable = section.querySelector("[data-push-unavailable]");
    const csrfToken = section.querySelector("[data-csrf-token]").value;
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

    function showUnavailable(message) {
        row.hidden = true;
        unavailable.textContent = message;
        unavailable.hidden = false;
    }

    // iPhone browsers can only receive notifications from the home screen app, so the switch would never work there.
    if (ios && !standalone) {
        showUnavailable("아이폰에서는 홈 화면에 추가한 장복인간 앱에서만 알림을 받을 수 있어요. 메뉴의 \"홈 화면에 추가\"로 추가한 뒤, 홈 화면 아이콘으로 열어 켜주세요.");
        return;
    }
    if (!supported) {
        showUnavailable("이 브라우저는 알림을 지원하지 않아요.");
        return;
    }

    function decodeKey(value) {
        const base64 = (value + "=".repeat((4 - value.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/");
        return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    }

    function send(method, body) {
        return fetch("/push-subscriptions", {
            method,
            headers: {"Content-Type": "application/json", "X-CSRF-TOKEN": csrfToken},
            body: JSON.stringify(body)
        }).then((response) => {
            if (!response.ok) {
                throw new Error("save failed");
            }
        });
    }

    function render(subscribed, message) {
        toggle.setAttribute("aria-checked", String(subscribed));
        toggle.classList.toggle("is-current", subscribed);
        toggle.textContent = subscribed ? "켜짐" : "꺼짐";
        toggle.disabled = false;
        status.textContent = message ?? (subscribed ? "이 기기로 알림이 와요." : "지금은 이 기기로 알림이 오지 않아요.");
    }

    async function getSubscription() {
        const registration = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        return {registration, subscription: await registration.pushManager.getSubscription()};
    }

    async function subscribe() {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
            render(false, "알림이 막혀 있어요. 휴대폰이나 브라우저 설정에서 장복인간 알림을 허용한 뒤 다시 켜주세요.");
            return;
        }
        const {registration} = await getSubscription();
        const subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: decodeKey(section.dataset.publicKey)
        });
        await send("POST", subscription.toJSON());
        render(true);
    }

    async function unsubscribe() {
        const {subscription} = await getSubscription();
        if (subscription) {
            await send("DELETE", {endpoint: subscription.endpoint});
            await subscription.unsubscribe();
        }
        render(false);
    }

    toggle.addEventListener("click", () => {
        const subscribed = toggle.getAttribute("aria-checked") === "true";
        toggle.disabled = true;
        status.textContent = subscribed ? "알림을 끄고 있어요." : "알림을 켜고 있어요.";
        (subscribed ? unsubscribe() : subscribe()).catch(() => {
            render(subscribed, "알림 설정을 바꾸지 못했어요. 잠시 뒤 다시 시도해주세요.");
        });
    });

    // Re-send an existing subscription so the server keeps it even if the browser rotated it.
    getSubscription().then(({subscription}) => {
        if (subscription && Notification.permission === "granted") {
            return send("POST", subscription.toJSON()).then(() => render(true));
        }
        render(false, Notification.permission === "denied" ? "알림이 막혀 있어요. 휴대폰이나 브라우저 설정에서 장복인간 알림을 허용한 뒤 다시 켜주세요." : undefined);
    }).catch(() => render(false));
})();
