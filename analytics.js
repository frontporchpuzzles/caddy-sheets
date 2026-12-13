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

  for (const section of document.querySelectorAll(".video-section")) {
    const fallback = section.querySelector(".video-fallback");
    const button = section.querySelector(".video-template")?.content.querySelector("button")?.cloneNode(true);
    if (!fallback || !button) continue;

    button.addEventListener("click", () => {
      const videoId = button.dataset.videoId;
      const frame = document.createElement("iframe");
      frame.className = "video-player";
      frame.title = button.querySelector(".video-title").textContent;
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`;
      send("video_play", { video_id: videoId, page_path: window.location.pathname });
      button.replaceWith(frame);
      frame.focus({ preventScroll: true });
    });
    fallback.replaceWith(button);
  }

  function trackClick(event) {
    const middle = event.type === "auxclick";
    if (middle && event.button !== 1) return;
    const link = event.target.closest?.("a[href]");
    if (link && link.hostname === "puzzlefront.gumroad.com") {
      const starter = link.pathname.endsWith("/l/cleaning-quote-starter-sheet");
      send(starter ? "starter_click" : "kit_click", { placement: link.dataset.kitPlacement || "link" });
    }
    if (middle) return;
    if (event.target.closest?.("#copy-summary-btn, #copy-summary")) send("copy_summary");
    if (event.target.closest?.("#print-btn")) send("print_click");
  }

  document.addEventListener("click", trackClick, true);
  document.addEventListener("auxclick", trackClick, true);
})();
