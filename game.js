(() => {
  const canvas = document.getElementById("court");
  const ctx = canvas.getContext("2d");

  const W = 800;
  const H = 480;
  const WIN_SCORE = 7;

  const paddle = {
    w: 14,
    h: 86,
    speed: 540,
    cpuSpeed: 315,
    demoSpeed: 250,
  };

  const LEFT_X = 42;
  const RIGHT_X = W - 42;

  const FONT = {
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
    "0": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
    "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
    H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  };

  const keys = new Set();
  const player = { y: H / 2, aim: H / 2, think: 0, bias: 0 };
  const cpu = { y: H / 2, aim: H / 2, think: 0, bias: 0 };
  const ball = {
    x: W / 2,
    y: H / 2,
    vx: 0,
    vy: 0,
    size: 12,
    speed: 340,
    waiting: true,
    serveTimer: 0.6,
    serveDir: 1,
  };
  const state = {
    mode: "title",
    playerScore: 0,
    cpuScore: 0,
    winner: "",
    flash: 0,
    shake: 0,
  };

  let last = performance.now();
  let clock = 0;
  let prevVx = 0;
  let audioCtx = null;

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function fit() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  }

  function unlockAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === "suspended") audioCtx.resume();
  }

  function beep(freq, dur, gain) {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(freq, t);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp);
    amp.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  function fanfare(win) {
    const notes = win ? [523, 659, 784, 1046] : [330, 277, 220, 165];
    notes.forEach((freq, i) => {
      setTimeout(() => beep(freq, 0.14, 0.045), i * 130);
    });
  }

  function resetBall(dir) {
    ball.x = W / 2;
    ball.y = H / 2 + (Math.random() * 80 - 40);
    ball.vx = 0;
    ball.vy = 0;
    ball.speed = 340;
    ball.waiting = true;
    ball.serveTimer = 0.75;
    ball.serveDir = dir;
    prevVx = 0;
  }

  function launch() {
    const angle = (Math.random() * 0.7 - 0.35);
    ball.speed = 340;
    ball.vx = Math.cos(angle) * ball.speed * ball.serveDir;
    ball.vy = Math.sin(angle) * ball.speed;
    ball.waiting = false;
  }

  function resetMatch(mode) {
    state.mode = mode;
    state.playerScore = 0;
    state.cpuScore = 0;
    state.winner = "";
    player.y = H / 2;
    cpu.y = H / 2;
    resetBall(Math.random() < 0.5 ? 1 : -1);
  }

  function onSpace() {
    unlockAudio();
    if (state.mode === "title" || state.mode === "over") {
      resetMatch("play");
      return;
    }
    state.mode = state.mode === "pause" ? "play" : "pause";
  }

  function award(who) {
    const playerScored = who === "player";
    beep(playerScored ? 740 : 196, 0.12, 0.05);
    state.flash = 0.28;
    state.shake = 7;
    if (state.mode !== "play") {
      if (playerScored) state.playerScore += 1;
      else state.cpuScore += 1;
      if (state.playerScore >= WIN_SCORE || state.cpuScore >= WIN_SCORE) {
        state.playerScore = 0;
        state.cpuScore = 0;
      }
      resetBall(playerScored ? 1 : -1);
      return;
    }

    if (playerScored) state.playerScore += 1;
    else state.cpuScore += 1;
    if (state.playerScore >= WIN_SCORE || state.cpuScore >= WIN_SCORE) {
      state.mode = "over";
      state.winner = playerScored ? "player" : "cpu";
      ball.waiting = true;
      ball.vx = 0;
      ball.vy = 0;
      fanfare(playerScored);
      return;
    }
    resetBall(playerScored ? 1 : -1);
  }

  function predict(targetX, bias) {
    const minY = ball.size / 2 + 4;
    const maxY = H - ball.size / 2 - 4;
    if (ball.waiting || Math.abs(ball.vx) < 20) return H / 2;
    if ((targetX - ball.x) * ball.vx <= 0) return H / 2;
    let y = ball.y;
    let vy = ball.vy;
    let time = (targetX - ball.x) / ball.vx;
    for (let i = 0; i < 8 && time > 0; i += 1) {
      y = clamp(y, minY, maxY);
      if (Math.abs(vy) < 1) break;
      const bound = vy > 0 ? maxY : minY;
      const tHit = (bound - y) / vy;
      if (tHit < 0 || tHit >= time) {
        y += vy * time;
        break;
      }
      y = bound;
      vy *= -1;
      time -= tHit;
    }
    return clamp(y + bias, minY, maxY);
  }

  function steer(pad, dest, speed, dt) {
    const minY = paddle.h / 2;
    const maxY = H - paddle.h / 2;
    const dy = dest - pad.y;
    if (Math.abs(dy) > 8) {
      pad.y += clamp(dy, -speed * dt, speed * dt);
    }
    pad.y = clamp(pad.y, minY, maxY);
  }

  function think(pad, targetX, interval, dt) {
    pad.think -= dt;
    if (pad.think <= 0) {
      pad.think = interval;
      pad.aim = predict(targetX, pad.bias);
    }
  }

  function hitPaddle(px, py, incoming) {
    if (incoming < 0 && ball.vx >= 0) return false;
    if (incoming > 0 && ball.vx <= 0) return false;
    const halfW = paddle.w / 2;
    const halfH = paddle.h / 2;
    const b = ball.size / 2;
    const left = px - halfW;
    const right = px + halfW;
    const top = py - halfH;
    const bottom = py + halfH;
    if (ball.x + b < left || ball.x - b > right || ball.y + b < top || ball.y - b > bottom) {
      return false;
    }
    const offset = clamp((ball.y - py) / halfH, -1, 1);
    const angle = offset * 0.95;
    ball.speed = Math.min(680, ball.speed + 18);
    const vxSign = incoming < 0 ? 1 : -1;
    ball.vx = vxSign * Math.cos(angle) * ball.speed;
    ball.vy = Math.sin(angle) * ball.speed;
    ball.x = incoming < 0 ? right + b + 1 : left - b - 1;
    beep(420 + Math.abs(offset) * 280, 0.045, 0.04);
    return true;
  }

  function updateBall(dt) {
    if (ball.waiting) {
      ball.serveTimer -= dt;
      if (ball.serveTimer <= 0 && state.mode !== "over") launch();
      return;
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    const b = ball.size / 2;
    if (ball.y < b) {
      ball.y = b;
      ball.vy = Math.abs(ball.vy);
      beep(230, 0.04, 0.03);
    } else if (ball.y > H - b) {
      ball.y = H - b;
      ball.vy = -Math.abs(ball.vy);
      beep(230, 0.04, 0.03);
    }

    hitPaddle(LEFT_X, player.y, -1);
    hitPaddle(RIGHT_X, cpu.y, 1);

    if (prevVx <= 0 && ball.vx > 0) cpu.bias = (Math.random() - 0.5) * 64;
    if (prevVx >= 0 && ball.vx < 0) player.bias = (Math.random() - 0.5) * 90;
    prevVx = ball.vx;

    if (ball.x < -24) award("cpu");
    else if (ball.x > W + 24) award("player");
  }

  function update(dt) {
    state.flash = Math.max(0, state.flash - dt * 1.4);
    state.shake = Math.max(0, state.shake - dt * 36);

    if (state.mode === "play") {
      let dir = 0;
      if (keys.has("ArrowUp")) dir -= 1;
      if (keys.has("ArrowDown")) dir += 1;
      player.y = clamp(player.y + dir * paddle.speed * dt, paddle.h / 2, H - paddle.h / 2);
    } else if (state.mode === "title") {
      think(player, LEFT_X + paddle.w, 0.12, dt);
      steer(player, player.aim, paddle.demoSpeed, dt);
    }

    if (state.mode === "play" || state.mode === "title") {
      think(cpu, RIGHT_X - paddle.w, 0.08, dt);
      steer(cpu, cpu.aim, paddle.cpuSpeed, dt);
      updateBall(dt);
    }
  }

  function drawText(text, x, y, scale, align, color) {
    const glyphW = 6 * scale;
    const width = (text.length * 6 - 1) * scale;
    let cx = x;
    if (align === "center") cx = x - width / 2;
    if (align === "right") cx = x - width;
    ctx.fillStyle = color;
    for (const ch of text) {
      const rows = FONT[ch] || FONT[" "];
      for (let r = 0; r < 7; r += 1) {
        for (let c = 0; c < 5; c += 1) {
          if (rows[r][c] === "1") ctx.fillRect(cx + c * scale, y + r * scale, scale, scale);
        }
      }
      cx += glyphW;
    }
  }

  function drawPaddle(x, y) {
    const left = Math.round(x - paddle.w / 2);
    const top = Math.round(y - paddle.h / 2);
    ctx.fillStyle = "#edffd2";
    ctx.fillRect(left, top, paddle.w, paddle.h);
    ctx.fillStyle = "rgba(120, 190, 70, 0.9)";
    ctx.fillRect(left, top, 3, paddle.h);
  }

  function draw() {
    fit();
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#07140c";
    ctx.fillRect(0, 0, W, H);

    if (state.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }

    ctx.fillStyle = "rgba(190, 255, 140, 0.45)";
    let gapTop = null;
    let gapBottom = null;
    if (state.mode === "title") {
      gapTop = 155;
      gapBottom = 390;
    } else if (state.mode === "pause") {
      gapTop = 215;
      gapBottom = 325;
    } else if (state.mode === "over") {
      gapTop = 195;
      gapBottom = 330;
    }
    for (let y = 16; y < H - 8; y += 24) {
      if (gapTop != null && y + 12 > gapTop && y < gapBottom) continue;
      ctx.fillRect(W / 2 - 2, y, 4, 12);
    }

    ctx.strokeStyle = "rgba(180, 255, 130, 0.28)";
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    const bright = "#e7ffc4";
    const dim = "#7dcc68";
    drawText("YOU", W * 0.25, 28, 2, "center", dim);
    drawText("CPU", W * 0.75, 28, 2, "center", dim);
    drawText(String(state.playerScore), W * 0.25, 52, 5, "center", bright);
    drawText(String(state.cpuScore), W * 0.75, 52, 5, "center", bright);

    drawPaddle(LEFT_X, player.y);
    drawPaddle(RIGHT_X, cpu.y);

    const showBall = state.mode !== "over" && (!ball.waiting || Math.floor(clock * 6) % 2 === 0);
    if (showBall) {
      ctx.fillStyle = "#f4ffe8";
      ctx.fillRect(
        Math.round(ball.x - ball.size / 2),
        Math.round(ball.y - ball.size / 2),
        ball.size,
        ball.size
      );
    }

    const blink = Math.floor(clock * 2) % 2 === 0;
    if (state.mode === "title") {
      drawText("PONG", W / 2, 168, 8, "center", bright);
      drawText("YOU VS CPU", W / 2, 250, 3, "center", dim);
      if (blink) drawText("PRESS SPACE", W / 2, 310, 3, "center", bright);
      drawText("FIRST TO 7", W / 2, 360, 2, "center", dim);
    } else if (state.mode === "pause") {
      drawText("PAUSED", W / 2, 230, 5, "center", bright);
      if (blink) drawText("PRESS SPACE", W / 2, 290, 2, "center", dim);
    } else if (state.mode === "over") {
      drawText(state.winner === "player" ? "YOU WIN" : "CPU WINS", W / 2, 210, 5, "center", bright);
      if (blink) drawText("PRESS SPACE", W / 2, 280, 3, "center", dim);
    }

    if (state.flash > 0) {
      ctx.fillStyle = `rgba(220, 255, 190, ${state.flash})`;
      ctx.fillRect(-20, -20, W + 40, H + 40);
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps;
    for (let i = 0; i < steps; i += 1) update(h);
    draw();
    requestAnimationFrame(frame);
  }

  window.addEventListener("keydown", (event) => {
    if (event.key === "ArrowUp" || event.key === "ArrowDown" || event.key === " ") {
      event.preventDefault();
    }
    keys.add(event.key);
    if (event.repeat) return;
    if (event.key === " " || event.key === "Spacebar") onSpace();
    else if ((event.key === "ArrowUp" || event.key === "ArrowDown") && state.mode === "title") {
      unlockAudio();
      resetMatch("play");
    }
  });

  window.addEventListener("keyup", (event) => {
    keys.delete(event.key);
  });

  window.addEventListener("blur", () => {
    keys.clear();
    if (state.mode === "play") state.mode = "pause";
  });

  window.addEventListener("resize", fit);
  resetBall(1);
  fit();
  requestAnimationFrame(frame);
})();
