import { SynthAudio } from "./audio.js";

const SIGNAL_META = {
  SIG_0: { icon: "📡", label: "SIG_0", color: "#38bdf8" },
  SIG_1: { icon: "📡", label: "SIG_1", color: "#facc15" },
  SIG_2: { icon: "📡", label: "SIG_2", color: "#fb923c" },
  SIG_3: { icon: "📡", label: "SIG_3", color: "#34d399" },
  SIG_4: { icon: "📡", label: "SIG_4", color: "#60a5fa" },
  SIG_5: { icon: "📡", label: "SIG_5", color: "#c084fc" },
  // Legacy replay compatibility
  HERE: { icon: "✋", label: "要球", color: "#38bdf8" },
  THROUGH: { icon: "⚡", label: "直塞", color: "#facc15" },
  PRESS: { icon: "🎯", label: "逼搶", color: "#fb923c" },
  FALLBACK: { icon: "🛡️", label: "回防", color: "#34d399" },
  SWITCH: { icon: "🔀", label: "轉移", color: "#60a5fa" },
  BLUFF: { icon: "🎭", label: "誘敵", color: "#c084fc" },
};

const TEAM_COLORS = ["#2563eb", "#ef4444"];
const TEAM_LIGHT = ["#93c5fd", "#fca5a5"];

const canvas = document.getElementById("pitchCanvas");
const ctx = canvas.getContext("2d");
const audio = new SynthAudio();

// DOM references
const teamANameEl = document.getElementById("teamAName");
const teamBNameEl = document.getElementById("teamBName");
const scoreAEl = document.getElementById("scoreA");
const scoreBEl = document.getElementById("scoreB");
const halfTagEl = document.getElementById("halfTag");
const clockTimeEl = document.getElementById("clockTime");
const shootoutTagEl = document.getElementById("shootoutTag");
const stallBanner = document.getElementById("stallBanner");
const stallText = document.getElementById("stallText");
const stallFill = document.getElementById("stallFill");
const centerBanner = document.getElementById("centerBanner");
const modeBadge = document.getElementById("modeBadge");
const tickerText = document.getElementById("tickerText");
const btnPlayPause = document.getElementById("btnPlayPause");
const btnPrevGoal = document.getElementById("btnPrevGoal");
const btnNextGoal = document.getElementById("btnNextGoal");
const speedSelect = document.getElementById("speedSelect");
const frameCounter = document.getElementById("frameCounter");
const timelineSlider = document.getElementById("timelineSlider");
const bookmarkLayer = document.getElementById("bookmarkLayer");
const replaySelect = document.getElementById("replaySelect");
const fileInput = document.getElementById("fileInput");
const squadASelect = document.getElementById("squadASelect");
const squadBSelect = document.getElementById("squadBSelect");
const seedInput = document.getElementById("seedInput");
const overtimeCheck = document.getElementById("overtimeCheck");
const livePaceSelect = document.getElementById("livePaceSelect");
const btnStartLive = document.getElementById("btnStartLive");
const wsStatus = document.getElementById("wsStatus");
const topActions = document.getElementById("topActions");
const btnVision = document.getElementById("btnVision");
const btnSignals = document.getElementById("btnSignals");
const btnTags = document.getElementById("btnTags");
const btnActionCam = document.getElementById("btnActionCam");
const btnSpecTools = document.getElementById("btnSpecTools");
const btnSpectator = document.getElementById("btnSpectator");
const btnFullscreen = document.getElementById("btnFullscreen");
const btnMute = document.getElementById("btnMute");
const btnStats = document.getElementById("btnStats");
const statsModal = document.getElementById("statsModal");
const btnCloseStats = document.getElementById("btnCloseStats");
const statsBody = document.getElementById("statsBody");
const modeTagEl = document.getElementById("modeTag");
const btnHub = document.getElementById("btnHub");
const hubModal = document.getElementById("hubModal");
const btnCloseHub = document.getElementById("btnCloseHub");
const hubTotalBadge = document.getElementById("hubTotalBadge");
const highlightsGrid = document.getElementById("highlightsGrid");
const filterSeries = document.getElementById("filterSeries");
const filterTeam = document.getElementById("filterTeam");
const filterMode = document.getElementById("filterMode");
const filterTag = document.getElementById("filterTag");
const sortMatches = document.getElementById("sortMatches");
const filterSearch = document.getElementById("filterSearch");
const matchListMeta = document.getElementById("matchListMeta");
const allMatchesList = document.getElementById("allMatchesList");
const btnLoadMore = document.getElementById("btnLoadMore");
const standingsWrap = document.getElementById("standingsWrap");
const dropZone = document.getElementById("dropZone");
const dropOverlay = document.getElementById("dropOverlay");

// App state
const state = {
  mode: "idle", // "idle" | "replay" | "live"
  header: null,
  frames: [],
  summary: null,
  frameIdx: 0,
  playing: false,
  speed: 1.0,
  accumTime: 0,
  lastRafMs: 0,
  hitstopMs: 0,
  shake: 0,
  ballTrail: [],
  effects: [], // ripples, sparks, floating texts, signal rings, chamfer flashes
  showVision: false,
  showSignals: true,
  showTags: true,
  autoActionCam: true,
  spectatorMode: false,
  cam: { zoom: 1.0, x: 0.0, y: 0.0 },
  slowmo: {
    active: false,
    idx: 0,
    startIdx: 0,
    endIdx: 0,
    resumeIdx: 0,
    accum: 0,
    tag: "",
    impactIdx: -1,
    impactCard: null,
    freezeS: 0,
    freezeDone: false,
  },
  pendingSlowmo: null,
  replayedGoals: new Set(),
  selectedPlayer: { team: 0, slot: 4 },
  bannerTimer: 0,
  ws: null,
  wsPort: 8765,
  catalog: null,
  filteredMatches: [],
  renderLimit: 80,
  playerNames: [[], []],
  field: {
    length: 40.0,
    width: 24.0,
    chamfer: 5.5,
    goal_width: 5.6,
    goal_depth: 2.0,
    post_radius: 0.18,
    center_circle_radius: 4.5,
    penalty_box_depth: 6.0,
    penalty_box_width: 11.0,
  },
};

// Viewport world->canvas transform
let view = { scale: 20, ox: 500, oy: 300 };

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(300, Math.floor(rect.width * dpr));
  canvas.height = Math.max(200, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const w = rect.width;
  const h = rect.height;
  const totalW = state.field.length + state.field.goal_depth * 2 + 4.0;
  const totalH = state.field.width + 4.0;
  view.scale = Math.min(w / totalW, h / totalH);
  view.ox = w * 0.5;
  view.oy = h * 0.5;
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function wx(x) { return view.ox + x * view.scale; }
function wy(y) { return view.oy - y * view.scale; }
function sxToWorld(px) { return (px - view.ox) / view.scale; }
function syToWorld(py) { return (view.oy - py) / view.scale; }

// Unlock Web Audio on first gesture
window.addEventListener("pointerdown", () => audio.unlock(), { once: true });
window.addEventListener("keydown", () => audio.unlock(), { once: true });

// Format mm:ss
function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function showBanner(text, isOwnGoal = false, duration = 1.6) {
  centerBanner.textContent = text;
  centerBanner.className = `center-banner${isOwnGoal ? " own-goal" : ""}`;
  state.bannerTimer = duration;
}

function getTeamName(team) {
  return state.header?.team_names?.[team] || (team === 0 ? "BLUE" : "RED");
}

function getPlayerName(team, slot) {
  return state.playerNames[team]?.[slot] || `#${slot}`;
}

function applyHeader(header) {
  state.header = header;
  if (header.config?.field) {
    state.field = { ...state.field, ...header.config.field };
    resizeCanvas();
  }
  teamANameEl.textContent = header.team_names?.[0] || "BLUE";
  teamBNameEl.textContent = header.team_names?.[1] || "RED";
  const pCount = (header.players || []).length;
  const isRocket = Boolean(header.config?.energy?.enabled);
  if (modeTagEl && (pCount === 6 || pCount === 8 || pCount === 10)) {
    modeTagEl.textContent = isRocket ? `${pCount / 2}v${pCount / 2} ROCKET` : `${pCount / 2}v${pCount / 2} AI`;
  }
  state.playerNames = [[], []];
  for (const p of header.players || []) {
    state.playerNames[p.team][p.slot] = p.name;
  }
}

function processFrameEvents(frame, playAudio = true) {
  const events = frame.ev || [];
  const clockStr = formatClock(frame.rem);

  for (const ev of events) {
    const t = ev.type;
    if (t === "kick") {
      if (ev.dash_kick) {
        if (playAudio) audio.playPowerKick(ev.power, true);
        state.shake = Math.max(state.shake, 10.5);
        if (!state.slowmo.active) state.hitstopMs = Math.max(state.hitstopMs, 55);
        state.effects.push({ kind: "shockwave", x: ev.x, y: ev.y, color: "#38bdf8", maxR: 8.2, lw: 5.0, life: 0.52, maxLife: 0.52 });
        state.effects.push({ kind: "shockwave", x: ev.x, y: ev.y, color: "#fde047", maxR: 5.4, lw: 3.6, life: 0.38, maxLife: 0.38 });
        state.effects.push({ kind: "shockwave", x: ev.x, y: ev.y, color: "#ffffff", maxR: 3.0, lw: 3.0, life: 0.24, maxLife: 0.24 });
        state.effects.push({ kind: "spark", x: ev.x, y: ev.y, color: "#38bdf8", rays: 16, scale: 2.2, life: 0.52, maxLife: 0.52 });
        state.effects.push({ kind: "float_text", x: ev.x, y: ev.y + 1.1, text: "⚡ ROCKET BLAST!", color: "#38bdf8", size: 18, life: 0.95, maxLife: 0.95 });
      } else if (ev.boost_kick) {
        if (playAudio) audio.playPowerKick(ev.power, false);
        state.shake = Math.max(state.shake, 7.5);
        if (!state.slowmo.active) state.hitstopMs = Math.max(state.hitstopMs, 32);
        state.effects.push({ kind: "shockwave", x: ev.x, y: ev.y, color: "#fb923c", maxR: 6.2, lw: 4.5, life: 0.45, maxLife: 0.45 });
        state.effects.push({ kind: "shockwave", x: ev.x, y: ev.y, color: "#fef08a", maxR: 3.8, lw: 3.0, life: 0.32, maxLife: 0.32 });
        state.effects.push({ kind: "spark", x: ev.x, y: ev.y, color: "#fb923c", rays: 12, scale: 1.65, life: 0.42, maxLife: 0.42 });
        state.effects.push({ kind: "float_text", x: ev.x, y: ev.y + 0.95, text: "🔥 POWER SHOT!", color: "#fb923c", size: 16, life: 0.80, maxLife: 0.80 });
      } else {
        if (playAudio) audio.playKick(ev.power);
        if (ev.power >= 0.82) state.shake = Math.max(state.shake, 4.5);
      }
      state.effects.push({ kind: "kick_flash", x: ev.x, y: ev.y, power: ev.power, team: ev.team, life: 0.25, maxLife: 0.25 });
    } else if (t === "dash") {
      if (playAudio) audio.playDash();
      state.shake = Math.max(state.shake, 3.6);
      state.effects.push({ kind: "dash_ring", x: ev.x, y: ev.y, dx: ev.dx || 1, dy: ev.dy || 0, team: ev.team, life: 0.45, maxLife: 0.45 });
      state.effects.push({ kind: "shockwave", x: ev.x, y: ev.y, color: "#38bdf8", maxR: 5.0, lw: 3.6, life: 0.38, maxLife: 0.38 });
      state.effects.push({ kind: "spark", x: ev.x, y: ev.y, color: "#bae6fd", rays: 10, scale: 1.35, life: 0.32, maxLife: 0.32 });
    } else if (t === "orb_pickup") {
      if (playAudio) audio.playOrbPickup();
      state.effects.push({ kind: "shockwave", x: ev.x, y: ev.y, color: "#facc15", maxR: 5.6, lw: 4.5, life: 0.50, maxLife: 0.50 });
      state.effects.push({ kind: "shockwave", x: ev.x, y: ev.y, color: "#fef08a", maxR: 3.2, lw: 3.2, life: 0.34, maxLife: 0.34 });
      state.effects.push({ kind: "spark", x: ev.x, y: ev.y, color: "#fde047", rays: 12, scale: 1.75, life: 0.48, maxLife: 0.48 });
      state.effects.push({ kind: "float_text", x: ev.x, y: ev.y + 0.9, text: `+${Math.round(ev.orb_energy || 50)}⚡`, color: "#fde047", size: 18, life: 0.90, maxLife: 0.90 });
    } else if (t === "kick_whiff") {
      if (playAudio) audio.playWhiff();
    } else if (t === "wall_bounce") {
      const isChamfer = ev.kind === "chamfer";
      if (playAudio && ev.dv > 3.5) audio.playWallBounce(ev.dv, isChamfer);
      state.effects.push({ kind: "wall_ripple", x: ev.x, y: ev.y, isChamfer, life: 0.35, maxLife: 0.35 });
    } else if (t === "post_clang") {
      if (playAudio) audio.playPostClang(ev.speed);
      state.shake = Math.max(state.shake, 6.5);
      state.hitstopMs = 33;
      state.effects.push({ kind: "spark", x: ev.x, y: ev.y, life: 0.55, maxLife: 0.55 });
      state.effects.push({ kind: "float_text", x: ev.x, y: ev.y + 1.0, text: "CLANG!", color: "#facc15", life: 0.9, maxLife: 0.9 });
      tickerText.textContent = `[${clockStr}] 💥 門柱救險！(球速 ${ev.speed} m/s)`;
    } else if (t === "player_bump") {
      if (playAudio) audio.playBodyBump(ev.speed);
    } else if (t === "deadlock_pop") {
      if (playAudio) audio.playWhistle(0.18);
      state.effects.push({ kind: "shockwave", x: ev.x, y: ev.y, color: "#38bdf8", life: 0.65, maxLife: 0.65 });
      state.effects.push({ kind: "float_text", x: ev.x, y: ev.y + 1.1, text: "⚡ 爭球彈開!", color: "#38bdf8", life: 1.0, maxLife: 1.0 });
      tickerText.textContent = `[${clockStr}] ⚡ 門前卡球死鎖，系統震盪彈開！`;
    } else if (t === "box_camping_penalty") {
      if (playAudio) audio.playWhistle(0.14);
      state.effects.push({ kind: "float_text", x: ev.x, y: ev.y + 1.0, text: "🚫 禁區違例!", color: "#f87171", life: 0.9, maxLife: 0.9 });
      tickerText.textContent = `[${clockStr}] 🚫 ${getTeamName(ev.team)} #${ev.slot} 雙門神滯留禁區超時，被強制推離！`;
    } else if (t === "stall_violation") {
      if (playAudio) audio.playWhistle(0.32);
      tickerText.textContent = `[${clockStr}] ⏱️ ${getTeamName(ev.team)} 消極拖延 18 秒違例！球權交給 ${getTeamName(ev.awarded_to)}！`;
      showBanner("消極拖延違例！換邊開球", false, 1.3);
    } else if (t === "signal") {
      const intercepted = (ev.intercepted_by || []).length > 0;
      if (playAudio) audio.playSignal(ev.team, ev.code, intercepted);
      state.effects.push({
        kind: "signal_ring",
        x: ev.x,
        y: ev.y,
        range: ev.range,
        team: ev.team,
        slot: ev.slot,
        code: ev.code,
        dir_sector: ev.dir_sector,
        intercepted_by: ev.intercepted_by || [],
        bluff_exposed_to: ev.bluff_exposed_to || [],
        life: 1.15,
        maxLife: 1.15,
      });
      if (ev.code === "BLUFF" && intercepted) {
        const exposed = (ev.bluff_exposed_to || []).length;
        tickerText.textContent = exposed > 0
          ? `[${clockStr}] 👁️ ${getTeamName(ev.team)} #${ev.slot} 假暗號被近距離識破！`
          : `[${clockStr}] 🎭 ${getTeamName(ev.team)} #${ev.slot} 放出假暗號，成功誘騙對手攔截！`;
      }
    } else if (t === "goal") {
      if (playAudio) audio.playGoal(ev.own_goal);
      state.shake = Math.max(state.shake, 8.0);
      const sTeam = getTeamName(ev.scoring_team);
      if (ev.own_goal) {
        const cTeam = getTeamName(1 - ev.scoring_team);
        const who = ev.scorer_slot != null ? `#${ev.scorer_slot}` : "";
        showBanner(`💀 驚天烏龍球!! ${cTeam} ${who}`, true, 1.9);
        tickerText.textContent = `[${clockStr}] 💀 爆笑烏龍！${cTeam} ${who} 把球送進自家大門！(${ev.score[0]}-${ev.score[1]})`;
      } else {
        const who = ev.scorer_slot != null ? `#${ev.scorer_slot} (${getPlayerName(ev.scoring_team, ev.scorer_slot)})` : "";
        showBanner(`⚽ GOAL!! ${sTeam}`, false, 1.6);
        tickerText.textContent = `[${clockStr}] ⚽ ${sTeam} ${who} 破門得分！比分 ${ev.score[0]} - ${ev.score[1]}`;
      }
      // Schedule automatic 2.15x zoom 0.22x slow-mo instant replay + final-kick freeze card!
      if (
        state.mode === "replay" &&
        state.autoActionCam &&
        !state.slowmo.active &&
        state.speed <= 2.0 &&
        !state.replayedGoals.has(state.frameIdx)
      ) {
        state.replayedGoals.add(state.frameIdx);
        const info = extractGoalImpactInfo(state.frameIdx, ev);
        state.pendingSlowmo = {
          goalIdx: state.frameIdx,
          delayS: 0.65,
          tag: info.tag,
          impactIdx: info.impactIdx,
          impactCard: info.card,
        };
      }
    } else if (t === "halftime") {
      if (playAudio) audio.playWhistle(0.35);
      showBanner("半場換邊", false, 1.3);
      tickerText.textContent = `🔔 半場結束！雙方交換攻防半場 (${ev.score[0]} - ${ev.score[1]})`;
    } else if (t === "overtime_start") {
      if (playAudio) audio.playWhistle(0.4);
      showBanner("🔥 黃金進球加時賽！", false, 1.6);
      tickerText.textContent = `🔥 進入 60 秒突然死亡黃金進球加時賽！`;
    } else if (t === "shootout_start") {
      if (playAudio) audio.playWhistle(0.4);
      showBanner("🎯 1v1 單刀點球大戰！", false, 1.6);
      tickerText.textContent = `🎯 進入 3 輪 1v1 單刀點球對決！`;
    } else if (t === "match_end") {
      if (playAudio) audio.playWhistle(0.5);
      const wName = ev.winner == null ? "雙方握手言和！" : `🏆 ${getTeamName(ev.winner)} 獲勝！`;
      showBanner(wName, false, 2.5);
      tickerText.textContent = `🏁 終場哨響！${wName}`;
    }
  }
}

function updateHUD(frame) {
  if (!frame) return;
  scoreAEl.textContent = frame.score[0];
  scoreBEl.textContent = frame.score[1];
  clockTimeEl.textContent = formatClock(frame.rem);

  if (frame.phase === "shootout") {
    halfTagEl.textContent = "SHOOTOUT";
  } else if (frame.half === 3) {
    halfTagEl.textContent = "GOLDEN OT";
  } else {
    halfTagEl.textContent = frame.half === 1 ? "1ST HALF" : "2ND HALF";
  }

  if (frame.so) {
    shootoutTagEl.classList.remove("hidden");
    shootoutTagEl.textContent = `SO ${frame.so[0]} - ${frame.so[1]}`;
  } else {
    shootoutTagEl.classList.add("hidden");
  }

  if (frame.stall && frame.stall[1] >= 10.0) {
    stallBanner.classList.remove("hidden");
    const teamName = getTeamName(frame.stall[0]);
    const rem = Math.max(0, 18.0 - frame.stall[1]).toFixed(1);
    stallText.textContent = `⚠️ ${teamName} 己方半場控球過久！剩餘 ${rem}s 將判消極違例`;
    stallFill.style.width = `${Math.min(100, (frame.stall[1] / 18.0) * 100)}%`;
  } else {
    stallBanner.classList.add("hidden");
  }

  if (state.mode === "replay") {
    timelineSlider.value = state.frameIdx;
    frameCounter.textContent = `${state.frameIdx + 1} / ${state.frames.length}`;
  } else if (state.mode === "live") {
    frameCounter.textContent = `TICK ${frame.t}`;
  }
}

// ==========================================
// Canvas Renderer
// ==========================================
function drawPitch(frame) {
  const f = state.field;
  const hl = f.length * 0.5;
  const hw = f.width * 0.5;
  const c = f.chamfer;
  const hg = f.goal_width * 0.5;
  const gd = f.goal_depth;
  const xc = hl - c;
  const yc = hw - c;

  const verts = [
    [xc, hw], [-xc, hw], [-hl, yc], [-hl, -yc],
    [-xc, -hw], [xc, -hw], [hl, -yc], [hl, yc],
  ];

  // Clear canvas
  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Apply smooth 2D broadcast action camera zoom (for slow-mo instant replay!)
  if (state.cam.zoom > 1.003) {
    const dpr = window.devicePixelRatio || 1;
    const cw = canvas.width / dpr;
    const ch = canvas.height / dpr;
    const fx = wx(state.cam.x);
    const fy = wy(state.cam.y);
    ctx.translate(cw * 0.5, ch * 0.5);
    ctx.scale(state.cam.zoom, state.cam.zoom);
    ctx.translate(-fx, -fy);
  }

  // Apply micro screen shake
  if (state.shake > 0.1) {
    const dx = (Math.random() - 0.5) * state.shake * 2;
    const dy = (Math.random() - 0.5) * state.shake * 2;
    ctx.translate(dx, dy);
  }

  // 1. Recessed Goal Nets (behind octagon)
  for (const side of [-1, 1]) {
    const x0 = side > 0 ? hl : -(hl + gd);
    const rx = wx(x0);
    const ry = wy(hg);
    const rw = gd * view.scale;
    const rh = f.goal_width * view.scale;
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.fillRect(rx, ry, rw, rh);
    // Net mesh pattern
    ctx.strokeStyle = "rgba(226, 232, 240, 0.22)";
    ctx.lineWidth = 1;
    const step = Math.max(6, 0.45 * view.scale);
    ctx.beginPath();
    for (let gx = rx; gx <= rx + rw; gx += step) {
      ctx.moveTo(gx, ry);
      ctx.lineTo(gx, ry + rh);
    }
    for (let gy = ry; gy <= ry + rh; gy += step) {
      ctx.moveTo(rx, gy);
      ctx.lineTo(rx + rw, gy);
    }
    ctx.stroke();

    // Goal frame outer border
    ctx.strokeStyle = side > 0 ? "#cbd5e1" : "#cbd5e1";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(rx, ry, rw, rh);
  }

  // 2. Clipped Octagonal Turf with mowed grass bands
  ctx.save();
  ctx.beginPath();
  verts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(wx(x), wy(y)) : ctx.lineTo(wx(x), wy(y))));
  ctx.closePath();
  ctx.clip();

  const stripes = 10;
  const sw = f.length / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#1b5e3a" : "#1f6a42";
    ctx.fillRect(wx(-hl + i * sw), wy(hw), sw * view.scale + 1, f.width * view.scale + 1);
  }

  // Subtle side attack direction watermarks
  if (frame?.atk) {
    ctx.font = `800 ${Math.max(12, view.scale * 1.1)}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const leftDef = frame.atk[0] === 1 ? 0 : 1;
    const rightDef = 1 - leftDef;
    ctx.fillStyle = leftDef === 0 ? "rgba(59,130,246,0.14)" : "rgba(239,68,68,0.14)";
    ctx.fillText(getTeamName(leftDef), wx(-10), wy(0));
    ctx.fillStyle = rightDef === 0 ? "rgba(59,130,246,0.14)" : "rgba(239,68,68,0.14)";
    ctx.fillText(getTeamName(rightDef), wx(10), wy(0));
  }

  // Chalk lines: halfway, center circle, penalty boxes
  ctx.strokeStyle = "rgba(226, 245, 234, 0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(wx(0), wy(hw));
  ctx.lineTo(wx(0), wy(-hw));
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(wx(0), wy(0), f.center_circle_radius * view.scale, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(226, 245, 234, 0.85)";
  ctx.beginPath();
  ctx.arc(wx(0), wy(0), 0.22 * view.scale, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes
  const pbd = f.penalty_box_depth;
  const pbw = f.penalty_box_width;
  ctx.strokeRect(wx(-hl), wy(pbw * 0.5), pbd * view.scale, pbw * view.scale);
  ctx.strokeRect(wx(hl - pbd), wy(pbw * 0.5), pbd * view.scale, pbw * view.scale);

  // Inner anti-double-keeper small box (5.0m x 8.4m) when enabled
  const rules = state.header?.config?.rules;
  if (rules?.enable_box_occupancy_rule) {
    const dbd = rules.defensive_box_depth || 5.0;
    const dbhw = rules.defensive_box_half_width || 4.2;
    ctx.save();
    ctx.strokeStyle = "rgba(248, 113, 113, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(wx(-hl), wy(dbhw), dbd * view.scale, dbhw * 2 * view.scale);
    ctx.strokeRect(wx(hl - dbd), wy(dbhw), dbd * view.scale, dbhw * 2 * view.scale);
    ctx.restore();
  }

  // Optional Vision Cone overlay for selected player (clipped inside pitch)
  if (state.showVision && frame) {
    const sel = frame.p.find((pl) => pl[0] === state.selectedPlayer.team && pl[1] === state.selectedPlayer.slot);
    if (sel && sel[6] === 0) {
      const [team, , px, py, look] = sel;
      const cx = wx(px);
      const cy = wy(py);
      const visR = 24.0 * view.scale;
      const proxR = 5.5 * view.scale;
      const halfA = (65 * Math.PI) / 180;
      // Note: canvas Y is flipped, so world angle -> -angle in canvas!
      const cLook = -look;

      ctx.fillStyle = team === 0 ? "rgba(59, 130, 246, 0.14)" : "rgba(239, 68, 68, 0.14)";
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, visR, cLook - halfA, cLook + halfA);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = team === 0 ? "rgba(147, 197, 253, 0.45)" : "rgba(252, 165, 165, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.stroke();

      // 5.5m 360° proximity sense ring
      ctx.beginPath();
      ctx.arc(cx, cy, proxR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.restore();

  // 3. Outer Octagon Borders (normal walls in bright slate, 45° CHAMFERS in glowing amber!)
  const drawSeg = (x1, y1, x2, y2, color, lw) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(wx(x1), wy(y1));
    ctx.lineTo(wx(x2), wy(y2));
    ctx.stroke();
  };

  // Sidelines & end-walls (excluding goal openings)
  drawSeg(-xc, hw, xc, hw, "#94a3b8", 3.5);
  drawSeg(-xc, -hw, xc, -hw, "#94a3b8", 3.5);
  drawSeg(hl, yc, hl, hg, "#94a3b8", 3.5);
  drawSeg(hl, -hg, hl, -yc, "#94a3b8", 3.5);
  drawSeg(-hl, yc, -hl, hg, "#94a3b8", 3.5);
  drawSeg(-hl, -hg, -hl, -yc, "#94a3b8", 3.5);

  // Dashed goal lines
  ctx.setLineDash([5, 5]);
  drawSeg(hl, hg, hl, -hg, "rgba(255,255,255,0.65)", 2);
  drawSeg(-hl, hg, -hl, -hg, "rgba(255,255,255,0.65)", 2);
  ctx.setLineDash([]);

  // 45° Chamfer bounce boards (highlighted amber!)
  const chamfers = [
    [xc, hw, hl, yc],
    [hl, -yc, xc, -hw],
    [-hl, yc, -xc, hw],
    [-xc, -hw, -hl, -yc],
  ];
  for (const [x1, y1, x2, y2] of chamfers) {
    drawSeg(x1, y1, x2, y2, "#f59e0b", 5);
  }

  // 4. Goalposts
  for (const [px, py] of [[hl, hg], [hl, -hg], [-hl, hg], [-hl, -hg]]) {
    ctx.fillStyle = "#f8fafc";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(wx(px), wy(py), Math.max(4, f.post_radius * view.scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (!frame) {
    ctx.restore();
    return;
  }

  // 5. Signal Rings & Interception Lines (under players)
  if (state.showSignals) {
    for (const ef of state.effects) {
      if (ef.kind !== "signal_ring") continue;
      const prog = 1 - ef.life / ef.maxLife;
      const r = ef.range * Math.min(1.0, prog * 2.2) * view.scale;
      const alpha = Math.max(0, (ef.life / ef.maxLife) * 0.55);
      const col = ef.code === "BLUFF" ? "#c084fc" : TEAM_COLORS[ef.team];

      ctx.strokeStyle = col;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(wx(ef.x), wy(ef.y), r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw dashed crimson eavesdrop lines to intercepting opponents!
      const oppTeam = 1 - ef.team;
      for (const oppSlot of ef.intercepted_by) {
        const opp = frame.p.find((pl) => pl[0] === oppTeam && pl[1] === oppSlot);
        if (!opp) continue;
        const exposed = ef.bluff_exposed_to.includes(oppSlot);
        ctx.strokeStyle = exposed ? "#34d399" : "#f43f5e";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(wx(ef.x), wy(ef.y));
        ctx.lineTo(wx(opp[2]), wy(opp[3]));
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.globalAlpha = Math.min(1, alpha * 1.8);
        ctx.font = "13px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(exposed ? "👁️" : "👂", wx(opp[2]), wy(opp[3]) - 18);
      }
      ctx.globalAlpha = 1;
    }
  }

  // 6. Wall ripples & shockwaves
  for (const ef of state.effects) {
    const alpha = Math.max(0, ef.life / ef.maxLife);
    if (ef.kind === "wall_ripple") {
      const r = (1 - alpha) * 1.8 * view.scale + 4;
      ctx.strokeStyle = ef.isChamfer ? `rgba(251, 191, 36, ${alpha})` : `rgba(226, 232, 240, ${alpha * 0.7})`;
      ctx.lineWidth = ef.isChamfer ? 3.5 : 2;
      ctx.beginPath();
      ctx.arc(wx(ef.x), wy(ef.y), r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ef.kind === "shockwave") {
      const maxR = ef.maxR || 4.5;
      const r = (1 - alpha) * maxR * view.scale + 8;
      ctx.strokeStyle = ef.color || "#38bdf8";
      ctx.globalAlpha = alpha;
      ctx.lineWidth = (ef.lw || 3.2) * (0.6 + 0.5 * alpha);
      ctx.beginPath();
      ctx.arc(wx(ef.x), wy(ef.y), r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (ef.kind === "dash_ring") {
      const r = (1 - alpha) * 4.2 * view.scale + 8;
      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.95})`;
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.arc(wx(ef.x), wy(ef.y), r, 0, Math.PI * 2);
      ctx.stroke();
      // 6 blazing white-cyan speed streaks behind dash origin
      const ang = Math.atan2(-(ef.dy || 0), ef.dx || 1);
      ctx.strokeStyle = `rgba(224, 242, 254, ${alpha * 0.95})`;
      ctx.lineWidth = 2.8;
      for (const off of [-0.7, -0.42, -0.15, 0.15, 0.42, 0.7]) {
        const sx = wx(ef.x) + Math.cos(ang + Math.PI / 2) * off * view.scale;
        const sy = wy(ef.y) + Math.sin(ang + Math.PI / 2) * off * view.scale;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - Math.cos(ang) * 2.8 * view.scale * alpha, sy - Math.sin(ang) * 2.8 * view.scale * alpha);
        ctx.stroke();
      }
    } else if (ef.kind === "dash_ghost") {
      const gRad = 0.55 * view.scale * (0.85 + 0.2 * alpha);
      ctx.fillStyle = `rgba(56, 189, 248, ${alpha * 0.48})`;
      ctx.strokeStyle = `rgba(186, 230, 253, ${alpha * 0.75})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(wx(ef.x), wy(ef.y), gRad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (ef.kind === "boost_spark") {
      const sRad = Math.max(2.0, (ef.r || 0.18) * view.scale * alpha);
      ctx.fillStyle = ef.color || "#fb923c";
      ctx.globalAlpha = alpha * 0.9;
      ctx.beginPath();
      ctx.arc(wx(ef.x), wy(ef.y), sRad, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (ef.kind === "spark") {
      const rays = ef.rays || 8;
      const sc = ef.scale || 1.0;
      ctx.strokeStyle = ef.color || "#facc15";
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3.2;
      for (let k = 0; k < rays; k++) {
        const a = (k * Math.PI * 2) / rays + (1 - alpha) * 0.5;
        const r1 = (1 - alpha) * 0.9 * sc * view.scale;
        const r2 = r1 + 1.35 * sc * view.scale * alpha;
        ctx.beginPath();
        ctx.moveTo(wx(ef.x) + Math.cos(a) * r1, wy(ef.y) + Math.sin(a) * r1);
        ctx.lineTo(wx(ef.x) + Math.cos(a) * r2, wy(ef.y) + Math.sin(a) * r2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  // 6.5 Arena Objects (V2.0 Energy Orbs — BIG glowing pickups!)
  if (frame.ao && frame.ao.length > 0) {
    const nowT = performance.now();
    const pulse = 0.5 + 0.5 * Math.sin(nowT * 0.008);
    const spinA = nowT * 0.0025;
    for (const ao of frame.ao) {
      const [, kind, ox, oy, orad, active, respS, respDur] = ao;
      if (kind !== "energy_orb") continue;
      const cx = wx(ox);
      const cy = wy(oy);
      const r = Math.max(9, orad * view.scale * 0.92);

      if (active) {
        // Large pulsing outer aura
        const auraR = r * (2.25 + pulse * 0.45);
        const grad = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, auraR);
        grad.addColorStop(0, "rgba(254, 240, 138, 1.0)");
        grad.addColorStop(0.45, "rgba(250, 204, 21, 0.65)");
        grad.addColorStop(0.75, "rgba(245, 158, 11, 0.25)");
        grad.addColorStop(1, "rgba(245, 158, 11, 0.0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
        ctx.fill();

        // Outer pulsing ring
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.55 + pulse * 0.4})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(cx, cy, r * (1.28 + pulse * 0.22), 0, Math.PI * 2);
        ctx.stroke();

        // Rotating 4-point star flare core
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(spinA);
        ctx.fillStyle = "#fef9c3";
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          const rad = k % 2 === 0 ? r * 1.15 : r * 0.48;
          if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        // Respawning socket + bold progress ring + countdown seconds
        ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
        ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const prog = respDur > 0 ? Math.max(0, Math.min(1, 1 - respS / respDur)) : 0;
        ctx.strokeStyle = "rgba(250, 204, 21, 0.92)";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.95, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
        ctx.stroke();

        ctx.fillStyle = "rgba(253, 224, 71, 0.9)";
        ctx.font = "800 9px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(Math.ceil(respS)), cx, cy + 0.5);
      }
    }
  }

  // 7. Ball Comet Trail
  if (state.ballTrail.length >= 2) {
    for (let i = 1; i < state.ballTrail.length; i++) {
      const prev = state.ballTrail[i - 1];
      const curr = state.ballTrail[i];
      if (Math.hypot(curr.x - prev.x, curr.y - prev.y) > 4.0) continue; // skip kickoff teleport
      const t = i / state.ballTrail.length;
      const spd = curr.spd;
      let col = `rgba(241, 245, 249, ${t * 0.35})`;
      if (spd >= 16) col = `rgba(251, 146, 60, ${t * 0.85})`;
      else if (spd >= 8) col = `rgba(56, 189, 248, ${t * 0.65})`;

      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.5, t * 0.55 * view.scale);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(wx(prev.x), wy(prev.y));
      ctx.lineTo(wx(curr.x), wy(curr.y));
      ctx.stroke();
    }
  }

  // 8. Players
  const pRad = 0.55 * view.scale;
  const energyMax = state.header?.config?.energy?.energy_max || 100.0;
  for (const pl of frame.p) {
    const [team, slot, px, py, look, cd, status, energy, flags] = pl;
    if (Math.abs(px) > 50) continue; // parked during shootout
    const cx = wx(px);
    const cy = wy(py);
    const isBoosting = Boolean(flags && (flags & 1));
    const isDashing = Boolean(flags && (flags & 2));
    const isRecovery = Boolean(flags && (flags & 4));

    // V2.0 MEGA Rocket Thruster Flame / Dash Aura (behind body)
    if (status === 0 && (isBoosting || isDashing)) {
      const backA = -look + Math.PI;
      const outerLen = (isDashing ? 2.85 : 2.05 + Math.random() * 0.55) * pRad;
      const innerLen = outerLen * 0.62;
      const drawCone = (len, spread, fillCol) => {
        const fTipX = cx + Math.cos(backA) * (pRad + len);
        const fTipY = cy + Math.sin(backA) * (pRad + len);
        const s1X = cx + Math.cos(backA + spread) * (pRad * 0.95);
        const s1Y = cy + Math.sin(backA + spread) * (pRad * 0.95);
        const s2X = cx + Math.cos(backA - spread) * (pRad * 0.95);
        const s2Y = cy + Math.sin(backA - spread) * (pRad * 0.95);
        ctx.fillStyle = fillCol;
        ctx.beginPath();
        ctx.moveTo(fTipX, fTipY);
        ctx.lineTo(s1X, s1Y);
        ctx.lineTo(s2X, s2Y);
        ctx.closePath();
        ctx.fill();
      };
      if (isDashing) {
        drawCone(outerLen, 0.65, "rgba(56, 189, 248, 0.88)");
        drawCone(innerLen, 0.38, "rgba(224, 242, 254, 0.95)");
        // Glowing electric halo around dashing player
        ctx.strokeStyle = "rgba(56, 189, 248, 0.95)";
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.arc(cx, cy, pRad + 6.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(cx, cy, pRad + 10.0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        drawCone(outerLen, 0.58, "rgba(249, 115, 22, 0.92)");
        drawCone(innerLen, 0.34, "rgba(254, 240, 138, 0.96)");
        // Warm boost aura ring
        ctx.strokeStyle = "rgba(251, 146, 60, 0.72)";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(cx, cy, pRad + 4.0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (status === 0 && isRecovery) {
      ctx.strokeStyle = "rgba(192, 132, 252, 0.82)";
      ctx.lineWidth = 2.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(cx, cy, pRad + 5.0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Selection ring if inspected
    if (state.showVision && state.selectedPlayer.team === team && state.selectedPlayer.slot === slot) {
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, pRad + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.arc(cx + 2, cy + 3, pRad, 0, Math.PI * 2);
    ctx.fill();

    // Directional Nose / Facing Wedge
    const noseAngle = -look;
    const tipX = cx + Math.cos(noseAngle) * (pRad + 5.5);
    const tipY = cy + Math.sin(noseAngle) * (pRad + 5.5);
    const leftX = cx + Math.cos(noseAngle + 0.45) * (pRad - 1);
    const leftY = cy + Math.sin(noseAngle + 0.45) * (pRad - 1);
    const rightX = cx + Math.cos(noseAngle - 0.45) * (pRad - 1);
    const rightY = cy + Math.sin(noseAngle - 0.45) * (pRad - 1);
    ctx.fillStyle = status === 0 ? "#f8fafc" : "#64748b";
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(leftX, leftY);
    ctx.lineTo(rightX, rightY);
    ctx.closePath();
    ctx.fill();

    // Body circle
    ctx.fillStyle = status === 0 ? TEAM_COLORS[team] : "#475569";
    ctx.beginPath();
    ctx.arc(cx, cy, pRad, 0, Math.PI * 2);
    ctx.fill();

    // Rim (Gold for Slot 0 GK)
    ctx.strokeStyle = slot === 0 ? "#facc15" : "#f8fafc";
    ctx.lineWidth = slot === 0 ? 2.6 : 1.6;
    ctx.stroke();

    // Kick cooldown recovery arc
    if (cd > 0.01) {
      const frac = Math.min(1, cd / 0.8);
      ctx.strokeStyle = "rgba(250, 204, 21, 0.9)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, pRad + 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
    }

    // Slot number
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${Math.max(10, pRad * 1.05)}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(status === 0 ? String(slot) : (status === 1 ? "❄" : "✕"), cx, cy + 0.5);

    // V2.0 Compact Energy Bar right below player circle
    let tagOffsetY = pRad + 11;
    if (energy !== undefined && status === 0) {
      const barW = Math.max(18, pRad * 2.0);
      const barH = 3.5;
      const bx0 = cx - barW * 0.5;
      const by0 = cy + pRad + 4;
      const eFrac = Math.max(0, Math.min(1, energy / energyMax));
      ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
      ctx.fillRect(bx0, by0, barW, barH);
      ctx.fillStyle = eFrac >= 0.8 ? "#facc15" : (energy >= 35 ? "#38bdf8" : "#94a3b8");
      ctx.fillRect(bx0, by0, barW * eFrac, barH);
      tagOffsetY = pRad + 16;
    }

    // Optional mini bot name tag
    if (state.showTags) {
      ctx.font = "600 10px system-ui";
      ctx.fillStyle = TEAM_LIGHT[team];
      ctx.fillText(getPlayerName(team, slot), cx, cy + tagOffsetY);
    }
  }

  // 9. Ball (+ Rocket Speed Halo when blazing fast!)
  const [bx, by, bvx, bvy] = frame.b;
  const bSpd = Math.hypot(bvx || 0, bvy || 0);
  const bRad = Math.max(4.5, 0.30 * view.scale);
  if (bSpd >= 18.0) {
    const glowR = bRad * (bSpd >= 22.0 ? 3.2 : 2.3);
    const g = ctx.createRadialGradient(wx(bx), wy(by), bRad * 0.4, wx(bx), wy(by), glowR);
    if (bSpd >= 22.0) {
      g.addColorStop(0, "rgba(56, 189, 248, 0.95)");
      g.addColorStop(0.55, "rgba(250, 204, 21, 0.55)");
      g.addColorStop(1, "rgba(56, 189, 248, 0.0)");
    } else {
      g.addColorStop(0, "rgba(251, 146, 60, 0.85)");
      g.addColorStop(0.6, "rgba(249, 115, 22, 0.35)");
      g.addColorStop(1, "rgba(249, 115, 22, 0.0)");
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(wx(bx), wy(by), glowR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.arc(wx(bx) + 1.5, wy(by) + 2.5, bRad, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(wx(bx), wy(by), bRad, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Inner pentagon dot for readability
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.arc(wx(bx), wy(by), bRad * 0.38, 0, Math.PI * 2);
  ctx.fill();

  // 10. Floating Signal Badges & Text Effects (on top)
  for (const ef of state.effects) {
    const alpha = Math.min(1, (ef.life / ef.maxLife) * 1.4);
    ctx.globalAlpha = alpha;
    if (ef.kind === "signal_ring" && state.showSignals) {
      const meta = SIGNAL_META[ef.code] || { icon: "📣", label: ef.code, color: "#fff" };
      const px = wx(ef.x);
      const py = wy(ef.y) - pRad - 16 - (1 - ef.life / ef.maxLife) * 10;
      ctx.font = "700 11px system-ui";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      const text = `${meta.icon} ${meta.label}`;
      const tw = ctx.measureText(text).width + 10;
      ctx.fillRect(px - tw * 0.5, py - 9, tw, 18);
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px - tw * 0.5, py - 9, tw, 18);
      ctx.fillStyle = meta.color;
      ctx.fillText(text, px, py + 4);
    } else if (ef.kind === "float_text") {
      const fSize = ef.size || 15;
      ctx.font = `900 ${fSize}px system-ui`;
      ctx.textAlign = "center";
      const lift = (1 - ef.life / ef.maxLife) * 24;
      const tx = wx(ef.x);
      const ty = wy(ef.y) - lift;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(15, 23, 42, 0.92)";
      ctx.strokeText(ef.text, tx, ty);
      ctx.fillStyle = ef.color;
      ctx.fillText(ef.text, tx, ty);
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  // 11. Broadcast Instant Slow-Mo Replay Overlay (drawn in screen space outside zoom)
  if (state.slowmo.active) {
    const dpr = window.devicePixelRatio || 1;
    const cw = canvas.width / dpr;
    const ch = canvas.height / dpr;
    const barH = 26;
    ctx.save();
    // Cinematic letterbox bars
    ctx.fillStyle = "rgba(2, 6, 23, 0.82)";
    ctx.fillRect(0, 0, cw, barH);
    ctx.fillRect(0, ch - barH, cw, barH);
    // Subtle cyan/red broadcast border
    ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, barH, cw - 2, ch - barH * 2);

    // Pulsing REC / INSTANT REPLAY badge
    const blink = Math.sin(performance.now() * 0.01) > -0.2;
    ctx.fillStyle = blink ? "#ef4444" : "#991b1b";
    ctx.beginPath();
    ctx.arc(18, barH * 0.5, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f8fafc";
    ctx.font = "800 12px system-ui";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const modeLbl = state.slowmo.freezeS > 0 ? "IMPACT FREEZE" : "INSTANT REPLAY  0.22×";
    ctx.fillText(`${modeLbl}  |  ${state.slowmo.tag}`, 30, barH * 0.5);

    ctx.fillStyle = "#94a3b8";
    ctx.textAlign = "right";
    ctx.fillText("按 ESC 跳過特寫", cw - 14, barH * 0.5);

    // Draw CENTER-STAGE ANIME CYBER-SPORTS IMPACT CUT-IN CARD during impact pause!
    if (state.slowmo.freezeS > 0 && state.slowmo.impactCard) {
      const card = state.slowmo.impactCard;
      const totalFreeze = 2.15;
      const elapsed = Math.max(0, totalFreeze - state.slowmo.freezeS);
      const tIn = Math.min(1, elapsed / 0.16);
      const easeOut = 1 - Math.pow(1 - tIn, 3);
      const tOut = Math.min(1, state.slowmo.freezeS / 0.18);
      const masterAlpha = Math.min(easeOut, tOut);
      const slamScale = 1.32 - 0.32 * easeOut;

      const midX = cw * 0.5;
      const midY = ch * 0.51;
      const cardW = Math.min(540, cw - 36);
      const cardH = card.note ? 216 : 194;
      const bevel = 18;

      // 1. Cinematic dim vignette + radiating MANGA SPEED LINES around edges
      ctx.save();
      ctx.globalAlpha = masterAlpha * 0.58;
      const vig = ctx.createRadialGradient(midX, midY, cardW * 0.28, midX, midY, Math.max(cw, ch) * 0.72);
      vig.addColorStop(0, "rgba(2, 6, 23, 0.15)");
      vig.addColorStop(1, "rgba(2, 6, 23, 0.92)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, barH, cw, ch - barH * 2);

      // Manga speed lines radiating inward
      const lineCount = 36;
      const jitter = Math.floor(performance.now() / 45);
      for (let i = 0; i < lineCount; i++) {
        const a = (i / lineCount) * Math.PI * 2 + ((i * 7 + jitter) % 5) * 0.008;
        const innerR = Math.min(cw, ch) * (0.28 + ((i * 13) % 7) * 0.025);
        const outerR = Math.max(cw, ch) * 0.85;
        ctx.strokeStyle = i % 3 === 0 ? card.accent : "rgba(248, 250, 252, 0.72)";
        ctx.lineWidth = i % 4 === 0 ? 3.2 : 1.4;
        ctx.globalAlpha = masterAlpha * (i % 3 === 0 ? 0.50 : 0.26);
        ctx.beginPath();
        ctx.moveTo(midX + Math.cos(a) * innerR, midY + Math.sin(a) * innerR);
        ctx.lineTo(midX + Math.cos(a) * outerR, midY + Math.sin(a) * outerR);
        ctx.stroke();
      }

      // 2. Full-width diagonal neon cut-in energy ribbon behind centered card
      ctx.globalAlpha = masterAlpha * 0.88;
      const ribH = cardH * 0.62;
      const skewY = 22;
      ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
      ctx.beginPath();
      ctx.moveTo(0, midY - ribH * 0.5 + skewY);
      ctx.lineTo(cw, midY - ribH * 0.5 - skewY);
      ctx.lineTo(cw, midY + ribH * 0.5 - skewY);
      ctx.lineTo(0, midY + ribH * 0.5 + skewY);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = card.accent;
      ctx.lineWidth = 3.0;
      ctx.shadowColor = card.accent;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(0, midY - ribH * 0.5 + skewY);
      ctx.lineTo(cw, midY - ribH * 0.5 - skewY);
      ctx.moveTo(0, midY + ribH * 0.5 + skewY);
      ctx.lineTo(cw, midY + ribH * 0.5 - skewY);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 3. Initial horizontal white flash slash on slam-in (first 0.16s)
      if (elapsed < 0.18) {
        const fAlpha = (1 - elapsed / 0.18) * 0.85;
        ctx.fillStyle = `rgba(255, 255, 255, ${fAlpha})`;
        ctx.fillRect(0, midY - 6 * (1 - elapsed / 0.18) - 2, cw, 12 * (1 - elapsed / 0.18) + 4);
      }

      // 4. Centered Chamfered Cyber-Octagon Card with slam-in scale
      ctx.translate(midX, midY);
      ctx.scale(slamScale, slamScale);
      ctx.globalAlpha = masterAlpha;

      const x0 = -cardW * 0.5;
      const y0 = -cardH * 0.5;
      const traceOctCard = (lx, ly, lw, lh, b) => {
        ctx.beginPath();
        ctx.moveTo(lx + b, ly);
        ctx.lineTo(lx + lw - b, ly);
        ctx.lineTo(lx + lw, ly + b);
        ctx.lineTo(lx + lw, ly + lh - b);
        ctx.lineTo(lx + lw - b, ly + lh);
        ctx.lineTo(lx + b, ly + lh);
        ctx.lineTo(lx, ly + lh - b);
        ctx.lineTo(lx, ly + b);
        ctx.closePath();
      };

      // Deep dark cyber-glass gradient fill + neon outer glow
      const cardGrad = ctx.createLinearGradient(x0, y0, x0 + cardW, y0 + cardH);
      cardGrad.addColorStop(0, "rgba(15, 23, 42, 0.96)");
      cardGrad.addColorStop(0.5, "rgba(30, 41, 59, 0.94)");
      cardGrad.addColorStop(1, "rgba(2, 6, 23, 0.97)");
      ctx.shadowColor = card.accent;
      ctx.shadowBlur = 28;
      traceOctCard(x0, y0, cardW, cardH, bevel);
      ctx.fillStyle = cardGrad;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Holographic sweeping light sheen clipped inside card
      ctx.save();
      traceOctCard(x0, y0, cardW, cardH, bevel);
      ctx.clip();
      const sheenX = x0 - 120 + ((elapsed * 520) % (cardW + 260));
      const sheenGrad = ctx.createLinearGradient(sheenX - 60, y0, sheenX + 60, y0 + cardH);
      sheenGrad.addColorStop(0, "rgba(255,255,255,0)");
      sheenGrad.addColorStop(0.5, "rgba(255,255,255,0.14)");
      sheenGrad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sheenGrad;
      ctx.fillRect(x0, y0, cardW, cardH);

      // Top accent neon stripe
      ctx.fillStyle = card.accent;
      ctx.fillRect(x0, y0, cardW, 4);
      ctx.restore();

      // Double neon border
      traceOctCard(x0, y0, cardW, cardH, bevel);
      ctx.strokeStyle = card.accent;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      traceOctCard(x0 + 5, y0 + 5, cardW - 10, cardH - 10, bevel - 3);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 1.0;
      ctx.stroke();

      // Top Row: Shot-Type Pill (left) + Taker Badge (right)
      ctx.fillStyle = card.accent;
      ctx.font = "900 14px system-ui";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.shadowColor = card.accent;
      ctx.shadowBlur = 10;
      ctx.fillText(card.title, x0 + 22, y0 + 24);
      ctx.shadowBlur = 0;

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "800 13px system-ui";
      ctx.textAlign = "right";
      ctx.fillText(card.taker, x0 + cardW - 22, y0 + 24);

      // Subtle glowing divider
      ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0 + 20, y0 + 42);
      ctx.lineTo(x0 + cardW - 20, y0 + 42);
      ctx.stroke();

      // HERO CATCHPHRASE QUOTE CENTERPIECE!
      const quoteStr = `「${card.quote}」`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const qSize = quoteStr.length > 22 ? 18 : (quoteStr.length > 15 ? 21 : 24);
      ctx.font = `italic 900 ${qSize}px system-ui`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(2, 6, 23, 0.95)";
      ctx.strokeText(quoteStr, 0, y0 + 76);
      ctx.shadowColor = card.accent;
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#fef9c3";
      ctx.fillText(quoteStr, 0, y0 + 76);
      ctx.shadowBlur = 0;

      // 3 Sleek Cyber Stat Boxes along the bottom
      const boxGap = 12;
      const boxW = (cardW - 44 - boxGap * 2) / 3;
      const boxH = 62;
      const boxY = y0 + 108;
      const statCards = [
        { lbl: "⚡ 出球初速", val: `${card.speedMs.toFixed(1)} m/s`, sub: `${Math.round(card.speedMs * 3.6)} km/h` },
        { lbl: "💥 踢球力度", val: card.powerPct !== null ? `${card.powerPct}%` : "折射", sub: card.powerPct !== null ? "POWER" : "DEFLECT" },
        { lbl: "🎯 射門距離", val: `${card.distGoal.toFixed(1)} m`, sub: card.distGoal >= 12 ? "遠程世界波" : "禁區終結" },
      ];
      statCards.forEach((sc, idx) => {
        const bx = x0 + 22 + idx * (boxW + boxGap);
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, boxY, boxW, boxH, 8);
        else ctx.rect(bx, boxY, boxW, boxH);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#94a3b8";
        ctx.font = "700 11px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(sc.lbl, bx + boxW * 0.5, boxY + 14);

        ctx.fillStyle = "#ffffff";
        ctx.font = "900 18px system-ui";
        ctx.fillText(sc.val, bx + boxW * 0.5, boxY + 35);

        ctx.fillStyle = card.accent;
        ctx.font = "700 10px system-ui";
        ctx.fillText(sc.sub, bx + boxW * 0.5, boxY + 52);
      });

      // Bottom Bonus Strip
      if (card.note) {
        ctx.fillStyle = "#fde047";
        ctx.font = "800 12px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(`✦  ${card.note}  ✦`, 0, y0 + cardH - 17);
      }

      ctx.restore();
    }
    ctx.restore();
  }
}

function pickShotCatchphrase(impactEv, goalEv, impactIdx) {
  // 1. Live AI dynamic shout inside action dict has highest priority!
  if (impactEv?.shout && typeof impactEv.shout === "string" && impactEv.shout.trim()) {
    return impactEv.shout.trim();
  }

  // Determine category key for static squad.json catchphrases
  let cat = "normal";
  if (goalEv.own_goal) cat = "own_goal";
  else if (impactEv?.dash_kick) cat = "dash_kick";
  else if (impactEv?.boost_kick) cat = "boost_kick";
  else if (impactEv?.rear) cat = "rear";

  // 2. Check per-player or team catchphrases in replay header
  const cpAll = state.header?.catchphrases;
  const team = impactEv?.team != null ? impactEv.team : goalEv.scoring_team;
  const slot = impactEv?.slot;
  if (Array.isArray(cpAll) && cpAll[team]) {
    const teamPack = cpAll[team];
    const slotMap = slot != null ? teamPack.slots?.[String(slot)] : null;
    const teamMap = teamPack.team || {};
    const pool =
      slotMap?.[cat] ||
      slotMap?.default ||
      teamMap[cat] ||
      teamMap.default ||
      null;
    if (Array.isArray(pool) && pool.length > 0) {
      return pool[Math.abs(impactIdx) % pool.length];
    }
  }

  // 3. Built-in hype fallbacks for legacy replays without custom quotes
  const defaults = {
    dash_kick: ["閃電突刺・極限破網！", "音爆貫穿・無人可擋！", "看得到殘影就太晚了！"],
    boost_kick: ["全速重砲・轟穿球門！", "噴射爆擊・死角鎖定！", "這速度你守得住嗎？"],
    rear: ["背對球門照樣進球！", "盲區奇蹟・神仙勾射！"],
    own_goal: ["……剛剛草皮有點滑。", "這球算我的助攻行嗎？"],
    normal: ["彈道計算完畢・一擊必殺！", "精準制導・直掛死角！", "這一腳，就是答案！"],
  };
  const arr = defaults[cat] || defaults.normal;
  return arr[Math.abs(impactIdx) % arr.length];
}

function extractGoalImpactInfo(goalIdx, goalEv) {
  const sTeam = getTeamName(goalEv.scoring_team);
  const scanFrom = Math.max(0, goalIdx - 42);
  let impactIdx = Math.max(0, goalIdx - 2);
  let impactEv = null;
  let sawChamfer = false;
  let sawPost = false;

  for (let k = goalIdx; k >= scanFrom; k--) {
    const kevs = state.frames[k]?.ev || [];
    for (let m = kevs.length - 1; m >= 0; m--) {
      const e = kevs[m];
      if (e.type === "wall_bounce" && e.kind === "chamfer") sawChamfer = true;
      if (e.type === "post_clang") sawPost = true;
      if (!impactEv && e.type === "kick") {
        impactEv = e;
        impactIdx = k;
      }
    }
    if (impactEv) break;
  }
  // Fallback to last body_bounce if pure deflection goal
  if (!impactEv) {
    for (let k = goalIdx; k >= scanFrom; k--) {
      const kevs = state.frames[k]?.ev || [];
      const bb = kevs.find((e) => e.type === "body_bounce");
      if (bb) {
        impactEv = bb;
        impactIdx = k;
        break;
      }
    }
  }

  const impFrame = state.frames[impactIdx] || state.frames[goalIdx];
  const [bx, by, bvx, bvy] = impFrame?.b || [0, 0, 0, 0];
  const speedMs = Math.hypot(bvx || 0, bvy || 0);
  const goalFrame = state.frames[goalIdx];
  const gbx = goalFrame?.b?.[0] ?? bx;
  const goalX = gbx >= 0 ? (state.field.length * 0.5) : -(state.field.length * 0.5);
  const distGoal = Math.hypot(goalX - (impactEv?.x ?? bx), 0 - (impactEv?.y ?? by));

  let title = "⚽ 致勝終結射門";
  let accent = "#38bdf8";
  let tag = goalEv.own_goal ? "💀 OWN GOAL REPLAY" : `⚽ ${sTeam} GOAL REPLAY`;
  const extras = [];

  if (goalEv.own_goal) {
    title = "💀 致命烏龍折射";
    accent = "#e879f9";
  } else if (impactEv?.dash_kick) {
    title = "⚡ DASH-KICK 飛撲爆射";
    accent = "#38bdf8";
    tag = "⚡ ROCKET DASH-KICK GOAL REPLAY";
    extras.push("+25% 球速 · +0.25m 觸球 · 18% 動量");
  } else if (impactEv?.boost_kick) {
    title = "🔥 BOOST-KICK 噴射重砲";
    accent = "#fb923c";
    tag = "🔥 BOOST POWER GOAL REPLAY";
    extras.push("+15% 噴射重砲加成");
  } else if (impactEv?.rear) {
    title = "🔄 背身極限出腳";
    accent = "#facc15";
  }

  if (sawChamfer) extras.push("🧱 切角折射");
  if (sawPost) extras.push("💥 中柱入網");

  const tTeam = impactEv?.team != null ? getTeamName(impactEv.team) : sTeam;
  const tSlot = impactEv?.slot != null ? `#${impactEv.slot} ${getPlayerName(impactEv.team, impactEv.slot)}` : "";
  const quote = pickShotCatchphrase(impactEv, goalEv, impactIdx);
  return {
    tag,
    impactIdx,
    card: {
      title,
      accent,
      taker: `${tTeam} ${tSlot}`.trim(),
      quote,
      speedMs,
      powerPct: impactEv?.type === "kick" ? Math.round((impactEv.power || 0) * 100) : null,
      distGoal,
      wx: impactEv?.x ?? bx,
      note: extras.join("  |  "),
    },
  };
}

function spawnPlayerTrails(frame) {
  if (!frame?.p) return;
  for (const pl of frame.p) {
    const [, , px, py, look, , status, , flags] = pl;
    if (status !== 0 || !flags || Math.abs(px) > 50) continue;
    if (flags & 2) {
      // Dashing -> cyan afterimage ghost!
      state.effects.push({ kind: "dash_ghost", x: px, y: py, life: 0.24, maxLife: 0.24 });
    } else if (flags & 1) {
      // Boosting -> drifting fiery thruster sparks!
      const backA = look + Math.PI;
      const sx = px + Math.cos(backA) * 0.65 + (Math.random() - 0.5) * 0.35;
      const sy = py + Math.sin(backA) * 0.65 + (Math.random() - 0.5) * 0.35;
      state.effects.push({
        kind: "boost_spark",
        x: sx,
        y: sy,
        r: 0.20 + Math.random() * 0.14,
        color: Math.random() > 0.4 ? "#fb923c" : "#fef08a",
        life: 0.26,
        maxLife: 0.26,
      });
    }
  }
}

function exitSlowMo() {
  if (!state.slowmo.active) return;
  state.frameIdx = state.slowmo.resumeIdx;
  state.slowmo.active = false;
  state.ballTrail = [];
  state.effects = [];
  const start = Math.max(0, state.frameIdx - 8);
  for (let i = start; i <= state.frameIdx; i++) recordBallTrail(state.frames[i]);
}

// ==========================================
// Animation Loop
// ==========================================
function tickLoop(nowMs) {
  const dt = Math.min(0.05, (nowMs - (state.lastRafMs || nowMs)) / 1000);
  state.lastRafMs = nowMs;

  if (state.hitstopMs > 0) {
    state.hitstopMs -= dt * 1000;
    requestAnimationFrame(tickLoop);
    return;
  }

  // Decay visual juice & effects
  state.shake = Math.max(0, state.shake - dt * 28);
  for (let i = state.effects.length - 1; i >= 0; i--) {
    state.effects[i].life -= dt;
    if (state.effects[i].life <= 0) state.effects.splice(i, 1);
  }
  if (state.bannerTimer > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) centerBanner.classList.add("hidden");
  }

  // Check pending automatic slow-mo trigger after goal celebration
  if (state.pendingSlowmo && state.mode === "replay" && state.playing) {
    state.pendingSlowmo.delayS -= dt;
    if (state.pendingSlowmo.delayS <= 0) {
      const gIdx = state.pendingSlowmo.goalIdx;
      const tag = state.pendingSlowmo.tag;
      const impactIdx = state.pendingSlowmo.impactIdx;
      const impactCard = state.pendingSlowmo.impactCard;
      state.pendingSlowmo = null;
      if (state.autoActionCam && state.frames.length > 0) {
        state.slowmo = {
          active: true,
          startIdx: Math.max(0, gIdx - 42),
          endIdx: Math.min(state.frames.length - 1, gIdx + 8),
          idx: Math.max(0, gIdx - 42),
          resumeIdx: state.frameIdx,
          accum: 0,
          tag,
          impactIdx,
          impactCard,
          freezeS: 0,
          freezeDone: false,
        };
        state.ballTrail = [];
        state.effects = [];
        centerBanner.classList.add("hidden");
        state.bannerTimer = 0;
      }
    }
  }

  // Advance replay playback (either 0.22x Slow-Mo Instant Replay w/ impact freeze OR normal 20Hz * speed)
  if (state.mode === "replay" && state.playing && state.frames.length > 0) {
    const stepDt = 0.05;
    if (state.slowmo.active) {
      if (state.slowmo.freezeS > 0) {
        state.slowmo.freezeS = Math.max(0, state.slowmo.freezeS - dt);
      } else {
        state.slowmo.accum += dt * 0.22;
        while (state.slowmo.accum >= stepDt && state.slowmo.idx < state.slowmo.endIdx) {
          state.slowmo.accum -= stepDt;
          state.slowmo.idx++;
          const fr = state.frames[state.slowmo.idx];
          recordBallTrail(fr);
          spawnPlayerTrails(fr);
          processFrameEvents(fr, true);
          // Freeze right on the final scoring kick/touch and show CENTER Anime Cut-In Card!
          if (!state.slowmo.freezeDone && state.slowmo.idx >= state.slowmo.impactIdx) {
            state.slowmo.freezeDone = true;
            state.slowmo.freezeS = 2.15;
            state.slowmo.accum = 0;
            audio.playImpactCutIn();
            break;
          }
        }
        if (state.slowmo.idx >= state.slowmo.endIdx && state.slowmo.freezeS <= 0) {
          exitSlowMo();
        }
      }
    } else {
      state.accumTime += dt * state.speed;
      while (state.accumTime >= stepDt && state.frameIdx < state.frames.length - 1) {
        state.accumTime -= stepDt;
        state.frameIdx++;
        const fr = state.frames[state.frameIdx];
        recordBallTrail(fr);
        spawnPlayerTrails(fr);
        processFrameEvents(fr, state.speed <= 2.0);
      }
      if (state.frameIdx >= state.frames.length - 1) {
        state.playing = false;
        btnPlayPause.textContent = "▶ 重播";
      }
    }
  }

  const currentFrame = state.slowmo.active
    ? (state.frames[state.slowmo.idx] || null)
    : (state.frames[state.frameIdx] || null);

  // Smooth broadcast zoom camera tracking (2.25x during impact freeze, 2.0x during slow-mo)
  const lerpK = Math.min(1, dt * 8.0);
  if (state.slowmo.active && currentFrame?.b) {
    const [bx, by] = currentFrame.b;
    const tgtZoom = state.slowmo.freezeS > 0 ? 2.25 : 2.0;
    const tgtX = Math.max(-14.5, Math.min(14.5, bx));
    const tgtY = Math.max(-7.2, Math.min(7.2, by));
    state.cam.zoom += (tgtZoom - state.cam.zoom) * lerpK;
    state.cam.x += (tgtX - state.cam.x) * lerpK;
    state.cam.y += (tgtY - state.cam.y) * lerpK;
  } else {
    state.cam.zoom += (1.0 - state.cam.zoom) * lerpK;
    state.cam.x += (0.0 - state.cam.x) * lerpK;
    state.cam.y += (0.0 - state.cam.y) * lerpK;
  }

  updateHUD(currentFrame);
  drawPitch(currentFrame);
  requestAnimationFrame(tickLoop);
}

function recordBallTrail(frame) {
  if (!frame?.b) return;
  const [bx, by, bvx, bvy] = frame.b;
  state.ballTrail.push({ x: bx, y: by, spd: Math.hypot(bvx, bvy) });
  if (state.ballTrail.length > 16) state.ballTrail.shift();
}

// ==========================================
// Replay Loader (.jsonl.gz or .jsonl)
// ==========================================
async function parseReplayArrayBuffer(buf, isGzip) {
  let text;
  const u8 = new Uint8Array(buf);
  const hasGzipMagic = u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b;
  if (isGzip && hasGzipMagic) {
    const ds = new DecompressionStream("gzip");
    const stream = new Blob([buf]).stream().pipeThrough(ds);
    text = await new Response(stream).text();
  } else {
    text = new TextDecoder("utf-8").decode(buf);
  }

  const lines = text.split("\n");
  let header = null;
  const frames = [];
  let summary = null;
  for (const raw of lines) {
    const s = raw.trim();
    if (!s) continue;
    const obj = JSON.parse(s);
    if (obj.type === "header") header = obj;
    else if (obj.type === "frame") frames.push(obj);
    else if (obj.type === "summary") summary = obj;
  }
  return { header, frames, summary };
}

function loadReplayData({ header, frames, summary }, label = "Replay") {
  state.mode = "replay";
  state.frames = frames;
  state.slowmo = { active: false, idx: 0, startIdx: 0, endIdx: 0, resumeIdx: 0, accum: 0, tag: "", impactIdx: -1, impactCard: null, freezeS: 0, freezeDone: false };
  state.pendingSlowmo = null;
  state.replayedGoals = new Set();
  state.cam = { zoom: 1.0, x: 0.0, y: 0.0 };
  state.summary = summary;
  state.frameIdx = 0;
  state.ballTrail = [];
  state.effects = [];
  state.accumTime = 0;
  if (header) applyHeader(header);

  modeBadge.textContent = "REPLAY";
  modeBadge.className = "ticker-badge replay";
  timelineSlider.max = Math.max(0, frames.length - 1);
  timelineSlider.value = 0;
  buildTimelineBookmarks(frames);
  renderStatsModal(summary);

  state.playing = true;
  btnPlayPause.textContent = "⏸ 暫停";
  tickerText.textContent = `📼 已載入重播：${label}（共 ${frames.length} 幀）`;
}

function buildTimelineBookmarks(frames) {
  bookmarkLayer.innerHTML = "";
  const total = Math.max(1, frames.length - 1);
  frames.forEach((fr, idx) => {
    for (const ev of fr.ev || []) {
      let color = null;
      if (ev.type === "goal") color = ev.own_goal ? "#e879f9" : TEAM_COLORS[ev.scoring_team];
      else if (ev.type === "post_clang") color = "#facc15";
      if (!color) continue;
      const mark = document.createElement("div");
      mark.className = "bm-mark";
      mark.style.left = `${(idx / total) * 100}%`;
      mark.style.background = color;
      bookmarkLayer.appendChild(mark);
    }
  });
}

function renderStatsModal(summary) {
  if (!summary) {
    statsBody.innerHTML = "尚未有完賽數據。";
    return;
  }
  const [nA, nB] = summary.team_names || ["BLUE", "RED"];
  const totPos = (summary.possession_ticks?.[0] || 0) + (summary.possession_ticks?.[1] || 0) || 1;
  const posA = Math.round((100 * (summary.possession_ticks?.[0] || 0)) / totPos);
  const posB = 100 - posA;
  const sig = summary.signal_stats || {};

  const rows = [
    ["最終比分", summary.score[0], summary.score[1]],
    ["控球率", `${posA}%`, `${posB}%`],
    ["隊友平均最近間距", `${summary.avg_nearest_teammate_m?.[0] ?? 0} m`, `${summary.avg_nearest_teammate_m?.[1] ?? 0} m`],
    ["出腳次數 / 空踢", `${summary.kick_counts?.[0] ?? 0} / ${summary.whiff_counts?.[0] ?? 0}`, `${summary.kick_counts?.[1] ?? 0} / ${summary.whiff_counts?.[1] ?? 0}`],
    ["烏龍球", summary.own_goals?.[0] ?? 0, summary.own_goals?.[1] ?? 0],
    ["暗號發送 / 假暗號", `${sig.total_sent?.[0] ?? 0} / ${sig.bluffs_sent?.[0] ?? 0}`, `${sig.total_sent?.[1] ?? 0} / ${sig.bluffs_sent?.[1] ?? 0}`],
    ["攔截敵方暗號", sig.opponent_interceptions?.[0] ?? 0, sig.opponent_interceptions?.[1] ?? 0],
    ["假暗號誘敵成功", sig.bluffs_baited?.[0] ?? 0, sig.bluffs_baited?.[1] ?? 0],
  ];

  let html = `<div class="stat-grid">
    <div class="val-a">${nA}</div><div class="label">項目</div><div class="val-b">${nB}</div>`;
  for (const [label, a, b] of rows) {
    html += `<div class="val-a">${a}</div><div class="label">${label}</div><div class="val-b">${b}</div>`;
  }
  html += `</div><div class="award-row">`;
  html += `<div>💥 全場中柱：<b>${summary.post_clangs}</b> 次 ｜ 🧱 切角撞牆：<b>${summary.chamfer_bounces}</b> 次 ｜ ⚡ 卡球彈開：<b>${summary.deadlock_pops}</b> 次</div>`;
  if (summary.comeback_team != null) {
    html += `<div>🔥 <b>逆轉勝獎</b>：${summary.team_names[summary.comeback_team]}（曾落後 ${summary.max_deficit[summary.comeback_team]} 球）</div>`;
  }
  const ogTotal = (summary.own_goals?.[0] || 0) + (summary.own_goals?.[1] || 0);
  if (ogTotal > 0) {
    html += `<div>💀 <b>本場烏龍喜劇</b>：共出現 ${ogTotal} 記自然烏龍球！</div>`;
  }
  html += `</div>`;
  statsBody.innerHTML = html;
}

// ==========================================
// Server Meta & Live WebSocket
// ==========================================
async function initServerConnection() {
  try {
    const res = await fetch("/api/meta");
    if (res.ok) {
      const meta = await res.json();
      state.wsPort = meta.ws_port || 8765;
      populateSelectors(meta.replays || [], meta.squads || []);
      await loadCatalog();
      connectWebSocket();
      return;
    }
  } catch {
    // Fallback to static GitHub Pages mode below
  }
  await initStaticMode();
}

async function initStaticMode() {
  state.isStatic = true;
  const liveLauncher = document.querySelector(".live-launcher");
  if (liveLauncher) liveLauncher.style.display = "none";
  if (wsStatus) wsStatus.textContent = "雲端重播庫";
  try {
    const res = await fetch("./catalog_mobile.json");
    if (!res.ok) throw new Error("no catalog_mobile.json");
    const cat = await res.json();
    const matches = (cat.matches || []).map((m, i) => ({
      ...m,
      rank: m.rank || i + 1,
      drama: m.drama ?? (m.is_v2_rocket ? 95 : 85),
      series_id: m.is_v2_rocket ? "v2_rocket" : (m.mode === "5v5" ? "v1_5v5" : "v1_5_4v4"),
      series_label: m.is_v2_rocket ? "V2.0 火箭能量賽" : (m.mode === "5v5" ? "5v5 經典賽" : "v1.5 4v4 精選"),
    }));
    const normalized = {
      total_matches: matches.length,
      series: [
        { id: "v2_rocket", label: "V2.0 火箭能量賽", count: matches.filter((m) => m.is_v2_rocket).length, teams: [] },
        { id: "v1_5_4v4", label: "v1.5 4v4 精選", count: matches.filter((m) => !m.is_v2_rocket && m.mode !== "5v5").length, teams: [] },
        { id: "v1_5v5", label: "5v5 經典賽", count: matches.filter((m) => m.mode === "5v5").length, teams: [] },
      ].filter((s) => s.count > 0),
      standings_4v4: cat.standings_4v4 || [],
      highlights: matches,
      matches,
    };
    state.catalog = normalized;
    if (replaySelect) {
      replaySelect.innerHTML = `<option value="">-- 選擇雲端精選重播 (${matches.length}) --</option>`;
      for (const m of matches) {
        const opt = document.createElement("option");
        opt.value = m.path;
        opt.textContent = `${m.title} (${m.team_a} ${m.score_a}-${m.score_b} ${m.team_b})`;
        replaySelect.appendChild(opt);
      }
    }
    hubTotalBadge.textContent = `雲端精選 ${matches.length} 場對戰`;
    renderHighlights(normalized.highlights);
    initCatalogFilters(normalized);
    renderStandings(normalized.standings_4v4);
    applyMatchFilters();
    if (state.mode === "idle" && matches.length > 0) {
      hubModal.classList.remove("hidden");
    }
  } catch {
    wsStatus.textContent = "離線模式 (支援拖曳重播檔)";
  }
}

function encodeReplayPath(relPath) {
  return relPath.split("/").map((seg) => encodeURIComponent(seg)).join("/");
}

async function playReplayByPath(relPath, label = null) {
  audio.unlock();
  hubModal.classList.add("hidden");
  tickerText.textContent = `⏳ 正在載入重播：${label || relPath}...`;
  const url = state.isStatic ? `./${encodeReplayPath(relPath)}` : `/api/replay/${encodeReplayPath(relPath)}`;
  const res = await fetch(url);
  if (!res.ok) {
    tickerText.textContent = `❌ 載入失敗：${relPath}`;
    return;
  }
  const buf = await res.arrayBuffer();
  const parsed = await parseReplayArrayBuffer(buf, relPath.endsWith(".gz"));
  loadReplayData(parsed, label || relPath);
}

async function loadCatalog() {
  try {
    const res = await fetch("/api/catalog");
    if (!res.ok) return;
    const cat = await res.json();
    state.catalog = cat;
    hubTotalBadge.textContent = `共 ${cat.total_matches} 場對戰｜${(cat.highlights || []).length} 場精選`;
    renderHighlights(cat.highlights || []);
    initCatalogFilters(cat);
    renderStandings(cat.standings_4v4 || []);
    applyMatchFilters();
    // Auto-open Match Hub on initial visit if user hasn't loaded a replay yet
    if (state.mode === "idle" && (cat.highlights || []).length > 0) {
      hubModal.classList.remove("hidden");
    }
  } catch {
    hubTotalBadge.textContent = "無法載入目錄";
  }
}

function tagClass(tag) {
  if (tag === "逆轉") return "tag-pill tag-cb";
  if (tag === "烏龍") return "tag-pill tag-og";
  if (tag === "門柱") return "tag-pill tag-post";
  if (tag === "進球戰") return "tag-pill tag-goal";
  return "tag-pill";
}

function renderHighlights(list) {
  if (!list.length) {
    highlightsGrid.innerHTML = `<div class="standings-note">目前目錄沒有預選精選場次，請切換至「全部對戰」瀏覽。</div>`;
    return;
  }
  highlightsGrid.innerHTML = "";
  for (const h of list) {
    const card = document.createElement("div");
    card.className = "hl-card";
    const pills = [
      ...(h.tags || []).map((t) => `<span class="${tagClass(t)}">${t}</span>`),
      `<span class="tag-pill">中柱 ${h.posts}</span>`,
      h.og > 0 ? `<span class="tag-pill tag-og">烏龍 ${h.og}</span>` : "",
    ].join("");
    card.innerHTML = `
      <div class="hl-top">
        <span class="hl-rank">#${h.rank} 精選</span>
        <span class="hl-mode">${h.mode} · 戲劇分 ${h.drama}</span>
      </div>
      <div class="hl-title">${h.title}</div>
      <div class="hl-matchup">
        <span>${h.team_a}</span>
        <span class="hl-score">${h.score_a} - ${h.score_b}</span>
        <span>${h.team_b}</span>
      </div>
      <div class="hl-reason">${h.reason}</div>
      <div class="hl-stats-row">${pills}</div>
      <div class="hl-footer">
        <span class="hl-seed">seed=${h.seed} · 切角 ${h.chamfers} 次</span>
        <button class="btn primary hl-play">▶ 觀看重播</button>
      </div>
    `;
    card.querySelector(".hl-play").addEventListener("click", () => {
      playReplayByPath(h.path, `${h.title}｜${h.team_a} ${h.score_a}-${h.score_b} ${h.team_b}`);
    });
    highlightsGrid.appendChild(card);
  }
}

function initCatalogFilters(cat) {
  const seriesList = cat.series || [];
  filterSeries.innerHTML = `<option value="">全部系列賽 (${seriesList.length})</option>`;
  const teamsSet = new Set();
  for (const s of seriesList) {
    const opt = document.createElement("option");
    opt.value = s.id;
    opt.textContent = `${s.label} (${s.count})`;
    filterSeries.appendChild(opt);
    for (const t of s.teams || []) teamsSet.add(t);
  }
  const teams = Array.from(teamsSet).sort();
  filterTeam.innerHTML = `<option value="">全部隊伍 (${teams.length})</option>`;
  for (const t of teams) {
    const opt = document.createElement("option");
    opt.value = t;
    opt.textContent = t;
    filterTeam.appendChild(opt);
  }
}

function applyMatchFilters() {
  if (!state.catalog) return;
  const sId = filterSeries.value;
  const team = filterTeam.value;
  const mode = filterMode.value;
  const tag = filterTag.value;
  const sortKey = sortMatches.value;
  const q = filterSearch.value.trim().toLowerCase();

  let list = (state.catalog.matches || []).filter((m) => {
    if (sId && m.series !== sId) return false;
    if (team && m.team_a !== team && m.team_b !== team) return false;
    if (mode && m.mode !== mode) return false;
    if (tag && !(m.tags || []).includes(tag)) return false;
    if (q) {
      const hay = `${m.team_a} ${m.team_b} ${m.series} ${m.name} seed${m.seed}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (sortKey === "drama") list.sort((a, b) => (b.drama || 0) - (a.drama || 0));
  else if (sortKey === "goals") list.sort((a, b) => (b.goals || 0) - (a.goals || 0) || (b.drama || 0) - (a.drama || 0));
  else if (sortKey === "posts") list.sort((a, b) => (b.posts || 0) - (a.posts || 0));
  else if (sortKey === "og") list.sort((a, b) => (b.og || 0) - (a.og || 0) || (b.drama || 0) - (a.drama || 0));
  else if (sortKey === "name") list.sort((a, b) => a.path.localeCompare(b.path));

  state.filteredMatches = list;
  state.renderLimit = 80;
  renderFilteredMatches();
}

function renderFilteredMatches() {
  const list = state.filteredMatches;
  const slice = list.slice(0, state.renderLimit);
  matchListMeta.textContent = `符合條件：${list.length} 場（目前顯示 ${slice.length} 場）`;
  allMatchesList.innerHTML = "";
  const seriesLabel = {};
  for (const s of state.catalog?.series || []) seriesLabel[s.id] = s.label;

  for (const m of slice) {
    const row = document.createElement("div");
    row.className = "match-row";
    const tagsHtml = (m.tags || []).slice(0, 4).map((t) => `<span class="${tagClass(t)}">${t}</span>`).join("");
    row.innerHTML = `
      <span class="hl-mode">${m.mode}</span>
      <div class="mr-teams">
        <div class="mr-vs">${m.team_a} vs ${m.team_b}</div>
        <div class="mr-sub">${seriesLabel[m.series] || m.series} · seed=${m.seed} · 中柱 ${m.posts} · 烏龍 ${m.og}</div>
      </div>
      <div class="mr-score">${m.score_a ?? "-"} - ${m.score_b ?? "-"}</div>
      <div class="mr-tags">${tagsHtml}</div>
      <button class="btn primary mr-play">▶ 播放</button>
    `;
    row.querySelector(".mr-play").addEventListener("click", () => {
      playReplayByPath(m.path, `${m.team_a} ${m.score_a}-${m.score_b} ${m.team_b} (seed=${m.seed})`);
    });
    allMatchesList.appendChild(row);
  }
  btnLoadMore.classList.toggle("hidden", state.renderLimit >= list.length);
}

function renderStandings(rows) {
  if (!rows.length) {
    standingsWrap.innerHTML = `<div class="standings-note">尚無 4v4 戰績資料。</div>`;
    return;
  }
  let html = `<table class="standings-table"><thead><tr>
    <th>#</th><th>隊伍</th><th>場數</th><th>勝</th><th>和</th><th>負</th><th>場均積分</th><th>進球:失球</th><th>淨勝球</th><th>場均進/失</th>
  </tr></thead><tbody>`;
  rows.forEach((r, idx) => {
    const gdStr = r.gd > 0 ? `+${r.gd}` : `${r.gd}`;
    html += `<tr>
      <td>${idx + 1}</td>
      <td><b>${r.team}</b></td>
      <td>${r.played}</td>
      <td>${r.w}</td>
      <td>${r.d}</td>
      <td>${r.l}</td>
      <td><b>${r.ppg.toFixed(2)}</b></td>
      <td>${r.gf} : ${r.ga}</td>
      <td>${gdStr}</td>
      <td>${r.gf_pg.toFixed(2)} / ${r.ga_pg.toFixed(2)}</td>
    </tr>`;
  });
  html += `</tbody></table>`;
  standingsWrap.innerHTML = html;
}

function populateSelectors(replays, squads) {
  replaySelect.innerHTML = `<option value="">-- 選擇伺服器重播 (${replays.length}) --</option>`;
  for (const r of replays) {
    const opt = document.createElement("option");
    opt.value = r;
    opt.textContent = r;
    replaySelect.appendChild(opt);
  }
  const fillSquad = (el, defaultHint) => {
    el.innerHTML = "";
    for (const s of squads) {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = s.replace("squads/", "").replace(".json", "");
      if (s.includes(defaultHint)) opt.selected = true;
      el.appendChild(opt);
    }
  };
  if (squads.length > 0) {
    fillSquad(squadASelect, "structured_4v4");
    fillSquad(squadBSelect, "chaos_4v4");
  }
}

function connectWebSocket() {
  const host = window.location.hostname || "127.0.0.1";
  const ws = new WebSocket(`ws://${host}:${state.wsPort}`);
  state.ws = ws;

  ws.onopen = () => {
    wsStatus.textContent = "● LIVE WS 已連線";
    wsStatus.classList.add("ok");
  };
  ws.onclose = () => {
    wsStatus.textContent = "WS 已斷線";
    wsStatus.classList.remove("ok");
  };
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.type === "hello") {
      populateSelectors(msg.replays || [], msg.squads || []);
    } else if (msg.type === "header") {
      state.mode = "live";
      state.frames = [];
      state.frameIdx = 0;
      state.ballTrail = [];
      state.effects = [];
      state.summary = null;
      applyHeader(msg);
      modeBadge.textContent = "LIVE";
      modeBadge.className = "ticker-badge live";
      tickerText.textContent = `🔴 即時轉播開賽！${msg.team_names[0]} VS ${msg.team_names[1]} (seed=${msg.seed})`;
      audio.playWhistle(0.28);
    } else if (msg.type === "frame") {
      if (state.mode !== "live") return;
      state.frames.push(msg);
      state.frameIdx = state.frames.length - 1;
      recordBallTrail(msg);
      processFrameEvents(msg, true);
    } else if (msg.type === "summary") {
      state.summary = msg;
      renderStatsModal(msg);
      // Switch smoothly into replay mode so user can immediately scrub back!
      state.mode = "replay";
      state.playing = false;
      modeBadge.textContent = "REPLAY";
      modeBadge.className = "ticker-badge replay";
      timelineSlider.max = Math.max(0, state.frames.length - 1);
      timelineSlider.value = state.frameIdx;
      buildTimelineBookmarks(state.frames);
      btnPlayPause.textContent = "▶ 重播";
      // Refresh saved replay list
      fetch("/api/meta").then((r) => r.json()).then((m) => populateSelectors(m.replays || [], m.squads || [])).catch(() => {});
    } else if (msg.type === "error") {
      tickerText.textContent = `❌ 錯誤：${msg.message}`;
    }
  };
}

// ==========================================
// UI Event Bindings
// ==========================================
btnPlayPause.addEventListener("click", () => {
  audio.unlock();
  if (state.mode !== "replay" || state.frames.length === 0) return;
  if (state.frameIdx >= state.frames.length - 1) {
    state.frameIdx = 0;
    state.ballTrail = [];
  }
  state.playing = !state.playing;
  btnPlayPause.textContent = state.playing ? "⏸ 暫停" : "▶ 播放";
});

speedSelect.addEventListener("change", () => {
  state.speed = parseFloat(speedSelect.value);
});

timelineSlider.addEventListener("input", () => {
  if (state.frames.length === 0) return;
  state.slowmo.active = false;
  state.pendingSlowmo = null;
  state.mode = "replay";
  state.frameIdx = parseInt(timelineSlider.value, 10);
  state.ballTrail = [];
  state.effects = [];
  const start = Math.max(0, state.frameIdx - 10);
  for (let i = start; i <= state.frameIdx; i++) recordBallTrail(state.frames[i]);
});

replaySelect.addEventListener("change", async () => {
  const name = replaySelect.value;
  if (!name) return;
  await playReplayByPath(name, name);
});

fileInput.addEventListener("change", async (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  audio.unlock();
  const buf = await f.arrayBuffer();
  const parsed = await parseReplayArrayBuffer(buf, f.name.endsWith(".gz"));
  loadReplayData(parsed, f.name);
});

// Drag & Drop replay support
dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropOverlay.classList.remove("hidden");
});
dropZone.addEventListener("dragleave", () => dropOverlay.classList.add("hidden"));
dropZone.addEventListener("drop", async (e) => {
  e.preventDefault();
  dropOverlay.classList.add("hidden");
  const f = e.dataTransfer?.files?.[0];
  if (!f) return;
  audio.unlock();
  const buf = await f.arrayBuffer();
  const parsed = await parseReplayArrayBuffer(buf, f.name.endsWith(".gz"));
  loadReplayData(parsed, f.name);
});

btnStartLive.addEventListener("click", () => {
  audio.unlock();
  if (!state.ws || state.ws.readyState !== WebSocket.OPEN) {
    tickerText.textContent = "⚠️ 尚未連線至本地即時伺服器（請執行 python -m ai_football.cli serve）";
    return;
  }
  state.ws.send(JSON.stringify({
    type: "start_live",
    team_a: squadASelect.value || "squads/structured.json",
    team_b: squadBSelect.value || "squads/chaos.json",
    seed: parseInt(seedInput.value, 10) || 42,
    pace: parseFloat(livePaceSelect.value) || 1.0,
    overtime: overtimeCheck.checked,
  }));
});

// Click canvas to select player for Vision Cone inspection
canvas.addEventListener("click", (e) => {
  const frame = state.frames[state.frameIdx];
  if (!frame) return;
  const rect = canvas.getBoundingClientRect();
  const mx = sxToWorld(e.clientX - rect.left);
  const my = syToWorld(e.clientY - rect.top);
  let best = null;
  let bestD = 2.0;
  for (const pl of frame.p) {
    const d = Math.hypot(pl[2] - mx, pl[3] - my);
    if (d < bestD) {
      bestD = d;
      best = { team: pl[0], slot: pl[1] };
    }
  }
  if (best) {
    state.selectedPlayer = best;
    state.showVision = true;
    btnVision.classList.add("active");
  }
});

// Toggles & Hotkeys
const toggleVision = () => { state.showVision = !state.showVision; btnVision.classList.toggle("active", state.showVision); };
const toggleSignals = () => { state.showSignals = !state.showSignals; btnSignals.classList.toggle("active", state.showSignals); };
const toggleTags = () => { state.showTags = !state.showTags; btnTags.classList.toggle("active", state.showTags); };
const toggleActionCam = () => {
  state.autoActionCam = !state.autoActionCam;
  if (!state.autoActionCam) {
    state.pendingSlowmo = null;
    exitSlowMo();
  }
  btnActionCam?.classList.toggle("active", state.autoActionCam);
};
const setSpectatorMode = (on) => {
  state.spectatorMode = Boolean(on);
  document.body.classList.toggle("spectator-mode", state.spectatorMode);
  topActions?.classList.remove("tools-open");
  btnSpecTools?.classList.remove("active");
  if (btnSpectator) {
    btnSpectator.classList.toggle("active", state.spectatorMode);
    btnSpectator.textContent = state.spectatorMode ? "✕ 退出" : "📺 觀賽";
  }
  if (btnSpecTools) {
    btnSpecTools.classList.toggle("hidden", false);
  }
  if (btnFullscreen) {
    btnFullscreen.classList.toggle("hidden", !state.spectatorMode);
  }
  if (!state.spectatorMode && document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
  requestAnimationFrame(() => resizeCanvas());
};
const toggleSpectator = () => setSpectatorMode(!state.spectatorMode);
const toggleSpecTools = () => {
  if (!topActions) return;
  const open = topActions.classList.toggle("tools-open");
  btnSpecTools?.classList.toggle("active", open);
};
const toggleBrowserFullscreen = () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
};
const toggleMute = () => {
  audio.unlock();
  audio.setMuted(!audio.muted);
  btnMute.classList.toggle("active", !audio.muted);
  btnMute.textContent = audio.muted ? "🔇 靜音 [M]" : "🔊 音效 [M]";
};

btnVision.addEventListener("click", toggleVision);
btnSignals.addEventListener("click", toggleSignals);
btnTags.addEventListener("click", toggleTags);
btnActionCam?.addEventListener("click", toggleActionCam);
btnSpecTools?.addEventListener("click", toggleSpecTools);
btnSpectator?.addEventListener("click", toggleSpectator);

// Prev / Next Goal jump buttons for easy tablet highlight scrubbing
function getGoalFrameIndices() {
  const out = [];
  for (let i = 0; i < state.frames.length; i++) {
    if ((state.frames[i]?.ev || []).some((e) => e.type === "goal")) out.push(i);
  }
  return out;
}
function jumpToGoal(dir) {
  if (state.mode !== "replay" || state.frames.length === 0) return;
  audio.unlock();
  exitSlowMo();
  state.pendingSlowmo = null;
  const goals = getGoalFrameIndices();
  if (goals.length === 0) return;
  let target = null;
  if (dir > 0) {
    target = goals.find((g) => g > state.frameIdx + 55);
    if (target === undefined) target = goals[0];
  } else {
    for (let i = goals.length - 1; i >= 0; i--) {
      if (goals[i] < state.frameIdx - 20) { target = goals[i]; break; }
    }
    if (target === null) target = goals[goals.length - 1];
  }
  state.frameIdx = Math.max(0, target - 42);
  state.ballTrail = [];
  state.effects = [];
  const start = Math.max(0, state.frameIdx - 8);
  for (let i = start; i <= state.frameIdx; i++) recordBallTrail(state.frames[i]);
  state.playing = true;
  btnPlayPause.textContent = "⏸ 暫停";
}
btnPrevGoal?.addEventListener("click", () => jumpToGoal(-1));
btnNextGoal?.addEventListener("click", () => jumpToGoal(1));

// Close tools popover when tapping outside on tablets
document.addEventListener("click", (e) => {
  if (!topActions?.classList.contains("tools-open")) return;
  if (!topActions.contains(e.target)) {
    topActions.classList.remove("tools-open");
    btnSpecTools?.classList.remove("active");
  }
});
btnFullscreen?.addEventListener("click", toggleBrowserFullscreen);
btnMute.addEventListener("click", toggleMute);
document.addEventListener("fullscreenchange", () => {
  if (btnFullscreen) {
    btnFullscreen.textContent = document.fullscreenElement ? "⛶ 退出全螢幕" : "⛶ 全螢幕";
  }
  requestAnimationFrame(() => resizeCanvas());
});
btnStats.addEventListener("click", () => statsModal.classList.remove("hidden"));
btnCloseStats.addEventListener("click", () => statsModal.classList.add("hidden"));
statsModal.addEventListener("click", (e) => { if (e.target === statsModal) statsModal.classList.add("hidden"); });

// Match Hub controls
const openHub = () => hubModal.classList.remove("hidden");
btnHub.addEventListener("click", openHub);
btnCloseHub.addEventListener("click", () => hubModal.classList.add("hidden"));
hubModal.addEventListener("click", (e) => { if (e.target === hubModal) hubModal.classList.add("hidden"); });

document.querySelectorAll(".hub-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".hub-tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const target = btn.dataset.tab;
    document.getElementById("tabHighlights").classList.toggle("hidden", target !== "highlights");
    document.getElementById("tabAll").classList.toggle("hidden", target !== "all");
    document.getElementById("tabStandings").classList.toggle("hidden", target !== "standings");
  });
});

[filterSeries, filterTeam, filterMode, filterTag, sortMatches].forEach((el) => {
  el.addEventListener("change", applyMatchFilters);
});
filterSearch.addEventListener("input", applyMatchFilters);
btnLoadMore.addEventListener("click", () => {
  state.renderLimit += 80;
  renderFilteredMatches();
});

window.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
  if (e.code === "Space") { e.preventDefault(); btnPlayPause.click(); }
  else if (e.key === "h" || e.key === "H") hubModal.classList.toggle("hidden");
  else if (e.key === "v" || e.key === "V") toggleVision();
  else if (e.key === "s" || e.key === "S") toggleSignals();
  else if (e.key === "t" || e.key === "T") toggleTags();
  else if (e.key === "r" || e.key === "R") toggleActionCam();
  else if (e.key === "f" || e.key === "F") toggleSpectator();
  else if (e.key === "m" || e.key === "M") toggleMute();
  else if (e.key === "Escape") {
    if (state.slowmo.active || state.pendingSlowmo) {
      exitSlowMo();
      state.pendingSlowmo = null;
    } else if (!hubModal.classList.contains("hidden") || !statsModal.classList.contains("hidden")) {
      hubModal.classList.add("hidden");
      statsModal.classList.add("hidden");
    } else if (state.spectatorMode) {
      setSpectatorMode(false);
    }
  }
});

initServerConnection();
requestAnimationFrame(tickLoop);
