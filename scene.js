// These are visual traces from earlier wishes, not user-generated lantern events.
const INITIAL_WISH_LIGHT_COUNT = 20;

class NightSky {
  constructor() {
    this.lanterns = [];
    this.settledLights = [];
    this.generationCount = 0;
    this.lastSpawn = null;
    this.lastSpawnSource = "None";
    this.backgroundStars = [];
    this.windSeed = random(10000);
    this.canvasWidth = width;
    this.canvasHeight = height;
    this.rebuildBackgroundStars();
    this.seedInitialWishLights();
  }

  seedInitialWishLights() {
    for (let i = 0; i < INITIAL_WISH_LIGHT_COUNT; i += 1) {
      this.settledLights.push({
        x: random(width * 0.07, width * 0.93),
        y: random(height * 0.12, height * 0.66),
        glow: random(0.92, 1),
        drift: random(0.5, 1.7),
        phase: random(TWO_PI),
        isInitial: true
      });
    }
  }

  rebuildBackgroundStars() {
    this.backgroundStars = [];
    const amount = floor((width * height) / 11500);
    for (let i = 0; i < amount; i += 1) {
      this.backgroundStars.push({
        x: random(width),
        y: random(height),
        size: random(0.35, 1.25),
        alpha: random(12, 55),
        phase: random(TWO_PI)
      });
    }
  }

  releaseLantern(source = "voice") {
    const x = random(width * 0.1, width * 0.9);
    // Keep the full lantern inside the frame from its first rendered moment.
    const y = height - random(72, 112);
    const lantern = new Lantern(x, y, random(10000));
    this.lanterns.push(lantern);
    this.generationCount += 1;
    this.lastSpawn = lantern;
    this.lastSpawnSource = source;
    return lantern;
  }

  update(deltaTime) {
    for (let i = this.lanterns.length - 1; i >= 0; i -= 1) {
      const lantern = this.lanterns[i];
      lantern.update(deltaTime);
      if (lantern.done) {
        this.settledLights.push(lantern.settle());
        this.lanterns.splice(i, 1);
      }
    }
  }

  draw() {
    background(5, 4, 3);
    this.drawHorizonHaze();
    this.drawBackgroundStars();
    this.drawSettledLights();
    this.lanterns.forEach((lantern) => lantern.draw());
  }

  drawHorizonHaze() {
    const ctx = drawingContext;
    const haze = ctx.createRadialGradient(width * 0.5, height * 1.08, 0, width * 0.5, height * 1.08, height * 0.85);
    haze.addColorStop(0, "rgba(104, 45, 17, 0.16)");
    haze.addColorStop(0.5, "rgba(48, 23, 12, 0.065)");
    haze.addColorStop(1, "rgba(5, 4, 3, 0)");
    ctx.save();
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  drawBackgroundStars() {
    noStroke();
    this.backgroundStars.forEach((star) => {
      const twinkle = 0.75 + 0.25 * sin(frameCount * 0.009 + star.phase);
      fill(211, 206, 193, star.alpha * twinkle);
      circle(star.x, star.y, star.size);
    });
  }

  drawSettledLights() {
    this.settledLights.forEach((light) => {
      const time = millis() * 0.00022 + light.phase;
      const pulse = 0.96 + 0.04 * sin(time * 1.6);
      const x = constrain(light.x + sin(time) * light.drift, 0, width);
      const y = constrain(light.y + cos(time * 0.8) * light.drift * 0.55, 0, height);
      drawDistantGlow(x, y, light.glow * pulse);
    });
  }

  resize() {
    const scaleX = this.canvasWidth ? width / this.canvasWidth : 1;
    const scaleY = this.canvasHeight ? height / this.canvasHeight : 1;
    this.backgroundStars.forEach((star) => {
      star.x *= scaleX;
      star.y *= scaleY;
    });
    this.lanterns.forEach((lantern) => lantern.resize(scaleX, scaleY));
    this.settledLights.forEach((light) => {
      light.x = constrain(light.x * scaleX, 0, width);
      light.y = constrain(light.y * scaleY, 0, height);
    });
    this.canvasWidth = width;
    this.canvasHeight = height;
  }
}
