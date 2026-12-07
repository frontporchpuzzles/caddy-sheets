(() => {
  const calc = document.currentScript.dataset.calc;
  let used = false;

  function send(name, params = {}) {
    try {
      if (typeof window.gtag === "function") {
        window.gtag("event", name, { ...params, transport_type: "beacon" });
      }
    } catch {
      // Analytics must not interfere with the tools.
    }
  }

  if (calc) {
    document.addEventListener("change", (event) => {
      if (!used && event.target.matches?.("input, select, textarea")) {
        used = true;
        send("calculator_use", { calc });
      }
    }, true);
  }

  function trackClick(event) {
    const middle = event.type === "auxclick";
    if (middle && event.button !== 1) return;
    const link = event.target.closest?.("a[href]");
    if (link && link.hostname === "puzzlefront.gumroad.com") {
      send("kit_click", { placement: link.dataset.kitPlacement || "link" });
    }
    if (middle) return;
    if (event.target.closest?.("#copy-summary-btn, #copy-summary")) send("copy_summary");
    if (event.target.closest?.("#print-btn")) send("print_click");
  }

  document.addEventListener("click", trackClick, true);
  document.addEventListener("auxclick", trackClick, true);
})();
