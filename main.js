let nightSky;
let audioTrigger;
let backgroundMusic;
let started = false;

// Fixed once on the welcome screen; the center is kept clear for the title.
const WELCOME_STAR_COUNT = 36;

const welcome = document.getElementById("welcome");
const experienceUi = document.getElementById("experience-ui");
const statusText = document.getElementById("status");
const beginButton = document.getElementById("begin-button");
const soundButton = document.getElementById("sound-button");
const debugMicButton = document.getElementById("debug-mic-button");
const testLanternButton = document.getElementById("test-lantern-button");
const debugValues = {
  microphone: document.getElementById("debug-microphone"),
  permission: document.getElementById("debug-permission"),
  context: document.getElementById("debug-context"),
  volume: document.getElementById("debug-volume"),
  threshold: document.getElementById("debug-threshold"),
  speech: document.getElementById("debug-speech"),
  silence: document.getElementById("debug-silence"),
  events: document.getElementById("debug-events"),
  result: document.getElementById("debug-result"),
  generated: document.getElementById("debug-generated"),
  active: document.getElementById("debug-active"),
  rendered: document.getElementById("debug-rendered"),
  runtimeError: document.getElementById("debug-runtime-error"),
  bar: document.getElementById("debug-volume-fill"),
  thresholdMark: document.getElementById("debug-threshold-mark")
};
let lastDebugRender = 0;
let debugRuntimeError = "None";

window.addEventListener("error", (event) => {
  const stack = event.error && event.error.stack ? ` | ${event.error.stack}` : "";
  debugRuntimeError = `${event.message || "Runtime error"}${stack}`.slice(0, 240);
  if (debugValues.runtimeError) debugValues.runtimeError.textContent = debugRuntimeError;
});

window.addEventListener("unhandledrejection", (event) => {
  const reason = event.reason;
  const message = reason && reason.stack ? reason.stack : String(reason);
  debugRuntimeError = `Unhandled promise: ${message}`.slice(0, 240);
  if (debugValues.runtimeError) debugValues.runtimeError.textContent = debugRuntimeError;
});

function setup() {
  const canvas = createCanvas(windowWidth, windowHeight);
  canvas.parent("canvas-host");
  canvas.elt.setAttribute("aria-hidden", "true");
  pixelDensity(min(window.devicePixelRatio || 1, 2));
  frameRate(45);
  createWelcomeStars();
  setupBackgroundMusic();
  nightSky = new NightSky();
  audioTrigger = new AudioTrigger(
    () => nightSky.releaseLantern(),
    updateStatus
  );
  beginButton.addEventListener("click", beginExperience);
  soundButton.addEventListener("click", toggleAmbience);
  debugMicButton.addEventListener("click", beginExperience);
  testLanternButton.addEventListener("click", testLantern);
  updateStatus("Preparing the night sky…");
  updateSoundButton();

  if (!started) updateStatus("The night sky is ready.");
}

function setupBackgroundMusic() {
  // Keep this HTML audio element separate from the p5.sound microphone meter.
  backgroundMusic = document.getElementById("background-music");
  if (!backgroundMusic) return;
  backgroundMusic.volume = 0.08;
  backgroundMusic.addEventListener("play", updateSoundButton);
  backgroundMusic.addEventListener("pause", updateSoundButton);
  backgroundMusic.addEventListener("ended", updateSoundButton);
  backgroundMusic.addEventListener("error", updateSoundButton);

  updateSoundButton();
  startMusic(); // Try autoplay on page load; browsers may require a user gesture.

  window.addEventListener("pointerdown", startMusicAfterInteraction);
  window.addEventListener("keydown", startMusicAfterInteraction);
}

function startMusicAfterInteraction(event) {
  const target = event.target;
  if (target instanceof Element && target.closest("#sound-button")) return;

  window.removeEventListener("pointerdown", startMusicAfterInteraction);
  window.removeEventListener("keydown", startMusicAfterInteraction);
  startMusic();
}

function startMusic() {
  if (!backgroundMusic || !backgroundMusic.paused) return;
  const playRequest = backgroundMusic.play();
  if (playRequest && typeof playRequest.catch === "function") {
    playRequest.catch(() => updateSoundButton());
  }
}

function createWelcomeStars() {
  const starLayer = document.getElementById("welcome-stars");
  if (!starLayer) return;

  for (let i = 0; i < WELCOME_STAR_COUNT; i += 1) {
    let x;
    let y;
    // Avoid the central text block while distributing stars across the rest of the page.
    do {
      x = random(4, 96);
      y = random(5, 95);
    } while (x > 28 && x < 72 && y > 24 && y < 76);

    const star = document.createElement("span");
    const isCross = random() < 0.12;
    star.className = isCross ? "welcome-star welcome-star--cross" : "welcome-star";
    star.style.left = `${x}%`;
    star.style.top = `${y}%`;
    star.style.setProperty("--star-size", `${random(1.1, 2.8).toFixed(1)}px`);
    star.style.setProperty("--star-opacity", random(0.25, 0.68).toFixed(2));
    star.style.setProperty("--star-delay", `${random(0, 7).toFixed(1)}s`);
    star.style.setProperty("--cross-length", `${random(8, 14).toFixed(1)}px`);
    starLayer.appendChild(star);
  }
}

function draw() {
  if (!nightSky) return;
  try {
    nightSky.draw();
    nightSky.update(deltaTime);
    if (started) audioTrigger.update();
  } catch (error) {
    reportRuntimeError(error);
  }
  if (millis() - lastDebugRender > 100) {
    updateDebugPanel();
    lastDebugRender = millis();
  }
}

function reportRuntimeError(error) {
  const details = error && error.stack ? error.stack : String(error);
  debugRuntimeError = details.slice(0, 240);
  debugValues.runtimeError.textContent = debugRuntimeError;
}

function beginExperience() {
  if (started) return;
  startMusic();
  started = true;
  welcome.classList.add("is-hidden");
  experienceUi.classList.add("is-visible");
  experienceUi.setAttribute("aria-hidden", "false");
  debugMicButton.disabled = true;
  debugMicButton.textContent = "Microphone requested";

  userStartAudio();
  audioTrigger.start();
}

function testLantern() {
  if (!started) showExperienceView();
  nightSky.releaseLantern("debug test");
  updateStatus("Test lantern generated directly. Microphone detection was bypassed.");
  updateDebugPanel();
}

function showExperienceView() {
  welcome.classList.add("is-hidden");
  experienceUi.classList.add("is-visible");
  experienceUi.setAttribute("aria-hidden", "false");
}

function updateDebugPanel() {
  if (!nightSky || !audioTrigger) return;
  const state = audioTrigger.getDebugState();
  const maxScale = 0.12;
  const volumePercent = constrain((state.level / maxScale) * 100, 0, 100);
  const thresholdPercent = constrain((state.threshold / maxScale) * 100, 0, 100);
  const last = nightSky.lastSpawn;
  const lastPosition = last ? last.lastRenderedPosition || last.getPosition() : null;
  const lastIsActive = last && nightSky.lanterns.includes(last);
  const renderState = !last
    ? "No lantern created"
    : !lastIsActive
      ? `Settled at ${Math.round(last.targetX)}, ${Math.round(last.targetY)}`
      : last.lastDrawFrame === frameCount
      ? `Drawn at ${Math.round(lastPosition.x)}, ${Math.round(lastPosition.y)}`
      : `Waiting to draw (${Math.round(lastPosition.x)}, ${Math.round(lastPosition.y)})`;

  debugValues.microphone.textContent = state.connectionStatus;
  debugValues.permission.textContent = state.permissionStatus;
  debugValues.context.textContent = state.audioContextState;
  debugValues.volume.textContent = state.level.toFixed(4);
  debugValues.threshold.textContent = state.threshold.toFixed(4);
  debugValues.speech.textContent = state.speechState;
  debugValues.silence.textContent = `${(state.silenceMs / 1000).toFixed(2)} s`;
  debugValues.events.textContent = String(state.completedEvents);
  debugValues.result.textContent = state.lastEventResult;
  debugValues.generated.textContent = `${nightSky.generationCount} (${nightSky.lastSpawnSource})`;
  debugValues.active.textContent = String(nightSky.lanterns.length);
  debugValues.rendered.textContent = renderState;
  debugValues.runtimeError.textContent = debugRuntimeError;
  debugValues.bar.style.width = `${volumePercent}%`;
  debugValues.thresholdMark.style.left = `${thresholdPercent}%`;
}

function toggleAmbience() {
  if (!backgroundMusic) return;
  if (backgroundMusic.paused || backgroundMusic.ended) {
    startMusic();
  } else {
    backgroundMusic.pause();
  }
  updateSoundButton();
}

function updateSoundButton() {
  const musicIsPlaying = backgroundMusic && !backgroundMusic.paused && !backgroundMusic.ended;
  const label = musicIsPlaying ? "Music on" : "Music off";
  soundButton.querySelector(".sound-button__label").textContent = label;
  soundButton.querySelector(".sound-button__icon").textContent = musicIsPlaying ? "♫" : "♪";
  soundButton.setAttribute("aria-label", musicIsPlaying ? "Pause music" : "Play music");
  soundButton.title = musicIsPlaying ? "Pause music" : "Play music";
}

function updateStatus(message) {
  statusText.textContent = message;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  if (nightSky) nightSky.resize();
}

function keyPressed() {
  if (!started && (keyCode === ENTER || key === " ")) beginExperience();
}
