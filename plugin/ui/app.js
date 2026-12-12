// Voxology UI. Talks to the plug-in through JUCE's web relays (parameters), the "voxMeters"
// event (30 Hz) and four native functions (Auto-Edit).

import * as Juce from "./juce/index.js";
import { STYLES as SONG_STYLES } from "./mixstyles.js";
import { DAWS, dawOf, dawName, fillDaw } from "./daws.js";

// The DAW you work in: found from the host, or picked here / in Mixology / in Masterology (all three follow).
const DAW = { key: "cubase", picked: false, detected: "cubase", from: 0 };

const $ = (id) => document.getElementById(id);
const MINUS = "−";
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** A button that's picked (one of a set, or switched on): the .sel look, and aria-pressed for screen readers. */
const pickBtn = (b, yes) => { b.classList.toggle("sel", yes); b.setAttribute("aria-pressed", yes ? "true" : "false"); };
const setAttr = (e, name, value) => { if (e.getAttribute(name) !== value) e.setAttribute(name, value); };
const fmtNum = (v, d = 1) => (v < 0 && Math.abs(v) >= 0.5 * Math.pow(10, -d) ? MINUS : "") + Math.abs(v).toFixed(d);
const fmtDb = (v, d = 1) => `${fmtNum(v, d)} dB`;
const fmtSigned = (v, d = 1) => `${v >= 0.05 ? "+" : ""}${fmtNum(v, d)} dB`;
const fmtHz = (f) => (f >= 1000 ? `${(f / 1000).toFixed(1)} kHz` : `${Math.round(f)} Hz`);
const fmtPct = (v) => `${Math.round(v)} %`;
const fmtMs = (v) => `${Math.round(v)} ms`;
const fmtRate = (v) => `${v < 1 ? v.toFixed(2) : v.toFixed(1)} Hz`;
const DIM_MODES = ["Chorus", "Flanger", "Phaser"];
const fmtSt = (v) => (Math.abs(v) < 0.05 ? "0 st" : `${v > 0 ? "+" : MINUS}${Math.abs(v).toFixed(1)} st`);
const INTERVALS = ["Off", "3rd up", "5th up", "Octave up", "3rd down", "4th down", "5th down", "Octave down", "Unison", "4th up"];
const INTERVALS_SHORT = ["Off", "3rd \u2191", "5th \u2191", "8ve \u2191", "3rd \u2193", "4th \u2193", "5th \u2193", "8ve \u2193", "Unison", "4th \u2191"];
// Shown in this order (Unison, then 4th up, were added last to the parameter, so saved projects keep their choices):
// Off | Unison, then up | down in rows (3rd, 4th, 5th), octaves together on the last row (-1 = an empty slot).
const INTERVAL_ORDER = [0, 8, 1, 4, 9, 5, 2, 6, 3, 7];

// ---------------------------------------------------------------------------------------------
// Scale the fixed 1600x900 design to the window.
const stage = $("stage");
function fit() { stage.style.transform = `scale(${Math.min(window.innerWidth / 1600, window.innerHeight / 900)})`; }
window.addEventListener("resize", fit);
fit();

// Keyboard focus glows after Tab, never after a click. :focus-visible does that, but macOS WebKit before Safari 15.4
// doesn't have it: html.kbd (Tab pressed, no click since) gives the same glow there (styles.css).
window.addEventListener("keydown", (e) => { if (e.key === "Tab") document.documentElement.classList.add("kbd"); }, true);
window.addEventListener("pointerdown", () => document.documentElement.classList.remove("kbd"), true);

// ---------------------------------------------------------------------------------------------
// Easter egg: click the logo and every blue turns red (click again: blue). CSS does the colours and the
// art behind them (html.red); this swaps the <img> art for its *_red.webp twin and the spectrum colours.
const RED_ART = ["logo", "title", "knob_blank", "knob_db", "knob_hz", "knob_q", "knob_switch"];
const PAL = {};
const art = (name) => `assets/${name}${document.documentElement.classList.contains("red") && RED_ART.includes(name) ? "_red" : ""}.webp`;
function readPalette() {
  const css = getComputedStyle(document.documentElement);
  PAL.deep = css.getPropertyValue("--blue-deep-rgb").trim();
  PAL.grey = css.getPropertyValue("--blue-grey").trim().replace(/^#(..)(..)(..)$/, (_, r, g, b) => [r, g, b].map((h) => parseInt(h, 16)).join(","));
}
readPalette();
const uiRedGet = Juce.getNativeFunction("getUiRed");
const uiRedSet = Juce.getNativeFunction("setUiRed");
function setRed(red) {
  document.documentElement.classList.toggle("red", red);
  for (const img of document.querySelectorAll('img[src^="assets/"]')) {
    const name = img.getAttribute("src").slice(7, -5).replace(/_red$/, "");
    if (RED_ART.includes(name)) img.src = art(name);
  }
  readPalette();
  draw();
}
// Saved with the project: the plug-in keeps the choice, the UI asks for it when it opens.
$("logo").addEventListener("click", () => {
  const red = !document.documentElement.classList.contains("red");
  setRed(red);
  uiRedSet(red);
});
uiRedGet().then((red) => { if (red) setRed(true); }).catch(() => {});

// ---------------------------------------------------------------------------------------------
// Manual: docs/MANUAL.md, built into the plug-in, shown in an overlay (? MANUAL in the Learn card).
function markdownToHtml(md) {
  const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = (t) => esc(t).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>");
  const cells = (line) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  const lines = md.replace(/\r/g, "").split("\n"), out = [];
  let i = 0, h2 = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    let m;
    if ((m = /^(#{1,3}) (.*)$/.exec(line))) {
      const n = m[1].length;
      out.push(n === 2 ? `<h2 id="man-${h2++}">${inline(m[2])}</h2>` : `<h${n}>${inline(m[2])}</h${n}>`);
      i++;
    } else if (line.trim().startsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) rows.push(lines[i++]);
      const body = rows.filter((r, k) => !(k === 1 && /^[\s|:-]+$/.test(r)));
      out.push("<table><tr>" + cells(body[0]).map((c) => `<th>${inline(c)}</th>`).join("") + "</tr>"
        + body.slice(1).map((r) => "<tr>" + cells(r).map((c) => `<td>${inline(c)}</td>`).join("") + "</tr>").join("") + "</table>");
    } else if (/^(\d+\.|-) /.test(line)) {
      const ordered = /^\d+\./.test(line), tag = ordered ? "ol" : "ul", items = [];
      while (i < lines.length && (ordered ? /^\d+\. / : /^- /).test(lines[i])) items.push(lines[i++].replace(/^(\d+\.|-) /, ""));
      out.push(`<${tag}>` + items.map((t) => `<li>${inline(t)}</li>`).join("") + `</${tag}>`);
    } else {
      const para = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,3} |\||\d+\. |- )/.test(lines[i].trim())) para.push(lines[i++]);
      out.push(`<p>${inline(para.join(" "))}</p>`);
    }
  }
  return out.join("\n");
}
const manual = $("manual");
let manualLoaded = false;
async function openManual() {
  manual.hidden = false;
  if (manualLoaded) return;
  const body = $("manual-body"), toc = $("manual-toc");
  try {
    body.innerHTML = markdownToHtml(await (await fetch("MANUAL.md")).text());
    manualLoaded = true;
  } catch (e) {
    body.textContent = "The manual couldn't be loaded.";
    return;
  }
  toc.innerHTML = "";
  body.querySelectorAll("h2").forEach((h) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = h.textContent;
    b.addEventListener("click", () => { body.scrollTop = h.offsetTop - 8; toc.querySelectorAll("button").forEach((x) => x.classList.toggle("sel", x === b)); });
    toc.append(b);
  });
}
$("manual-btn").addEventListener("click", openManual);
$("manual-close").addEventListener("click", () => { manual.hidden = true; });
window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !manual.hidden) manual.hidden = true; });

// ---------------------------------------------------------------------------------------------
// Parameters
const NOTES_C = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const SLIDERS = ["ptAmount", "ptSpeed", "ptHumanize", "ptFormant", "ptVibrato", "ptTranspose", "hvLevel", "hvFormant", "hvCrew", "clLowCut", "clGateThr", "clGateRange", "clPops", "clBreath", "clNoise", "clRoom", "clClicks", "dsAmount", "dsSens", "dsFreq", "rdTarget", "rdRange",
  "cpPeak", "cpThr", "cpRatio", "cpMakeup", "cpMix", "saDrive", "saMix", "saAir", "dbAmount", "dbWidth", "dmAmount", "dmRate", "dmWidth",
  "dlFeedback", "dlMix", "dlTone", "dlDuck", "dlThrow", "rvDecay", "rvPredelay", "rvMix", "rvTone", "rvDuck", "rvThrow", "outGain", "outCeil", "umAmount", "inGain",
  ...[1, 2, 3, 4, 5].flatMap((b) => ["eqGain" + b, "eqFreq" + b]), "dqSens", "dqSmooth", ...[1, 2, 3, 4].flatMap((b) => ["dqCut" + b, "dqFreq" + b])];
const PT_RM = NOTES_C.map((_, k) => "ptRm" + k);
const TOGGLES = [...PT_RM, "recMode", "bypass", "listenA", "levelMatch", "ptOn", "clOn", "eqOn", "dqOn", "dsOn", "rdOn", "cpOn", "saOn", "dbOn", "dlOn", "dlPing", "rvOn", "hvMidi", "dmOn"];
const COMBOS = ["aeStyle", "aeIntensity", "ptKey", "ptScale", "ptMode", "ptKeySrc", "ptMidi", "rdSpeed", "cpStyle", "saMode", "dlTime", "dlChar", "rvType", "outPeaks", "mode", "umFocus", "hv1", "hv2", "hvStack", "dmMode", "clMode", "saScale"];
const P = {};
for (const id of SLIDERS) P[id] = Juce.getSliderState(id);
for (const id of TOGGLES) P[id] = Juce.getToggleState(id);
for (const id of COMBOS) P[id] = Juce.getComboBoxState(id);
const val = (id) => P[id].getScaledValue();
const on = (id) => !!P[id].getValue();
const choice = (id) => P[id].getChoiceIndex();

const aeStart = Juce.getNativeFunction("startAutoEdit");
const aeCancel = Juce.getNativeFunction("cancelAutoEdit");
const aeUndo = Juce.getNativeFunction("undoAutoEdit");
// A reply sent as an object (RackHost.h's jsonObject: JUCE escapes long text slowly) back as the JSON text this page reads.
const jsonText = (fn) => async (...args) => { const r = await fn(...args); return r == null || typeof r === "string" ? r : JSON.stringify(r); };
const aeGetReport = jsonText(Juce.getNativeFunction("getAutoEditReport"));
const aaGet = jsonText(Juce.getNativeFunction("getAutoAnalyze"));
const aaSet = Juce.getNativeFunction("setAutoAnalyze");
const aaApply = Juce.getNativeFunction("applyAutoAnalyze");
const aaDismiss = Juce.getNativeFunction("dismissAutoAnalyze");
const refChoose = Juce.getNativeFunction("chooseReference");
const refClear = Juce.getNativeFunction("clearReference");
const refList = jsonText(Juce.getNativeFunction("listReferences"));
const refSelect = Juce.getNativeFunction("selectReference");
const refDelete = Juce.getNativeFunction("deleteReference");
const refSetSplit = Juce.getNativeFunction("setReferenceSplit");
const refGet = jsonText(Juce.getNativeFunction("getReference"));
const umGetSources = Juce.getNativeFunction("getUnmaskSources");
const umSetSource = Juce.getNativeFunction("setUnmaskSource");
let refInfo = { state: "none" };   // Reference Match: none / loading / ok / problem

function scaledToNorm(state, v) {
  const { start, end, skew } = state.properties;
  return Math.pow(clamp((v - start) / (end - start), 0, 1), skew);
}
function setScaled(id, v) { P[id].setNormalisedValue(scaledToNorm(P[id], v)); }

/** Steps from the wheel, the arrow keys or the Transpose buttons come in bursts. Each burst is one host gesture (one
    undo step, one automation pass): it starts with the first step and ends 250 ms after the last one (touch(ms)
    sets how long it waits; a held key keeps it open between repeats). end() closes it at once (before a drag). */
const bursts = {};
function burst(id) {
  if (bursts[id]) return bursts[id];
  const s = P[id];
  let open = false, timer = 0;
  const end = () => { clearTimeout(timer); timer = 0; if (open) { open = false; s.sliderDragEnded(); } };
  return (bursts[id] = {
    touch(ms = 250, start = true) {
      if (!open && !start) return;
      if (!open) { open = true; s.sliderDragStarted(); }
      clearTimeout(timer);
      timer = setTimeout(end, ms);
    },
    end,
  });
}

/** The value one step up (dir 1) or down (-1): 1 % of the knob's travel (fine: 0.2 %). When the parameter's own
    step size would round that back to where it was (a whole-number knob at the slow end of its travel: Low Cut,
    Retune, Vibrato, Pre-delay, the EQ frequencies), it moves one parameter step instead, so every value is reachable.
    null = it can't move that way (at the end). */
function stepValue(id, dir, fine) {
  const s = P[id], { start, end, interval, skew } = s.properties;
  const lo = Math.min(start, end), hi = Math.max(start, end);
  const snap = (v) => clamp(interval > 0 ? start + interval * Math.floor((v - start) / interval + 0.5) : v, lo, hi);
  const same = (a, b) => Math.abs(a - b) <= Math.max(interval * 1e-3, (hi - lo) * 1e-7);
  const before = s.getScaledValue();
  const n = clamp(s.getNormalisedValue() + dir * (fine ? 0.002 : 0.01), 0, 1);
  let v = snap(Math.pow(n, 1 / skew) * (end - start) + start);
  if (same(v, before) && interval > 0) v = snap(before + dir * interval);
  return same(v, before) ? null : v;
}

/** A typed value -> the control's own units, kept in range (null = nothing to set). Takes "−3", "-3 dB", "1.2k" /
    "1.2 kHz" (a Hz knob also reads "6" as 6 kHz when 6 Hz is below its range), "2.5:1", "120 ms" / "0.12 s", "50 %",
    and the words the knob shows ("off", "flat", "as sung"). A knob that only goes one way from 0 ignores the sign:
    Breaths "-6" = 6 dB down, Threshold "20" = -20 dB. */
function parseTyped(text, s, fmt, def) {
  const { start, end } = s.properties;
  const lo = Math.min(start, end), hi = Math.max(start, end);
  const t = String(text).trim().toLowerCase().replace(/−/g, "-").replace(",", ".");
  const word = [start, end, def, 0].find((x) => x >= lo && x <= hi && fmt(x).toLowerCase() === t);
  if (word !== undefined) return word;
  const m = /([-+]?\d*\.?\d+)\s*(khz|k|ms|s(?!t))?/.exec(t);
  if (!m) return null;
  let v = parseFloat(m[1]);
  if (!Number.isFinite(v)) return null;
  const unit = fmt(hi);   // how the knob shows values: "... kHz", "... ms", "... s"
  if (m[2] === "khz" || m[2] === "k") v *= 1000;
  else if (m[2] === "ms" && / s$/.test(unit)) v /= 1000;
  else if (m[2] === "s" && / ms$/.test(unit)) v *= 1000;
  else if (!m[2] && /Hz$/.test(unit) && v < lo && v * 1000 <= hi) v *= 1000;
  if (lo >= 0) v = Math.abs(v);
  else if (hi <= 0) v = -Math.abs(v);
  return clamp(v, lo, hi);
}

/** Type a value into a box over its readout: Enter sets it, Esc cancels, clicking away sets it. One host undo step.
    after() redraws the control. */
function typeIn(valEl, id, fmt, def, after, refocus) {
  if (valEl.hidden) return;
  const s = P[id], shown = valEl.textContent;
  const input = document.createElement("input");
  input.type = "text";
  input.className = "value-input";
  input.value = shown;
  input.spellcheck = false;
  input.setAttribute("aria-label", "Type a value");
  input.style.width = `${Math.max(70, valEl.offsetWidth + 12)}px`;
  valEl.hidden = true;
  valEl.after(input);
  input.focus();
  input.select();
  let done = false;
  const finish = (commit, key) => {
    if (done) return;
    done = true;
    const v = commit && input.value.trim() !== shown ? parseTyped(input.value, s, fmt, def) : null;
    input.remove();
    valEl.hidden = false;
    if (v !== null) { burst(id).end(); s.sliderDragStarted(); s.setNormalisedValue(scaledToNorm(s, v)); s.sliderDragEnded(); after(); }
    if (key && refocus) refocus.focus();
  };
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); finish(true, true); }
    else if (e.key === "Escape") { e.preventDefault(); finish(false, true); }
    e.stopPropagation();
  });
  input.addEventListener("blur", () => finish(true, false));
}

// Latest meter frame.
const M = { pitchSung: 0, pitchTarget: -1, pitchCorr: 0, inShort: -100, outShort: -100, inPeak: -100, outPeak: -100, gate: 0, pops: 0, breath: 0, noise: 0, smooth: 0, click: 0, clicks: 0, clipNow: 0, clipTotal: 0, overNow: 0, hotPeak: -100, dyn: [0, 0, 0, 0], deEss: 0, rider: 0, peakGr: 0, levelGr: 0,
  satHarm: -100, throws: 0, throwWait: 0, matchDb: 0, bpm: 0, sr: 48000, aeState: 0, aeProgress: 0, aeHearing: false, aeUndo: false, aeReport: 0, aaState: 0, aaProgress: 0, aaVersion: 0, refVersion: 0, umDip: [0, 0, 0, 0, 0, 0], umVocal: [-120, -120, -120, -120, -120, -120], umLink: 0, hvNotes: [-1, -1, -1, -1, -1, -1, -1, -1],
  bkState: 0, bkSource: 0, scState: 0, bkKey: 0, bkMode: 0, bkSet: 0, bkUnclear: 0, bkOpen: -1, bkConf: 0, bkTune: 0, bkHeard: 0, keyUsed: 0, scaleUsed: 0, midiNotes: 0, heldNotes: 0, notesUsed: 0xFFF, recMode: 0, latencyMs: 33, in: null, out: null };
let report = null;          // last Auto-Edit report (parsed) or null
let analyze = null;         // Auto Analyze: { on, state, checks, fine, time, needs: [{ key, note, changes: [{ id, module, from, to }] }] }
const KNOBS = {};           // knob id -> { label, fmt } (Auto Analyze shows its moves in the knobs' own words)
// The report's "kept" list is in the engine's module order (Dimension, added later, is last there).
const ENGINE_ORDER = ["pitch", "cleanup", "eq", "dyneq", "deess", "rider", "comp", "sat", "double", "delay", "reverb", "out", "dimension"];
const keptFor = (i) => !!(report && report.kept && report.kept[ENGINE_ORDER.indexOf(MODULES[i].key)]);
let learnTab = "module";

// ---------------------------------------------------------------------------------------------
// Modules
const STYLES = ["Trap Lead", "Rap", "Melodic", "Robot", "R&B", "Pop", "Folk", "Natural Singer"];
const INTENSITIES = ["Light", "Balanced", "Strong"];
const DELAYS = ["1/4", "1/8", "1/8 dot", "1/4 dot", "1/16", "1/2"];
const EQ_BANDS = [
  { name: "Body", type: 0, q: 0.7 }, { name: "Mud", type: 1, q: 1.4 }, { name: "Nasal", type: 1, q: 1.6 },
  { name: "Presence", type: 1, q: 0.9 }, { name: "Air", type: 2, q: 0.7 },
];
const DYN_BANDS = [
  { name: "Boom", short: "B", q: 1.0, def: 150 }, { name: "Mud", short: "M", q: 1.4, def: 350 },
  { name: "Nasal", short: "N", q: 1.6, def: 1000 }, { name: "Harsh", short: "H", q: 1.4, def: 3500 },
];
const dynCut = (b) => val("dqCut" + (b + 1));
const dynFreq = (b) => val("dqFreq" + (b + 1));
const dynLive = (b) => (M.dyn && Number.isFinite(M.dyn[b]) ? M.dyn[b] : 0);   // dB, <= 0
const fmtCut = (v) => (v < 0.05 ? "Off" : `${MINUS}${v.toFixed(1)} dB`);
const eqGain = (b) => val("eqGain" + (b + 1));
const eqFreq = (b) => val("eqFreq" + (b + 1));
const COMP_STYLES = ["Clean", "FET", "Opto"];
const DELAY_CHARS = ["Clean", "Tape", "Analog"];
const REVERB_TYPES = ["Plate", "Room", "Hall", "Chamber"];
const PEAK_MODES = ["Off", "Clip", "Limit"];   // the Output's PEAKS (vox::kPeakModeNames)
const compNeutral = () => val("cpPeak") > -0.05 && val("cpRatio") < 1.005 && Math.abs(val("cpMakeup")) < 0.005;

const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const SCALES = ["Chromatic", "Major", "Minor", "Harmonic Minor", "Minor Pentatonic", "Major Pentatonic", "Dorian", "Phrygian", "Mixolydian", "Blues"];
const SCALES_SHORT = ["Chromatic", "Major", "Minor", "Harm. Minor", "Minor Penta", "Major Penta", "Dorian", "Phrygian", "Mixolydian", "Blues"];
const PITCH_MODES = ["Natural", "Classic", "Robot"];
const fmtVib = (v) => (Math.abs(v) < 0.5 ? "as sung" : v <= -99.5 ? "flat" : `${v > 0 ? "+" : MINUS}${Math.abs(Math.round(v))} %`);

/** The beat's key: its home note and mode ("B minor", "E mixolydian"); short form "Bm", "E mix". */
const MODE_NAMES = { 0: "major", 2: "dorian", 4: "phrygian", 5: "lydian", 7: "mixolydian", 9: "minor", 11: "locrian" };
const MODE_SHORT = { 0: "", 2: " dor", 4: " phr", 5: " lyd", 7: " mix", 9: "m", 11: " loc" };
function beatKeyName(short = false) {
  return short ? `${NOTES[M.bkKey]}${MODE_SHORT[M.bkMode] ?? ""}` : `${NOTES[M.bkKey]} ${MODE_NAMES[M.bkMode] ?? "major"}`;
}
const fmtTune = (c) => `${c >= 0 ? "+" : MINUS}${Math.abs(c).toFixed(0)}\u00A2`;

/** Key cell: AUTO | MANUAL source switch, the status line and the 12 keys. Following a key (the beat's,
    or the voice's own), the keys show the one in use (gold); clicking a key switches to Manual. */
function keyCell() {
  const cell = grid("ptKey", "Key", "", NOTES, 4);
  cell.classList.add("pt-key");
  const sub = cell.querySelector(".cell-sub");
  const sw = document.createElement("div");
  sw.className = "key-src";
  const btns = ["Auto", "Manual"].map((t, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = t;
    b.addEventListener("click", () => { P.ptKeySrc.setChoiceIndex(i); cell.update(); anyEdited(); });
    sw.appendChild(b);
    return b;
  });
  sub.after(sw);
  const keys = [...cell.querySelectorAll(".vseg button")];
  keys.forEach((b) => b.addEventListener("click", () => { if (choice("ptKeySrc") === 0 && M.bkState === 1) P.ptKeySrc.setChoiceIndex(1); }, true));
  cell.update = () => {
    const src = choice("ptKeySrc");
    btns.forEach((b, i) => pickBtn(b, i === src));
    const following = M.bkState === 1;
    cell.classList.toggle("following", following);
    keys.forEach((b, i) => b.classList.toggle("beat", following && i === M.keyUsed));
    const from = M.bkSource === 3 ? "voice" : "beat";
    const scSilent = M.scState === 1 && M.bkSource !== 2 && M.inShort > -70;   // side-chain on, vocal playing, beat silent
    sub.textContent = src === 1 ? "you set it" : scSilent && !following ? "beat: no sound"
      : following ? `${from}: ${beatKeyName(true)}`
      : M.bkState === 3 ? `${from}: listening\u2026` : "sing or play";
    sub.classList.toggle("lit", following);
  };
  liveMeters.push(cell);
  P.ptKeySrc.valueChangedEvent.addListener(cell.update);
  P.ptKeySrc.propertiesChangedEvent.addListener(cell.update);
  return cell;
}

/** Notes: the 12 notes (lit = Pitch may aim for it; click = switch it off), MIDI (Off / Notes / Learn)
    and Transpose. MIDI notes glow blue. */
function notesCell() {
  const cell = document.createElement("div");
  cell.className = "cell pt-notes";
  cell.innerHTML = `<span class="cell-label">Notes</span><span class="cell-sub">click = off</span><div class="note-grid"></div>
    <div class="key-src midi-src"></div><div class="tp"><button type="button" class="tp-dn">\u2212</button><span class="tp-v mono"></span><button type="button" class="tp-up">+</button></div>`;
  const grid = cell.querySelector(".note-grid");
  const notes = NOTES.map((t, k) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = t;
    b.title = `Switch ${t} off / on`;
    b.addEventListener("click", () => { const id = PT_RM[k]; P[id].setValue(!on(id)); cell.update(); anyEdited(); });
    grid.appendChild(b);
    return b;
  });
  const midiBox = cell.querySelector(".midi-src");
  const midiBtns = ["MIDI off", "Notes", "Learn"].map((t, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = t;
    b.addEventListener("click", () => { P.ptMidi.setChoiceIndex(i); cell.update(); anyEdited(); });
    midiBox.appendChild(b);
    return b;
  });
  const tpv = cell.querySelector(".tp-v");
  const tpText = (v) => { const t = Math.round(v); return t === 0 ? "transpose 0" : `transpose ${t > 0 ? "+" : MINUS}${Math.abs(t)}`; };
  const step = (d) => {   // (quick clicks in a row are one undo step)
    const now = Math.round(val("ptTranspose")), v = clamp(now + d, -12, 12);
    if (v === now) return;
    burst("ptTranspose").touch();
    setScaled("ptTranspose", v); cell.update(); anyEdited();
  };
  cell.querySelector(".tp-dn").addEventListener("click", () => step(-1));
  cell.querySelector(".tp-up").addEventListener("click", () => step(1));
  tpv.title = "Double-click to type a value";
  tpv.addEventListener("dblclick", () => typeIn(tpv, "ptTranspose", tpText, 0, () => { cell.update(); anyEdited(); }));
  cell.update = () => {
    const midi = choice("ptMidi");
    notes.forEach((b, k) => {
      const off = on(PT_RM[k]);
      b.classList.toggle("off", off);
      setAttr(b, "aria-pressed", String(!off));
      b.classList.toggle("in", !off && ((M.notesUsed >> k) & 1) === 1);
      b.classList.toggle("midi", midi > 0 && ((M.midiNotes >> k) & 1) === 1);
    });
    midiBtns.forEach((b, i) => pickBtn(b, i === midi));
    tpv.textContent = tpText(val("ptTranspose"));
  };
  liveMeters.push(cell);
  [...PT_RM, "ptMidi", "ptTranspose"].forEach((id) => P[id].valueChangedEvent.addListener(cell.update));
  return cell;
}

/** BEAT mode: what this beat's key and tuning are (sent to the vocals for Pitch). */
function beatKeyCell() {
  const cell = document.createElement("div");
  cell.className = "cell pitch-cell bk-cell";
  cell.innerHTML = `<span class="cell-label">Beat Key</span><span class="cell-sub">sent to Pitch</span>
    <div class="pitch-face"><div class="pf-row"><span class="pf-target bk-name">\u2014</span></div><div class="pf-cents mono bk-info">listening</div></div>`;
  const name = cell.querySelector(".bk-name"), info = cell.querySelector(".bk-info");
  cell.update = () => {
    if (M.bkState !== 5) { name.textContent = "\u2026"; info.textContent = M.bkHeard > 0 ? `listening ${Math.round(M.bkHeard)} / 6 s` : "press play"; return; }
    name.textContent = beatKeyName(false);
    name.style.fontSize = name.textContent.length > 9 ? "15px" : name.textContent.length > 7 ? "18px" : "22px";
    const open = M.bkOpen >= 0 ? ` \u00B7 ${NOTES[(M.bkOpen + 11) % 12]} / ${NOTES[M.bkOpen]} open` : "";
    info.textContent = `${Math.round(M.bkConf * 100)} % sure \u00B7 tuned ${Math.abs(M.bkTune) < 3 ? "A440" : fmtTune(M.bkTune)}${open}`;
  };
  liveMeters.push(cell);
  return cell;
}

/** Stack: Off / 2 / 4 / 6 more singers, or MIDI (the voices sing the chords you play instead). */
const STACK = ["Off", "2", "4", "6"];
function stackCell(onChange) {
  const cell = document.createElement("div");
  cell.className = "cell";
  cell.innerHTML = `<span class="cell-label">Stack</span><span class="cell-sub">more singers \u00B7 or MIDI</span><div class="vseg keys"></div>`;
  const box = cell.querySelector(".vseg");
  box.style.gridTemplateColumns = "repeat(2, 1fr)";
  const pick = (fn) => () => { fn(); refresh(); onChange(); anyEdited(); };
  const button = (label) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; return b; };
  const btns = STACK.map((label, i) => {
    const b = button(label);
    b.addEventListener("click", pick(() => { P.hvStack.setChoiceIndex(i); P.hvMidi.setValue(false); }));
    box.append(b);
    return b;
  });
  const midi = button("MIDI chords");
  midi.className = "wide";
  midi.title = "The voices sing the notes held on a MIDI track routed to Voxology (instead of Voice 1, Voice 2 and Stack). Click again to go back.";
  midi.addEventListener("click", pick(() => P.hvMidi.setValue(!on("hvMidi"))));
  box.append(midi);
  const refresh = () => {
    const m = on("hvMidi");
    btns.forEach((b, i) => pickBtn(b, !m && i === choice("hvStack")));
    pickBtn(midi, m);
  };
  for (const id of ["hvStack", "hvMidi"]) { P[id].valueChangedEvent.addListener(() => { refresh(); onChange(); }); P[id].propertiesChangedEvent.addListener(refresh); }
  refresh();
  cell.refresh = refresh;
  return cell;
}
/** Voices page: with MIDI on, the voices sing the held notes, so Voice 1 / 2 are dimmed. */
function voicesCells() {
  const tag = (cell, cls) => { cell.classList.add(cls); return cell; };
  const cells = [
    tag(knob("dbAmount", "Double", "stacked take", fmtPct, 0), "vc-dbl"),
    tag(knob("dbWidth", "Width", "how far apart", fmtPct, 70), "vc-wid"),
    tag(grid("hv1", "Voice 1", "left voice", INTERVALS_SHORT, 2, INTERVAL_ORDER), "vc-v1"),
    tag(grid("hv2", "Voice 2", "right voice", INTERVALS_SHORT, 2, INTERVAL_ORDER), "vc-v2"),
    tag(knob("hvLevel", "Level", "voices vs lead", fmtPct, 50), "vc-lvl"),
    tag(knob("hvFormant", "Formant", "voices' tone", fmtSt, 0, true), "vc-fmt"),
    tag(stackCell(() => refresh()), "vc-stk"),
    tag(knob("hvCrew", "Crew", "different singers", fmtPct, 0), "vc-crew"),
  ];
  const [, , v1, v2] = cells;
  const refresh = () => [v1, v2].forEach((c) => c.classList.toggle("inactive", on("hvMidi")));
  P.hvMidi.propertiesChangedEvent.addListener(refresh);
  refresh();
  return cells;
}

/** Pitch page: dims the knobs the chosen mode ignores (Robot: Retune / Humanize / Vibrato; Classic: Vibrato). */
/** Cleanup: Noise / Room by the classic reducer or the AI (Mode, the last cell). In AI mode Noise is how far the AI may
    turn the sound down (the top: Full, no limit) and Room is the AI's too (shown inactive). */
const aiCleanup = () => choice("clMode") === 1;
function cleanupCells() {
  const fmtNoise = (v) => (v < 0.05 ? "Off" : aiCleanup() ? (v >= 23.95 ? "AI full" : `AI ${MINUS}${v.toFixed(0)} dB`) : `${MINUS}${v.toFixed(1)} dB`);
  const noise = knob("clNoise", "Noise", "hiss & hum down", fmtNoise, 0);
  const room = knob("clRoom", "Room", "echo after words", (v) => (aiCleanup() ? "by the AI" : v < 0.05 ? "Off" : fmtPct(v)), 0);
  const mode = seg("clMode", "Mode", "noise & room", ["Classic", "AI"]);
  const show = () => {
    const ai = aiCleanup();
    room.classList.toggle("inactive", ai);
    noise.querySelector(".cell-sub").textContent = ai ? "AI: noise & room" : "hiss & hum down";
    noise.refresh(); room.refresh();
  };
  P.clMode.valueChangedEvent.addListener(show);   // (Auto-Edit, the host, the Rack)
  // A click here (the value is set before the host echoes it). Switching by hand, Noise follows the new meaning: to AI
  // with Noise (nearly) off -> AI full; to Classic from a deep AI setting -> 12 dB (deeper sounds watery there).
  let before = null;   // the Mode before this click (capture phase: before the button sets it)
  mode.addEventListener("click", () => { before = choice("clMode"); }, true);
  mode.addEventListener("click", () => setTimeout(() => {
    const now = choice("clMode");
    if (before !== null && now !== before) {
      const s = P.clNoise, v = val("clNoise");
      const to = now === 1 ? (v < 6 ? 24 : null) : (v > 15 ? 12 : null);
      if (to !== null) { s.sliderDragStarted(); s.setNormalisedValue(scaledToNorm(s, to)); s.sliderDragEnded(); anyEdited(); }
    }
    before = null;
    show();
  }, 0));
  const modeRefresh = mode.refresh;
  mode.refresh = () => { modeRefresh(); show(); };
  show();
  return [
    noise, room,
    knob("clLowCut", "Low Cut", "rumble below", (v) => (v <= 20.5 ? "Off" : fmtHz(v)), 20),
    knob("clPops", "Pops", "p & b thumps", (v) => (v < 0.05 ? "Off" : fmtPct(v)), 0),
    knob("clClicks", "Clicks", "mouth & lip", (v) => (v < 0.05 ? "Off" : fmtPct(v)), 0),
    knob("clBreath", "Breaths", "turned down", (v) => (v < 0.05 ? "Off" : `${MINUS}${v.toFixed(1)} dB`), 0),
    knob("clGateThr", "Gate", "opens above", fmtDb, -60),
    knob("clGateRange", "Gate Range", "gaps turned down", (v) => (v < 0.05 ? "Off" : fmtDb(v)), 0),
    multiMeter("Working", "right now", [["N", () => M.noise, 24, () => val("clNoise") >= 0.05 || (!aiCleanup() && val("clRoom") >= 0.05)],
      ["P", () => M.pops, 24, () => val("clPops") >= 0.05], ["C", () => M.click, 30, () => val("clClicks") >= 0.05], ["B", () => M.breath, 24, () => val("clBreath") >= 0.05],
      ["G", () => M.gate, 30, () => val("clGateRange") >= 0.05]]),
    mode,
  ];
}

function pitchCells() {
  const tag = (cell, cls) => { cell.classList.add(cls); return cell; };
  const cells = [
    tag(grid("ptMode", "Mode", "how it tunes", PITCH_MODES, 1), "pt-mode"),
    knob("ptAmount", "Amount", "how much", fmtPct, 0),
    knob("ptSpeed", "Retune", "how fast", fmtMs, 50),
    knob("ptVibrato", "Vibrato", "flat ↔ deeper", fmtVib, 0, true),
    knob("ptHumanize", "Humanize", "long notes live", fmtPct, 0),
    knob("ptFormant", "Formant", "deeper / thinner", fmtSt, 0, true),
    keyCell(),
    tag(grid("ptScale", "Scale", "allowed notes", SCALES_SHORT, 2), "pt-scale"),
    tag(pitchCell(), "pt-tune"),
    notesCell(),
  ];
  // Key, Scale, Tune, Notes: the status sits on the title line, bigger ("KEY \u00B7 beat: Bm").
  cells.slice(6).forEach((cell) => {
    const label = cell.querySelector(".cell-label"), sub = cell.querySelector(".cell-sub");
    const row = document.createElement("div");
    row.className = "cell-title";
    label.before(row);
    row.append(label, sub);
  });
  const [, , speed, vib, human, , , scaleCell] = cells;
  // Following the beat: the scale in use (your choice, or the beat's Major / Minor for Chromatic) glows gold.
  const scaleBtns = [...scaleCell.querySelectorAll(".vseg button")];
  scaleCell.update = () => {
    const following = M.bkState === 1;
    scaleCell.classList.toggle("following", following && M.scaleUsed !== choice("ptScale"));
    scaleBtns.forEach((b, i) => b.classList.toggle("beat", following && M.scaleUsed !== choice("ptScale") && i === M.scaleUsed));
  };
  liveMeters.push(scaleCell);
  const refresh = () => {
    const m = choice("ptMode");
    speed.classList.toggle("inactive", m === 2);
    human.classList.toggle("inactive", m === 2);
    vib.classList.toggle("inactive", m !== 0);
  };
  P.ptMode.valueChangedEvent.addListener(refresh);
  P.ptMode.propertiesChangedEvent.addListener(refresh);
  cells[0].querySelectorAll("button").forEach((btn) => btn.addEventListener("click", refresh));   // (a click here doesn't come back as an event)
  refresh();
  return cells;
}
const honeyRests = () => !!(M.honey && M.honey.resting);   // Honey Tune tunes this track: Pitch rests (see honeyTips)
const noteName = (m) => `${NOTES[((Math.round(m) % 12) + 12) % 12]}${Math.floor(Math.round(m) / 12) - 1}`;

/** Live pitch: the note you sing (with how far off, in cents) and the note it pulls to. */
function pitchCell() {
  const cell = document.createElement("div");
  cell.className = "cell pitch-cell";
  cell.innerHTML = `<span class="cell-label">Tune</span><span class="cell-sub">live</span>
    <div class="pitch-face"><div class="pf-row"><span class="pf-sung">\u2014</span><span class="pf-arrow">\u2192</span><span class="pf-target">\u2014</span></div>
    <div class="pf-bar"><i class="pf-zero"></i><i class="pf-dot"></i></div><div class="pf-cents mono">listening</div></div>`;
  const sung = cell.querySelector(".pf-sung"), tgt = cell.querySelector(".pf-target"), dot = cell.querySelector(".pf-dot"), c = cell.querySelector(".pf-cents");
  cell.update = () => {
    if (!M.pitchSung || M.pitchTarget < 0) { sung.textContent = "\u2014"; tgt.textContent = "\u2014"; c.textContent = "no note"; dot.style.left = "50%"; dot.classList.add("idle"); return; }
    const off = (M.pitchSung - M.pitchTarget) * 100;
    sung.textContent = noteName(M.pitchSung);
    tgt.textContent = noteName(M.pitchTarget);
    dot.classList.remove("idle");
    dot.style.left = `${50 + clamp(off, -50, 50)}%`;
    c.textContent = `${off >= 0 ? "+" : MINUS}${Math.abs(off).toFixed(0)}\u00A2 \u00B7 ${honeyRests() ? "resting" : `fix ${Math.abs(M.pitchCorr * 100).toFixed(0)}\u00A2`}`;
  };
  liveMeters.push(cell);
  return cell;
}

const MODULES = [
  { key: "pitch", name: "PITCH", onId: "ptOn", what: "auto-tune: natural tuning to the full robot effect",
    cells: pitchCells,
    stat: () => (honeyRests() ? ["resting", false] : val("ptAmount") < 0.05 ? ["idle", false] : M.pitchTarget >= 0 ? [`\u2192 ${noteName(M.pitchTarget)}`, true]
      : [`${NOTES[M.keyUsed]} ${SCALES_SHORT[M.scaleUsed].split(" ")[0].toLowerCase()} · ${PITCH_MODES[choice("ptMode")].toLowerCase()}`, true]) },
  { key: "cleanup", name: "CLEANUP", onId: "clOn", listen: 1, listenWhat: "what Cleanup takes out",
    what: "noise, room (classic or AI), low cut, pops, clicks, breaths and gate: the recording cleaned up",
    cells: cleanupCells,
    stat: () => {
      if (M.clipNow >= 1) return ["clipped in!", true];
      if (M.overNow >= 1) return ["too hot in!", true];
      if (M.pops < -3) return [`pop ${fmtNum(M.pops, 0)} dB`, true];
      if (M.click < -3) return ["click fixed", true];
      if (M.breath < -1) return [`breath ${fmtNum(M.breath, 0)} dB`, true];
      if (M.gate < -0.5) return [`gate ${fmtNum(M.gate, 0)} dB`, true];
      const parts = [val("clLowCut") > 20.5, val("clPops") >= 0.05, val("clBreath") >= 0.05, val("clGateRange") >= 0.05, val("clNoise") >= 0.05, !aiCleanup() && val("clRoom") >= 0.05, val("clClicks") >= 0.05].filter(Boolean).length;
      if (val("clNoise") >= 0.05) return aiCleanup() ? [val("clNoise") >= 23.95 ? "AI full" : `AI ${MINUS}${fmtNum(val("clNoise"), 0)} dB`, true] : [`noise ${MINUS}${fmtNum(val("clNoise"), 0)} dB`, true];
      return parts ? [val("clLowCut") > 20.5 ? `cut ${fmtHz(val("clLowCut"))}` : "ready", true] : ["idle", false];
    } },
  { key: "eq", name: "TONE EQ", onId: "eqOn", what: "body, mud, nasal, presence, air",
    cells: () => [
      ...EQ_BANDS.map((b, i) => knob("eqGain" + (i + 1), b.name, "gain", fmtSigned, 0, true)),
      ...EQ_BANDS.map((b, i) => knob("eqFreq" + (i + 1), b.name, "frequency", fmtHz, [180, 300, 900, 4000, 12000][i])),
    ],
    stat: () => { const n = [0, 1, 2, 3, 4].filter((b) => Math.abs(eqGain(b)) >= 0.05).length; return n ? [`${n} band${n > 1 ? "s" : ""}`, true] : ["flat", false]; } },
  { key: "dyneq", name: "DYNAMIC EQ", onId: "dqOn", listen: 2, listenWhat: "what the bands and Smooth cut", what: "cuts boom, mud, honk and harshness only when they jump out; Smooth tames ringing resonances",
    cells: () => [
      ...DYN_BANDS.map((b, i) => knob("dqCut" + (i + 1), b.name, "max cut", fmtCut, 0)),
      dynMeter(),
      knob("dqSmooth", "Smooth", "resonances", fmtPct, 0),
      ...DYN_BANDS.map((b, i) => knob("dqFreq" + (i + 1), b.name, "frequency", fmtHz, b.def)),
      knob("dqSens", "Sensitivity", "how easily", fmtPct, 50),
    ],
    stat: () => {
      const n = [0, 1, 2, 3].filter((b) => dynCut(b) >= 0.05).length;
      if (!n) return val("dqSmooth") >= 0.05 ? [M.smooth < -0.3 ? `smooth ${fmtDb(M.smooth)}` : "smooth", true] : ["idle", false];
      const deepest = Math.min(...[0, 1, 2, 3].map(dynLive));
      return deepest < -0.3 ? [fmtDb(deepest), true] : [`${n} band${n > 1 ? "s" : ""}`, true];
    } },
  { key: "deess", name: "DE-ESSER", onId: "dsOn", listen: 3, listenWhat: "the s sounds it takes out", what: "tames sharp s, t, sh and ch sounds",
    cells: () => [
      knob("dsAmount", "Amount", "how hard", fmtPct, 0),
      knob("dsSens", "Sensitivity", "how easily", fmtPct, 50),
      knob("dsFreq", "Frequency", "where s lives", fmtHz, 6000),
      meter("Cut", "on this s", () => M.deEss, 12, false, (v) => (v > -0.1 ? "0 dB" : fmtDb(v))),
    ],
    stat: () => (val("dsAmount") < 0.05 ? ["idle", false] : M.deEss < -0.3 ? [fmtDb(M.deEss), true] : ["ready", true]) },
  { key: "rider", name: "RIDER", onId: "rdOn", what: "rides the level like a fader, word by word",
    cells: () => [
      knob("rdTarget", "Target", "level to ride to", fmtDb, -20),
      knob("rdRange", "Range", "most it moves", (v) => (v < 0.05 ? "Off" : `±${fmtNum(v)} dB`), 0),
      seg("rdSpeed", "Speed", "how fast", ["Slow", "Med", "Fast"]),
      meter("Gain", "riding now", () => M.rider, 12, null, fmtSigned),
    ],
    stat: () => (val("rdRange") < 0.05 ? ["idle", false] : [fmtSigned(M.rider), true]) },
  { key: "comp", name: "COMPRESSOR", onId: "cpOn", what: "evens the performance: peak catcher + leveler, Clean, FET or Opto",
    cells: () => [
      seg("cpStyle", "Style", "character", COMP_STYLES),
      knob("cpPeak", "Peak", "catch spikes", (v) => (v > -0.05 ? "Off" : fmtDb(v)), 0),
      knob("cpThr", "Threshold", "smooth leveler", fmtDb, 0),
      knob("cpRatio", "Ratio", "how firm", (v) => `${v.toFixed(1)}:1`, 1),
      knob("cpMakeup", "Makeup", "level back up", fmtSigned, 0),
      knob("cpMix", "Mix", "parallel blend", fmtPct, 100),
      meter("Reduction", "peak + level", () => M.peakGr + M.levelGr, 18, false, (v) => (v > -0.1 ? "0 dB" : fmtDb(v))),
    ],
    stat: () => (compNeutral() ? ["idle", false] : [`${choice("cpStyle") ? COMP_STYLES[choice("cpStyle")] + " " : ""}${fmtDb(M.peakGr + M.levelGr)}`, true]) },
  { key: "sat", name: "SATURATION", onId: "saOn", what: "harmonics: warmth, density, presence, and Air on top",
    cells: () => [
      seg("saMode", "Mode", "character", ["Tape", "Tube", "Clip"]),
      knob("saDrive", "Drive", "how much", fmtDb, 0),
      knob("saMix", "Mix", "blend", fmtPct, 50),
      knob("saAir", "Air", "sparkle on top", (v) => (v < 0.05 ? "Off" : fmtPct(v)), 0),
      meter("Harmonics", "added now", () => M.satHarm, 60, true, (v) => (v <= -99 ? "none" : fmtDb(v)), -70),
    ],
    stat: () => {
      const air = val("saAir") >= 0.05 ? `air ${fmtPct(val("saAir"))}` : "";
      if (val("saDrive") < 0.05 || val("saMix") < 0.05) return air ? [air, true] : ["idle", false];
      return [["Tape", "Tube", "Clip"][choice("saMode")] + ` ${fmtNum(val("saDrive"), 0)} dB${air ? " + air" : ""}`, true];
    } },
  { key: "double", name: "VOICES", onId: "dbOn", what: "doubles, stacks and harmonies: in key, or the chords you play",
    cells: voicesCells,
    stat: () => {
      const notes = [...new Set((M.hvNotes || []).filter((n) => n >= 0).map(noteName))];
      if (notes.length) return [notes.length > 4 ? `${notes.length} notes` : notes.join(" \u00B7 "), true];
      if (on("hvMidi")) return M.heldNotes > 0 ? [`MIDI · ${M.heldNotes} held`, true] : ["MIDI: no notes", false];
      const h = [choice("hv1"), choice("hv2")].filter((i) => i > 0).map((i) => INTERVALS_SHORT[i]);
      if (choice("hvStack") > 0) h.push(`stack ${STACK[choice("hvStack")]}`);
      if (h.length && val("hvCrew") >= 0.5) h.push("crew");
      if (h.length) return [h.join(" + "), true];
      return val("dbAmount") < 0.05 ? ["idle", false] : [`double ${fmtPct(val("dbAmount"))}`, true];
    } },
  { key: "dimension", name: "DIMENSION", onId: "dmOn", what: "chorus, flanger or phaser: movement and width",
    cells: () => [
      grid("dmMode", "Mode", "the effect", DIM_MODES, 1),
      knob("dmAmount", "Amount", "how much", fmtPct, 0),
      knob("dmRate", "Speed", "how fast it moves", fmtRate, 0.5),
      knob("dmWidth", "Width", "left / right apart", fmtPct, 70),
    ],
    stat: () => (val("dmAmount") < 0.05 ? ["idle", false] : [`${DIM_MODES[choice("dmMode")]} ${fmtPct(val("dmAmount"))}`, true]) },
  { key: "delay", name: "DELAY", onId: "dlOn", what: "echoes locked to your song's tempo",
    cells: () => [
      seg("dlChar", "Character", "the repeats", DELAY_CHARS),
      vseg("dlTime", "Time", "on the beat", DELAYS),
      knob("dlFeedback", "Feedback", "repeats", fmtPct, 25),
      knob("dlMix", "Mix", "echo level", fmtPct, 0),
      knob("dlTone", "Tone", "darker repeats", fmtHz, 6000),
      knob("dlDuck", "Duck", "quiet while singing", fmtPct, 50),
      toggle("dlPing", "Ping-Pong", "bounce L / R", "ON", "OFF"),
      knob("dlThrow", "Throw", "echo on line ends", fmtPct, 0),
    ],
    stat: () => {
      const throwing = val("dlThrow") >= 0.05;
      if (val("dlMix") < 0.05) return throwing ? [`throws ${DELAYS[choice("dlTime")]}`, true] : ["idle", false];
      return [`${choice("dlChar") ? DELAY_CHARS[choice("dlChar")].toLowerCase() + " " : ""}${DELAYS[choice("dlTime")]} · ${fmtPct(val("dlMix"))}${throwing ? " + throws" : ""}`, true];
    } },
  { key: "reverb", name: "REVERB", onId: "rvOn", what: "a plate, room, hall or chamber: a space for the voice to live",
    cells: () => [
      vseg("rvType", "Type", "the space", REVERB_TYPES),
      knob("rvDecay", "Decay", "tail length", (v) => `${v.toFixed(1)} s`, 1.6),
      knob("rvPredelay", "Pre-delay", "keeps words clear", fmtMs, 20),
      knob("rvMix", "Mix", "space level", fmtPct, 0),
      knob("rvTone", "Tone", "tail brightness", fmtHz, 7000),
      knob("rvDuck", "Duck", "blooms in gaps", fmtPct, 30),
      knob("rvThrow", "Throw", "wash on line ends", fmtPct, 0),
    ],
    stat: () => {
      const throwing = val("rvThrow") >= 0.05;
      if (val("rvMix") < 0.05) return throwing ? ["throws", true] : ["idle", false];
      return [`${REVERB_TYPES[choice("rvType")].toLowerCase()} ${val("rvDecay").toFixed(1)} s · ${fmtPct(val("rvMix"))}${throwing ? " + throws" : ""}`, true];
    } },
  { key: "out", name: "OUTPUT", onId: null, what: "final level into your mix",
    cells: () => [
      knob("inGain", "Input", "level coming in", fmtSigned, 0, true),   // v0.80: Auto-Edit turns it down for a too-hot take
      knob("outGain", "Output", "level", fmtSigned, 0, true),
      seg("outPeaks", "Peaks", "past the ceiling", PEAK_MODES),
      knob("outCeil", "Ceiling", "highest peak", fmtDb, -1),
      meter("Out Peak", "loudest sample", () => M.outPeak, 60, true, (v) => (v <= -99 ? "−inf" : fmtDb(v)), -60),
    ],
    stat: () => {
      const peaks = choice("outPeaks"), input = val("inGain");   // (short: it has to fit the cell)
      if (Math.abs(input) >= 0.05) return [`input ${fmtNum(input, 1)} dB`, true];
      return [fmtSigned(val("outGain")) + (peaks ? ` · ${PEAK_MODES[peaks].toLowerCase()}` : ""), Math.abs(val("outGain")) >= 0.05 || peaks > 0];
    } },
];
let selected = 0;

// ---------------------------------------------------------------------------------------------
// Controls
let anyEdited = () => {};
const ARC = 135;
function arcPath(a0, a1, r = 40) {
  const p = (a) => [50 + r * Math.sin((a * Math.PI) / 180), 50 - r * Math.cos((a * Math.PI) / 180)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M ${x0} ${y0} A ${r} ${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${a1 > a0 ? 1 : 0} ${x1} ${y1}`;
}
let gradId = 0;
// The knob faces are the user's artwork (assets/knob_*.webp). The art stays still (so the gold drips
// never spin); a glowing value arc runs round the lattice ring and a pointer sits on the marble disc.
// Geometry in image pixels: inner disc centre / radius and outer ring radius (measured from the art).
const FACES = {
  db: { w: 226, h: 269, cx: 103, cy: 111, R: 68, outer: 106 },
  hz: { w: 223, h: 302, cx: 107, cy: 109, R: 65, outer: 104 },
  blank: { w: 223, h: 287, cx: 111, cy: 109, R: 66, outer: 105 },
};
function faceFor(id) {
  if (id === "ptSpeed") return ["blank", "ms"];
  if (/Throw/.test(id)) return ["blank", "%"];   // (before "Thr": that's Threshold)
  if (/Freq|LowCut|Tone|dmRate/.test(id)) return ["hz", ""];
  if (id === "rvDecay") return ["blank", "s"];
  if (id === "rvPredelay") return ["blank", "ms"];
  if (id === "cpRatio") return ["blank", ":1"];
  if (/Gain|Thr|Target|Range|Peak|Makeup|Drive|Cut|Breath|Noise|Ceil/.test(id)) return ["db", ""];
  return ["blank", "%"];
}
function knobSvg(face, glyph) {
  const f = FACES[face], g = `kg${gradId++}`, r = (f.R + f.outer) / 2;
  const p = (a, rad) => [f.cx + rad * Math.sin((a * Math.PI) / 180), f.cy - rad * Math.cos((a * Math.PI) / 180)];
  const arc = (a0, a1) => { const [x0, y0] = p(a0, r), [x1, y1] = p(a1, r); return `M ${x0} ${y0} A ${r} ${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} 1 ${x1} ${y1}`; };
  return `<img src="${art(`knob_${face}`)}" alt="" draggable="false">
  <svg viewBox="0 0 ${f.w} ${f.h}">
    <defs><filter id="${g}g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <linearGradient id="${g}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6cf"/><stop offset="0.5" stop-color="#e2b453"/><stop offset="1" stop-color="#9a6d1f"/></linearGradient></defs>
    <path d="${arc(-ARC, ARC)}" fill="none" style="stroke: var(--knob-track)" stroke-width="11" stroke-linecap="round"/>
    <path class="k-val" d="" fill="none" style="stroke: var(--knob-arc)" stroke-width="8" stroke-linecap="round" filter="url(#${g}g)"/>
    ${glyph ? `<text x="${f.cx}" y="${f.cy + 16}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${glyph.length > 1 ? 46 : 54}"
      fill="rgba(235,225,195,0.22)" stroke="#5e420f" stroke-width="7" stroke-linejoin="round">${glyph}</text>
    <text x="${f.cx}" y="${f.cy + 16}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${glyph.length > 1 ? 46 : 54}"
      fill="rgba(235,225,195,0.22)" stroke="url(#${g}t)" stroke-width="3.6" stroke-linejoin="round">${glyph}</text>` : ""}
    <g class="k-ptr"><rect x="${f.cx - 5}" y="${f.cy - f.R + 2}" width="10" height="22" rx="4" fill="#fffaf0" stroke="#8d641f" stroke-width="2.5"/></g>
  </svg>`;
}
const arcFor = (face, a0, a1) => {
  const f = FACES[face], r = (f.R + f.outer) / 2;
  const p = (a) => [f.cx + r * Math.sin((a * Math.PI) / 180), f.cy - r * Math.cos((a * Math.PI) / 180)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M ${x0} ${y0} A ${r} ${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} 1 ${x1} ${y1}`;
};

function knob(id, label, sub, fmt, def, bipolar = false) {
  const s = P[id];
  KNOBS[id] = { label, fmt };
  const [face, glyph] = faceFor(id);
  const fc = FACES[face];
  const cell = document.createElement("div");
  cell.className = "cell";
  cell.innerHTML = `<span class="cell-label">${label}</span><span class="cell-sub">${sub}</span>
    <div class="knob" tabindex="0" role="slider" aria-label="${label}">${knobSvg(face, glyph)}</div><span class="cell-value"></span>`;
  const k = cell.querySelector(".knob"), valEl = cell.querySelector(".cell-value");
  const arc = cell.querySelector(".k-val"), ptr = cell.querySelector(".k-ptr");
  const refresh = () => {
    const raw = s.getNormalisedValue();
    const n = Number.isFinite(raw) ? raw : 0;   // before the plug-in has sent the ranges
    const a = -ARC + 2 * ARC * clamp(n, 0, 1);
    const from = bipolar ? 0 : -ARC;
    arc.setAttribute("d", Math.abs(a - from) < 0.5 ? "" : arcFor(face, Math.min(from, a), Math.max(from, a)));
    ptr.setAttribute("transform", `rotate(${a} ${fc.cx} ${fc.cy})`);
    valEl.textContent = fmt(s.getScaledValue());
    const { start, end } = s.properties;   // screen readers: the value, its range and how it reads
    k.setAttribute("aria-valuenow", String(+s.getScaledValue().toFixed(4)));
    k.setAttribute("aria-valuemin", String(Math.min(start, end)));
    k.setAttribute("aria-valuemax", String(Math.max(start, end)));
    k.setAttribute("aria-valuetext", valEl.textContent);
  };
  const setNorm = (n) => { s.setNormalisedValue(clamp(n, 0, 1)); refresh(); anyEdited(); };
  // Wheel and arrow keys: one step at a time, each burst one undo step in the host (see burst()).
  const steps = burst(id);
  const step = (dir, fine, wait) => {
    const v = stepValue(id, dir, fine);
    if (v === null) { steps.touch(wait, false); return; }
    steps.touch(wait);
    s.setNormalisedValue(scaledToNorm(s, v));
    refresh(); anyEdited();
  };
  let drag = null;
  k.addEventListener("pointerdown", (e) => { steps.end(); k.setPointerCapture(e.pointerId); drag = { y: e.clientY, n: s.getNormalisedValue() }; s.sliderDragStarted(); e.preventDefault(); });
  k.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const scale = stage.getBoundingClientRect().height / 900;
    setNorm(drag.n + (drag.y - e.clientY) / scale / (e.shiftKey ? 1200 : 220));
  });
  const end = () => { if (drag) { drag = null; s.sliderDragEnded(); } };
  k.addEventListener("pointerup", end);
  k.addEventListener("pointercancel", end);
  k.addEventListener("dblclick", () => { steps.end(); s.sliderDragStarted(); setNorm(scaledToNorm(s, def)); s.sliderDragEnded(); });
  // A mouse wheel notch (or a line / page event) is one step, and so is the first event after a pause; a trackpad
  // swipe adds up its pixels (about 100 per step). Shift + wheel arrives sideways (deltaX): finer steps.
  let wheelAcc = 0, wheelLast = -1e9;
  k.addEventListener("wheel", (e) => {
    e.preventDefault();
    const d = e.deltaY || e.deltaX, now = performance.now(), fresh = now - wheelLast > 250;
    wheelLast = now;
    if (!d) return;
    let n;
    if (fresh || e.deltaMode !== 0) { n = d < 0 ? 1 : -1; wheelAcc = 0; }
    else { wheelAcc -= d; n = Math.trunc(wheelAcc / 100); wheelAcc -= n * 100; }
    if (!n) steps.touch(250, false);
    for (let i = 0; i < Math.abs(n); i++) step(Math.sign(n), e.shiftKey, 250);
  }, { passive: false });
  // Double-click the number (or Enter on the knob) to type an exact value.
  const type = () => typeIn(valEl, id, fmt, def, () => { refresh(); anyEdited(); }, k);
  valEl.title = "Double-click to type a value";
  valEl.addEventListener("dblclick", type);
  k.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowRight") step(1, e.shiftKey, 1000);   // (a held key repeats within 1 s)
    else if (e.key === "ArrowDown" || e.key === "ArrowLeft") step(-1, e.shiftKey, 1000);
    else if (e.key === "Enter") type();
    else return;
    e.preventDefault();
  });
  k.addEventListener("keyup", (e) => { if (e.key.startsWith("Arrow")) steps.touch(250, false); });
  k.addEventListener("blur", steps.end);
  s.valueChangedEvent.addListener(refresh);
  s.propertiesChangedEvent.addListener(refresh);
  refresh();
  cell.refresh = refresh;
  return cell;
}

function seg(id, label, sub, labels, vertical = false, order = null) {
  KNOBS[id] = { label, fmt: (v) => labels[Math.round(v)] ?? String(v) };
  const s = P[id];
  const cell = document.createElement("div");
  cell.className = "cell";
  cell.innerHTML = `<span class="cell-label">${label}</span><span class="cell-sub">${sub}</span><div class="${vertical ? "vseg" : "seg"}"></div>`;
  const box = cell.querySelector(vertical ? ".vseg" : ".seg");
  const shown = order || labels.map((_, i) => i);   // choice indices, in the order the buttons appear (-1 = a gap)
  const btns = shown.map((i) => {
    if (i < 0) { const gap = document.createElement("span"); box.appendChild(gap); return gap; }
    const b = document.createElement("button");
    b.type = "button"; b.textContent = labels[i];
    b.addEventListener("click", () => { s.setChoiceIndex(i); refresh(); anyEdited(); });
    box.appendChild(b);
    return b;
  });
  const refresh = () => btns.forEach((b, k) => { if (shown[k] >= 0) pickBtn(b, shown[k] === s.getChoiceIndex()); });
  s.valueChangedEvent.addListener(refresh);
  s.propertiesChangedEvent.addListener(refresh);
  refresh();
  cell.refresh = refresh;
  return cell;
}
const vseg = (id, label, sub, labels) => seg(id, label, sub, labels, true);
/** A grid of choice buttons with a set number of columns (Key: 4 x 3, Scale: one column). */
function grid(id, label, sub, labels, cols, order = null) {
  const cell = seg(id, label, sub, labels, true, order);
  const box = cell.querySelector(".vseg");
  box.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  box.classList.add(cols === 1 ? "list" : "keys");
  return cell;
}

function toggle(id, label, sub, onText, offText) {
  const s = P[id];
  const cell = document.createElement("div");
  cell.className = "cell";
  cell.innerHTML = `<span class="cell-label">${label}</span><span class="cell-sub">${sub}</span><button type="button" class="chip"></button>`;
  const b = cell.querySelector("button");
  const refresh = () => { b.textContent = s.getValue() ? onText : offText; b.classList.toggle("on", !!s.getValue()); b.setAttribute("aria-pressed", String(!!s.getValue())); };
  b.addEventListener("click", () => { s.setValue(!s.getValue()); refresh(); anyEdited(); });
  s.valueChangedEvent.addListener(refresh);
  refresh();
  cell.refresh = refresh;
  return cell;
}

const liveMeters = [];
function meter(label, sub, get, range, up, fmt, floor = 0) {
  const cell = document.createElement("div");
  cell.className = "cell meter-cell";
  cell.innerHTML = `<span class="cell-label">${label}</span><span class="cell-sub">${sub}</span><div class="mbar${up ? " up" : ""}"><i></i></div><span class="cell-value"></span>`;
  const bar = cell.querySelector("i"), v = cell.querySelector(".cell-value");
  cell.update = () => {
    const x = get();
    const frac = up === true ? (x - floor) / range : up === null ? Math.abs(x) / range : -x / range;
    bar.style.height = `${clamp(frac, 0, 1) * (bar.parentElement.clientHeight - 6)}px`;
    v.textContent = fmt(x);
  };
  liveMeters.push(cell);
  cell.update();
  return cell;
}

/** Several live bars in one cell: [letter, value (dB, <= 0), full scale (dB), in use?]. */
function multiMeter(label, sub, bars) {
  const cell = document.createElement("div");
  cell.className = "cell meter-cell dyn-meter";
  cell.innerHTML = `<span class="cell-label">${label}</span><span class="cell-sub">${sub}</span><div class="dyn-bars">${bars.map(([n]) =>
    `<div class="dyn-col"><div class="mbar"><i></i></div><span class="dyn-name mono">${n}</span></div>`).join("")}</div><span class="cell-value"></span>`;
  const is = [...cell.querySelectorAll(".mbar i")], cols = [...cell.querySelectorAll(".dyn-col")], v = cell.querySelector(".cell-value");
  cell.update = () => {
    let deepest = 0;
    bars.forEach(([, get, range, used], k) => {
      const x = get() || 0;
      deepest = Math.min(deepest, x);
      is[k].style.height = `${clamp(-x / range, 0, 1) * (is[k].parentElement.clientHeight - 6)}px`;
      cols[k].classList.toggle("off", !used());
    });
    v.textContent = deepest > -0.1 ? "0 dB" : fmtDb(deepest);
  };
  liveMeters.push(cell);
  cell.update();
  return cell;
}

/** Dynamic EQ: one live bar per band (how much it's cutting right now). */
function dynMeter() {
  const cell = document.createElement("div");
  cell.className = "cell meter-cell dyn-meter";
  cell.innerHTML = `<span class="cell-label">Cutting</span><span class="cell-sub">right now</span><div class="dyn-bars">${DYN_BANDS.map((b) =>
    `<div class="dyn-col"><div class="mbar"><i></i></div><span class="dyn-name mono">${b.short}</span></div>`).join("")}</div><span class="cell-value"></span>`;
  const bars = [...cell.querySelectorAll(".mbar i")], cols = [...cell.querySelectorAll(".dyn-col")], v = cell.querySelector(".cell-value");
  cell.update = () => {
    let deepest = 0;
    bars.forEach((bar, b) => {
      const x = dynLive(b);
      deepest = Math.min(deepest, x);
      bar.style.height = `${clamp(-x / 12, 0, 1) * (bar.parentElement.clientHeight - 6)}px`;
      cols[b].classList.toggle("off", dynCut(b) < 0.05);
    });
    v.textContent = deepest > -0.1 ? "0 dB" : fmtDb(deepest);
  };
  liveMeters.push(cell);
  cell.update();
  return cell;
}

// Build every module's cells once (they stay bound to their parameters).
const cellsByModule = MODULES.map((m) => m.cells());

// ---------------------------------------------------------------------------------------------
// BEAT mode: Unmask (its own page; the vocal chain's hive is hidden)
const UM_BANDS = [{ hz: 200, n: "200" }, { hz: 400, n: "400" }, { hz: 800, n: "800" }, { hz: 1600, n: "1.6k" }, { hz: 3150, n: "3.2k" }, { hz: 6300, n: "6.3k" }];
let umSources = { sources: [], selected: "" }, umPicked = 0;   // umPicked: counts your picks (an older answer is ignored)
function sourceCell() {
  const cell = document.createElement("div");
  cell.className = "cell src";
  cell.innerHTML = `<span class="cell-label">Make room for</span><span class="cell-sub">which vocal</span><div class="src-list"></div>`;
  const box = cell.querySelector(".src-list");
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
  // Asked for every second: the buttons are rebuilt only when the list of vocals changes (so a click or the
  // keyboard focus isn't lost); the one in use is marked in place.
  let shown = null, btns = [];
  cell.refresh = () => {
    const list = umSources.sources || [];
    const key = JSON.stringify(list.map((x) => x.name));
    if (key !== shown) {
      shown = key;
      btns = [];
      box.replaceChildren();
      if (!list.length) box.append(make("div", "none", "No vocal found yet. Put Voxology on your vocal (VOCAL mode) and press play."));
      else {
        const mk = (label, name) => {
          const b = make("button", "", label);
          b.type = "button";
          b.addEventListener("click", () => { umPicked++; umSources.selected = name; cell.refresh(); umSetSource(name); });
          box.append(b);
          btns.push([b, name]);
        };
        mk(list.length > 1 ? `All vocals (${list.length})` : "All vocals", "");
        list.forEach((x) => mk(x.name, x.name));
      }
    }
    for (const [b, name] of btns) pickBtn(b, (umSources.selected || "") === name);
  };
  cell.refresh();
  return cell;
}
const UNMASK = { key: "unmask", name: "UNMASK", onId: null, what: "the beat steps back where your vocal sings",
  cells: () => [
    knob("umAmount", "Amount", "how far back", fmtPct, 50),
    seg("umFocus", "Focus", "where it dips", ["Centre", "Full"]),
    sourceCell(),
    beatKeyCell(),
    Object.assign(multiMeter("Dipping", "right now", UM_BANDS.map((b, i) => [b.n, () => (M.umDip ? M.umDip[i] : 0), 6, () => val("umAmount") >= 0.05])), { className: "cell meter-cell dyn-meter um-meter" }),
  ],
  stat: () => [M.umLink > 0 ? "hearing vocal" : "no vocal", M.umLink > 0] };
const unmaskCells = UNMASK.cells();
let beat = false;
let lastLinkSeen = performance.now();   // the "no vocal" warning waits 2 s (the link needs a moment after loading)
const cur = () => (beat ? UNMASK : MODULES[selected]);

async function fetchSources() {
  const picked = umPicked;
  let got;
  try { got = JSON.parse((await umGetSources()) || "{}"); } catch { got = { sources: [], selected: "" }; }
  if (picked !== umPicked) return;   // asked before your last pick: it would show the old choice for a second
  umSources = got && typeof got === "object" ? got : {};
  if (!Array.isArray(umSources.sources)) umSources.sources = [];
  unmaskCells.forEach((c) => c.classList.contains("src") && c.refresh());
}
setInterval(() => { if (beat) fetchSources(); }, 1000);

function applyMode() {
  const b = choice("mode") === 1;
  document.querySelectorAll("#mode button").forEach((x) => pickBtn(x, Number(x.dataset.m) === (b ? 1 : 0)));
  if (b === beat && cellsEl.dataset.page) return;
  beat = b;
  document.body.classList.toggle("beat", beat);
  $("chain-title").textContent = beat ? "BEAT" : "SIGNAL CHAIN";
  document.querySelector("#visual .caps").textContent = beat ? "BEAT SPECTRUM" : "VOCAL SPECTRUM";
  document.querySelector("#visual .legend").innerHTML = beat
    ? '<i class="sw in"></i>your beat <i class="sw out"></i>after Unmask <i class="sw dyn"></i>making room <i class="sw eq"></i>your vocal'
    : '<i class="sw in"></i>your vocal <i class="sw out"></i>after Voxology <i class="sw eq"></i>Tone EQ <i class="sw dyn"></i>Dynamic EQ';
  if (beat) {
    cellsEl.dataset.cols = "6";
    cellsEl.dataset.page = "unmask";
    cellsEl.replaceChildren(...unmaskCells);
    unmaskCells.forEach((c) => c.refresh && c.refresh());
    renderModuleHead();
    learnTab = "module";
    renderLearn();
    fetchSources();
  } else select(selected);
}
document.querySelectorAll("#mode button").forEach((x) => x.addEventListener("click", () => { P.mode.setChoiceIndex(Number(x.dataset.m)); applyMode(); }));
P.mode.valueChangedEvent.addListener(applyMode);
P.mode.propertiesChangedEvent.addListener(applyMode);

// ---------------------------------------------------------------------------------------------
// Honeycomb chain
const hive = $("hive");
const hexes = MODULES.map((m, i) => {
  const row = Math.floor(i / 2), col = i % 2;   // 13 cells in a honeycomb, two per row (Output alone at the bottom)
  const h = document.createElement("div");
  h.className = "hex";
  h.style.setProperty("--tex", `linear-gradient(160deg, rgba(255,255,255,0.5), rgba(255,255,255,0) 45%), var(--art-${["marble-blue", "marble-cream", "marble-blue2", "marble-cream2"][(i * 3 + row) % 4]}) center / cover`);
  h.style.left = `${col * 96 + (row % 2) * 48 + 36}px`;
  h.style.top = `${row * 79 + 2}px`;
  h.innerHTML = `<div class="rim"></div><div class="face"><span class="num">${String(i + 1).padStart(2, "0")}</span>
    <span class="name">${m.name}</span><span class="stat"></span>${m.onId ? `<button type="button" class="dot" aria-label="${m.name} on / off"></button>` : ""}</div>`;
  // A cell is a button: Tab to it, Enter or Space opens it (the dot inside is its own button).
  h.tabIndex = 0;
  h.setAttribute("role", "button");
  h.setAttribute("aria-label", `${String(i + 1).padStart(2, "0")} ${m.name}`);
  h.addEventListener("click", () => select(i));
  h.addEventListener("keydown", (e) => { if (e.target === h && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); select(i); } });
  const dot = h.querySelector(".dot");
  if (dot) dot.addEventListener("click", (e) => { e.stopPropagation(); P[m.onId].setValue(!on(m.onId)); refreshHive(); renderModuleHead(); anyEdited(); });
  hive.appendChild(h);
  return h;
});
function refreshHive() {
  MODULES.forEach((m, i) => {
    const h = hexes[i];
    const isOn = !m.onId || on(m.onId);
    h.classList.toggle("off", !isOn);
    h.classList.toggle("sel", i === selected);
    setAttr(h, "aria-current", i === selected ? "true" : "false");
    const dot = h.querySelector(".dot");
    if (dot) setAttr(dot, "aria-pressed", String(isOn));
    try {   // (one module's odd reading doesn't stop the rest of the honeycomb)
      const [text, active] = m.stat();
      h.classList.toggle("idle", !active);
      h.querySelector(".stat").textContent = isOn ? text : "off";
    } catch { /* keeps its last status */ }
  });
}

// ---------------------------------------------------------------------------------------------
// Module panel
const cellsEl = $("cells");
// LISTEN: hear only what a module takes out (Cleanup, Dynamic EQ, De-Esser; numbers as vox::listen). Monitoring only:
// the plug-in forgets it when the window closes and never applies it in a bounce. Opening another module follows it
// there (or stops it, on a module without it), so it is never left on by mistake.
const setListen = Juce.getNativeFunction("setListen");
let listenWanted = 0;
setListen(0).catch(() => {});
function wantListen(mode) {
  if (mode === listenWanted) return;
  listenWanted = mode;
  setListen(mode).catch(() => {});
  refreshListen();
}
function refreshListen() {
  const m = cur(), b = $("mod-listen");
  if (!b) return;
  b.hidden = beat || !m.listen;
  const mine = !beat && !!m.listen && listenWanted === m.listen;
  const playing = mine && M.listenNow === m.listen;
  b.classList.toggle("on", mine);
  b.classList.toggle("listening", playing);
  b.textContent = playing ? "LISTENING" : mine ? "LISTEN\u2026" : "LISTEN";
  b.setAttribute("aria-pressed", String(mine));
  let what = m.what;
  if (mine && (on("listenA") || on("bypass"))) what = "LISTEN plays on B: switch to B to hear it";
  else if (mine && !playing) what = "Listening in a moment\u2026";
  else if (playing) what = (M.listenUnder ?? -100) <= -99 ? "Listening: nothing taken out right now"
    : `Listening to ${m.listenWhat}${(M.listenGain || 0) >= 1 ? ` (+${fmtNum(M.listenGain, 0)} dB to hear it)` : ""}`;
  const w = $("mod-what");
  if (w.textContent !== what) w.textContent = what;
  w.classList.toggle("listening", mine);
}
$("mod-listen").addEventListener("click", () => { const m = cur(); if (m.listen) wantListen(listenWanted === m.listen ? 0 : m.listen); });

function renderModuleHead() {
  const m = cur();
  $("mod-num").textContent = beat ? "BEAT" : String(selected + 1).padStart(2, "0");
  $("mod-name").textContent = m.name;
  $("mod-what").textContent = m.what;
  refreshListen();
  const pw = $("mod-power");
  pw.hidden = !m.onId;
  if (m.onId) { pw.textContent = on(m.onId) ? "ON" : "OFF"; pw.classList.toggle("on", on(m.onId)); pw.setAttribute("aria-pressed", String(on(m.onId))); pw.setAttribute("aria-label", `${m.name} on / off`); }
  $("mod-kept").hidden = beat || !(report && report.ok && keptFor(selected));
}
$("mod-power").addEventListener("click", () => {
  const m = MODULES[selected];
  if (!m.onId) return;
  P[m.onId].setValue(!on(m.onId));
  renderModuleHead(); refreshHive(); anyEdited();
});
function select(i) {
  selected = i;
  if (listenWanted) wantListen(MODULES[i].listen || 0);   // LISTEN follows you to the module you open (or stops)
  if (beat) return;
  cellsEl.dataset.cols = MODULES[i].key === "eq" || MODULES[i].key === "dyneq" || MODULES[i].key === "cleanup" || MODULES[i].key === "double" || MODULES[i].key === "delay" || MODULES[i].key === "comp" || MODULES[i].key === "reverb" ? "5" : "6";   // EQs: amounts on top, frequencies below; Cleanup, Voices: two rows
  cellsEl.dataset.mod = MODULES[i].key;
  cellsEl.dataset.page = MODULES[i].key;
  cellsEl.replaceChildren(...cellsByModule[i]);
  cellsByModule[i].forEach((c) => c.refresh && c.refresh());
  renderModuleHead();
  refreshHive();
  learnTab = "module";
  renderLearn();
}

// ---------------------------------------------------------------------------------------------
// Spectrum + Tone EQ curve
const canvas = $("spec"), ctx = canvas.getContext("2d");
const plot = $("plot");
const PW = 714, PH = 204;
canvas.width = PW * 2; canvas.height = PH * 2;
ctx.scale(2, 2);
const F_LO = 20, F_HI = 20000, DB_TOP = -6, DB_BOT = -84, EQ_VIEW = 15;
const xFor = (f) => (Math.log(f / F_LO) / Math.log(F_HI / F_LO)) * PW;
const fFor = (x) => F_LO * Math.pow(F_HI / F_LO, x / PW);
const ySpec = (db) => ((DB_TOP - db) / (DB_TOP - DB_BOT)) * PH;
const yEq = (db) => PH / 2 - (db / EQ_VIEW) * (PH / 2 - 14);
const dbForY = (y) => ((PH / 2 - y) / (PH / 2 - 14)) * EQ_VIEW;

function coeffs(type, f, gain, q, sr) {
  const w0 = (2 * Math.PI * Math.min(f, 0.45 * sr)) / sr, cw = Math.cos(w0), A = Math.pow(10, gain / 40), alpha = Math.sin(w0) / (2 * q);
  if (type === 1) {
    const a0 = 1 + alpha / A;
    return [(1 + alpha * A) / a0, (-2 * cw) / a0, (1 - alpha * A) / a0, (-2 * cw) / a0, (1 - alpha / A) / a0];
  }
  const k = 2 * Math.sqrt(A) * alpha;
  if (type === 0) {
    const a0 = A + 1 + (A - 1) * cw + k;
    return [(A * (A + 1 - (A - 1) * cw + k)) / a0, (2 * A * (A - 1 - (A + 1) * cw)) / a0, (A * (A + 1 - (A - 1) * cw - k)) / a0, (-2 * (A - 1 + (A + 1) * cw)) / a0, (A + 1 + (A - 1) * cw - k) / a0];
  }
  const a0 = A + 1 - (A - 1) * cw + k;
  return [(A * (A + 1 + (A - 1) * cw + k)) / a0, (-2 * A * (A - 1 + (A + 1) * cw)) / a0, (A * (A + 1 + (A - 1) * cw - k)) / a0, (2 * (A - 1 - (A + 1) * cw)) / a0, (A + 1 - (A - 1) * cw - k) / a0];
}
function magDb(c, f, sr) {
  const w = (2 * Math.PI * f) / sr, cw = Math.cos(w), c2 = Math.cos(2 * w);
  const [b0, b1, b2, a1, a2] = c;
  const num = b0 * b0 + b1 * b1 + b2 * b2 + 2 * (b0 * b1 + b1 * b2) * cw + 2 * b0 * b2 * c2;
  const den = 1 + a1 * a1 + a2 * a2 + 2 * (a1 + a1 * a2) * cw + 2 * a2 * c2;
  return 10 * Math.log10(Math.max(num, 1e-30) / Math.max(den, 1e-30));
}
function eqResponse(f) {
  if (!on("eqOn")) return 0;
  const sr = M.sr || 48000;
  let db = 0;
  EQ_BANDS.forEach((b, i) => { const g = eqGain(i); if (Math.abs(g) > 1e-4) db += magDb(coeffs(b.type, eqFreq(i), g, b.q, sr), f, sr); });
  return db;
}

/** Dynamic EQ curve for a set of cuts (dB, >= 0 each). */
function dynResponse(f, cuts) {
  const sr = M.sr || 48000;
  let db = 0;
  DYN_BANDS.forEach((b, i) => { if (cuts[i] > 1e-3) db += magDb(coeffs(1, dynFreq(i), -cuts[i], b.q, sr), f, sr); });
  return db;
}
const dynPage = () => MODULES[selected] && MODULES[selected].key === "dyneq";

const nodes = EQ_BANDS.map((b, i) => {
  const n = document.createElement("div");
  n.className = "node";
  n.textContent = String(i + 1);
  n.title = `${b.name}: drag to change, double-click to reset`;
  let drag = false;
  n.addEventListener("pointerdown", (e) => { burst("eqGain" + (i + 1)).end(); burst("eqFreq" + (i + 1)).end(); n.setPointerCapture(e.pointerId); drag = true; P["eqGain" + (i + 1)].sliderDragStarted(); P["eqFreq" + (i + 1)].sliderDragStarted(); showNode(i); e.preventDefault(); });
  n.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const r = plot.getBoundingClientRect(), scale = r.width / PW;
    const x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale;
    setScaled("eqFreq" + (i + 1), fFor(x));
    setScaled("eqGain" + (i + 1), clamp(dbForY(y), -12, 12));
    if (!on("eqOn")) P.eqOn.setValue(true);
    showNode(i); anyEdited();
  });
  const end = () => { if (drag) { drag = false; P["eqGain" + (i + 1)].sliderDragEnded(); P["eqFreq" + (i + 1)].sliderDragEnded(); $("eq-readout").textContent = ""; } };
  n.addEventListener("pointerup", end);
  n.addEventListener("pointercancel", end);
  n.addEventListener("dblclick", () => { burst("eqGain" + (i + 1)).end(); P["eqGain" + (i + 1)].sliderDragStarted(); setScaled("eqGain" + (i + 1), 0); P["eqGain" + (i + 1)].sliderDragEnded(); anyEdited(); });
  $("eq-nodes").appendChild(n);
  return n;
});
// Dynamic EQ points: left / right = frequency, down = Max Cut (shown while its page is open).
const dynNodes = DYN_BANDS.map((b, i) => {
  const n = document.createElement("div");
  n.className = "node dyn";
  n.textContent = b.short;
  n.title = `${b.name}: drag to set where and how much it may cut, double-click to turn the band off`;
  const ids = ["dqCut" + (i + 1), "dqFreq" + (i + 1)];
  let drag = false;
  n.addEventListener("pointerdown", (e) => { n.setPointerCapture(e.pointerId); drag = true; ids.forEach((id) => { burst(id).end(); P[id].sliderDragStarted(); }); showDynNode(i); e.preventDefault(); });
  n.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const r = plot.getBoundingClientRect(), scale = r.width / PW;
    const x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale;
    setScaled("dqFreq" + (i + 1), fFor(x));
    setScaled("dqCut" + (i + 1), clamp(-dbForY(y), 0, 12));
    if (!on("dqOn")) P.dqOn.setValue(true);
    showDynNode(i); anyEdited();
  });
  const end = () => { if (drag) { drag = false; ids.forEach((id) => P[id].sliderDragEnded()); $("eq-readout").textContent = ""; } };
  n.addEventListener("pointerup", end);
  n.addEventListener("pointercancel", end);
  n.addEventListener("dblclick", () => { burst(ids[0]).end(); P[ids[0]].sliderDragStarted(); setScaled(ids[0], 0); P[ids[0]].sliderDragEnded(); anyEdited(); });
  $("eq-nodes").appendChild(n);
  return n;
});
function showDynNode(i) { $("eq-readout").textContent = `${DYN_BANDS[i].name}  up to ${fmtCut(dynCut(i))} at ${fmtHz(dynFreq(i))}`; }

function showNode(i) { $("eq-readout").textContent = `${EQ_BANDS[i].name}  ${fmtSigned(eqGain(i))} at ${fmtHz(eqFreq(i))}`; }

function drawSpectrum(data, color, fill) {
  if (!data || !data.length) return;
  ctx.beginPath();
  data.forEach((db, i) => {
    const f = 20 * Math.pow(1000, i / (data.length - 1));
    const x = xFor(f), y = ySpec(db);
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  if (fill) {
    ctx.lineTo(PW, PH); ctx.lineTo(0, PH); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
  } else {
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
  }
}
function draw() {
  ctx.clearRect(0, 0, PW, PH);
  // grid
  ctx.lineWidth = 1;
  ctx.font = "11px Plex, monospace";
  for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) {
    const x = Math.round(xFor(f)) + 0.5;
    ctx.strokeStyle = "rgba(141,100,31,0.16)"; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, PH); ctx.stroke();
    ctx.fillStyle = "rgba(86,97,112,0.8)"; ctx.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, x + 3, PH - 5);
  }
  ctx.strokeStyle = `rgba(${PAL.deep},0.25)`; ctx.beginPath(); ctx.moveTo(0, yEq(0) + 0.5); ctx.lineTo(PW, yEq(0) + 0.5); ctx.stroke();
  drawSpectrum(M.in, null, `rgba(${PAL.grey},0.45)`);
  drawSpectrum(M.out, "#c9973a", null);
  if (beat) {
    // The dips Unmask is making right now (orange), and where the vocal is (dots on the 0 dB line).
    const dips = (M.umDip || []).map((d) => -d);
    if (dips.some((c) => c >= 0.1)) {
      const sr = M.sr || 48000;
      ctx.beginPath();
      ctx.moveTo(0, yEq(0));
      for (let x = 0; x <= PW; x += 3) {
        const f = fFor(x);
        let db = 0;
        UM_BANDS.forEach((b, i) => { if (dips[i] > 1e-3) db += magDb(coeffs(1, b.hz, -dips[i], 1.9, sr), f, sr); });
        ctx.lineTo(x, yEq(db));
      }
      ctx.lineTo(PW, yEq(0)); ctx.closePath();
      ctx.fillStyle = "rgba(214,120,60,0.30)"; ctx.fill();
      ctx.strokeStyle = "#c8642c"; ctx.lineWidth = 2; ctx.stroke();
    }
    const peak = Math.max(...(M.umVocal || [-120]));
    UM_BANDS.forEach((b, i) => {
      const v = (M.umVocal || [])[i] ?? -120;
      const a = M.umLink > 0 ? clamp((v - (peak - 30)) / 30, 0, 1) : 0;
      if (a <= 0) return;
      ctx.beginPath(); ctx.arc(xFor(b.hz), yEq(0), 4 + 7 * a, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${PAL.deep},${0.25 + 0.55 * a})`; ctx.fill();
    });
    nodes.forEach((n) => (n.hidden = true));
    dynNodes.forEach((n) => (n.hidden = true));
    return;
  }
  // Dynamic EQ: the most each band may cut (dashed, on its page) and what it cuts right now (filled).
  const dynOn = on("dqOn") && !on("bypass");
  const page = dynPage();
  if (page) {
    const maxCuts = [0, 1, 2, 3].map((b) => (on("dqOn") ? dynCut(b) : 0));
    if (maxCuts.some((c) => c >= 0.05)) {
      ctx.beginPath();
      for (let x = 0; x <= PW; x += 3) { const y = yEq(dynResponse(fFor(x), maxCuts)); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.setLineDash([6, 5]); ctx.strokeStyle = "rgba(141,100,31,0.75)"; ctx.lineWidth = 1.8; ctx.stroke(); ctx.setLineDash([]);
    }
  }
  const live = [0, 1, 2, 3].map((b) => (dynOn ? -dynLive(b) : 0));
  if (live.some((c) => c >= 0.1)) {
    ctx.beginPath();
    ctx.moveTo(0, yEq(0));
    for (let x = 0; x <= PW; x += 3) ctx.lineTo(x, yEq(dynResponse(fFor(x), live)));
    ctx.lineTo(PW, yEq(0)); ctx.closePath();
    ctx.fillStyle = "rgba(214,120,60,0.30)"; ctx.fill();
    ctx.strokeStyle = "#c8642c"; ctx.lineWidth = 2; ctx.stroke();
  }
  // Tone EQ curve
  ctx.beginPath();
  for (let x = 0; x <= PW; x += 3) { const y = yEq(eqResponse(fFor(x))); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.strokeStyle = on("eqOn") ? `rgba(${PAL.deep},${page ? 0.45 : 1})` : `rgba(${PAL.deep},0.35)`; ctx.lineWidth = 2.5; ctx.stroke();
  nodes.forEach((n, i) => {
    n.hidden = page;
    n.style.left = `${(xFor(eqFreq(i)) / PW) * 100}%`;
    n.style.top = `${(yEq(eqGain(i)) / PH) * 100}%`;
    n.classList.toggle("flat", Math.abs(eqGain(i)) < 0.05);
  });
  dynNodes.forEach((n, i) => {
    n.hidden = !page;
    n.style.left = `${(xFor(dynFreq(i)) / PW) * 100}%`;
    n.style.top = `${(yEq(-dynCut(i)) / PH) * 100}%`;
    n.classList.toggle("flat", dynCut(i) < 0.05);
  });
}

// ---------------------------------------------------------------------------------------------
// Learn
const body = $("learn-body");
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const head = (t) => el("span", "l-h", t);
const para = (t, cls = "l-p") => el("p", cls, typeof t === "string" ? fillDaw(t, DAW.key) : t);
/** A report line (Auto-Edit's reasons, Vocal Fit): the engine's text, in your DAW's words. */
function item(name, value, why) {
  const d = el("div", "l-item");
  const top = el("div", "l-top");
  top.append(el("span", "", D(name)), el("span", "l-val", D(value)));
  d.append(top);
  if (why) d.append(el("div", "l-why", D(why)));
  return d;
}
/** A tip with a plan: kind "warn" (do something), "calm" (fine as it is) or "" (info). */
// Every tip says how to do things in your DAW: {daw} / {daw:phrase} tokens (in the window's text and the engine's)
// become that DAW's words here (daws.js, the same file in Mixology and Masterology).
const D = (s) => fillDaw(s, DAW.key);
function tip(title, text, kind, plan) {
  const d = el("div", `tip ${kind || ""}`);
  d.append(el("div", "t-title", D(title)), el("div", "", D(text)));
  if (plan) {
    d.append(el("div", "t-need", `Do I need to fix it? ${D(plan.need)}`));
    if (plan.steps && plan.steps.length) {
      const ol = el("ol");
      plan.steps.forEach((s) => ol.append(el("li", "", D(s))));
      d.append(ol);
    }
  }
  return d;
}
function list(items) { const ul = el("ul", "l-list"); items.forEach((t) => ul.append(el("li", "", typeof t === "string" ? fillDaw(t, DAW.key) : t))); return ul; }

/** The incoming vocal: clipped or over full scale (Cleanup and Output pages). */
function inputTips() {
  const t = [];
  if (M.clipTotal > 0) t.push(tip("CLIPPED RECORDING", `The vocal arrives with flat-topped (clipped) peaks: ${M.clipTotal} so far. That's distortion baked in before Voxology, and it can crackle once the vocal is brightened and compressed.`, "warn",
    { need: "Yes if you hear crackle on loud words.", steps: ["Zoom in on the vocal's {daw:clip} in {daw}: flat tops mean it was recorded too hot. Re-record with the loudest words peaking around -10 dB.",
      "No flat tops in the {daw:clip}? Then something before Voxology on this track clips it (a plug-in above Voxology, or a bounce made through a limiter).",
      "Then press AUTO-EDIT again: the gate, Rider and Compressor are set for the level it heard."] }));
  if (M.hotPeak > 0.05) {
    const hot = tip("TOO HOT", `The vocal reaches +${fmtNum(M.hotPeak, 1)} dB coming in: over the top of the meter. {daw} doesn't clip inside the mix, but a limiter later (like one on the {daw:master} channel) has to squash it hard, and that crackles.`, "warn",
      { need: "Yes. Leave room for the rest of the chain.", steps: ["Quickest: click TURN INPUT DOWN. Voxology's Input (on the Output page) brings the loudest words to about -6 dB and moves the gate, Rider, Compressor and Saturation with it, so it sounds the same.",
        "Or at the source (a little better: {daw}'s meters then read right too): lower the vocal's clip gain (or the plug-in above Voxology) until the loudest words peak around -6 dB here. In {daw}: {daw:clipGain}. Then press AUTO-EDIT again.",
        "Check your {daw:master} limiter only shaves 1 - 3 dB."] });
    // v0.80: one click (the level-bound settings move with Input: the same sound, at a normal level)
    const row = el("div", "aa-row");
    const b = el("button", "chip on", "TURN INPUT DOWN");
    b.type = "button";
    b.addEventListener("click", async () => {
      await fixInputNow();
      for (const id of [...stickyTips.keys()]) if (id.endsWith("|TOO HOT")) stickyTips.delete(id);
      M.hotPeak = -100;
      refreshHive(); renderLearn();
    });
    row.append(b);
    hot.append(row);
    t.push(hot);
  }
  return t;
}

// v0.80 TURN INPUT DOWN (the TOO HOT card)
const fixInputNow = Juce.getNativeFunction("fixInput");

// Honey Tune on this track: frame.honey = { here, ambiguous, resting, anyway } (null: no Honey Tune on a track with this
// name). One tuner at a time: Pitch rests while Honey Tune tunes the track, unless you click TUNE HERE ANYWAY (saved).
const pitchAnywaySet = Juce.getNativeFunction("setPitchAnyway");
function honeyTips() {
  const h = M.honey;
  if (!h || !h.here) return [];
  const button = (label, anyway) => {
    const row = el("div", "aa-row");
    const b = el("button", `chip${anyway ? "" : " on"}`, label);
    b.type = "button";
    b.addEventListener("click", async () => {
      await pitchAnywaySet(anyway);
      M.honey = { ...h, anyway, resting: !anyway && !h.ambiguous };
      for (const id of [...stickyTips.keys()]) if (id.startsWith("pitch|HONEY") || id.startsWith("pitch|PITCH TUNES AFTER")) stickyTips.delete(id);   // (the other card now)
      refreshHive(); renderLearn();
    });
    row.append(b);
    return row;
  };
  if (h.ambiguous) return [tip("HONEY TUNE ON A TRACK WITH THIS NAME", "Honey Tune tunes a clip on a track with this track's name, but two tracks have that name, so Voxology can't tell whether it's this one. Pitch keeps tuning here.", "warn",
    { need: "Yes, if Honey Tune is on this track: two tuners re-tune each other's notes.", steps: ["Rename one of the tracks in {daw} so each has its own name. Pitch then rests here by itself.", "Or switch Pitch off here: click its dot."] })];
  if (h.resting) {
    const t = tip("HONEY TUNE TUNES THIS TRACK", "Honey Tune is on this track's clip, so Pitch rests here: one tuner at a time. Fix your notes in Honey Tune. Pitch keeps its settings for when Honey Tune is gone.", "calm",
      { need: "No. Only if you want Pitch's effect on top of Honey Tune (like the Robot sound).", steps: ["Click TUNE HERE ANYWAY. Voxology keeps that with the project."] });
    t.append(button("TUNE HERE ANYWAY", true));
    return [t];
  }
  if (h.anyway) {
    const t = tip("PITCH TUNES AFTER HONEY TUNE", "Honey Tune is on this track's clip, and you told Pitch to tune here anyway. Pitch tunes what Honey Tune plays a second time: it pulls the notes you placed by hand to its own key and runs your voice through a second shifter.", "warn",
      { need: "Yes, unless you want Pitch's effect on top (like the Robot sound).", steps: ["Click LET PITCH REST: Honey Tune does the tuning alone."] });
    t.append(button("LET PITCH REST", false));
    return [t];
  }
  return [];
}

// Throw (Delay and Reverb): how many line ends it has heard, or why it hears none.
function throwTips() {
  if (M.throwWait >= 12) return [tip("NO LINE ENDS HEARD", `Your vocal has played for ${Math.round(M.throwWait)} s and Throw hasn't heard a line end yet. Throw echoes a line's last word when you pause after it: a short breath is enough, but your voice has to drop well below the line.`, "warn",
    { need: "Only if you want the echo on line ends.", steps: ["Leave a short breath between lines (a tenth of a second is enough).", "Open 02 Cleanup: raise Gate Range to about 24 dB and Breaths to about 12 dB, so the gaps get quieter.", "For lines with no gaps at all, use Mix (15 - 20 %) with Duck at 10 - 20 % instead: an echo under every line."] })];
  if (M.throws > 0) return [tip("THROW IS WORKING", `${M.throws} line end${M.throws === 1 ? "" : "s"} heard since you opened Voxology. Each one echoes that line's last word, on the beat.`, "calm")];
  return [];
}

const LEARN = {
  pitch: {
    does: "Pitch correction (auto-tune). It hears the note you sing, picks the nearest note of your key, and pulls you onto it. Your voice's tone stays the same (no chipmunk sound); breaths and s sounds are never touched. Three modes: Natural (your voice, just in tune), Classic (the familiar auto-tune glide) and Robot (the hard, stepped trap effect). It's first in the chain, so everything after it hears the tuned voice.",
    how: ["Mode: Natural for a human-sounding lead (notes land on pitch; your vibrato and the start of a scoop stay). Robot for the T-Pain / melodic-trap effect: instant, flat, stepped notes whatever Retune says. Classic is in between and follows Retune.",
      "Key, Auto (the default): Pitch follows the key it hears. Surest: let Voxology hear your beat, either by sending the beat to this Voxology's side-chain (in {daw}: {daw:sidechain}), or with a second Voxology on the beat in BEAT mode. It hears the beat's notes, home key and tuning. With no beat, it learns the key from the notes you sing (about 20 - 40 s of held notes; rap may never be sure). Your Scale choice picks the flavour within those notes (Minor = the minor home, Minor Penta = the 5 safest notes); Chromatic uses the key's own mode. Key / Scale are the fallback.",
      "Key, Manual: set Key / Scale to your beat's key (often in the beat's name, e.g. \"A min\"). Chromatic allows all 12 notes when you're not sure.",
      "Retune: how fast a note is pulled in. Natural: 10 - 40 ms (your vibrato stays at any speed). Classic: 0 - 10 ms is hard and robotic, 30 - 80 ms tuned but natural, 100+ ms only fixes drift.",
      "Vibrato (Natural): 0 keeps it as you sang it; turn it down to calm a wobbly note (all the way = flat), up to make it deeper.",
      "Humanize: lets long held notes keep their life while short notes still snap in.",
      "Notes: lit notes are the ones Pitch may pull you to. Click one to switch it off (it's never used), click again to bring it back.",
      "MIDI: in {daw}, {daw:midiToVoxology}. Notes = while you hold notes, your voice goes to those notes (play or draw the melody for the hard robot effect); nothing held = the key as usual. Learn = play the beat's notes or chords once and they become the scale (kept with the project).",
      "REC (header): Record mode for tracking. You hear yourself tuned with about 6 ms delay instead of about 55. Slightly rougher; Voices, Formant, Noise, Room, Clicks and Smooth are off until you switch it off.",
      "Transpose: moves the whole voice up or down in semitones (your tone stays the same). Small moves sound natural; an octave sounds like an effect.",
      "Amount: 100 % lands right on the note; lower keeps some of your own pitch.",
      "Already using Auto-Tune or Melodyne? Turn this off: one tuner is enough."],
    live: () => {
      const t = honeyTips();
      if (M.recMode) t.push(tip("RECORD MODE", `Voxology is in Record mode: about ${M.latencyMs.toFixed(0)} ms, so you can hear yourself tuned while you record. Pitch uses a faster, slightly rougher method; Voices, Formant, Noise, Room, Clicks and Smooth are off.`, "calm",
        { need: "Switch it off when you're done recording.", steps: ["Click REC in the header to go back to full quality for mixing ({daw} adjusts the timing for you)."] }));
      if (choice("ptMidi") === 2 && M.midiNotes === 0) t.push(tip("LEARN IS WAITING", "MIDI is on Learn, but no notes have been played yet, so Pitch uses the key as usual.", "calm",
        { need: "Only if you want the MIDI scale.", steps: ["In {daw}: {daw:midiToVoxology}.", "Play the beat's notes or chords once: they light up blue in Notes."] }));
      if (choice("ptKeySrc") === 0 && M.scState === 1 && M.bkSource !== 2 && M.inShort > -70) t.push(tip("SIDE-CHAIN SILENT",
        "Voxology's side-chain is switched on, but no sound is coming into it, so the key can't come from your beat" + (M.bkSource === 3 ? " (it's guessing from your voice instead)." : "."), "warn",
        { need: "Yes, if you want the beat's key.", steps: ["In {daw}: {daw:sidechain}.", "Check the beat track isn't muted, and if the beat goes there by a send, that the send is on, at about 0 dB.", "Press play: within a few seconds the Key status should read \"beat: \u2026\"."] }));
      if (val("ptAmount") >= 0.05 && choice("ptKeySrc") === 0 && M.bkSource !== 1 && M.bkSource !== 2 && M.scState !== 1) t.push(tip("NO BEAT HEARD",
        `Key is on Auto, but Voxology can't hear your beat, so it learns the key from your singing${M.bkState === 1 ? ` (now: ${beatKeyName()})` : ": that takes about 20 - 40 s of held notes, and rap may never be sure"}. ${M.bkState === 1 ? "" : "Until then Pitch uses the Key / Scale below. "}The beat is the surest way.`, "calm",
        { need: "Optional, but it's the surest way to always be in the beat's key.", steps: ["Send the beat to this Voxology's side-chain. In {daw}: {daw:sidechain}.", "Press play: after about 6 s the beat's key shows up here. (Or: put a second Voxology on the beat track and click BEAT.)"] }));
      if (val("ptAmount") >= 0.05 && M.bkState === 1 && Math.abs(M.bkTune) >= 10) t.push(tip("BEAT DETUNED", `Your beat is tuned ${fmtTune(M.bkTune)} away from standard (A = 440 Hz). Pitch tunes your notes to the beat's tuning, so they sit with it.`, "calm",
        { need: "No. It's handled.", steps: ["Nothing to do. (If you also use another tuner, set its reference to match.)"] }));
      if (val("ptAmount") >= 0.05 && M.bkState !== 1 && M.scaleUsed === 0) t.push(tip("CHROMATIC", "All 12 notes are allowed, so a wrong note can't be pulled into the key; it just gets cleaned up.", "calm",
        { need: "Optional. It works; the right key sounds tighter.", steps: ["Set Key and Scale to your beat's key (Auto-Edit suggests one in its report)."] }));
      if (val("ptAmount") >= 0.05 && M.pitchTarget >= 0 && Math.abs(M.pitchCorr) > 0.9) t.push(tip("BIG JUMP", `It's moving your voice ${Math.abs(M.pitchCorr * 100).toFixed(0)} cents right now. Big moves can sound warbly on held notes.`, "calm",
        { need: "Only if it sounds off. Big moves usually mean the Key / Scale doesn't match the beat.", steps: ["Check the Key / Scale match your beat.", "Or raise Retune to 40 ms or more for a softer pull (not in Robot mode)."] }));
      if (val("ptAmount") >= 90 && choice("ptMode") === 0 && val("ptSpeed") <= 10) t.push(tip("WANT THE ROBOT SOUND?", "Natural with a fast Retune lands each note quickly, but it keeps your vibrato and the start of each scoop on purpose, so held notes never sit dead flat.", "calm",
        { need: "Only if you want the hard, flat robot effect.", steps: ["Set Mode to Robot (or Classic with Retune at 0 ms)."] }));
      if (val("ptAmount") >= 0.05 && choice("ptMode") === 2 && M.scaleUsed === 0) t.push(tip("ROBOT + CHROMATIC", "Robot snaps to the nearest of all 12 notes, so in-between notes can land on notes outside your beat's key.", "warn",
        { need: "Yes for the classic effect: it needs the key.", steps: ["Put Voxology on your beat in BEAT mode (Key: Beat), or set Key and Scale to your beat's key."] }));
      return t;
    } },
  cleanup: {
    does: "Cleans up the recording before anything else. It also watches the vocal coming in and warns you if it arrives clipped or too hot. Noise turns down steady background noise (fans, AC, hiss, computer hum): it learns the noise by itself from the quiet moments, so there's nothing to set up, and it never touches a held note. Room shortens the echo of your room after words (what a bare bedroom adds), and leaves held notes alone. Clicks takes out mouth noises: lip smacks, tongue clicks and the sticky sound of a dry mouth, a few milliseconds each, without touching \"t\", \"k\" or \"s\". Low Cut removes rumble, hum and mic-stand bumps under the voice. Pops catches the low thump of \"p\" and \"b\" hitting the mic and cuts it for just those few hundredths of a second. Breaths turns your breaths down (they get louder later, when the compressor works) without touching the words. The gate turns the gaps between phrases down, so room noise and headphone bleed don't creep up.",
    how: ["Mode (bottom right): Classic is the noise reducer Voxology always had. AI is a noise and room remover trained on sung and rapped vocals: it takes steady and changing noise and the room's echo out together, under the words too, and keeps held notes. In AI mode Noise sets how far it may turn the sound down (AI full: as much as it hears; Auto-Edit's choice) and Room is the AI's job.",
      "Noise: 6 - 12 dB is clean and natural; past 18 dB the quiet ends of words can start to sound watery. It needs about a second of the song to learn the noise. (AI mode: it learns as it goes; full is clean and natural.)",
      "Room: 30 - 60 % for a bare room. It shortens the echo by up to about 5 dB; it isn't a full de-reverb, so a very echoey take still sounds roomy.",
      "Clicks: 40 - 60 % catches most mouth clicks. Higher is more sensitive and deeper; if a word's start sounds nicked, come down. Off in Record mode.",
      "Low Cut: raise it until the voice starts to thin, then back off 10 - 20 Hz. Deep voices sit around 70 - 90 Hz, higher voices 100 - 150 Hz.",
      "Pops: 60 - 100 % catches them. It only acts on a pop, so a high setting is safe.",
      "Breaths: 4 - 8 dB keeps them natural, 10 - 15 dB is the clean, tight rap sound. Off keeps every breath as recorded.",
      "Gate: set it between the noise in your gaps and your quietest words. Gate Range 10 - 15 dB sounds natural.",
      "The Working meter shows N (noise and room taken out), P (pop cut), C (mouth click cut), B (breath turn-down) and G (gate) live.",
      "LISTEN (top right): hear only what Cleanup takes out, turned up so you can hear it. Words or the start of notes in it? That setting is too strong: back it off until you only hear noise, room, rumble and thumps. Click again for your vocal."],
    live: () => {
      const t = [];
      t.push(...inputTips());
      if (val("clGateRange") >= 20) t.push(tip("DEEP GATE", `The gaps go down ${fmtNum(val("clGateRange"), 0)} dB. Breaths vanish completely, which can sound robotic.`, "calm",
        { need: "Optional. Fine if you like it dead-quiet between lines.", steps: ["Lower Gate Range to about 12 dB, and use Breaths at 8 - 10 dB instead for a cleaner but natural sound."] }));
      if (!aiCleanup() && val("clNoise") >= 18) t.push(tip("DEEP NOISE CUT", `Noise goes down ${fmtNum(val("clNoise"), 0)} dB. That deep, the quiet ends of words and soft breaths can sound watery or swirly.`, "calm",
        { need: "Optional. Listen to the ends of quiet words with the beat muted.", steps: ["Try 10 - 12 dB and compare with A / B.", "If the noise is still loud, record the next take with the fan / AC off and closer to the mic."] }));
      if (val("clBreath") >= 16) t.push(tip("NO AIR", `Breaths go down ${fmtNum(val("clBreath"), 0)} dB, so they're almost gone. Some breath keeps a vocal human, especially on sung parts.`, "calm",
        { need: "Optional: your call. Rap ad-libs often sound good this tight.", steps: ["Try 8 - 10 dB and compare with A / B."] }));
      return t;
    } },
  eq: {
    does: "Shapes the tone of your voice in five musical spots. Body is the weight and chest. Mud is the boxy, cloudy build-up most home recordings have. Nasal is the honky, phone-like zone. Presence is where the words live. Air is the breathy sheen on top.",
    how: ["Drag the numbered points on the spectrum, or use the knobs. Double-click resets a band.",
      "Cut narrow, boost wide: small cuts in Mud and Nasal often help more than big boosts.",
      "Boosting Presence and Air also makes s sounds sharper; the De-Esser comes right after to catch that."],
    live: () => {
      const t = [];
      const big = [0, 1, 2, 3, 4].filter((b) => Math.abs(eqGain(b)) > 8);
      if (big.length) t.push(tip("BIG EQ MOVE", `${big.map((b) => EQ_BANDS[b].name).join(", ")} ${big.length > 1 ? "are" : "is"} moved more than 8 dB. That usually means the recording itself needs a fix.`, "calm",
        { need: "Optional. Use your ears: if it sounds good, it is good.", steps: ["Try halving the move and compare with A / B.", "Next take: check mic distance (a fist away) and room echo."] }));
      return t;
    } },
  unmask: {
    does: "This Voxology is on your BEAT. It listens to the Voxology on your vocal, and while you sing it turns the beat down a few dB only in the frequencies your voice is using right then. By default only the middle of the beat dips (where the vocal sits), so its width stays. Between your lines the beat comes straight back. Your vocal cuts through without turning it up.",
    how: ["Setup: Voxology on the vocal track (VOCAL mode, as usual) and another Voxology on the beat track (or the beat's group), switched to BEAT. Nothing to route: they find each other.",
      "Press play: \"Make room for\" lists the vocals it hears. All vocals is right for most songs; pick one to make room for the lead only.",
      "Amount: 30 - 60 % is felt more than heard; 100 % dips up to about 6 dB where words are understood (1.6 - 3 kHz).",
      "Focus: Centre dips only the middle of the beat (keeps it wide); Full dips the whole beat.",
      "Compare with A / B: A is your beat untouched, B is with the room made."],
    live: () => {
      const t = [];
      if (beat && performance.now() - lastLinkSeen > 2000 && !on("bypass")) t.push(tip("NO VOCAL HEARD", "This Voxology doesn't hear a Voxology on a vocal right now, so the beat isn't changed.", "warn",
        { need: "Yes, for Unmask to do anything.", steps: ["Put Voxology on your vocal track in VOCAL mode (the normal mode).", "Press play: both tracks need to be playing (a vocal Voxology on a muted or silent track sends nothing).",
          "Both must be in the same project. If your DAW runs plug-ins in separate processes (plug-in sandboxing), turn that off for Voxology."] }));
      if (beat && val("umAmount") >= 85) t.push(tip("DEEP DIPS", `Amount is ${fmtPct(val("umAmount"))}: the beat dips up to about ${fmtNum(val("umAmount") * 0.06, 1)} dB under the words. On busy beats you may hear it breathe.`, "calm",
        { need: "Optional. Fine if the beat still feels steady.", steps: ["Try 40 - 60 % and compare with A / B."] }));
      return t;
    } },
  dyneq: {
    does: "An EQ that only works when it's needed. Some words boom, some vowels go muddy or honky, some loud notes get piercing, but the rest of the time your voice is fine. Each of the four bands learns how that part of your voice normally sits and cuts it only in the moments it jumps out, then lets go. The steady tone stays Tone EQ's job, and s sounds stay the De-Esser's.",
    how: ["Max Cut (top row): the most a band may cut. Off = band not used. 2 - 4 dB is natural; 6 dB+ is strong.",
      "Frequency (bottom row): where the problem lives. Easy trick: raise Max Cut, then sweep Frequency while a problem word plays until the orange cut appears on it.",
      "Sensitivity: how far a band may rise above your normal before it's pulled back. Higher catches more.",
      "Smooth (soothe-style): finds narrow resonances that ring in your voice (a whistly, harsh or nasal spot from the room, the mic or your nose) by listening for a couple of seconds, and turns just those down while they ring. A smooth voice is left alone. 30 - 60 % is natural. It works 800 Hz - 7 kHz (the s zone is the De-Esser's) and adds no delay; off in Record mode.",
      "On the spectrum, drag the B, M, N, H points: left / right = where, down = Max Cut. The orange shape is what it's cutting right now.",
      "LISTEN (top right): hear only what the bands and Smooth cut. You should hear the boom, mud or ringing, not whole words."],
    live: () => {
      const t = [];
      if (on("dqOn") && [0, 1, 2, 3].every((b) => dynCut(b) < 0.05) && val("dqSmooth") < 0.05) t.push(tip("NO BANDS SET", "Every band's Max Cut is Off, so the Dynamic EQ does nothing yet.", "calm",
        { need: "No. Only use it if some words boom, cloud up, honk or bite.", steps: ["Run Auto-Edit: it finds the spots that jump out in your voice.", "Or raise a band's Max Cut to 3 dB and sweep its Frequency while the problem word plays."] }));
      const maxed = [0, 1, 2, 3].filter((b) => dynCut(b) >= 1 && dynLive(b) <= -(dynCut(b) - 0.15));
      if (maxed.length) t.push(tip("AT THE LIMIT", `${maxed.map((b) => DYN_BANDS[b].name).join(", ")} ${maxed.length > 1 ? "are" : "is"} cutting the full Max Cut right now: that spot jumps out further than the band is allowed to fix.`, "calm",
        { need: "Optional. Fine if it sounds right.", steps: ["Raise that band's Max Cut 1 - 2 dB and listen on the problem word.", "If it's cutting nearly all the time, the spot is too strong overall: cut it in Tone EQ instead."] }));
      return t;
    } },
  deess: {
    does: "Turns harsh s, t, sh and ch sounds down only while they happen. It compares the sizzle band with the rest of your voice, so it works the same whether you whisper or shout, and it only touches the top end, never the body of the word.",
    how: ["Amount: how hard it cuts. Raise it until s sounds stop stinging on earbuds.",
      "Sensitivity: how easily a sound counts as an s. Raise it if some s sounds slip through.",
      "Frequency: where the cut starts. Lower for a lispy, thick s; higher for a thin whistle.",
      "LISTEN (top right): hear only the s sounds it takes out. If you hear whole words or vowels in it, Amount or Sensitivity is too high, or Frequency too low."],
    live: () => {
      const t = [];
      if (M.deEss < -9) t.push(tip("CUTTING HARD", `It's cutting ${fmtDb(M.deEss)} on the loudest s sounds. Too much makes the vocal sound lispy, like "th" instead of "s".`, "warn",
        { need: "Only if you hear a lisp.", steps: ["Lower Amount by 10 % at a time while listening to an s-heavy line.", "Or lower the Air band in Tone EQ by 1 - 2 dB."] }));
      return t;
    } },
  rider: {
    does: "Rides the vocal level like an engineer on a fader: quiet words come up, loud ones come down, toward Target. That way the compressor has less to do and the vocal stays natural. It holds still in the gaps, so it never pumps up noise or breaths.",
    how: ["Target: the level it steers toward. Auto-Edit sets it to the middle of your performance.",
      "Range: the most it may move either way. 3 - 6 dB is plenty for most takes.",
      "Speed: Fast for rap (word by word), Slow for sung notes (phrase by phrase)."],
    live: () => [] },
  comp: {
    does: "Two compressors in one, like a pro vocal chain. Peak catches only the sudden loud syllables (fast). The leveler (Threshold + Ratio) smooths the whole performance so it sits at one steady level on top of the beat. Makeup brings the level back up, Mix blends in the uncompressed vocal (parallel compression).",
    how: ["Peak: lower it until the loudest words get about 3 - 6 dB of reduction.",
      "Threshold: lower it until the meter shows about 3 - 6 dB while you sing.",
      "Ratio: 2 - 3:1 is gentle, 4:1 is a modern rap vocal, 6:1+ is very controlled.",
      "Mix below 100 % keeps some life if it sounds squashed.",
      "Style: Clean is even and transparent. FET grabs the front of each word: upfront, aggressive, great for rap. Opto is smooth and slow to let go: the vocal stays even without pumping, great for sung R&B and ballads."],
    live: () => {
      const t = [];
      const gr = M.peakGr + M.levelGr;
      if (gr < -14) t.push(tip("SQUASHED", `About ${fmtDb(gr)} of reduction right now. That much flattens the performance and brings up breaths and room noise.`, "warn",
        { need: "Only if it sounds flat or breathy to you.", steps: ["Raise Threshold 2 - 3 dB.", "Or lower Mix to 70 - 80 % to bring some life back."] }));
      return t;
    } },
  sat: {
    does: "Adds harmonics: the warmth, density and edge that make a vocal sound finished and help it come through on phone speakers. Tape is smooth glue, Tube is warm and rich, Clip is gritty and aggressive. Air adds sparkle on top.",
    how: ["Drive: how hard it's pushed. On a vocal recorded at a normal level, 2 - 6 dB is felt more than heard (the goal for a lead), 10 dB is clearly there and 18 dB is dirty: an effect for hooks and ad-libs.",
      "Mix: blend with the clean voice. 30 - 50 % keeps it natural.",
      "Turn Drive up until you hear it, then back off a little.",
      "Air: sparkle on top. It makes new harmonics from the top of your voice and adds only what lands above 8 kHz, so the vocal sounds open and expensive without getting harsh. 20 - 40 % is felt more than heard; it works even with Drive at 0."],
    live: () => {
      const t = [];
      if (choice("saScale") === 1) {
        // A project saved before v0.78: Drive on its older scale (it bends 10 dB higher), so the song sounds as it was left.
        const c = tip("OLDER DRIVE SCALE", "This project was saved before Voxology 0.78, so Drive works as it did then: it bites 10 dB later, and even full Drive stays fairly clean on a vocal recorded at a normal level.", "calm",
          { need: "Only if you want more grit than full Drive gives you now.", steps: ["Click USE THE NEW DRIVE SCALE. Drive moves down 10 dB so it sounds the same, with 10 dB more to go above it."] });
        const row = el("div", "aa-row");
        const b = el("button", "chip", "USE THE NEW DRIVE SCALE");
        b.type = "button";
        b.addEventListener("click", () => {
          const d = val("saDrive");
          setScaled("saDrive", d < 0.05 ? 0 : Math.max(1, d - 10));
          P.saScale.setChoiceIndex(0);
          stickyTips.delete("sat|OLDER DRIVE SCALE");
          anyEdited(); renderLearn();
        });
        row.append(b);
        c.append(row);
        t.push(c);
      }
      if (M.satHarm > -18 && M.satHarm > -99) t.push(tip("AUDIBLE DISTORTION", `Harmonics are at ${fmtDb(M.satHarm)}, loud enough to hear as distortion.`, "calm",
        { need: "Your choice: great as an effect (ad-libs, hooks), too much for most leads.", steps: ["Lower Drive 3 dB, or lower Mix to 30 %."] }));
      return t;
    } },
  double: {
    does: "Backing vocals from your own voice, up to 8 voices. Double stacks two slightly late copies left and right, like a second take. Voice 1 and Voice 2 are extra singers: Unison sings your own notes (same octave, tuned onto them, a few cents off you and a moment later, like a second singer), or they sing harmonies with you, a 3rd, 4th, 5th or octave away, always in the key and scale set in the Pitch module, so they never clash. Stack adds 2, 4 or 6 more singers on your notes; MIDI chords: the voices sing the chords you play instead. Crew makes each voice its own singer. They get your lead's EQ and de-essing, follow its level, and go into the delay and reverb too.",
    how: ["Set Key and Scale in the Pitch module first (your beat's key): the harmonies use it. Chromatic gives plain intervals that can clash.",
      "Voice 1 / Voice 2: Unison on both = a wide, stacked lead in your own octave (try Formant a little - or + so they sound like other singers). A 3rd up is the classic harmony; add a 5th down or an octave down for a full stack. A 4th up sounds more open (gospel, sus). Octave down is the deep ad-lib voice.",
      "Stack: 2, 4 or 6 more singers on your notes, spread left and right, for a big stacked hook. More singers sound bigger, not louder.",
      "MIDI chords (under Stack): in {daw}, {daw:midiToVoxology}, then play or draw chords under the vocal: the voices sing those notes (up to 8), lowest on the left, highest on the right. Voice 1 and Voice 2 wait while it's on.",
      "Crew: each backing voice becomes its own singer (its own voice, tone, timing and tuning). 40 - 70 % sounds like your crew behind you instead of copies of you.",
      "Level: 30 - 50 % keeps them behind you. Width spreads Voice 1 left and Voice 2 right (and the double and the stack).",
      "Formant: - makes the voices deeper and darker (a different singer behind you), + thinner and brighter.",
      "Use harmonies on hooks and ad-libs rather than whole verses: automate the module's ON button in {daw} ({daw:automate})."],
    live: () => {
      const t = [];
      if ([choice("hv1"), choice("hv2")].some((i) => i > 0 && i !== 8) && M.scaleUsed === 0) t.push(tip("CHROMATIC KEY", "The scale in use is Chromatic, so the harmonies use plain intervals (a major 3rd), which can clash with a minor beat.", "warn",
        { need: "Yes, if the harmonies sound sour.", steps: ["Open 01 PITCH and set Key and Scale to your beat's key.", "Run Auto-Edit on a sung part: it suggests a key in its report."] }));
      if (on("hvMidi") && M.heldNotes === 0) t.push(tip("PLAY A CHORD", "MIDI is on, so the voices sing only the notes held on a MIDI track, and none are held right now.", "calm",
        { need: "Only if you want MIDI chords.", steps: ["In {daw}: {daw:midiToVoxology}.", "Play or draw chords on it under the vocal part.", "Or click MIDI chords again (under Stack) to use Voice 1, Voice 2 and Stack."] }));
      return t;
    } },
  dimension: {
    does: "Movement and width on your finished vocal. Chorus adds a slowly moving copy of your voice, left and right moving opposite ways: thicker and wider, like a second singer right next to you. Flanger is the jet \"whoosh\" sweep; Phaser the swirling, watery sweep. The level stays the same at any Amount. Auto-Edit never changes it: it's your creative choice.",
    how: ["Chorus at 20 - 35 % with Speed around 0.5 Hz widens a sung hook or a background stack without sounding like an effect.",
      "Flanger and Phaser are effects you notice: use them on an ad-lib, an intro or one line, and switch the module on and off {daw:automate}.",
      "Speed: slow (0.1 - 0.5 Hz) is smooth and wide; fast (2 - 5 Hz) wobbles.",
      "Width 0 = the same on both sides (it still moves); 100 = left and right move opposite ways."],
    live: () => (val("dmAmount") >= 50 && choice("dmMode") === 0 && val("dmRate") > 2 ? [tip("SEASICK?", "Chorus at a fast Speed and a high Amount makes the pitch wobble audibly.", "calm",
      { need: "Only if it sounds out of tune.", steps: ["Bring Speed under 1 Hz or Amount under 40 %."] })] : []) },
  delay: {
    does: "Echoes locked to your song's tempo, so they groove with the beat. Duck turns the echoes down while you're rapping and lets them come up in the gaps, so words stay clear.",
    how: ["Character: Clean repeats stay out of the way; Tape repeats waver a little and warm up as they fade (lo-fi, melodic); Analog repeats are dark and soft, sitting behind the voice (R&B, ballads).",
      "Time: 1/4 and 1/8 are classic; 1/8 dot gives a bouncy feel.",
      "Throw: an echo on the last word of each line, on the beat, like an engineer throwing it by hand (the rest of the line stays dry). 30 - 60 % for trap hooks and ad-lib lines. It works even with Mix at 0: then only the line ends echo.",
      "Mix: keep it low (10 - 20 %) so you feel it more than hear it.",
      "Tone: lower makes the repeats darker so they sit behind the vocal."],
    live: () => {
      const t = M.bpm > 0 ? [] : [tip("NO TEMPO YET", "The delay locks to {daw}'s tempo once playback runs (120 BPM until then).", "")];
      if (on("dlOn") && val("dlThrow") >= 0.05) t.push(...throwTips());
      return t;
    } },
  reverb: {
    does: "Puts the vocal in a space: a plate, a room, a hall or a chamber. Pre-delay keeps the start of each word dry and clear; Duck lets the tail bloom in the gaps. The low end of the reverb is cut so it never muddies the 808.",
    how: ["Type: Plate is smooth and bright (the classic vocal sound); Room is small and close, so rap stays upfront; Hall is big and smooth for sung lines; Chamber is warm and even, natural around the voice.",
      "Decay: 0.8 - 1.5 s for rap, 1.5 - 3 s for sung parts.",
      "Throw: a long reverb wash after the last word of each line (its own plate), so the end of a line blooms while the words stay dry. Works even with Mix at 0.",
      "Mix: 8 - 20 %. If you notice the reverb, it's probably a bit much.",
      "Pre-delay: 20 - 40 ms keeps words upfront."],
    live: () => {
      const t = [];
      if (val("rvMix") > 35) t.push(tip("WASHY", `Reverb Mix is ${fmtPct(val("rvMix"))}. That pushes the vocal back and blurs words.`, "calm",
        { need: "Optional: great for a dreamy effect.", steps: ["Lower Mix to 10 - 20 %, or raise Duck so the tail stays out of the words."] }));
      if (on("rvOn") && val("rvThrow") >= 0.05 && !(on("dlOn") && val("dlThrow") >= 0.05)) t.push(...throwTips());
      return t;
    } },
  out: {
    does: "The final level into your mix. Auto-Edit matches it to the loudness the vocal came in at, so it doesn't jump in your mix; set the vocal's balance against the beat with {daw}'s track fader. PEAKS keeps the loudest moments under the Ceiling: Clip rounds them off (a touch of grit when pushed), Limit turns the vocal down for an instant (cleaner). Auto-Edit leaves PEAKS as you set it.",
    how: ["Use A / B with MATCH on to hear what Voxology does at equal loudness.",
      "Keep Out Peak below about -1 dB on the vocal track.",
      "Loud words still poke out? PEAKS on Limit with the Ceiling at -1 dB catches them without touching the rest."],
    live: () => {
      const t = inputTips();
      if (M.outPeak > -0.5) t.push(tip("CLIPPING RISK", `The output peaks at ${fmtDb(M.outPeak)}, right at the top.`, "warn",
        { need: "Yes, if the track meter in {daw} turns red.", steps: ["Lower Output 3 dB.", "Or lower Compressor Makeup.", "Or set PEAKS to Limit (Ceiling -1 dB)."] }));
      return t;
    } },
};

function notesAsTips() {
  for (const raw of report.notes || []) {
    const lines = D(String(raw || "")).split("\n");
    const first = lines[0], cut = first.indexOf(":");
    const title = cut > 0 && cut < 32 ? first.slice(0, cut) : "HEADS UP";
    const text = cut > 0 && cut < 32 ? first.slice(cut + 1).trim() : first;
    const need = (lines.find((l) => l.startsWith("NEED:")) || "").slice(5).trim();
    const steps = lines.filter((l) => l.startsWith("STEP:")).map((l) => l.slice(5).trim());
    const calm = /^(No|Optional)/i.test(need);
    body.append(tip(title, text.charAt(0).toUpperCase() + text.slice(1), calm ? "calm" : "warn", need ? { need, steps } : undefined));
  }
}

function referenceBlock() {
  if (refInfo.state === "none") {
    body.append(head("REFERENCE MATCH"), para("Click the REFERENCE pill (under STYLE) to aim Auto-Edit at a sound you like: pick one of the BUILT-IN finished pro vocals (male / female, singer / rap), or add the acapella of a vocal you love. Auto-Edit then matches its tone, how bright its s sounds are and its punch, instead of the style's built-in target. Every vocal you add is saved under YOURS, so it's there in every project. No acapella? Split the song with the free UVR app (Vocals only) and add the vocal it makes: Voxology marks it \u2702 and uses its tone from 250 Hz up, its s and its punch, not its low end or space (splitting gets those wrong)."));
    body.append(tip("WHERE TO GET ONE", "Use the vocal on its own (an acapella or vocal stem), not the full song: a beat under it throws the reading off by about 7 dB.", "calm",
      { need: "Optional. The styles work without one.", steps: ["Search for \"<song name> acapella\" (many artists release them), or ask the producer for the vocal stem.", "WAV, AIFF, FLAC, MP3 or OGG all work. A verse or hook (10 s+) is plenty."] }));
    return;
  }
  body.append(head("REFERENCE MATCH"));
  if (refInfo.state === "loading") { body.append(para("Reading the reference…")); return; }
  if (refInfo.state === "problem") {
    body.append(tip("CAN'T USE THIS ONE", refInfo.problem || "This file can't be used as a reference.", "warn", { need: "Yes, to use Reference Match.", steps: ["Choose another one with the REFERENCE pill.", "Or pick \"No reference (use the style)\" at the bottom of its list."] }));
    return;
  }
  body.append(el("p", "l-p", `Auto-Edit will match "${refInfo.name}" (${Number(refInfo.seconds || 0).toFixed(0)} s of voice heard): its tone, s brightness, punch and space. Pitch, clean-up and saturation still follow the STYLE.`));
  if (refInfo.warning) body.append(tip("FULL SONG?", refInfo.warning, "warn",
    { need: "Yes, for a close match. It still works, roughly.", steps: ["Find the song's acapella or vocal stem and load that instead."] }));
}

function renderReport() {
  // The last Auto-Edit didn't work, but the one before did: its report (and its settings) stay; say so on top.
  if (report && report.ok && report.failed && typeof report.failed === "object") {
    const f = report.failed;
    const card = tip(f.tipTitle || "TRY AGAIN", [f.summary, f.tip].filter((x) => typeof x === "string" && x).join(" "), "warn");
    card.append(el("div", "", "The report below is from the Auto-Edit before (its settings are still on)."));
    body.append(card);
  }
  referenceBlock();
  if (report || refInfo.state !== "none") body.append(el("div", "l-sep"));
  if (!report) {
    body.append(head("AUTO-EDIT"), para("Auto-Edit listens to your vocal, sets every module for the style you pick and explains each choice here."));
    const ol = el("ol", "l-list");
    ["Pick a STYLE (Trap Lead, Rap, Melodic, Robot, R&B, Pop, Folk, Natural Singer) and an INTENSITY.", "Press AUTO-EDIT, then play a part of the song where you're rapping or singing.",
      "After about 12 seconds of voice it sets everything. Read why here, compare with A / B, and press UNDO if you don't like it."].forEach((s) => ol.append(el("li", "", s)));
    body.append(ol);
    return;
  }
  if (!report.ok) {
    body.append(head("AUTO-EDIT"), para(report.summary || ""));
    body.append(tip(report.tipTitle || "TRY AGAIN", report.tip || "Play a part where you're singing, then press Auto-Edit.", "warn"));
    return;
  }
  body.append(head("AUTO-EDIT REPORT"), el("p", "l-meta", `${report.style} · ${report.intensity}${report.reference ? ` · matched to "${report.reference}"` : ""}`), para(report.summary));
  analyzeBlock();
  notesAsTips();
  if (report.fit && report.fit.length) {
    body.append(el("div", "l-sep"), head("VOCAL FIT · YOUR BEAT"));
    report.fit.forEach((r) => {
      body.append(item(r.control, r.value, r.why));
      if (r.control === "Vocal vs beat" && report.fitLevel) body.append(fitLevelButton());
    });
  }
  MODULES.forEach((m, i) => {
    const rs = (report.reasons || []).filter((r) => r.module === m.key);
    if (!rs.length) return;
    body.append(el("div", "l-sep"));
    const h = head(`${String(i + 1).padStart(2, "0")} ${m.name}`);
    if (keptFor(i)) h.append(el("span", "l-kept", "  · CHECKED · KEPT"));
    body.append(h);
    rs.forEach((r) => body.append(item(r.control, r.value, r.why)));
  });
  if (report.tips && report.tips.length) { body.append(el("div", "l-sep"), head("SUGGESTIONS"), list(report.tips)); }
}

// AUTO ANALYZE: after Auto-Edit, Voxology keeps listening while the song plays (window open). When a part needs
// something new it shows a card here with the knob moves that fix it. Nothing changes until APPLY; UNDO puts it back.
const AA_STATUS = ["", "Run Auto-Edit first: Auto Analyze compares every part of the song with what Auto-Edit heard.",
  "Listening", "Checking this part…", "Paused while Auto-Edit listens."];
function analyzeStatus() {
  if (!analyze || !analyze.on) return "Off. Switch it on and Voxology keeps listening while the song plays: every 12 seconds of voice it checks the part against what Auto-Edit heard, and tells you here when a part needs something new (louder or quieter, more noise, sharper s sounds, another tone, clipping, the beat). It never changes anything until you press APPLY.";
  const st = M.aaState || analyze.state;
  if (st === 2) {
    const last = analyze.time ? ` · last check ${new Date(analyze.time).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}${analyze.fine && !(analyze.needs || []).length ? ": this part fits your settings" : ""}` : "";
    return `${M.aeHearing ? "Listening" : "Press play · listening"} ${Math.round((M.aaProgress || 0) * 100)} %${last}.`;
  }
  return AA_STATUS[st] || "";
}
function changeLine(c) {
  const k = KNOBS[c.id] || { label: c.id, fmt: (v) => fmtNum(v) };
  const m = MODULES.find((x) => x.key === c.module);
  const now = isChoice(c.id) ? choice(c.id) : val(c.id);
  return `${m ? m.name : ""} · ${k.label}: ${k.fmt(now)} \u2192 ${k.fmt(c.to)}`;
}
const isChoice = (id) => COMBOS.includes(id);
// A move you've already made by hand (or that APPLY on another card made) drops out of the list.
const stillToDo = (c) => P[c.id] && (isChoice(c.id) ? Math.round(c.to) !== choice(c.id)
  : Math.abs(scaledToNorm(P[c.id], c.to) - P[c.id].getNormalisedValue()) >= 0.02);
function analyzeBlock() {
  body.append(el("div", "l-sep"));
  const h = head("AUTO ANALYZE");
  const sw = el("button", `chip aa-switch${analyze && analyze.on ? " on" : ""}`, analyze && analyze.on ? "ON" : "OFF");
  sw.type = "button";
  sw.setAttribute("aria-pressed", String(!!(analyze && analyze.on)));
  sw.setAttribute("aria-label", "Auto Analyze on / off");
  sw.addEventListener("click", async () => { await aaSet(!(analyze && analyze.on)); await fetchAnalyze(); });
  h.append(sw);
  body.append(h, para(analyzeStatus(), "l-p aa-status"));
  if (!analyze || !analyze.on) return;
  for (const n of analyze.needs || []) {
    const lines = D(String(n.note || "")).split("\n"), first = lines[0], cut = first.indexOf(":");
    const need = (lines.find((l) => l.startsWith("NEED:")) || "").slice(5).trim();
    const steps = lines.filter((l) => l.startsWith("STEP:")).map((l) => l.slice(5).trim());
    const titled = cut > 0 && cut < 32;   // "TITLE: text" (as the report's notes)
    const text = titled ? first.slice(cut + 1).trim() : first;
    const card = tip(titled ? first.slice(0, cut) : "HEADS UP", text.charAt(0).toUpperCase() + text.slice(1), /^(No|Optional)/i.test(need) ? "calm" : "warn", { need, steps });
    const todo = (n.changes || []).filter(stillToDo);
    if (todo.length) {
      card.append(el("div", "t-need", "APPLY sets (now \u2192 new):"));
      const ul = el("ul", "aa-moves");
      todo.forEach((c) => ul.append(el("li", "", changeLine(c))));
      card.append(ul);
    }
    if (n.key === "beatlevel") { const mix = mixologyBalanceLine(); if (mix) card.append(mix); }
    const row = el("div", "aa-row");
    if (todo.length) {
      const apply = el("button", "chip on", "APPLY");
      apply.type = "button";
      apply.addEventListener("click", async () => { await aaApply(n.key); await fetchAnalyze(); refreshAll(); });
      row.append(apply);
    }
    const skip = el("button", "chip", todo.length ? "DISMISS" : "GOT IT");
    skip.type = "button";
    skip.title = "Hide this card. The same kind of change isn't shown again until the next Auto-Edit.";
    skip.addEventListener("click", async () => { await aaDismiss(n.key); await fetchAnalyze(); });
    row.append(skip);
    card.append(row);
    body.append(card);
  }
}
let analyzeSeen = -1;
async function fetchAnalyze() {
  const json = await aaGet();
  try { analyze = json ? JSON.parse(json) : null; } catch { analyze = null; }
  const n = analyze && analyze.on ? (analyze.needs || []).length : 0;
  const tab = document.querySelector('#learn-tabs button[data-tab="report"]');
  if (tab) tab.textContent = n ? `REPORT · ${n} NEW` : "AUTO-EDIT REPORT";
  if (learnTab === "report") { const top = body.scrollTop; renderLearn(); body.scrollTop = top; }
}

// FIT LEVEL (Vocal Fit): sets Output so the vocal sits against the beat where pro mixes put it. Never automatic:
// you see the move first, and the same button puts Output back.
let fitLevelUndo = null;   // { time: report it belongs to, from: Output before }
function fitLevelButton() {
  const f = report.fitLevel;
  const wrap = el("div", "fit-level");
  // Mixology sets this vocal's level: no FIT LEVEL (the two would keep answering each other), just why.
  const owner = mixologyBalanceLine();
  if (owner && !(fitLevelUndo && fitLevelUndo.time === report.time)) { wrap.append(owner); return wrap; }
  const b = el("button", "chip");
  b.type = "button";
  const note = el("div", "l-why");
  const show = () => {
    const applied = fitLevelUndo && fitLevelUndo.time === report.time;
    b.textContent = applied ? `PUT OUTPUT BACK TO ${fmtSigned(fitLevelUndo.from)}` : `FIT LEVEL: OUTPUT TO ${fmtSigned(f.output)}`;
    note.textContent = applied ? "Done: the vocal now sits about where pro mixes put it against this beat. Judge it with the beat playing; press again to put Output back."
      : `Moves Voxology's Output ${fmtSigned(f.db)}${Math.abs(f.full) > Math.abs(f.db) ? ` (the full move is ${fmtSigned(f.full)}: do the rest with the fader)` : ""}. Leave the vocal fader at 0 dB, or this lands off by however far the fader is.`;
  };
  b.addEventListener("click", () => {
    const s = P.outGain, applied = fitLevelUndo && fitLevelUndo.time === report.time;
    burst("outGain").end();
    const to = applied ? fitLevelUndo.from : f.output;
    fitLevelUndo = applied ? null : { time: report.time, from: val("outGain") };
    s.sliderDragStarted(); s.setNormalisedValue(scaledToNorm(s, clamp(to, s.properties.start, s.properties.end))); s.sliderDragEnded();
    show();
  });
  show();
  wrap.append(b, note);
  if (owner) wrap.append(owner);   // pressed before Mixology took the level over: PUT OUTPUT BACK stays
  return wrap;
}

function renderModuleLearn() {
  const m = cur(), L = LEARN[m.key];
  body.append(head(beat ? "UNMASK (BEAT MODE)" : `${String(selected + 1).padStart(2, "0")} ${m.name}`), para(L.does));
  if (m.onId && !on(m.onId)) body.append(tip("SWITCHED OFF", "This module is off, so it doesn't change your vocal.", "calm", { need: "No.", steps: ["Click ON at the top of the module (or the dot on its cell) to use it."] }));
  liveTips(m).forEach(([, v]) => body.append(v.el));
  body.append(head("HOW TO USE IT"), list(L.how));
  if (report && report.ok && !beat) {
    const rs = (report.reasons || []).filter((r) => r.module === m.key);
    if (rs.length) {
      body.append(head(keptFor(selected) ? "AUTO-EDIT LOOKED · KEPT" : "WHAT AUTO-EDIT DID HERE"));
      rs.forEach((r) => body.append(item(r.control, r.value, r.why)));
    }
  }
}

// Live tips come and go with the meters many times a second. Each one stays at least 4 s once it
// shows (a newer reading of the same tip just updates it in place), so the panel never flickers.
const stickyTips = new Map();   // module + title -> { el, until }
function liveTips(m) {
  const now = performance.now();
  for (const t of LEARN[m.key].live()) {
    const id = m.key + "|" + t.querySelector(".t-title").textContent;
    const entry = stickyTips.get(id);
    if (!entry) { stickyTips.set(id, { el: t, until: now + 4000 }); continue; }
    if (entry.el.textContent !== t.textContent) {
      if (entry.el.isConnected) entry.el.replaceWith(t);   // new numbers, same place
      entry.el = t;
    }
    entry.until = now + 4000;
  }
  for (const [id, v] of stickyTips) if (v.until < now) stickyTips.delete(id);
  return [...stickyTips].filter(([id]) => id.startsWith(m.key + "|"));
}

let learnKey = "";
function renderLearn(force = true) {
  // Rebuild only when which tips are shown changes (their text updates in place).
  const m = cur();
  const tips = learnTab === "module" ? liveTips(m) : [];
  const key = learnTab + (beat ? "beat" : selected) + tips.map(([id]) => id).join("|") + (m.onId ? on(m.onId) : "") + (report ? report.time : "");
  if (!force && key === learnKey) return;
  learnKey = key;
  const scroll = body.scrollTop;
  body.replaceChildren();
  document.querySelectorAll("#learn-tabs button").forEach((b) => { b.classList.toggle("sel", b.dataset.tab === learnTab); b.setAttribute("aria-selected", String(b.dataset.tab === learnTab)); });
  if (learnTab === "report") renderReport(); else renderModuleLearn();
  if (!force) body.scrollTop = scroll;
}
document.querySelectorAll("#learn-tabs button").forEach((b) => b.addEventListener("click", () => { learnTab = b.dataset.tab; body.scrollTop = 0; renderLearn(); }));

// ---------------------------------------------------------------------------------------------
// Header
function refreshStyle() {
  $("style-name").textContent = STYLES[choice("aeStyle")] || STYLES[0];
}
// Picking the STYLE is your choice for this track: the song's style no longer suggests its vocal style.
const vocalStyleMineSet = Juce.getNativeFunction("setVocalStyleMine");
function setVocalStyle(i) {
  P.aeStyle.setChoiceIndex(i);
  vocalStyleMineSet(true);
  SONG.vocalMine = true;
  refreshStyle();
  refreshSongInfo();
}
const STYLE_ABOUT = ["Upfront, bright and controlled: the hard trap lead", "Dry, punchy and clear: every word upfront", "Melodic trap: tuned, smooth, a wetter space",
  "The hard-tuned robot effect", "Smooth, warm and airy", "Polished and bright", "Natural and warm, light on effects", "Your voice as sung, cleaned up and balanced"];
/** A pop-up list under its pill, never past the bottom of the window (it scrolls instead: small windows). */
function placeMenu(m, anchor) {
  const r = anchor.getBoundingClientRect(), top = Math.round(r.bottom + 4);
  m.style.left = `${Math.round(r.left)}px`;
  m.style.top = `${top}px`;
  m.style.maxHeight = `${Math.max(80, Math.min(600, window.innerHeight - top - 8))}px`;
}
let styleMenu = null;
function closeStyleMenu() { if (styleMenu) { styleMenu.remove(); styleMenu = null; } }
function openStyleMenu() {
  closeStyleMenu();
  const m = el("div", "ref-menu style-menu");
  m.append(el("div", "ref-head", "STYLE \u00B7 what Auto-Edit aims for"));
  // The song's style, picked in Mixology or Masterology: it suggests a STYLE until you pick one yourself.
  const song = SONG_STYLES.find((x) => x.key === SONG.key);
  const suggest = song ? SONG.suggest : -1;
  if (song && suggest >= 0) {
    const row = el("div", "ref-item" + (!SONG.vocalMine ? " current" : ""));
    const b = el("button", "ref-pick", `${!SONG.vocalMine ? "\u266A " : ""}Follow the song: ${STYLES[suggest]}`);
    b.type = "button";
    b.append(el("span", "ref-pitch", `Song: ${song.fullName}`));
    b.addEventListener("click", () => { closeStyleMenu(); vocalStyleMineSet(false); SONG.vocalMine = false; P.aeStyle.setChoiceIndex(suggest); refreshStyle(); refreshSongInfo(); });
    row.append(b);
    m.append(row, el("div", "ref-section", "OR PICK ONE FOR THIS TRACK"));
  } else m.append(el("div", "ref-hint", "Pick the song's style in Mixology or Masterology and Voxology suggests a STYLE from it."));
  STYLES.forEach((name, i) => {
    const mine = SONG.vocalMine || suggest < 0;
    const row = el("div", "ref-item" + (mine && i === choice("aeStyle") ? " current" : ""));
    const b = el("button", "ref-pick", (mine && i === choice("aeStyle") ? "\u266A " : "") + name);
    b.type = "button";
    b.append(el("span", "ref-pitch", STYLE_ABOUT[i] + (i === suggest ? " \u00B7 the song's pick" : "")));
    b.addEventListener("click", () => { closeStyleMenu(); setVocalStyle(i); });
    row.append(b);
    m.append(row);
  });
  placeMenu(m, $("style-pill"));
  document.body.append(m);
  styleMenu = m;
}
$("style-pill").addEventListener("click", () => { if (styleMenu) closeStyleMenu(); else openStyleMenu(); });
document.addEventListener("mousedown", (e) => { if (styleMenu && !styleMenu.contains(e.target) && !$("style-pill").contains(e.target)) closeStyleMenu(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeStyleMenu(); });

// The song's style: Mixology's list of 75 (mixstyles.js, the same file in all three plug-ins), picked in Mixology or
// Masterology and shared through the suite link. On a track where you haven't picked the vocal STYLE yourself, it
// suggests one (Rap for Hip Hop, Melodic for melodic trap...): the plug-in sends that suggestion with the meters.
const SONG = { key: "", name: "", version: -1, vocalMine: false, suggest: -1 };
function refreshSongInfo() {
  const st = SONG_STYLES.find((s) => s.key === SONG.key);
  $("style-pill").title = "What finished should sound like: Auto-Edit aims for this. Click to pick. "
    + (!st ? "Pick the song's style in Mixology or Masterology and Voxology suggests one."
      : `Song: ${st.fullName}. ` + (SONG.vocalMine ? "You picked this track's STYLE yourself, so it stays (\"Follow the song\" in the list goes back)."
        : "This track follows the song's suggestion until you pick a STYLE yourself."));
}
// Your DAW: the bottom bar's pick ("Found: ..." = the program Voxology runs in).
const pickDawNative = Juce.getNativeFunction("pickDaw");
function fillDawSelect() {
  const sel = $("daw-select");
  const found = dawOf(DAW.detected);
  sel.replaceChildren(...[["", `Found: ${found.key === "other" ? "not known" : found.name}`], ...DAWS.map((d) => [d.key, d.name])].map(([v, t]) => {
    const o = document.createElement("option");
    o.value = v;
    o.textContent = t;
    return o;
  }));
  sel.value = DAW.picked ? DAW.key : "";
}
$("daw-select").addEventListener("change", (e) => {
  const v = e.target.value;
  pickDawNative(v);
  DAW.key = v || dawOf(DAW.detected).key;
  DAW.picked = !!v;
  learnKey = "";
  renderLearn(true);
});
function dawFromFrame(d) {
  if (!d || typeof d !== "object") return;
  const key = dawOf(d.key).key, detected = dawOf(d.detected).key;   // (a DAW this file doesn't know = "other")
  if (key === DAW.key && !!d.picked === DAW.picked && detected === DAW.detected) return;
  Object.assign(DAW, { key, picked: !!d.picked, detected, from: d.from || 0 });
  fillDawSelect();
  learnKey = "";
  renderLearn(true);   // every tip again, in this DAW's words
}
fillDawSelect();
function songFromFrame(ss) {
  if (!ss) return;
  const changed = ss.version !== SONG.version || !!ss.vocalMine !== SONG.vocalMine || ss.suggest !== SONG.suggest;
  Object.assign(SONG, { key: ss.key, name: ss.name, version: ss.version, vocalMine: !!ss.vocalMine, suggest: ss.suggest ?? -1 });
  if (changed) refreshSongInfo();
}
refreshSongInfo();
P.aeStyle.valueChangedEvent.addListener(refreshStyle);
P.aeStyle.propertiesChangedEvent.addListener(refreshStyle);

const intensityBtns = INTENSITIES.map((t, i) => {
  const b = el("button", "", t.toUpperCase());
  b.type = "button";
  b.addEventListener("click", () => { P.aeIntensity.setChoiceIndex(i); refreshIntensity(); });
  $("intensity").append(b);
  return b;
});
function refreshIntensity() { intensityBtns.forEach((b, i) => pickBtn(b, i === choice("aeIntensity"))); }
P.aeIntensity.valueChangedEvent.addListener(refreshIntensity);
P.aeIntensity.propertiesChangedEvent.addListener(refreshIntensity);

const abBtns = document.querySelectorAll("#ab button");
function refreshAB() {
  abBtns.forEach((b) => pickBtn(b, (b.dataset.ab === "a") === on("listenA")));
  $("match").classList.toggle("on", on("levelMatch"));
  $("match").setAttribute("aria-pressed", String(on("levelMatch")));
  $("rec").classList.toggle("on", on("recMode"));
  $("rec").setAttribute("aria-pressed", String(on("recMode")));
  document.body.classList.toggle("rec", on("recMode"));
}
abBtns.forEach((b) => b.addEventListener("click", () => { P.listenA.setValue(b.dataset.ab === "a"); refreshAB(); }));
$("match").addEventListener("click", () => { P.levelMatch.setValue(!on("levelMatch")); refreshAB(); });
$("rec").addEventListener("click", () => { P.recMode.setValue(!on("recMode")); refreshAB(); });
// Voxology's own bypass (no button since v0.50.2: the DAW's insert power button does the same). A project saved
// bypassed, or bypass automation, shows in the bottom bar: click it to switch Voxology back on.
$("status").addEventListener("click", () => { if (on("bypass")) P.bypass.setValue(false); });
for (const id of ["listenA", "levelMatch", "bypass", "recMode"]) P[id].valueChangedEvent.addListener(refreshAB);

$("auto-edit").addEventListener("click", async () => {
  if (M.aeState === 1) { await aeCancel(); return; }
  if (M.aeState === 0) {
    const ok = await aeStart();
    if (ok) { M.aeState = 1; M.aeProgress = 0; refreshAutoEdit(); }
  }
});
// Reference Match
async function fetchReference() {
  try { refInfo = JSON.parse((await refGet()) || "{}"); } catch { refInfo = { state: "none" }; }
  if (!refInfo.state) refInfo.state = "none";
  const b = $("ref");
  b.classList.toggle("ok", refInfo.state === "ok");
  b.classList.toggle("warn", refInfo.state === "problem" || !!refInfo.warning);
  b.querySelector("b").textContent = refInfo.state === "loading" ? "Reading…" : refInfo.state === "none" ? "None"
    : `${refInfo.state === "ok" ? (refInfo.split ? "\u2702" : "\u266A") : "\u26A0"} ${refInfo.name || "reference"}`;
  b.title = refInfo.state === "none" ? "Reference Match: pick a built-in pro vocal or add an acapella you love, and Auto-Edit aims at its sound"
    : D(refInfo.problem || refInfo.warning || "") || `Auto-Edit will match "${refInfo.name}". Click to choose another.`;
  if (learnTab === "report") renderLearn();
}
// The reference menu: built-in pro references, the vocals you've loaded (saved for every project), add a file, none.
// The list comes from the plug-in (a moment later): refAsk says which request may still open it, so a second click,
// a close or Esc while it's on its way never leaves two menus or one that opens after you closed it.
let refMenu = null, refAsk = 0;
function closeRefMenu() { refAsk++; if (refMenu) { refMenu.remove(); refMenu = null; } }
/** refresh: rebuild the open menu in place (after ✂ or ✕), keeping where it's scrolled to; not if it was closed. */
async function openRefMenu(refresh = false) {
  const old = refresh ? refMenu : null;
  if (refresh && !old) return;
  if (!refresh) closeRefMenu();
  const ask = ++refAsk;
  let lib = { builtin: [], yours: [], folder: "", current: "" };
  try { lib = Object.assign(lib, JSON.parse((await refList()) || "{}")); } catch { /* keep the empty library */ }
  if (ask !== refAsk) return;
  const m = el("div", "ref-menu");
  const item = (label, title, onPick, current, onDelete, pitch, split) => {
    const row = el("div", "ref-item" + (current ? " current" : ""));
    const b = el("button", "ref-pick", (current ? "\u266A " : "") + label);
    if (pitch) b.append(el("span", "ref-pitch", `Pitch: ${pitch}`));   // how tuned it sounds, as a Pitch mode
    b.type = "button";
    if (title) b.title = title;
    b.addEventListener("click", async () => { closeRefMenu(); await onPick(); fetchReference(); });
    row.append(b);
    if (split) {
      // Split from a full song (UVR etc.)? Then Auto-Edit leaves out its low end and its space.
      const sc = el("button", "ref-del ref-split" + (split.on ? " on" : ""), "\u2702");
      sc.type = "button";
      sc.title = split.on ? `"${label}" is marked as split from a full song: Auto-Edit uses its tone from 250 Hz up, its s and its punch, not its low end or space. Click if it's a real acapella.`
        : `Split from a full song (UVR, Demucs ...)? Click to mark it: Auto-Edit then leaves out its low end and space, which splitting gets wrong.`;
      sc.addEventListener("click", async (e) => { e.stopPropagation(); await refSetSplit(label, !split.on); if (refMenu === m) openRefMenu(true); fetchReference(); });
      row.append(sc);
    }
    if (onDelete) {
      const x = el("button", "ref-del", "\u2715");
      x.type = "button";
      x.title = `Remove "${label}" from your references`;
      x.addEventListener("click", async (e) => { e.stopPropagation(); await onDelete(); if (refMenu === m) openRefMenu(true); });
      row.append(x);
    }
    m.append(row);
  };
  m.append(el("div", "ref-head", "BUILT-IN \u00B7 finished pro vocals"));
  let section = null;
  for (const r of lib.builtin) {
    if (r.section && r.section !== section) { section = r.section; m.append(el("div", "ref-section", section.toUpperCase())); }
    item(r.name, r.about, () => refSelect(true, r.name), r.name === lib.current, null, r.pitch);
  }
  m.append(el("div", "ref-head", "YOURS"));
  if (!lib.yours.length) m.append(el("div", "ref-hint", "Vocals you add are saved here for every project."));
  for (const r of lib.yours) item(r.name, r.split ? "Split from a full song (\u2702)" : "", () => refSelect(false, r.name), r.name === lib.current, () => refDelete(r.name), null, { on: !!r.split });
  m.append(el("div", "ref-sep"));
  item("+ Add a vocal file\u2026", "An acapella you like (WAV, AIFF, FLAC, MP3 or OGG). It's measured once and saved under YOURS" + (lib.folder ? ` (${lib.folder})` : "") + ".", () => refChoose(), false, null);
  if (lib.current) item("No reference (use the style)", "", () => refClear(), false, null);
  placeMenu(m, $("ref"));
  if (old) { const top = old.scrollTop; old.replaceWith(m); m.scrollTop = top; } else document.body.append(m);
  refMenu = m;
}
document.addEventListener("mousedown", (e) => { if (!(refMenu && refMenu.contains(e.target)) && !$("ref").contains(e.target)) closeRefMenu(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeRefMenu(); });
$("ref").addEventListener("click", async () => { if (refMenu) closeRefMenu(); else await openRefMenu(); });

// My Chains: your setups saved under a name (every project), Quick Looks (set only their modules), Start fresh.
const chList = jsonText(Juce.getNativeFunction("listChains"));
const chSave = Juce.getNativeFunction("saveChain");
const chLoad = Juce.getNativeFunction("loadChain");
const chDelete = Juce.getNativeFunction("deleteChain");
const chGetName = Juce.getNativeFunction("getChainName");
let chainMenu = null, lastChain = "", chainChanged = false;   // lastChain: the chain this project uses ("" = none)
const keepKeyPref = () => { try { return localStorage.getItem("voxKeepKey") !== "0"; } catch { return true; } };
let chainAsk = 0;   // (as refAsk)
function closeChainMenu() { chainAsk++; if (chainMenu) { chainMenu.remove(); chainMenu = null; } }
async function openChainMenu(refresh = false) {
  const old = refresh ? chainMenu : null;
  if (refresh && !old) return;
  if (!refresh) closeChainMenu();
  const ask = ++chainAsk;
  let lib = { yours: [], looks: [], folder: "" };
  try { lib = Object.assign(lib, JSON.parse((await chList()) || "{}")); } catch { /* keep the empty library */ }
  if (ask !== chainAsk) return;
  const m = el("div", "ref-menu chain-menu");
  const item = (label, title, onPick, onDelete) => {
    const row = el("div", "ref-item" + (label === lastChain ? " current" : ""));
    const b = el("button", "ref-pick", label);
    b.type = "button";
    if (title) b.title = title;
    b.addEventListener("click", async () => { closeChainMenu(); await onPick(); });
    row.append(b);
    if (onDelete) {
      const x = el("button", "ref-del", "✕");
      x.type = "button";
      x.title = `Delete "${label}"`;
      x.addEventListener("click", async (e) => { e.stopPropagation(); await onDelete(); if (chainMenu === m) openChainMenu(true); });
      row.append(x);
    }
    m.append(row);
  };
  const loaded = async (kind, name) => {
    if (await chLoad(kind, name, keepKeyPref())) { lastChain = kind === "yours" ? name : ""; chainChanged = true; renderChainChip(); refreshAll(); }
  };
  m.append(el("div", "ref-head", "MY CHAINS · your whole setup, in every project"));
  if (!lib.yours.length) m.append(el("div", "ref-hint", "Get a sound you like (Auto-Edit, then your tweaks), then save it here to use on your next song."));
  for (const c of lib.yours) item(c.name, "Load it: every module as you saved it" + (keepKeyPref() ? " (this song's key stays)" : ""), () => loaded("yours", c.name),
    async () => { await chDelete(c.name); if (lastChain === c.name) { lastChain = ""; chainChanged = true; renderChainChip(); } });
  // Save: a name box right in the menu.
  const saveRow = el("div", "ref-item chain-save");
  const input = el("input", "chain-name");
  input.type = "text"; input.maxLength = 60; input.placeholder = "Name, then Enter (e.g. My Lead)";
  input.value = old ? old.querySelector(".chain-name").value : lastChain;   // (a name you were typing stays)
  const saveBtn = el("button", "ref-chip", "SAVE");
  saveBtn.type = "button";
  const doSave = async () => {
    const name = input.value.trim();
    if (!name) { input.focus(); return; }
    if (await chSave(name)) { lastChain = name; chainChanged = true; renderChainChip(); closeChainMenu(); }   // (the chip shows its name: saved)
  };
  saveBtn.addEventListener("click", doSave);
  input.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") doSave(); if (e.key === "Escape") closeChainMenu(); });
  saveRow.append(input, saveBtn);
  m.append(saveRow);
  const keep = el("label", "chain-keep");
  const box = el("input");
  box.type = "checkbox"; box.checked = keepKeyPref();
  box.addEventListener("change", () => { try { localStorage.setItem("voxKeepKey", box.checked ? "1" : "0"); } catch { /* not kept */ } });
  keep.append(box, document.createTextNode(" Keep this song's key when loading"));
  m.append(keep);
  m.append(el("div", "ref-head", "QUICK LOOKS · change only their modules"));
  for (const l of lib.looks) item(l.name, l.about, () => loaded("look", l.name), null);
  m.append(el("div", "ref-sep"));
  item("Start fresh (every module neutral)", "Every module back to its neutral start" + (keepKeyPref() ? " (this song's key stays)" : "") + ". UNDO brings your setup back.", () => loaded("fresh", ""), null);
  placeMenu(m, $("chains"));
  if (old) { const top = old.scrollTop; old.replaceWith(m); m.scrollTop = top; } else document.body.append(m);
  chainMenu = m;
}
function renderChainChip() {
  const c = $("chains");
  c.textContent = lastChain ? `☰ ${lastChain}` : "MY CHAINS";
  c.classList.toggle("named", !!lastChain);
}
// The chain this project uses (saved with it): the chip shows its name from the start.
chGetName().then((n) => { if (!chainChanged) { lastChain = typeof n === "string" ? n : ""; renderChainChip(); } }).catch(() => {});
document.addEventListener("mousedown", (e) => { if (!(chainMenu && chainMenu.contains(e.target)) && e.target !== $("chains")) closeChainMenu(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeChainMenu(); });
$("chains").addEventListener("click", async () => { if (chainMenu) closeChainMenu(); else await openChainMenu(); });

// The Sonicology Rack: every Sonicology plug-in in the project in one view, over this page (BACK returns). Opened
// from Voxology it starts on this vocal's track.
const rackGet = Juce.getNativeFunction("getRack");
const rackThemeGet = Juce.getNativeFunction("getRackTheme");
const rackThemeSet = Juce.getNativeFunction("setRackTheme");
const rackRequest = Juce.getNativeFunction("rackRequest");
const rackAnswer = Juce.getNativeFunction("rackAnswer");
const rackWindow = Juce.getNativeFunction("rackWindow");
$("rack").addEventListener("click", async () => {
  if (!window.SonicologyRack || window.SonicologyRack.isOpen()) return;
  closeChainMenu();
  const theme = await rackThemeGet().catch(() => "");
  window.SonicologyRack.open({
    host: "voxology",
    theme: theme === "light" || theme === "dark" ? theme : undefined,
    dataFile: true,   // the plug-in serves rack-data/<track>.json (fast); getRack only if that can't be read
    getRack: async (track) => { const j = await rackGet(track || "").catch(() => null); return j ? window.SonicologyRack.fromBase64Json(j) : null; },
    // stage 2: a knob turned or a module switched, for the plug-in that owns it; and what became of it
    request: async (r) => JSON.parse(await rackRequest(r.unit, r.gen, r.change, r.module, r.control || "", r.value, r.gesture || "set")),
    answer: async (unit, gen, ticket) => JSON.parse(await rackAnswer(unit, gen, ticket)),
    onTheme: (t) => { rackThemeSet(t).catch(() => {}); },
    back: () => { rackWindow(false).catch(() => {}); },   // the window as it was
  });
  rackWindow(true).catch(() => {});   // a bigger window while the Rack is open
});

// UNDO: back to before the last Auto-Edit (its report goes) or the last chain / look loaded (the report stays).
$("undo").addEventListener("click", async () => { if (await aeUndo()) { await fetchReport(false); if (!report) learnTab = "report"; renderLearn(); refreshAll(); } });

function refreshAutoEdit() {
  const b = $("auto-edit"), text = $("ae-text"), sub = $("ae-sub");
  b.classList.toggle("busy", M.aeState !== 0);
  b.classList.toggle("pulse", M.aeState === 1 && !M.aeHearing);
  b.querySelector(".ae-fill").style.width = M.aeState === 1 ? `${Math.round(M.aeProgress * 100)}%` : M.aeState === 2 ? "100%" : "0";
  if (M.aeState === 1) {
    text.textContent = M.aeHearing ? `LISTENING ${Math.round(M.aeProgress * 100)} %` : "PRESS PLAY";
    sub.textContent = M.aeHearing ? "keep your vocal playing · click to cancel" : "play a part where you sing or rap";
  } else if (M.aeState === 2) { text.textContent = "THINKING…"; sub.textContent = "choosing every setting"; }
  else { text.textContent = "AUTO-EDIT"; sub.textContent = "listens, then sets everything"; }
  $("undo").disabled = !M.aeUndo;
}

let reportVersion = -1, refVersionSeen = -1;
async function fetchReport(switchTab) {
  const json = await aeGetReport();
  try { report = json ? JSON.parse(json) : null; } catch { report = null; }
  if (switchTab && report) { learnTab = "report"; body.scrollTop = 0; }
  renderModuleHead();
  renderLearn();
}

// ---------------------------------------------------------------------------------------------
// MIXOLOGY in the bottom bar: what Mixology (the suite link) knows about this track. The plug-in sends
// frame.mixology = { here, state, balances, heard, ownsLevel, vocalDb, targetDb } (null / false: no Mixology; true, from an
// older plug-in: Mixology is in the project, nothing known about this track). Every word of it is here.
const MIXOLOGY_TEXT = {
  matched: { bar: " · MIXOLOGY ✓", tip: "Mixology is in this project: it sees what Voxology does on this vocal and won't add a second compressor, reverb or delay." },
  beatTrack: { bar: " · MIXOLOGY ✓", tip: "Mixology is in this project: it knows this track is the beat." },
  noLink: { bar: " · MIXOLOGY: ADD LINK", tip: "Mixology is in this project but can't hear this track: put Mixology Link on it {daw:linkAfterVoxology}." },
  noName: { bar: " · MIXOLOGY: NO TRACK NAME", tip: "{daw} doesn't tell plug-ins this track's name, so Mixology can't match it." },
  sharedName: { bar: " · MIXOLOGY: RENAME TRACK", tip: "Another track has the same name: rename one so Mixology can tell them apart." },
  notVocal: { bar: " · MIXOLOGY: NOT A VOCAL THERE", tip: "In Mixology this track's role isn't a vocal: change it on Mixology's Tracks page if it is one." },
  waiting: { bar: " · MIXOLOGY", tip: "Mixology is in this project; it hasn't matched this track yet." },
  here: { bar: " · MIXOLOGY", tip: "Mixology is in this project." },
  // Added to "matched" when Mixology hears the vocal against the beat ({vocal}, {target}: "-2.1 dB").
  heard: "Mixology hears this vocal {vocal} against the beat (your style wants {target}).",
  // In place of FIT LEVEL when Mixology sets this vocal's level (ownsLevel). Auto Analyze then doesn't offer
  // THE BEAT IS LOUDER / QUIETER HERE at all (vox::findNewNeeds), so the two never answer each other's moves.
  balances: "Mixology sets this vocal's level against the beat: use Mixology's Balance (or Auto Mix) for it. Voxology leaves Output alone here, so the two plug-ins never correct each other's moves.",
};
const MIXOLOGY_STATES = ["matched", "beatTrack", "noLink", "noName", "sharedName", "notVocal", "waiting"];
/** Mixology's word on this track from the latest frame: null (no Mixology) or { bar, tip, balances }. */
function mixologyNow() {
  const x = M.mixology;
  if (x === true) return { ...MIXOLOGY_TEXT.here, balances: false };
  if (!x || typeof x !== "object" || !x.here) return null;
  const state = MIXOLOGY_STATES.includes(x.state) ? x.state : "waiting";
  let tip = D(MIXOLOGY_TEXT[state].tip);
  if (state === "matched" && x.heard && Number.isFinite(x.vocalDb) && Number.isFinite(x.targetDb))
    tip += " " + MIXOLOGY_TEXT.heard.replace("{vocal}", fmtSigned(x.vocalDb)).replace("{target}", fmtSigned(x.targetDb));
  // ownsLevel: from 0.53 on; an older frame only says whether Mixology rides the fader.
  const owns = typeof x.ownsLevel === "boolean" ? x.ownsLevel : !!x.balances;
  return { bar: MIXOLOGY_TEXT[state].bar, tip, balances: owns };
}
/** The line in place of FIT LEVEL when Mixology sets this vocal's level (null: no line). */
const mixologyBalanceLine = () => { const x = mixologyNow(); return x && x.balances ? el("div", "l-why", MIXOLOGY_TEXT.balances) : null; };

/** The bottom bar's status: its parts in order. If they don't fit next to the DAW pick, the tempo goes first,
    then REC's milliseconds and MATCH's dB (whatever still doesn't fit ends in "…": styles.css). */
let statusShown = "";
function showStatus(parts) {
  const st = $("status");
  const key = parts.map((p) => p.text).join("") + "|" + DAW.detected;
  if (key === statusShown) return;
  statusShown = key;
  const fits = (texts) => { st.textContent = texts.join(""); return st.scrollWidth <= st.clientWidth + 1; };
  const noTempo = parts.filter((p) => p.id !== "bpm");
  if (fits(parts.map((p) => p.text)) || fits(noTempo.map((p) => p.text))) return;
  fits(noTempo.map((p) => p.short ?? p.text));
}
let balancesShown = false;

// ---------------------------------------------------------------------------------------------
// Meters
function refreshAll() {
  cellsByModule.flat().forEach((c) => c.refresh && c.refresh());
  refreshHive(); renderModuleHead(); refreshAB(); refreshStyle(); refreshIntensity();
}
anyEdited = () => { refreshHive(); };

function meterBar(elBar, elText, short, peak) {
  elBar.style.width = `${clamp((peak + 60) / 60, 0, 1) * 100}%`;
  elText.textContent = `${short <= -99 ? "−inf" : fmtNum(short)} LUFS · ${peak <= -99 ? "−inf" : fmtNum(peak)}`;
}

// Each step of a frame runs on its own: one odd field (an older or newer plug-in) never stops the rest of the window.
const frameErrors = new Set();
function frameStep(name, f) {
  try { f(); } catch (e) { if (!frameErrors.has(name)) { frameErrors.add(name); console.error(`voxMeters (${name}):`, e); } }
}
window.__JUCE__.backend.addEventListener("voxMeters", (frame) => {
  let f;
  try { f = typeof frame === "string" ? JSON.parse(frame) : frame; } catch (e) { frameStep("frame", () => { throw e; }); return; }
  if (!f || typeof f !== "object") return;
  Object.assign(M, f);
  frameStep("song", () => songFromFrame(M.songStyle));   // the song's style: this project's, or one just picked in Mixology or Masterology
  frameStep("daw", () => dawFromFrame(M.daw));           // the DAW: found from the host, or picked in any of the three
  frameStep("in", () => meterBar($("in-bar"), $("in-text"), M.inShort, M.inPeak));
  frameStep("out", () => meterBar($("out-bar"), $("out-text"), M.outShort, M.outPeak));
  liveMeters.forEach((c) => frameStep("cells", () => c.update()));
  frameStep("autoEdit", refreshAutoEdit);
  frameStep("hive", refreshHive);
  frameStep("listen", refreshListen);
  if (M.umLink > 0 || !beat) lastLinkSeen = performance.now();
  if (beat) frameStep("beat", () => {
    $("beat-stat").textContent = M.umLink > 0 ? `hearing ${M.umLink > 1 ? M.umLink + " vocals" : "your vocal"}` : "no vocal yet";
    $("beat-text").textContent = M.umLink > 0 ? "Your vocal is linked. While you sing, the beat steps back where your voice is (orange on the spectrum)."
      : "Put Voxology on your vocal track too (VOCAL mode) and press play. They find each other: nothing to route.";
  });
  frameStep("reference", () => { if (M.refVersion !== refVersionSeen) { refVersionSeen = M.refVersion; fetchReference(); } });
  frameStep("report", () => { if (M.aeReport !== reportVersion) { const first = reportVersion === -1; reportVersion = M.aeReport; fetchReport(!first); } });
  frameStep("analyze", () => {
    if (M.aaVersion !== analyzeSeen) { analyzeSeen = M.aaVersion; fetchAnalyze(); }
    else if (learnTab === "report") { const st = document.querySelector(".aa-status"); if (st) st.textContent = analyzeStatus(); }
  });
  frameStep("status", () => {
    const mix = mixologyNow();
    const parts = [{ text: on("bypass") ? "BYPASSED · CLICK TO SWITCH ON" : on("listenA") ? "A: ORIGINAL" : "B: VOXOLOGY" }];
    if (on("levelMatch")) parts.push({ text: ` · MATCH ${fmtSigned(M.matchDb)}`, short: " · MATCH" });
    if (M.recMode) parts.push({ text: ` · REC ${M.latencyMs.toFixed(1)} ms`, short: " · REC" });
    if (M.bpm > 0) parts.push({ id: "bpm", text: ` · ${M.bpm.toFixed(0)} BPM` });
    if (honeyRests()) parts.push({ text: " · HONEY TUNE TUNES THIS TRACK: PITCH RESTS", short: " · PITCH RESTS" });
    else if (M.honey && M.honey.anyway && !M.honey.ambiguous) parts.push({ text: " · PITCH TUNES AFTER HONEY TUNE", short: " · PITCH + HONEY TUNE" });
    if (mix) parts.push({ text: mix.bar });
    $("status").classList.toggle("bypassed", on("bypass"));
    showStatus(parts);
    $("status").title = on("bypass") ? "Voxology's own bypass is on (saved with the project, or automated). Click to switch Voxology back on." : mix ? mix.tip : "";
    // Mixology started or stopped riding this vocal's fader: the Report's level advice changes with it.
    const balances = !!(mix && mix.balances);
    if (balances !== balancesShown) { balancesShown = balances; if (learnTab === "report") { const top = body.scrollTop; renderLearn(); body.scrollTop = top; } }
  });
  frameStep("draw", draw);
  frameStep("learn", () => { if (learnTab === "module") renderLearn(false); });
});

// Refresh everything once the parameter values have arrived.
for (const id of [...SLIDERS, ...TOGGLES, ...COMBOS]) P[id].valueChangedEvent.addListener(() => { refreshHive(); });
select(0);
setTimeout(() => { refreshAll(); applyMode(); }, 100);
draw();
