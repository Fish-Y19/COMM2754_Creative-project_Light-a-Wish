// A Lantern moves from a close, readable form into a single distant point.
// This is an 18% increase over the previous 0.000019–0.000026 range.
const LANTERN_SPEED_MIN = 0.00002242;
const LANTERN_SPEED_MAX = 0.00003068;

class Lantern {
  constructor(x, y, seed) {
    this.x = x;
    this.startY = y;
    this.seed = seed;
    this.size = random(0.78, 1.2);
    this.speed = random(LANTERN_SPEED_MIN, LANTERN_SPEED_MAX);
    this.progress = 0;
    this.noiseOffset = random(1000);
    this.phase = random(TWO_PI);
    this.tilt = random(-0.08, 0.08);
    // Keep the distant point near the launch side so lanterns do not cross the sky.
    this.targetX = constrain(x + random(-width * 0.07, width * 0.07), width * 0.06, width * 0.94);
    const targetTop = height * 0.06;
    const targetBottom = max(targetTop, min(height * 0.82, this.startY - max(48, height * 0.12)));
    this.targetY = random(targetTop, targetBottom);
    this.done = false;
  }

  update(deltaTime) {
    this.progress = min(1, this.progress + deltaTime * this.speed);
    if (this.progress >= 1) this.done = true;
  }

  getPosition() {
    const t = this.progress;
    // Climb toward a per-lantern destination instead of flying past the canvas.
    const eased = 1 - Math.pow(1 - t, 1.7);
    const depth = t * t * (3 - 2 * t);
    const pathWander = sin(Math.PI * t);
    const sway = (noise(this.noiseOffset + t * 2.8) - 0.5) * width * 0.045 * pathWander;
    const breeze = sin(t * 10 + this.phase) * width * 0.006 * pathWander;
    const verticalWander = sin(t * 9 + this.phase) * height * 0.008 * pathWander;
    return {
      x: constrain(lerp(this.x, this.targetX, eased) + sway + breeze, 0, width),
      y: constrain(lerp(this.startY, this.targetY, eased) + verticalWander, 0, height),
      scale: lerp(this.size, 0.027, depth),
      angle: this.tilt + (noise(this.noiseOffset + 100 + t * 4) - 0.5) * 0.17,
      glow: lerp(1, 0.28, depth),
      detail: 1 - smoothStep(0.34, 0.78, t),
      bodyOpacity: 1 - smoothStep(0.68, 0.96, t),
      flame: 0.82 + 0.18 * sin(frameCount * 0.11 + this.phase) + random(-0.025, 0.025),
      pointStrength: smoothStep(0.7, 0.98, t),
      progress: t
    };
  }

  draw() {
    const p = this.getPosition();
    this.lastRenderedPosition = { x: p.x, y: p.y };
    this.lastDrawFrame = frameCount;
    push();
    translate(p.x, p.y);
    rotate(p.angle);
    scale(p.scale);
    drawLanternGlow(0, 2, 95 * p.glow, 165 * p.glow, 0.2 * p.glow);
    drawLanternBody(p.detail, p.flame, p.glow, p.bodyOpacity);
    pop();

    if (p.pointStrength > 0) {
      drawDistantGlow(p.x, p.y, p.pointStrength);
    }
  }

  settle() {
    const p = this.getPosition();
    return {
      x: this.targetX,
      y: this.targetY,
      size: random(1.4, 1.9),
      glow: random(0.92, 1),
      drift: random(0.5, 1.7),
      phase: this.phase,
      seed: this.seed
    };
  }

  resize(scaleX, scaleY) {
    this.x *= scaleX;
    this.startY *= scaleY;
    this.targetX = constrain(this.targetX * scaleX, width * 0.02, width * 0.98);
    this.targetY = constrain(this.targetY * scaleY, 0, max(0, this.startY - 12));
  }
}

function smoothStep(edge0, edge1, value) {
  const t = constrain((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function drawLanternGlow(x, y, w, h, alpha) {
  noStroke();
  fill(255, 132, 47, 13 * alpha);
  ellipse(x, y, w * 2.4, h * 1.9);
  fill(255, 165, 69, 10 * alpha);
  ellipse(x, y, w * 1.55, h * 1.28);
}

function drawLanternBody(detail, flame, glow, opacity = 1) {
  const ctx = drawingContext;
  const d = constrain(detail, 0, 1);

  // Draw the envelope with Canvas paths to avoid the p5 2.4 Bézier visitor error.
  ctx.save();
  ctx.globalAlpha = constrain(opacity, 0, 1);
  const paper = ctx.createLinearGradient(-36, -35, 38, 25);
  paper.addColorStop(0, "rgba(109, 51, 21, 0.88)");
  paper.addColorStop(0.22, "rgba(218, 119, 48, 0.92)");
  paper.addColorStop(0.53, "rgba(250, 177, 86, 0.87)");
  paper.addColorStop(0.82, "rgba(162, 73, 28, 0.91)");
  paper.addColorStop(1, "rgba(77, 34, 18, 0.94)");
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.moveTo(-31, 52);
  ctx.bezierCurveTo(-39, 23, -35, -44, -22, -57);
  ctx.bezierCurveTo(-11, -70, 13, -69, 24, -57);
  ctx.bezierCurveTo(37, -40, 38, 24, 31, 52);
  ctx.bezierCurveTo(14, 61, -14, 61, -31, 52);
  ctx.closePath();
  ctx.fill();

  // Thin ribs and paper folds give the close lantern its handmade structure.
  ctx.strokeStyle = `rgba(255, 213, 150, ${0.11 * d})`;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-25, -43);
  ctx.bezierCurveTo(-15, -25, -21, 23, -26, 49);
  ctx.moveTo(0, -57);
  ctx.bezierCurveTo(2, -21, -2, 23, 0, 54);
  ctx.moveTo(24, -43);
  ctx.bezierCurveTo(13, -21, 22, 23, 26, 49);
  ctx.stroke();

  // A dark opening and glowing burner make the underside readable.
  ctx.fillStyle = `rgba(49, 22, 13, ${0.86 * d})`;
  ctx.beginPath();
  ctx.ellipse(0, 51, 30.5, 7.5, 0, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = `rgba(248, 142, 50, ${0.45 * flame})`;
  ctx.beginPath();
  ctx.ellipse(0, 42, 12.5 * flame, 14 * flame, 0, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 194, 92, ${0.8 * flame})`;
  ctx.beginPath();
  ctx.ellipse(0, 39, 6 * flame, 10 * flame, 0, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 244, 205, ${0.88 * flame})`;
  ctx.beginPath();
  ctx.ellipse(-1, 42, 2.25, 5 * flame, 0, 0, TWO_PI);
  ctx.fill();

  // The rim catches the firelight, then fades away as the lantern recedes.
  ctx.strokeStyle = `rgba(255, 205, 139, ${0.41 * d * glow})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 51, 31, 6.5, 0, 0, TWO_PI);
  ctx.stroke();
  ctx.restore();
}

function drawDistantGlow(x, y, strength) {
  const light = constrain(strength, 0, 1);
  if (light <= 0) return;
  noStroke();
  fill(255, 145, 68, 25 * light);
  ellipse(x, y, 14 * light, 14 * light);
  fill(255, 192, 111, 100 * light);
  ellipse(x, y, 4.6 * light, 4.6 * light);
  fill(255, 239, 202, 180 * light);
  ellipse(x, y, 1.8 * light, 1.8 * light);
}
