const canvas = document.querySelector("#scene");
const ctx = canvas.getContext("2d");
const scoreElement = document.querySelector("#score");
const crystalsElement = document.querySelector("#crystals");
const bestElement = document.querySelector("#best");
const finalScoreElement = document.querySelector("#final-score");
const startScreen = document.querySelector("#start-screen");
const gameOverScreen = document.querySelector("#game-over");
const startButton = document.querySelector("#start-button");
const restartButton = document.querySelector("#restart-button");

const lanes = [-1, 0, 1];
let lane = 1;
let playerX = 0;
let playerY = 0;
let jumpVelocity = 0;
let score = 0;
let crystals = 0;
let best = Number(localStorage.getItem("neon-runner-best") || 0);
let running = false;
let speed = 0.42;
let spawnTimer = 0;
let distance = 0;
let objects = [];
let particles = [];
let width = innerWidth;
let height = innerHeight;

bestElement.textContent = best;

function resize() {
  width = innerWidth;
  height = innerHeight;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

window.addEventListener("resize", resize);
resize();

function project(laneIndex, z, y = 0) {
  const horizon = height * 0.38;
  const bottom = height * 0.96;
  const depth = Math.max(0, Math.min(1, 1 - z / 100));
  const curve = depth * depth;
  const roadHalf = width * (0.08 + 0.44 * curve);
  return {
    x: width / 2 + laneIndex * roadHalf * 0.55,
    y: horizon + (bottom - horizon) * curve - y * (30 + 170 * curve),
    scale: 0.16 + 0.84 * curve,
  };
}

function resetGame() {
  lane = 1;
  playerX = 0;
  playerY = 0;
  jumpVelocity = 0;
  score = 0;
  crystals = 0;
  speed = 0.42;
  spawnTimer = 0.7;
  distance = 0;
  objects = [];
  particles = [];
  scoreElement.textContent = "0";
  crystalsElement.textContent = "0";
  startScreen.classList.add("hidden");
  gameOverScreen.classList.add("hidden");
  running = true;
}

function endGame() {
  if (!running) return;
  running = false;
  const finalScore = Math.floor(score);
  best = Math.max(best, finalScore);
  localStorage.setItem("neon-runner-best", String(best));
  bestElement.textContent = best;
  finalScoreElement.textContent = finalScore;
  gameOverScreen.classList.remove("hidden");
}

function move(direction) {
  lane = Math.max(0, Math.min(2, lane + direction));
}

function jump() {
  if (running && playerY <= 0.01) jumpVelocity = 620;
}

function handleKey(event) {
  if (event.code === "ArrowLeft" || event.code === "KeyA") move(-1);
  if (event.code === "ArrowRight" || event.code === "KeyD") move(1);
  if (event.code === "ArrowUp" || event.code === "Space") {
    event.preventDefault();
    jump();
  }
  if (!running && (event.code === "Enter" || event.code === "Space")) resetGame();
}

window.addEventListener("keydown", handleKey);
document.querySelector("#left-button").addEventListener("pointerdown", () => move(-1));
document.querySelector("#right-button").addEventListener("pointerdown", () => move(1));
document.querySelector("#jump-button").addEventListener("pointerdown", jump);
startButton.addEventListener("click", resetGame);
restartButton.addEventListener("click", resetGame);

function spawnObject() {
  const laneIndex = Math.floor(Math.random() * 3);
  objects.push({ type: "obstacle", lane: laneIndex, z: 100, hit: false });
  if (Math.random() > 0.35) {
    const gemLane = Math.floor(Math.random() * 3);
    objects.push({ type: "gem", lane: gemLane, z: 88 + Math.random() * 9, collected: false });
  }
}

function roundedPoly(points, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function drawSky() {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#090a18");
  gradient.addColorStop(0.44, "#151638");
  gradient.addColorStop(1, "#080916");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width / 2, height * 0.34, 10, width / 2, height * 0.34, width * 0.32);
  glow.addColorStop(0, "rgba(135, 112, 255, 0.22)");
  glow.addColorStop(1, "rgba(135, 112, 255, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height * 0.65);

  ctx.globalAlpha = 0.45;
  ctx.fillStyle = "#7defff";
  for (let i = 0; i < 38; i++) {
    const x = (i * 137.4 + distance * 7) % width;
    const y = (i * 61.7) % (height * 0.34);
    ctx.fillRect(x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
  }
  ctx.globalAlpha = 1;
}

function drawRoad() {
  const horizon = height * 0.38;
  const bottom = height;

  const roadGradient = ctx.createLinearGradient(0, horizon, 0, bottom);
  roadGradient.addColorStop(0, "#222342");
  roadGradient.addColorStop(1, "#15172d");
  const farLeft = project(-1.55, 100);
  const farRight = project(1.55, 100);
  const nearLeft = project(-1.55, 0);
  const nearRight = project(1.55, 0);
  roundedPoly([farLeft, farRight, nearRight, nearLeft], roadGradient);

  ctx.lineWidth = 2;
  ctx.strokeStyle = "#65efff";
  ctx.beginPath();
  ctx.moveTo(farLeft.x, farLeft.y);
  ctx.lineTo(nearLeft.x, nearLeft.y);
  ctx.stroke();
  ctx.strokeStyle = "#ff58c7";
  ctx.beginPath();
  ctx.moveTo(farRight.x, farRight.y);
  ctx.lineTo(nearRight.x, nearRight.y);
  ctx.stroke();

  for (const laneLine of [-0.5, 0.5]) {
    ctx.setLineDash([height * 0.012, height * 0.018]);
    ctx.lineDashOffset = -(distance * 4) % (height * 0.03);
    ctx.strokeStyle = "rgba(129, 118, 255, 0.52)";
    ctx.beginPath();
    ctx.moveTo(project(laneLine, 100).x, project(laneLine, 100).y);
    ctx.lineTo(project(laneLine, 0).x, project(laneLine, 0).y);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  for (let z = 5 - (distance % 5); z < 100; z += 5) {
    const left = project(-1.55, z);
    const right = project(1.55, z);
    ctx.strokeStyle = "rgba(185, 190, 255, 0.09)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(right.x, right.y);
    ctx.stroke();
  }
}

function drawCity() {
  const horizon = height * 0.38;
  for (let i = 0; i < 16; i++) {
    const z = (i * 11 - distance * 2) % 176;
    if (z < 0) continue;
    const depth = 1 - z / 176;
    const scale = 0.2 + depth * 1.1;
    const buildingHeight = height * (0.08 + (i % 4) * 0.018) * scale;
    const buildingWidth = width * 0.08 * scale;

    for (const side of [-1, 1]) {
      const base = project(side * 1.9, z);
      const x = base.x - (side === -1 ? buildingWidth : 0);
      const y = Math.min(horizon + buildingHeight * 0.18, base.y - buildingHeight);
      ctx.fillStyle = i % 3 === 0 ? "#1b1637" : "#10162a";
      ctx.fillRect(x, y, buildingWidth, buildingHeight);
      ctx.fillStyle = i % 2 ? "rgba(93, 214, 255, 0.22)" : "rgba(169, 140, 255, 0.18)";
      for (let wy = y + buildingHeight * 0.18; wy < y + buildingHeight - 8; wy += 14 * scale) {
        for (let wx = x + 8 * scale; wx < x + buildingWidth - 5; wx += 13 * scale) {
          ctx.fillRect(wx, wy, 4 * scale, 5 * scale);
        }
      }
    }
  }
}

function drawObstacle(object) {
  const p = project(lanes[object.lane] - 1, object.z, 0);
  const w = 78 * p.scale;
  const h = 66 * p.scale;
  const y = p.y - h;

  ctx.save();
  ctx.shadowColor = "#ff64bd";
  ctx.shadowBlur = 18 * p.scale;
  ctx.fillStyle = "#381b4c";
  ctx.fillRect(p.x - w / 2, y, w, h);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ff64bd";
  ctx.fillRect(p.x - w / 2, y + h * 0.38, w, Math.max(3, h * 0.09));
  ctx.strokeStyle = "#b18cff";
  ctx.lineWidth = 2 * p.scale;
  ctx.strokeRect(p.x - w / 2, y, w, h);
  ctx.restore();
}

function drawGem(object) {
  const p = project(lanes[object.lane] - 1, object.z, 0.3);
  const radius = 19 * p.scale;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(distance * 0.03);
  ctx.shadowColor = "#74efff";
  ctx.shadowBlur = 24 * p.scale;
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.lineTo(radius * 0.75, 0);
  ctx.lineTo(0, radius);
  ctx.lineTo(-radius * 0.75, 0);
  ctx.closePath();
  ctx.fillStyle = "#73efff";
  ctx.fill();
  ctx.restore();
}

function drawPlayer() {
  const p = project(playerX, 0, -playerY);
  const scale = Math.max(0.7, width / 900);
  const w = 54 * scale;
  const h = 92 * scale;
  const y = p.y - h;

  ctx.save();
  ctx.shadowColor = "#8f86ff";
  ctx.shadowBlur = 24;
  ctx.fillStyle = "#7770dc";
  ctx.beginPath();
  ctx.roundRect(p.x - w / 2, y + h * 0.28, w, h * 0.72, 18 * scale);
  ctx.fill();
  ctx.fillStyle = "#a99cff";
  ctx.beginPath();
  ctx.arc(p.x, y + h * 0.22, w * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "#83efff";
  ctx.shadowBlur = 15;
  ctx.fillStyle = "#83efff";
  ctx.fillRect(p.x - w * 0.24, y + h * 0.18, w * 0.48, h * 0.08);
  ctx.restore();
}

function update(delta) {
  if (!running) return;

  distance += speed * delta * 60;
  score += delta * 12 * (1 + speed * 0.45);
  speed = Math.min(0.72, 0.42 + distance * 0.00008);
  spawnTimer -= delta;
  if (spawnTimer <= 0) {
    spawnObject();
    spawnTimer = Math.max(0.72, 1.15 - distance * 0.0002);
  }

  playerX += (lanes[lane] - 1 - playerX) * Math.min(1, delta * 12);
  jumpVelocity -= 1500 * delta;
  playerY += jumpVelocity * delta;
  if (playerY < 0) {
    playerY = 0;
    jumpVelocity = 0;
  }

  for (const object of objects) {
    object.z -= speed * delta * 60;

    if (object.type === "obstacle" && object.z < 12 && object.z > 3) {
      const laneDistance = Math.abs(lanes[object.lane] - 1 - playerX);
      if (laneDistance < 0.48 && playerY < 52) endGame();
    }

    if (object.type === "gem" && !object.collected && object.z < 12 && object.z > 3) {
      if (Math.abs(lanes[object.lane] - 1 - playerX) < 0.55) {
        object.collected = true;
        crystals++;
        score += 25;
        for (let i = 0; i < 8; i++) {
          particles.push({
            x: width / 2,
            y: height * 0.72,
            vx: (Math.random() - 0.5) * 180,
            vy: -Math.random() * 180,
            life: 1,
          });
        }
      }
    }
  }

  objects = objects.filter((object) => object.z > -5 && !object.collected);
  for (const particle of particles) {
    particle.x += particle.vx * delta;
    particle.y += particle.vy * delta;
    particle.vy += 300 * delta;
    particle.life -= delta * 1.8;
  }
  particles = particles.filter((particle) => particle.life > 0);

  scoreElement.textContent = Math.floor(score);
  crystalsElement.textContent = crystals;
}

function drawParticles() {
  for (const particle of particles) {
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.fillStyle = "#81f7ff";
    ctx.fillRect(particle.x, particle.y, 4, 4);
  }
  ctx.globalAlpha = 1;
}

let previousTime = performance.now();
function animate(time) {
  const delta = Math.min((time - previousTime) / 1000, 0.033);
  previousTime = time;
  update(delta);

  drawSky();
  drawCity();
  drawRoad();

  const sortedObjects = [...objects].sort((a, b) => b.z - a.z);
  for (const object of sortedObjects) {
    if (object.type === "obstacle") drawObstacle(object);
    else if (!object.collected) drawGem(object);
  }

  drawPlayer();
  drawParticles();
  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
