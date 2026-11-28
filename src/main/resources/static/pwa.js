if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

// Only phones get the menu item. Android Chrome installs from a button; iPhone browsers only from their share menu, so they get written steps.
(() => {
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const agent = navigator.userAgent;
  const phone = /iPhone|iPod/.test(agent) || (/Android/.test(agent) && /Mobile/.test(agent));
  if (standalone || !phone) return;
  document.querySelectorAll("[data-app-install]").forEach((button) => (button.hidden = false));
  const ios = /iPhone|iPod/.test(agent);
  const iosBrowser = !ios ? null : /CriOS/.test(agent) ? "chrome" : /FxiOS|EdgiOS/.test(agent) ? "other" : "safari";
  const guideSteps = () => steps[iosBrowser ?? "browser"];
  const steps = {
    safari: [
      "주소창 옆 ⋯ 버튼이나 공유 버튼(네모에 위쪽 화살표)을 누른다.",
      "목록에서 \"홈 화면에 추가\"를 누른다.",
      "오른쪽 위 \"추가\"를 누르고, 홈 화면의 장복인간 아이콘으로 연다.",
    ],
    chrome: [
      "주소창 오른쪽의 공유 버튼(네모에 위쪽 화살표)을 누른다.",
      "목록에서 \"홈 화면에 추가\"를 누른다.",
      "오른쪽 위 \"추가\"를 누르고, 홈 화면의 장복인간 아이콘으로 연다.",
    ],
    other: [
      "브라우저 메뉴에서 공유 버튼(네모에 위쪽 화살표)을 누른다.",
      "목록에서 \"홈 화면에 추가\"를 누른다.",
      "오른쪽 위 \"추가\"를 누르고, 홈 화면의 장복인간 아이콘으로 연다.",
    ],
    browser: [
      "브라우저 메뉴(⋮ 또는 ⋯)를 연다.",
      "\"앱 설치\"나 \"홈 화면에 추가\"를 누른다.",
      "설치한 장복인간 아이콘으로 연다.",
    ],
  };
  let deferredPrompt = null;

  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const installButtons = () => document.querySelectorAll("[data-app-install]");

  const openGuide = () => {
    let guide = document.querySelector("[data-install-guide]");
    if (!guide) {
      guide = element("dialog", "install-guide");
      guide.dataset.installGuide = "";
      guide.setAttribute("aria-labelledby", "install-guide-title");
      const heading = element("div", "install-guide-heading");
      const title = element("h2", "", "홈 화면에 추가하기");
      title.id = "install-guide-title";
      const close = element("button", "menu-close", "×");
      close.type = "button";
      close.setAttribute("aria-label", "닫기");
      close.addEventListener("click", () => guide.close());
      heading.append(title, close);
      const list = element("ol", "install-guide-steps");
      for (const step of guideSteps()) list.append(element("li", "", step));
      guide.append(heading, list);
      if (iosBrowser) guide.append(element("p", "install-guide-note", "아이폰은 홈 화면에 추가한 앱에서만 휴대폰 알림을 받을 수 있다."));
      guide.addEventListener("click", (event) => {
        if (event.target === guide) guide.close();
      });
      document.body.append(guide);
    }
    document.querySelector("#staff-menu[open]")?.close();
    guide.showModal();
  };

  const install = async () => {
    if (deferredPrompt) {
      const prompt = deferredPrompt;
      deferredPrompt = null;
      prompt.prompt();
      const choice = await prompt.userChoice.catch(() => null);
      if (choice?.outcome !== "accepted") deferredPrompt = prompt;
      return;
    }
    openGuide();
  };

  // Keep Chrome's own install banner away; the menu item is the only way in.
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installButtons().forEach((button) => (button.hidden = true));
  });
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-app-install]")) install();
  });
})();
