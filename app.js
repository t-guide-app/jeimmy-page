"use strict";
(() => {
  const videos = document.querySelectorAll(".video-section video");
  const posterSections = document.querySelectorAll("[data-speaking-poster]");
  const players = Array.from(posterSections.length ? posterSections : [document], initializePoster);

  function pauseOtherMedia(activeMedia) {
    for (const video of videos) {
      if (video !== activeMedia) video.pause();
    }
    for (const player of players) {
      if (player.audio !== activeMedia) player.stop();
    }
  }

  for (const video of videos) {
    video.addEventListener("play", () => {
      if (!video.paused) pauseOtherMedia(video);
    });
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      for (const player of players) player.stop();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      for (const player of players) player.stop("Pausiert. Tippe auf ein Wort.");
    }
  });

  function initializePoster(poster) {
    const audio = poster.querySelector("audio");
    const status = poster.querySelector(".status");
    const stopButton = poster.querySelector("[data-poster-stop], #stop");
    const playAll = poster.querySelector("[data-poster-play-all], #play-all");
    const tempo = poster.querySelector(".tempo select");
    const subtitle = poster.querySelector(".subtitle");
    const subtitleText = subtitle.querySelector("span");
    const audioBase = new URL(poster.dataset?.audioBase || "audio/cedar-v1/", document.baseURI);
    const primaryButtons = Array.from(poster.querySelectorAll("[data-vocabulary]"));
    const sentences = new Map(primaryButtons.filter((button) => button.dataset.sentence)
      .map((button) => [button.dataset.clip, button.dataset.sentence]));
    const wordList = poster.querySelector(".word-list");
    for (const source of primaryButtons) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.clip = source.dataset.clip;
      button.dataset.label = source.dataset.label;
      button.textContent = source.dataset.label;
      button.setAttribute("aria-label", source.dataset.label + " anhören");
      wordList.append(button);
    }
    const buttons = Array.from(poster.querySelectorAll("[data-clip]"));
    let operation = 0;
    let queue = [];
    let segment = null;

    function clearSubtitle() {
      subtitle.hidden = true;
      subtitleText.textContent = "";
    }
    function showSubtitle() {
      if (!segment || audio.currentSrc !== segment.source || audio.paused || audio.ended || audio.readyState < 3) return;
      if (segment.phase === "sentence") {
        subtitleText.textContent = sentences.get(segment.button.dataset.clip);
        subtitle.hidden = false;
      }
    }

    function clearHighlight() {
      for (const button of buttons) {
        button.classList.remove("is-playing");
        button.setAttribute("aria-pressed", "false");
      }
    }
    function reset() {
      operation++;
      queue = [];
      segment = null;
      audio.pause();
      audio.currentTime = 0;
      clearSubtitle();
      clearHighlight();
      stopButton.disabled = true;
      playAll.setAttribute("aria-pressed", "false");
    }
    async function playSegment(button, phase) {
      pauseOtherMedia(audio);
      const token = ++operation;
      clearSubtitle();
      audio.pause();
      stopButton.disabled = false;
      status.textContent = "▶ " + button.dataset.label + (phase === "sentence" ? " · Beispielsatz" : "");
      const filename = button.dataset.clip + (phase === "sentence" ? "-sentence" : "");
      const source = new URL(filename + ".mp3", audioBase).href;
      segment = {button, phase, source};
      if (audio.src !== source) { audio.src = source; audio.load(); }
      audio.currentTime = 0;
      audio.playbackRate = Number(tempo.value);
      audio.preservesPitch = true;
      try {
        await audio.play();
        if (token === operation) showSubtitle();
      } catch (error) {
        if (token !== operation) return;
        reset();
        status.textContent = "Audio konnte nicht abgespielt werden. Bitte tippe erneut auf das Wort.";
      }
    }
    function play(button) {
      clearHighlight();
      for (const item of buttons) {
        if (item.dataset.clip === button.dataset.clip) {
          item.classList.add("is-playing");
          item.setAttribute("aria-pressed", "true");
        }
      }
      playSegment(button, "word");
    }
    for (const button of buttons) {
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => { reset(); play(button); });
    }
    playAll.setAttribute("aria-pressed", "false");
    playAll.addEventListener("click", () => {
      reset();
      queue = primaryButtons.slice(1);
      playAll.setAttribute("aria-pressed", "true");
      play(primaryButtons[0]);
    });
    function stop(message = "Gestoppt. Tippe auf ein Wort.") {
      if (!segment) return;
      reset();
      status.textContent = message;
    }
    stopButton.addEventListener("click", () => stop());
    tempo.addEventListener("change", () => { audio.playbackRate = Number(tempo.value); });
    audio.addEventListener("playing", showSubtitle);
    audio.addEventListener("pause", clearSubtitle);
    audio.addEventListener("waiting", clearSubtitle);
    audio.addEventListener("emptied", clearSubtitle);
    audio.addEventListener("ended", () => {
      if (!segment || audio.currentSrc !== segment.source || !audio.ended) return;
      clearSubtitle();
      if (segment.phase === "word" && sentences.has(segment.button.dataset.clip)) {
        playSegment(segment.button, "sentence");
        return;
      }
      const next = queue.shift();
      if (next) { play(next); return; }
      reset();
      status.textContent = "Tippe auf ein Wort, um es noch einmal zu hören.";
    });
    audio.addEventListener("error", () => {
      if (!segment || !audio.error) return;
      reset();
      status.textContent = "Audio konnte nicht geladen werden. Bitte öffne das vollständige Poster mit dem Audioordner.";
    });
    return {audio, stop};
  }
})();
