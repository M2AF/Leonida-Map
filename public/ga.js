// Google Analytics (GA4) for the map and every static page. Off until ID is set, and only on the live
// site: never in PR previews, local builds or forks.
const ID = "";
if (ID && location.hostname === "gta6.fbritoferreira.com") {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", ID);
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
  document.head.append(s);
}
