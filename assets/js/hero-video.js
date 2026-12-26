(() => {
    const video = document.querySelector("[data-hero-video]");
    if (!video) return;

    const mobile = window.matchMedia("(max-width: 680px)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = navigator.connection;
    const debugMode = window.location && new URLSearchParams(window.location.search).get("video-debug") === "1";
    const playResults = [];
    let renderDiagnostics = () => {};
    const recordPlayback = result => {
        if (!debugMode) return;
        playResults.push(result);
        if (playResults.length > 6) playResults.shift();
        renderDiagnostics();
    };

    if (debugMode) {
        const report = document.createElement("pre");
        report.id = "hero-video-diagnostics";
        Object.assign(report.style, {
            position: "fixed", inset: "auto 8px 8px", zIndex: "2147483647",
            maxHeight: "65vh", overflow: "auto", margin: "0", padding: "12px",
            background: "#111", color: "#fff", font: "12px/1.4 monospace",
            whiteSpace: "pre-wrap", overflowWrap: "anywhere", userSelect: "text"
        });
        document.body.appendChild(report);
        renderDiagnostics = () => {
            const bounds = video.getBoundingClientRect();
            const style = window.getComputedStyle(video);
            report.textContent = JSON.stringify({
                revision: "20261226-gold",
                page: window.location.pathname,
                playResults,
                error: video.error ? { code: video.error.code, message: video.error.message } : null,
                paused: video.paused,
                currentTime: Number(video.currentTime.toFixed(2)),
                readyState: video.readyState,
                networkState: video.networkState,
                hidden: video.hidden,
                visibility: document.visibilityState,
                reducedMotion: reducedMotion.matches,
                saveData: Boolean(connection?.saveData),
                muted: video.muted,
                playsInline: video.playsInline,
                source: video.currentSrc || video.getAttribute("src"),
                bufferedEnd: video.buffered.length ? Number(video.buffered.end(video.buffered.length - 1).toFixed(2)) : 0,
                decodedFrames: video.getVideoPlaybackQuality?.().totalVideoFrames ?? null,
                videoSize: [video.videoWidth, video.videoHeight],
                display: style.display,
                opacity: style.opacity,
                bounds: [bounds.x, bounds.y, bounds.width, bounds.height].map(Math.round),
                userAgent: navigator.userAgent
            }, null, 2);
        };
        renderDiagnostics();
        window.setInterval(renderDiagnostics, 1000);
    }

    // The wedding landing page uses the same player without venue text or controls.
    const toggle = document.querySelector("[data-hero-toggle]");
    const venue = document.querySelector("[data-hero-venue]");
    // Both edits share the same cuts (117, 209 and 275 frames at 30 fps).
    const venues = [
        [0, "Casa Real at Ruby Hill Winery"],
        [117 / 30, "Palm Event Center in the Vineyard"],
        [209 / 30, "HL Peninsula Restaurant"],
        [275 / 30, "Palm Event Center in the Vineyard"],
    ];
    function updateVenue() {
        if (!venue) return;
        const time = video.hidden ? 0 : video.currentTime;
        let name = venues[0][1];
        for (const [start, label] of venues) {
            if (time >= start) name = label;
        }
        if (venue.textContent !== name) venue.textContent = name;
    }

    let wantsPlayback = !reducedMotion.matches && !connection?.saveData;
    function updateButton() {
        if (!toggle) return;
        toggle.classList.toggle("playing", !video.paused);
        toggle.setAttribute("aria-label", video.paused ? "Play event video" : "Pause event video");
    }

    function playVideo() {
        if (!wantsPlayback || !video.hasAttribute("src")) return;
        recordPlayback({ result: "requested" });
        video.play().then(
            () => recordPlayback({ result: "playing" }),
            error => {
                recordPlayback({ result: "rejected", name: error.name, message: error.message });
                updateButton();
            }
        );
    }
    function retryMobilePlayback() {
        if (mobile.matches && video.paused && document.visibilityState === "visible") playVideo();
    }

    function updateVideo() {
        const source = mobile.matches ? video.dataset.mobileSrc : video.dataset.desktopSrc;
        if (video.getAttribute("src") !== source) {
            video.pause();
            video.hidden = true;
            if (toggle) toggle.hidden = false;
            updateVenue();
            if (!wantsPlayback) {
                if (video.hasAttribute("src")) {
                    video.removeAttribute("src");
                    video.load();
                }
                return;
            }
            // Keep the responsive picture visible until the first frame plays.
            video.muted = true;
            video.playsInline = true;
            if (mobile.matches) {
                video.poster = video.previousElementSibling.querySelector("source").srcset;
                video.hidden = false;
            } else {
                video.removeAttribute("poster");
            }
            video.src = source;
            if (mobile.matches) video.load();
        }
        playVideo();
    }

    video.addEventListener("playing", () => {
        video.hidden = false;
        updateVenue();
        updateButton();
    });
    video.addEventListener("pause", updateButton);
    video.addEventListener("play", updateButton);
    if (venue) video.addEventListener("timeupdate", updateVenue);
    video.addEventListener("error", () => {
        video.hidden = true;
        if (toggle) toggle.hidden = true;
        updateVenue();
    });
    toggle?.addEventListener("click", () => {
        wantsPlayback = video.paused;
        if (wantsPlayback) updateVideo();
        else video.pause();
    });
    function stopForPreference() {
        if (!reducedMotion.matches && !connection?.saveData) return;
        wantsPlayback = false;
        video.pause();
        if (connection?.saveData && video.hasAttribute("src")) {
            video.hidden = true;
            video.removeAttribute("src");
            video.load();
            updateVenue();
        }
    }

    video.addEventListener("canplay", retryMobilePlayback);
    document.addEventListener("visibilitychange", retryMobilePlayback);
    window.addEventListener("pageshow", retryMobilePlayback);
    mobile.addEventListener("change", updateVideo);
    reducedMotion.addEventListener("change", stopForPreference);
    connection?.addEventListener("change", stopForPreference);
    updateVideo();
})();
