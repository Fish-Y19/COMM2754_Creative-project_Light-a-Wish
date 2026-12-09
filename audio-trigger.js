// Microphone amplitude is processed locally and reduced to a speech event.
const MIN_AMPLITUDE_THRESHOLD = 0.013;
const NOISE_THRESHOLD_MULTIPLIER = 2.2;
const NOISE_THRESHOLD_MARGIN = 0.003;
const MAX_AMPLITUDE_THRESHOLD = 0.1;
const LISTENING_PROMPT = "Listening. Speak a wish, and your lantern will rise.";

class AudioTrigger {
  constructor(onWish, onStatus, onReady) {
    this.onWish = onWish;
    this.onStatus = onStatus;
    this.onReady = onReady;
    this.mic = null;
    this.meter = null;
    this.active = false;
    this.calibrating = false;
    this.threshold = MIN_AMPLITUDE_THRESHOLD;
    this.level = 0;
    this.noiseFloor = 0;
    this.calibrationSamples = [];
    this.startedAt = 0;
    this.lastLoudAt = 0;
    this.lastWishAt = 0;
    this.minVoiceMs = 140;
    this.endSilenceMs = 180;
    this.cooldownMs = 0;
    this.connectionStatus = "Not started";
    this.permissionStatus = "Not requested";
    this.speechState = "Waiting";
    this.silenceMs = 0;
    this.completedEvents = 0;
    this.lastEventResult = "None yet";
    this.lastEventAt = 0;
  }

  async start() {
    if (!window.p5 || !window.p5.AudioIn) {
      this.onStatus("Sound input could not load. Refresh the page and try again.");
      return;
    }

    this.connectionStatus = "Requesting microphone";
    this.permissionStatus = "Requesting";
    this.onStatus("Allow microphone access, then speak a wish.");
    this.mic = new p5.AudioIn();

    // p5.sound 0.4.2 routes a new AudioIn to the speakers by default.
    // Disconnect its speaker output before opening the mic to prevent feedback.
    this.mic.disconnect();

    // p5.sound 0.4.2 removed AudioIn.getLevel(). Route the mic to a meter instead.
    this.meter = new p5.Amplitude(0.18);
    this.mic.connect(this.meter);

    try {
      // AudioIn.start() in p5.sound 0.4.2 doesn't expose its permission promise.
      // Opening the underlying input lets us show a useful error if permission fails.
      await this.mic.node.open();
      this.active = true;
      this.calibrating = true;
      this.connectionStatus = "Connected";
      this.permissionStatus = "Granted";
      this.calibrationStartedAt = millis();
      this.onStatus("");
    } catch (error) {
      this.handleError(error);
    }
  }

  update() {
    if (!this.active || !this.meter) return;

    const now = millis();
    const level = this.meter.getLevel();
    this.level = Number.isFinite(level) ? level : 0;

    if (this.calibrating) {
      this.speechState = "Waiting";
      this.calibrationSamples.push(this.level);
      if (now - this.calibrationStartedAt > 1300) {
        const sum = this.calibrationSamples.reduce((total, value) => total + value, 0);
        this.noiseFloor = this.calibrationSamples.length ? sum / this.calibrationSamples.length : 0;
        this.threshold = constrain(
          max(MIN_AMPLITUDE_THRESHOLD, this.noiseFloor * NOISE_THRESHOLD_MULTIPLIER + NOISE_THRESHOLD_MARGIN),
          MIN_AMPLITUDE_THRESHOLD,
          MAX_AMPLITUDE_THRESHOLD
        );
        this.calibrating = false;
        this.onStatus(LISTENING_PROMPT);
        if (this.onReady) this.onReady();
      }
      return;
    }

    const previousSpeechState = this.speechState;
    const isLoud = this.level > this.threshold;
    if (isLoud) {
      if (!this.startedAt) this.startedAt = now;
      this.lastLoudAt = now;
      this.speechState = "Speaking";
      this.silenceMs = 0;
      return;
    }

    if (this.startedAt) {
      this.speechState = "Silence detected";
      this.silenceMs = max(0, now - this.lastLoudAt);
    } else if (this.lastEventAt && now - this.lastEventAt < 900) {
      this.speechState = "Silence detected";
      this.silenceMs = now - this.lastEventAt;
    } else {
      this.speechState = "Waiting";
      this.silenceMs = 0;
    }

    if (this.speechState === "Waiting" && previousSpeechState !== "Waiting") {
      this.onStatus(LISTENING_PROMPT);
    }

    if (this.startedAt && this.silenceMs >= this.endSilenceMs) {
      const voiceDuration = this.lastLoudAt - this.startedAt;
      if (voiceDuration >= this.minVoiceMs && now - this.lastWishAt >= this.cooldownMs) {
        const lantern = this.onWish();
        this.completedEvents += 1;
        this.lastWishAt = now;
        this.lastEventAt = now;
        this.lastEventResult = lantern ? "Complete: lantern created" : "Complete: callback returned no lantern";
        this.onStatus("Your wish is rising.");
      } else {
        this.lastEventResult = `Ignored: voice lasted ${Math.round(voiceDuration)} ms`;
      }
      this.startedAt = 0;
      this.lastLoudAt = 0;
    }
  }

  handleError(error) {
    this.active = false;
    this.connectionStatus = "Error";
    this.permissionStatus = error && error.name === "NotAllowedError" ? "Denied" : "Unavailable";
    const message = error && error.name === "NotAllowedError"
      ? "Microphone access was declined. Allow it in your browser settings and refresh to join the sky."
      : "Microphone unavailable. Check your browser permission and input device, then refresh.";
    this.onStatus(message);
  }

  getDebugState() {
    return {
      connectionStatus: this.connectionStatus,
      permissionStatus: this.permissionStatus,
      audioContextState: getAudioContextState(),
      level: this.level,
      threshold: this.threshold,
      speechState: this.speechState,
      silenceMs: this.silenceMs,
      completedEvents: this.completedEvents,
      lastEventResult: this.lastEventResult
    };
  }
}

function getAudioContextState() {
  try {
    const context = typeof getAudioContext === "function" ? getAudioContext() : null;
    return context ? context.state : "Unavailable";
  } catch (error) {
    return "Unavailable";
  }
}
