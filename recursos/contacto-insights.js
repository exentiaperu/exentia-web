// Medición de intención de contacto. No captura el contenido del formulario.
(() => {
  if (window.exentiaContactIntent) return;
  const scripts = Array.from(document.scripts);
  const has = id => scripts.some(s => s.src.includes(id) || s.textContent.includes(id));
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  function loadTag(url) {
    const tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://www.googletagmanager.com/" + url;
    document.head.appendChild(tag);
  }
  if (!has("G-BTFK504H7P")) {
    gtag("js", new Date());
    try {
      if (Number(localStorage.getItem("exentia_internal_until")) > Date.now()) {
        gtag("set", {traffic_type: "internal"});
      }
    } catch (_) {}
    gtag("config", "G-BTFK504H7P");
    loadTag("gtag/js?id=G-BTFK504H7P");
  }
  if (!has("GTM-5L3KJRQW")) {
    window.dataLayer.push({"gtm.start": Date.now(), event: "gtm.js"});
    loadTag("gtm.js?id=GTM-5L3KJRQW");
  }
  let previous = "", timestamp = 0;
  window.exentiaContactIntent = (channel, placement) => {
    const key = channel + "|" + placement;
    if (previous === key && Date.now() - timestamp < 1000) return;
    previous = key;
    timestamp = Date.now();
    gtag("event", "contact_intent", {channel, placement, page_path: location.pathname});
  };
  document.addEventListener("click", event => {
    const a = event.target.closest?.("a[href]");
    if (!a) return;
    const placement = a.classList.contains("floating-wa") ? "floating_button" :
      a.closest("header") ? "header" : "page_link";
    if (a.protocol === "https:" && ["wa.me", "api.whatsapp.com"].includes(a.hostname)) {
      window.exentiaContactIntent("whatsapp", placement);
    } else if (a.protocol === "mailto:") {
      window.exentiaContactIntent("email", placement);
    }
  });
})();
