"use strict";
(() => {
  const audio = document.getElementById("poster-audio");
  const musicVideos = document.querySelectorAll(".video-section video");
  const status = document.getElementById("status");
  const stopButton = document.getElementById("stop");
  const playAll = document.getElementById("play-all");
  const tempo = document.getElementById("tempo");
  const subtitle = document.getElementById("subtitle");
  const subtitleText = document.getElementById("subtitle-text");
  const primaryButtons = Array.from(document.querySelectorAll("[data-vocabulary]"));
  const sentences = new Map(primaryButtons.filter((button) => button.dataset.sentence)
    .map((button) => [button.dataset.clip, button.dataset.sentence]));
  const wordList = document.getElementById("word-list");
  for (const source of primaryButtons) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.clip = source.dataset.clip;
    button.dataset.label = source.dataset.label;
    button.textContent = source.dataset.label;
    button.setAttribute("aria-label", source.dataset.label + " anhören");
    wordList.append(button);
  }
  const buttons = Array.from(document.querySelectorAll("[data-clip]"));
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
    const token = ++operation;
    clearSubtitle();
    audio.pause();
    stopButton.disabled = false;
    status.textContent = "▶ " + button.dataset.label + (phase === "sentence" ? " · Beispielsatz" : "");
    const filename = button.dataset.clip + (phase === "sentence" ? "-sentence" : "");
    const source = new URL("audio/cedar-v1/" + filename + ".mp3", document.baseURI).href;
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
  stopButton.addEventListener("click", () => { reset(); status.textContent = "Gestoppt. Tippe auf ein Wort."; });
  tempo.addEventListener("change", () => { audio.playbackRate = Number(tempo.value); });
  function pauseVideos(activeVideo) {
    for (const video of musicVideos) {
      if (video !== activeVideo) video.pause();
    }
  }
  for (const video of musicVideos) {
    video.addEventListener("play", () => {
      pauseVideos(video);
      if (segment) stopButton.click();
    });
  }
  audio.addEventListener("play", () => pauseVideos());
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
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { reset(); status.textContent = "Gestoppt. Tippe auf ein Wort."; }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && segment) { reset(); status.textContent = "Pausiert. Tippe auf ein Wort."; }
  });
})();
