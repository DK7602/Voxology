# Voxology: resume here (updated 2026-11-06, v0.54.0; the newest sections are at the bottom)

Read this first in a new chat. Code: github.com/DK7602/voxology, branch `claude/upbeat-faraday-iyzicv` (the current one;
`claude/voxology` was the first).
Sister project: Polisher (github.com/DK7602/polisher, mastering) - same user, same template.
CI: every push builds Windows (VST3 + Standalone), runs the engine tests, pluginval strictness 10 and
Steinberg's VST3 validator. Mac on request: Actions -> Build & Test -> Run workflow ("Also build macOS").
Download: Actions -> latest green run -> artifact "Voxology-Windows" -> copy Voxology.vst3 to
C:\Program Files\Common Files\VST3, rescan in Cubase.

## The user
Mixing / mastering novice, Cubase on Windows, headphones, makes trap / hip-hop. Wants plain language,
momentum ("you make the best choice"), honest assessments, and a plan with every warning. Watching
credits: keep replies short. Tests by screen recording; trust the plug-in's meters over recorded audio.
Goal they set: an all-in-one vocal chain better than iZotope Nectar 4 Advanced, with Polisher-style
Auto-Edit + Learn window that explains why edits were made and offers suggestions. They supplied the
logo (gold honeycomb waveform + V), the title wordmark and the honeycomb / blue marble UI art
(plugin/ui/assets: logo.webp, title.webp cut out from fake-checkerboard JPGs; honeycomb.webp).

## Quality bar (standing, from Polisher)
Measured (tests), clean internals (double precision, oversampled nonlinearities, no audio-thread
allocation, exact pass-through when neutral), fresh-eyes review before big releases, heard (user test
with A / B + MATCH), later blind loudness-matched shoot-outs vs Nectar 4 and others.
Learn rule: every warning carries "Do I need to fix it?" + numbered steps; "No / Optional" shows calm
(blue). Auto-Edit notes use "TITLE: text" + "\nNEED: ..." + "\nSTEP: ..." lines; a test enforces it.
MANUAL (standing rule, user 2026-10-09): docs/MANUAL.md is the user manual built into BOTH plug-ins (Voxology: round ?
next to LEARN -> overlay; Honey Tune: ? in the top bar). Every user-facing change updates it in the same commit, plus its
"Manual for version X" line and the "VOXOLOGY vX" example; test "Manual: ..." fails if the version, a style or a
built-in reference name is missing. The Claude Doc copy (claude.ai/code/artifact/8da63cdc-2b07-4c1f-b358-b40673285014)
was the first draft; the repo file is the master.

## Status: v0.1.0 (2026-10-05) - first build (v0.2.0 adds Pitch, below)
Chain: Cleanup (low cut 24 dB/oct + gate w/ hysteresis + hold) -> Tone EQ (5 bands) -> De-Esser
(ratio detector: sibilance band vs whole voice, so level-independent; dynamic high shelf) -> Rider
(auto level, holds in gaps) -> Compressor (peak 6:1 fast + opto-style leveler with program-dependent
release; 80 Hz sidechain HP; makeup; parallel mix) -> Saturation (Polisher's, 4x oversampled) ->
Doubler (2 modulated voices L/R) -> Delay (host tempo, duck, ping-pong, tone) -> Reverb (8-line FDN
plate, pre-delay, 200 Hz HP, duck) -> Output. Latency 55 samples (saturation), constant.
Buses: mono->stereo (default), mono->mono, stereo->stereo. Defaults are neutral (insert = no change).
A / B: A = original, latency-aligned; MATCH = Polisher's LevelMatch (turns the louder side down).
Auto-Edit: captures until 12 s of voice (or 30 s total; gaps kept for the noise floor), then
analyseVocal (levels, noise floor, pitch via autocorrelation, third-octave balance, sibilance, range,
clipping, rumble, one-sided stereo) -> decisions per Style (Trap Lead / Rap / Melodic / Ad-libs / R&B)
and Intensity (Light / Balanced / Strong): low cut from lowest pitch, gate between noise and quiet
words, EQ vs a style target curve (cuts aimed at the worst third-octave), de-esser / compressor /
saturation amounts found by RUNNING the modules on the captured vocal (binary searches to targets),
space by style, output gain matched to input loudness. Report: summary, NEED/STEP notes, reasons per
module, "checked - kept", suggestions. Undo restores everything.
Tests: 20 cases (`cmake -S . -B build-tests -DVOX_BUILD_PLUGIN=OFF && cmake --build build-tests &&
./build-tests/tests/vox_tests`): neutral = bit-exact, block-size invariance, every module measured,
Auto-Edit on synthetic vocals (noisy/sibilant, clean, boomy+clipped, too short).
Local Linux checks: plug-in builds (VST3 + Standalone), pluginval strictness 10 SUCCESS. CPU: full
chain ~6 % of one core (48 kHz stereo). UI checked in a browser with mock.js (screenshots).

## UI and fixes (2026-10-05, later)
- Look (user-directed): honeycomb panel art (assets/honeycomb.webp, panel crop of the user's image) is the
  stage background AND the surface inside Signal Chain + module panels; header, footer and Learn use the
  cream hive-tile marble (marble_cream_panel.webp + 160deg white sheen + inset blue shadow). Hive tiles
  alternate blue / cream marble cut from the art. Knobs = the user's knob art (knob_db / knob_hz cut from a
  fake-checkerboard JPG; knob_blank = Q knob with a generated marble disc, engraved %, ms, s, :1); art stays
  still, glowing value arc + pointer move. Geometry per face in app.js FACES. knob_q / knob_switch unused
  (for future Q / filter-shape controls). User rejected generic glass looks: match their art exactly.
- Crash fix: sibilance scan read 1025 bins from a 513-bin spectrum (intermittent SIGSEGV on Windows CI).
  CI now also runs the engine tests under ASan + UBSan on Linux (~2.5 min) on every push.
- Run 37251336431: all green (Windows build + tests + pluginval 10 + VST3 validator; sanitizers).

## Pitch correction (v0.2.0, 2026-10-05): module 01, first in the chain
dsp/src/PitchCorrector.cpp. Detection: YIN on a 12 kHz copy every ~2.7 ms (80 - 1000 Hz), period refined
at full rate by normalised cross-correlation + parabolic interpolation; voicing = YIN aperiodicity < 0.25
and level > -55 dBFS. Decision: nearest note of key / scale (6 scales) with 0.3-semitone hysteresis;
correction (semitones) glides with Retune Speed (0 = hard); Humanize slows it on sustained notes (x4 at
0.6 s). Shifter: streaming TD-PSOLA (2-period Hann grains, analysis marks one period apart, synthesis
marks period/ratio apart, normalised by window sum) -> formants kept; unvoiced = fixed 5 ms grains.
Each analysis is time-stamped; grains use the reading for their own moment (fixed vibrato lag).
Latency 32 ms (1536 @ 48k) + saturation 55, constant; chain.latencySamples() reported to the host.
Measured: lands within 0.1 cent; hard tune cuts 77 cents of vibrato to 9; slow (400 ms) keeps it all;
G3->C4 glide becomes steps (55/58 windows on a note); no clicks; noise passes (< -40 dB error);
block-size invariant; CPU whole chain ~5 % of a core. 7 tests (test_pitch.cpp); 27 total, ASan clean.
Auto-Edit: key from sung notes (Krumhansl profiles; < 45 % sure -> Chromatic + KEY UNSURE note);
off-cents reported; per-style retune (Trap Lead 10 ms / Rap 60 ms 70 % / Melodic 5 / Ad-libs 0 /
R&B 80 ms + humanize 50); Pitch stays off when < 15 % of the vocal is pitched (rap). User can change
Key / Scale (Pitch page: 12-key grid, scale list, live "you sing -> you get" readout with cents).
Bug fixed on the way: grains written before the start point came back one ring-length later.
NEXT for pitch: test on the user's real vocals; maybe formant control, MIDI note input, a note graph.

## Crackle fix (v0.2.1, 2026-10-05) - from the user's first real test (Will_BDay_2024 vocal, Rap)
User heard a slight crackle on the soloed Voxology vocal (not on A / off). Found with the user's vocal-only
exports (A dry, B Voxology) + leave-one-out renders, measuring >9 kHz energy rising more than 1-4 kHz per
5 ms window: Pitch was the source (re-stitching the voice at word edges / note-breath flicker, even when the
correction was ~0). Fixes: (1) blend grains with the untouched voice by how much correction is needed
(0 cents = dry, >= 10 cents = all grains); (2) voicing needs 2 readings in a row to switch; (3) analysis
offset eases back in breaths instead of snapping. Rap: worst blip 13.5 -> 9.8 dB (floor without pitch 4.6).
Also (not the cause, cleaner anyway): compressor detectors no longer ride each cycle (peak env held 15 ms,
level RMS 30 ms, attacks 1 / 10 ms); De-Esser shelf always runs (no switching). The user's vocal peaks +4 dBFS
(562 samples over 0 dBFS in the dry export): fine in float, but suggest clip gain -6 dB in Cubase.
Sent the user old vs new renders of their vocal to judge by ear. Remaining: ~3 (Rap) / 10 (hard tune)
5-ms blips per 28 s at 8-10 dB; next step if still audible: epoch (waveform-peak) aligned pitch marks.

Round 2 (user: still crackles at 0:02, 0:04, 0:14, 0:24): grain logging showed the read point jumping
erratically at word edges (re-derived from scratch whenever the period changed), drift halving at
note->breath, and the v0.2.1 dry/wet blend (comb filter: wet drifts up to ~0.7 ms vs dry). Redesign:
drift (analysis - synthesis offset) only changes smoothly (+= P - P/ratio per grain), one aligned cycle
repeat / skip when |drift| > P/2 (alignMark: best-matching waveform within +-15 % P), held constant in
breaths; corrections < 3 cents not applied; blend removed; median-of-3 period readings. Joins on the user's
28 s vocal: 148 -> 38. NOTE: short-window band-energy "fizz" metrics are fooled by the drift (phase) and
long windows can't see ticks: the user's ears are the judge. Sent Will_vocal_Voxology_fix2.mp3.
If still crackly: (a) check 44.1k-specific issues, (b) grain-boundary epoch alignment (glottal pulses),
(c) for rap, Auto-Edit should keep Pitch off unless clearly sung (raise the 15 % pitched-share rule).

Round 3 (user: 0:02 and 0:24 fixed; small crackle left at 0:03-04 and 0:14): octave slips in the raspy
voice (period halving 142 -> 76) made the grain size jump and joins flip repeat/skip 5x in 40 ms. Fixes:
octave guard (half / double of the last period -> keep the old octave if correlation >= 0.85 of best)
and join hysteresis (joins at |drift| > 0.6 P). Joins on the clip: 38 -> 19, no bursts. Sent fix3 render.

Round 4 (user was on MELODIC, not Rap: 100 %, 5 ms; crackle left at 0:02; user A/B'd in Cubase: Pitch is the
source, Reverb / Doubler clean): no waveform kinks; spectrogram shows PSOLA chopping the noisy / raspy part
of the voice into a buzz at the pitch rate (2.06-2.18 s "s"/"sh" in a note, 2.28-2.45 s raspy onset).
With no correction the engine is transparent (-320 dB error), so this is the technique's known weakness on
rough voices. Done: clarity-weighted correction (YIN aperiodicity + period match; clean vowel = full tune,
rasp / breath less), 4-point cubic interpolation, join timing for quieter moments. Buzz windows 21 -> 16 of
402 (metric /tmp buzz.py: 3-8 kHz envelope modulation 60-600 Hz vs 30 Hz envelope). Sent renders at 5 ms
and 20 ms retune. Next if needed: two-band tuning (shift < ~4 kHz only, drift-aligned high band with
crossfaded joins), or accept for live tuning and do the clean version in Honey Tune (offline).

## Honey Tune build plan (started 2026-10-05; user: Cubase ARTIST 14 = ARA OK; wants all big DAWs)
Separate plug-in target "Honey Tune" (like Melodyne): ARA extension on the clip; Voxology stays the insert
chain; shared engine. ARA SDK: github.com/Celemony/ARA_SDK tag releases/2.2.0 (Apache 2.0; JUCE 8 supports
it: juce_set_ara_sdk_path + IS_ARA_EFFECT; JUCE example examples/Plugins/ARAPluginDemo.h). Hosts: ARA =
Cubase Artist/Pro, Nuendo, Studio One, Logic, Reaper, Cakewalk/Sonar; Capture mode = FL Studio, Ableton,
others; Pro Tools = AAX + Avid PACE signing (separate signup, last).
Steps: 1 note engine (offline note segmentation + offline shifter) -> 2 ARA + Capture plug-in -> 3 honeycomb
piano-roll editor + Auto-Edit suggestions + Learn -> 4 tests + user test in Cubase Artist 14.
Pitch live module: user accepted the remaining minimal buzz (technique limit, not a bug).

Step 1 DONE (2026-10-05): dsp/src/HoneyTune.cpp (vox::honey): analyse (live detector readings + offline
clean-up: octave slips vs +-12 readings, gaps <= 16 ms bridged, median-5), findNotes (boundaries on a 180 ms
averaged pitch, > 0.6 semitone for 30 ms, min 50 ms), snapToKey, centsOff, render (PitchCorrector driven by a
Guide plan: shift = smoothed note move + unsmoothed drift / vibrato detail, faded at note edges).
PitchCorrector got Guide support + Reading.period / clarity / time. Tests test_honey.cpp (4): notes found
within 8 cents, untouched = unchanged (< -60 dB), snap within 4 cents, drag +2 st, vibrato 76 -> 14 cents,
drift 37 -> 0. User's vocal: 132 notes, analysis 0.34 s + render 0.36 s for 28 s. Key guess (B major,
65 %) left 79/132 notes > 25 cents off: likely wrong key -> ask the user's song key; demo render sent
chromatic. NEXT: step 2 (ARA: ARA_SDK releases/2.2.0 + Capture mode), separate plug-in target "Honey Tune".

User's test song (Will_BDay_2024) is in B MAJOR (their Key Compass plug-in, 98 %). Voxology Auto-Edit
guessed B major (Rap run, 65 %) / B minor (Melodic run, unsure -> Chromatic). Sent a B major Honey Tune render.
Idea for later: ARA hosts can pass the song key to the plug-in (ARA content: key signatures) -> Honey Tune /
Pitch could use the DAW's key; Key Compass is the user's own earlier plug-in (separate project).

Step 2 BUILT (2026-10-05, user said "B Major render is great"): honeytune/HoneyTunePlugin.cpp, target HoneyTune
(VST3 + AU, IS_ARA_EFFECT, code Hny1). ARA_SDK must be releases/2.3.0 (JUCE 8.0.15 needs ARAChannelFormat.cpp).
Doc controller: on sample access -> reads whole clip (message thread), ThreadPool job analyse + findNotes + detectKey,
render per channel with document Settings (key Auto/0-11, scale, snap, drift, vibrato; saved in ARA archive).
Playback renderer plays rendered audio (spin try-lock), returns false while not ready. Plain JUCE editor (sliders +
status). CI: pluginval 10 on Honey Tune as insert (pass-through). USER TESTED in Cubase Artist 14: shows in Extensions,
335 notes, detected B major 72 %, "sounds good!". Editor labels white-on-cream (fix). NEXT: step 3 honeycomb note editor, Capture mode for non-ARA hosts.

Step 3 BUILT (2026-10-05): honeycomb editor. honeytune/HoneyView.h (JUCE-free: Settings, NoteEdit, applyEdits,
Snapshot, Model), HoneyRoll (piano roll: hex cells, marble fill, gold rim, blue glow off-key, gold fill fixed,
dashed ghost at sung pitch, pitch line inside; drag = whole notes, Alt = cents, dbl-click snap, Delete reset,
arrows; wheel/shift/ctrl), HoneyPanel (top: key/scale/snap/drift/vibrato/Fit, bottom: per-note drift/vibrato,
Snap note, Reset note, Reset all; cream LookAndFeel, sendLookAndFeelChange fixes white slider text).
Plugin: per-source NoteEdits, coalesced re-render (whole clip per edit: ~0.4 s per 30 s per channel), ARA archive
v2 ("HNY2": settings + per-source persistentID edits keyed by note start, 30 ms match; v1 still loads), editor
follows host selection. Preview tool: -DVOX_HONEY_PREVIEW=ON, HoneyPreview raw sr out.png key scale snap
(raw = /tmp/claude-0/A_mono.raw 44.1k, may be gone). NEXT: user test; later: render only changed notes,
playhead, Capture mode, Auto-Edit/Learn in Honey Tune.

Step 3b (2026-10-05): user's mockup look (blue/white liquid marble, gold frame, honey drips). honeytune/HoneyTheme
(marble/gold/logo via juce_add_binary_data HoneyAssets: assets/marble_blue_white.jpg [procedural domain-warped],
gold.jpg [mirrored = seamless], logo.png [from plugin/ui/assets/logo.webp]); Look = glass combos/buttons, gold
sliders with marble knobs, gold scrollbars. Gotcha: Graphics::drawImage uses the current colour's opacity -> setOpacity(1).
Round 2 (user: "more like mine, more realistic, cream glow in-key / blue glow off-key like the knobs"): agate marble
(assets/src/make_marble.py) with gold flecks, glitter gold (mirrored seamless), raised bevelled gold bars on rows
OUTSIDE the key (black keys when chromatic) = mockup's alternating bars, gold honeycomb lines, DropShadow glows
behind cells, embossed gold title / labels (drawGoldText). Round 3: no drips on the timeline; bottom drips = cut
from the user's mockup (assets/src/cutout.py removes fake checkerboards; drip_a/b/c.png); user's Honey Tune title
art (images/13.jpg -> assets/title.png, "by Voxology" trimmed and drawn as gold text); marble now 3D (height
field lighting + specular + sheen in make_marble.py). Top bar 104 px, editor 1200 x 720.
Round 4: top bar = Voxology header (marble_cream_panel + 160deg sheen + blue inner shadow, drawCreamGlass; labels
drawCaps gold-deep + white edge); Round 5 (user tested in Cubase lower zone): no bottom drips (kDripRoom 0), no "by Voxology", title bottom-aligned so
its drips end just above the gold trim, top bar 76 / bottom 78 px (more roll). BUG fixed: roll fitted at full size then
host shrank editor -> notes below view; resized() now keeps the centre pitch. Earlier: bottom bar also cream glass; Round 6: notes squished (fit at small size, host enlarged) -> defaultZoom ~6 s across, min 120 px/s, re-fit on
resize until the user zooms (userZoomed; Fit resets), cells min 12 px wide, + / - keys zoom. Playhead: renderer stores
playPosition/playStamp per source (audio thread atomics), editor timer 30 Hz -> roll.setPlayhead, view pages along.
Round 7: black note text; RED glow = will SOUND off-key (NoteView.off from target; fixed = wasOff && !off; dragged
notes judged where they land); Original A/B button (controller playOriginal -> SourceState.playOriginal, renderer
plays `recorded` copy; also plays the recording instead of silence while analysing); vertical fit centres on the
duration-weighted median pitch. Round 8: ruler shows the HOST's bars/beats (editor buildTimeline: region songOffset + ARA TempoConverter /
BarSignaturesConverter -> honeyui::Timeline lines in clip seconds; seconds fallback), bar lines raised gold, beat
lines fine; time readout card (bar . beat + song time, play/stop icon) in the bottom bar, synced via panel.setPlayhead;
refresh every 1.5 s for tempo changes. Preview: HONEY_BPM fakes a tempo map. Voxology VST3 category now "Fx|Vocals" (Cubase Vocals folder; user may need a Plug-in Manager rescan). Note names: bright gold with a dark edge on blue notes, black on gold (fixed). A/B is now a two-part switch Original | Tuned (radio pair, lit side = what you see and hear; logo hidden under 1320 px). Phrase connectors: black line (white edge) note end -> next start when gap < 0.2 s. Click/drag the ruler -> HostPlaybackController::requestSetPlaybackPosition (song = clip + songOffset). Chrome blocks the unsigned zip as dangerous: user must Keep (code signing later). drips de-haloed and drawn BEFORE the frame with tops tucked under it.

## Honey Tune (decided 2026-10-05; build AFTER the user confirms v0.2 works in Cubase)
User's name for our Melodyne-style note editor: "Honey Tune". Each note = a gold-rimmed blue-marble
honeycomb cell on a piano-roll grid (off-key notes glow blue; pulled into key the cell "fills" gold).
Audio access: ARA2 (Cubase Pro/Artist, Nuendo, Studio One, Logic, Reaper, Cakewalk/Sonar, Pro Tools
2022.12+) via JUCE's ARA support; Capture mode (play the part once) for non-ARA hosts (FL Studio,
Ableton Live, Cubase Elements: verify FL). Features: drag notes, pitch drift / vibrato / slide
smoothing, note length, snap-all-to-key start, Auto-Edit suggests fixes + Learn explains. Offline-quality
shifting (no live latency limit). Live Pitch module stays. Ask user's Cubase edition (Elements = no ARA).
Housekeeping: trademark check "Voxology" / "Honey Tune" before selling (VOX amps).

## Honest gaps vs Nectar 4 Advanced (the plan)
1. Pitch correction: DONE in v0.2.0 (see above).
2. Unmask vs the beat (Nectar's "Audio Lens" / unmasking): sidechain the beat, dip the beat's
   competing band only where the vocal sits (needs a 2nd plug-in instance on the beat or sidechain bus).
3. Breath control, plosive (p/b pop) remover, harmony / backer voices, de-reverb / noise reduction.
4. Real-voice tuning of Auto-Edit (only synthetic vocals so far): user should run it on their own
   vocals; then compare targets with reference vocals; blind A/B vs Nectar's Vocal Assistant.
5. Presets / user preset save, resizable layout tweaks, per-module A/B.

## Next session quick start
- Read this file; branch claude/voxology. Pushes build Windows only; Mac on request.
- First: user's real-vocal test (Auto-Edit on a verse; read the report; A / B with MATCH). Fix what
  they hear. Then the plan above in order (pitch correction first) unless the user says otherwise.

## Thread handoff (2026-10-05)
Honey Tune step 3 is DONE and user-tested in Cubase Artist 14 ("works perfect"): honeycomb editor in the mockup look,
red/cream glows, Original | Tuned switch, host bars/beats ruler + time readout, click-to-seek, phrase connectors,
gold note names. Last good build: Actions run 37368105904. Voxology VST3 category is now Fx|Vocals.
A NEW THREAD was started for "Voxology add-ons" (user's request). Still open from here: Capture mode for non-ARA hosts
(FL Studio, Ableton), Auto-Edit / Learn inside Honey Tune, render only changed notes (speed), Pro Tools AAX + PACE,
code signing (Chrome flags the unsigned zip), trademark check (Voxology / Honey Tune).

## Add-ons thread (2026-10-05): v0.3.0 Dynamic EQ
User showed ChatGPT's Nectar-gap list; agreed order: 1 Dynamic EQ (DONE, v0.3.0), 2 Breath control + plosive
remover (one build), 3 Reference Match (reuses analyseVocal), 4 Unmask (needs 2nd instance on the beat +
sidechain; give Cubase routing steps), 5 Harmony / Voices + formant (biggest, CPU heavy, last).
ChatGPT's "Gate / Expander" and "2-stage compression" are already covered (Cleanup gate; Compressor = Peak +
Level stages, plus Rider); a gentle expander mode can ride along in a later build.
Dynamic EQ (dsp DynamicEq.h/.cpp, module 04, between Tone EQ and De-Esser; Module enum + UI MODULES shifted by one):
- 4 bands, bell cuts: Boom 80-300 (Q1.0), Mud 200-800 (1.4), Nasal 600-2500 (1.6), Harsh 2-8 kHz (1.4). Params dqOn,
  dqSens, dqCut1-4 (Max Cut 0-12 dB, 0 = band off), dqFreq1-4. Neutral (all cuts 0 / off) = bit-exact.
- Detector: band-pass energy vs the REST of the voice (80 Hz HP minus band), true mean-square (2 one-poles, 4-10 ms)
  -> ratio dB; "normal" = learned per band while singing (fast 0.4 s for the first 1.5 s, then rises 4 s / falls 1 s, so
  frequent jumps don't become normal); gaps (> 24 dB under the recent voice peak, or < -60 dBFS) don't count; 50 ms
  warm-up. Cut = 1.5 x (rise - threshold) with 3 dB knee, threshold = 5.5 - 0.05 x Sensitivity dB (50 % = 3 dB),
  clamped to Max Cut; per-band attack/release (2-6 ms / 60-120 ms). Harsh holds while energy above 6 kHz exceeds it
  (an "s" = De-Esser's job). Level-independent (whisper vs shout within 0.01 dB in tests). CPU ~0.7 % of a core.
- Auto-Edit (after Tone EQ): per band, runs the module at each third-octave in a zone (Boom 100-200, Mud 250-630,
  Nasal 800-2000, Harsh 2.5-4 kHz), ignoring sibilant frames; keeps the spot whose P95 cut is biggest; off if < 1.5 dB,
  else Max Cut = P95 x intensity (2-8 dB). Adds ~2 s to Auto-Edit on a 30 s capture. Report module key "dyneq".
- UI: page uses the Tone EQ two-row layout (Max Cut row + live "Cutting" bars B/M/N/H; Frequency row + Sensitivity).
  Spectrum: orange filled = live cut (always), dashed = Max Cut curve and draggable B/M/N/H points on its page (Tone EQ
  points hide there). Learn text + tips (NO BANDS SET, AT THE LIMIT).
- Tests: tests/test_dyneq.cpp (pass-through, cuts only during the bloom, level independence, steady tone untouched,
  Max Cut / Sensitivity, band selectivity, block-size invariance, Auto-Edit finds a bloom / leaves a steady voice).
- Honest gap: tuned only on synthetic vocals. User test: run Auto-Edit on a real verse, open 04 DYNAMIC EQ, watch the
  orange cuts land on boomy / muddy / harsh words; A/B with MATCH. Retune thresholds from what they hear.

## v0.3.1 fixes from the user's first Cubase test (2026-10-05)
- Learn panel flickered: live tips (Pitch BIG JUMP, Dynamic EQ AT THE LIMIT) appeared / vanished many times a second and
  each change rebuilt the panel. Now each tip stays >= 4 s and updates in place (app.js liveTips / stickyTips).
- Dynamic EQ on a REAL vocal: Auto-Edit set all 4 bands to -8 dB, cutting ~72 % of the time. Cause: "normal" tracked the
  low side of the band (rise 4 s / fall 1 s); real voices swing much more than the synthetic ones. Now "normal" is a running
  60th percentile (fixed-step up/down, 8 dB/s, 40 dB/s for the first 1.5 s); threshold 6.5 - 0.05 x Sens (50 % = 4 dB).
  Auto-Edit: a band only counts if P95 cut >= 2.5 dB AND it cuts > 1 dB at most 20 % of the time; Max Cut 2-6 dB.
  On the user's dry vocal (Don_Birthday_2024, 105 s, f0 ~246 Hz, heavy rumble): Mud -4.5 @ 315 Hz, Nasal -4.5 @ 1.2 kHz,
  Boom / Harsh off. Test audio kept only in the session scratchpad (not in the repo).
- Key: user's key app says C major; Voxology / Honey Tune said G major. Whole song = C major; the first ~50 s are sung
  mostly on G (11 of 19 s) with almost no C, so from the voice alone that part is genuinely G-leaning. detectKey now: among
  close runners-up (within 0.15) with different notes, the notes only one key has decide; if those are barely sung
  (< 4 % apart) the guess is "ambiguous" (KeyGuess.ambiguous / altKey / altMinor; confidence capped at 0.4). Auto-Edit only
  trusts a key at >= 60 % and not ambiguous (else Chromatic + "set your beat's key"); Honey Tune shows "G major or C major".
  Lesson: the beat decides the key; tell the user to set Key / Scale from the beat when unsure.

## v0.4.0 Breath control + plosive remover (2026-10-06), inside module 02 CLEANUP
User's effort plan: high for breath/plosive, medium for Reference Match, high for Unmask and Harmony/formant.
- dsp PopBreath.h/.cpp: PopRemover (clPops 0-100 %, 100 % = up to 24 dB) and BreathControl (clBreath 0-24 dB). Run after
  Cleanup's low cut + gate. Params live in CleanupParams (popAmount, breathDb); clOn switches all of Cleanup.
- FREE LOOK-AHEAD: both listen to the chain INPUT (mono "side" buffer captured before Pitch), which is Pitch's latency
  (~32 ms) ahead of the audio they process; decisions are delayed to land 3 ms (pops) / 25 ms (breaths) early. No added
  latency. Standalone (sc == nullptr, Auto-Edit's measuring runs) = no look-ahead.
- Pops: <150 Hz vs >150 Hz peak followers (0.3 ms / 30 ms), ratio vs a learned normal (running 60th percentile, prior 0 dB =
  cautious, learns only when not cutting); threshold 9 dB, knee 4, slope 1.5; must be loud (low band within 18 dB of the
  recent voice level). Cut = two low shelves at 160 Hz (each half the cut), attack 0.5 ms, release 50 ms.
- Breaths: 10 ms mean-square of body (100-800 Hz), air (1.5-6 kHz), top (>6 kHz), full (>80 Hz); breath = audible, 8+ dB
  under the recent voice peak, air beats body by 2 dB, not an "s" (top < 1.5 x air), for >= 100 ms (so "sh"/"f"/"h" end
  first). A word (loud, voiced or "s") ends it at once with a 4 ms release (25 ms ahead in the chain); quiet = 40 ms hold.
- Auto-Edit (Cleanup): counts pops (cut > 6 dB) -> 60/80/100 % by intensity, POPPY MIC note if > 6 / min; counts breaths and
  their level vs the voice -> base by style (Trap 9, Rap 10, Melodic 6, Ad-libs 12, R&B 5 dB) x intensity, off if < 2
  breaths or already 36 dB+ under the voice.
- User's dry vocal: 9 pops (all right before a sung word), 39 breaths (~1 per 2.7 s), 0.00 s of flagged breath had a pitch.
  Auto-Edit (Melodic): Pops 80 %, Breaths -6 dB.
- UI: Cleanup page = Low Cut, Pops, Breaths, Gate, Gate Range + "Working" meter (P / B / G bars; multiMeter()). Learn text
  + NO AIR tip. Meters "pops", "breath" in the 30 Hz frame.
- Tests tests/test_popbreath.cpp (pass-through, pop cut / vowels untouched, breaths -10 dB / words and "s" untouched,
  block-size invariance, Auto-Edit finds them / clean take off, full chain look-ahead: pop -12 dB from its first moment,
  next word at full level). 44 test cases pass; pluginval 10 SUCCESS.
- To verify by ear: run Auto-Edit, solo the vocal, listen to a "p" word and the gaps; Breaths 0 vs 10 dB with A/B.

## v0.5.0 Reference Match (2026-10-06) + Pops safety net
- Pops: Auto-Edit always sets Pops >= 60 % (it only acts on a real pop; Auto-Edit hears 12-30 s, the song may pop later).
- Test data: MUSDB18-7 (SiSEC18-MUS 7 s excerpts, zenodo 3270814, CC-BY 4.0): 144 pro songs, each with the finished
  vocal stem + full mix. Downloaded to the session scratch only (/tmp, not in the repo). Credit it if derived numbers ship.
- Findings: (1) reading a vocal's tone from a FULL SONG is ~7.6 dB RMS off the true vocal (no better than our built-in target,
  8.0), so the reference must be an acapella / vocal stem; full songs get a warning (lowBassDb > -14 dB: vocals <= -20 dB at
  P95, mixes >= -10.5 dB at P5; 3 / 143 vocals and 1 mix misread). (2) Pro vocals average much less low end (-12.7 dB at
  200 Hz, -20 at 160) and less presence (-7 to -15 dB at 2.5-5 kHz) than styleTarget() asks for. Most MUSDB songs aren't
  trap, so the styles were NOT changed; revisit with hip-hop references.
- dsp: VocalAnalysis gains microDynDb (punch: P95 - P50 of 50 ms levels while singing), tailDb (space: 100-300 ms after a
  phrase end vs its last 200 ms; -120 unknown), lowBassDb (<100 Hz vs all). ReferenceProfile + analyseReference() (ok /
  problem / warning; < 3 s of voice = problem). AutoEditSettings.reference.
- Auto-Edit with a reference: Tone EQ + Low Cut are FITTED (coordinate descent over each band's frequency grid and gain,
  Mud / Nasal mostly cuts, low cut may rise to 0.95 x lowest notes, max 250 Hz) to the reference's SMOOTHED third-octave shape
  (energy average with neighbours, so harmonics landing in a band don't steer it); Light = 70 %. De-esser target = the
  reference's "s" level (clamped -10..0). Compressor Level threshold searched so the output's punch = the reference's (0.5 -
  10 dB average squeeze). Reverb mix searched so the finished chain's tail = the reference's (0 if the reference is drier;
  delay off if the delay alone is too wet). Pitch, cleanup, saturation, doubler stay per STYLE. Reasons + "Tone match X -> Y dB".
- Validation (20 random pairs of pro vocals, one as "you", one as reference): tone distance 8.2 dB (style) -> 5.5 dB
  (reference); "s" level diff 5.1 -> 2.5 dB; punch diff 2.0 -> 1.7 dB. Remaining tone gap = the voices themselves.
- Plug-in: AutoEditController::loadReference (background thread, AudioFormatManager basic formats + JUCE_USE_MP3AUDIOFORMAT,
  up to 120 s from the middle), clearReference, reference JSON for the UI; measurements saved in the state ("aeReference").
  Native fns chooseReference (FileChooser), clearReference, getReference; frame field refVersion. UI: "+ REFERENCE" chip under
  the STYLE picker (name + X when loaded, warn colour for full-song / problem); Learn > Auto-Edit Report starts with a
  REFERENCE MATCH section (how-to, problems, full-song warning); report meta shows "matched to ...".
- Tests: tests/test_reference.cpp (brighter / thinner reference pulls EQ that way and lands >= 20 % closer; full song warns +
  report note; too-short refused). 46 test cases pass; pluginval 10 SUCCESS locally.
- User plan: find an acapella of a vocal they love ("<song> acapella"), load it with + REFERENCE, run Auto-Edit, A/B with MATCH.

## v0.6.0 Unmask (2026-10-06): BEAT mode
- New param "mode" (Vocal / Beat), "umAmount" (0-100 %, default 50), "umFocus" (Centre / Full). Same latency in both modes
  (BEAT runs the chain bypassed = its delayed dry path), so a Voxology on the beat lines up with the one on the vocal.
- Link, no routing: dsp Unmask.h/.cpp. UnmaskLink = process-wide registry (static in the binary; every Voxology instance in
  the host shares it): 16 slots, each a ring of 4096 frames {song position, 6 band levels}, seqlock per frame, lock-free on
  the audio side; names (track name via updateTrackProperties) behind a mutex. Every instance claims a slot; VOCAL mode
  publishes its PROCESSED output's band levels (BandAnalyser: octave band-passes at 200/400/800/1.6k/3.15k/6.3k, Q 1.4,
  ~20 ms) every 128 samples, tagged songPos + i - latency (kNoPosition when stopped). BEAT reads, per 128-sample hop, the frame
  at or before its own songPos + s - latency (within 0.25 s; newest when no position; nothing if stale -> dips let go).
  Several vocals: per-band max ("All vocals"), or one chosen by name (saved as "umSource", resolved by a 1 Hz timer as
  instances appear). Live = published in the last second (wall clock).
- Unmask (beat side): bells at the six bands (dip Q 1.9), each up to Amount x 6 dB x weight (0.35, 0.6, 0.85, 1, 1, 0.7) x
  vocal presence (vs its own recent per-band peak: from 24 dB under it, full at 6 dB under; peak falls 6 dB/s) x beat present
  (> -70 dBFS). 15 ms in, 100 ms out. Centre focus = mid / side, only the mid dipped. A (listen original) and bypass = no dips.
  Fader-independent by design (follows when / where the vocal sings, not level vs the beat).
- UI: VOCAL / BEAT switch in the chain card head. BEAT: hive hidden, big UNMASK hex with link status, header shows BEAT
  MODE (Style / Intensity / Auto-Edit / Undo hidden), Unmask page (Amount, Focus, "Make room for" list from
  getUnmaskSources / setUnmaskSource, 6-bar Dipping meter), BEAT SPECTRUM with live dip curve + vocal band dots, Learn text +
  NO VOCAL HEARD (after 2 s) / DEEP DIPS tips. Frame fields umDip, umVocal, umLink (BEAT only).
- Tests: tests/test_unmask.cpp (link by position / stale / release; off = untouched, no vocal = no dip; middle dips 2-6.6 dB
  at 1.6 kHz while singing, < 0.5 dB in gaps, sides untouched; through the link with the vocal a block late).
  tools/linkcheck (cmake -DVOX_BUILD_LINKCHECK=ON, local only): two REAL processors, beat processed first each block:
  dips 4.6 - 5.3 dB while singing, <= 0.3 dB in gaps, PASS. Found + fixed: BEAT used getSampleRate() (0 if a host never
  calls setRateAndBufferSizeDetails) -> now the prepared rate.
- Caveats for the user: both in the same project / process (plug-in sandboxing breaks the link); Cubase "suspend VST3
  processing when no audio" just means no dips while the vocal is silent (correct). Cubase ASIO-Guard prefetch is why frames
  are matched by song position, not by arrival.

## v0.7.0 Harmony voices + formant (2026-10-06)
- PitchCorrector: PitchParams.formant (semitones, +-kMaxFormant 6) = each PSOLA grain read at 2^(st/12) speed (resonances
  move, pitch doesn't; reads clamped to the newest input). PitchParams.harmony (index into kHarmonyIntervals: Off, 3rd/5th/
  octave up, 3rd/4th/5th/octave down; scale steps in a key/scale, semitones in Chromatic, octaves always 12): full shift to
  harmonyNote(snapped note), corr jumps to target at note starts (no scoop), no clarity scaling. Big down shifts (ratio < 0.6,
  octave down) read each grain centred on the pulse peak within +-P/2 (else 2-period grains at 2P spacing keep the original
  pitch). Measured on a sung A3 in C major: 3rd up C4 261.8, 5th up E4 329.8, 3rd down F3, 4th down E3, 5th down D3 146.8,
  octave down 110 with odd harmonics present (true octave), octave up 440.5; formant +-4 st moves the centroid 707 -> 914 /
  484 Hz with the pitch unchanged. Existing pitch / Honey Tune tests unchanged.
- dsp Voices.h/.cpp HarmonyVoices: 2 PitchCorrectors (harmony mode, lead's key/scale, retune <= 40 ms, formant = hvFormant)
  fed from the chain's input "side" buffer (Pitch's latency ahead, which they add back) -> per-voice low cut (cleanup's, >= 60
  Hz) -> pan (voice 1 left, 2 right by dbWidth; one voice = centre) -> lead's VocalEQ + DeEsser (stereo bus) -> Saturation's
  latency (55) -> level follows the finished lead's (30 ms RMS ratio, max +24 dB, HELD in gaps 40 dB under the lead's recent
  peak) x hvLevel -> added to ch and to mono (so doubler / delay / reverb carry them). In the chain after Saturation, before
  the Doubler. doubler.enabled (dbOn) switches the whole VOICES module.
- Params: ptFormant, hv1, hv2 (choices), hvLevel (50 %), hvFormant; Auto-Edit never writes them (musical choices). Meter
  hvNotes. UI: Pitch page gets Formant (7 cells, narrower); module 09 renamed VOICES: Double, Width, Voice 1 / Voice 2 (2-col
  interval grids), Level, Formant; hive stat shows the voices' notes; Learn + CHROMATIC KEY warning.
- Tests tests/test_voices.cpp (notes in key incl. octave down, level ~-7.5 dB in mono at 50 %, onset within 15 ms of the
  lead, < -70 dB in gaps, formant moves centroid > 15 % with pitch unchanged). 53 test cases; ASan clean; CPU: full chain 3.2 %
  -> 6.8 % of a core with 2 voices + formant (mono). On the user's dry vocal: voices -7.7 dB under the lead, finite.
- Honest limits: harmonies follow the sung melody note by note (a "smart" harmonizer, not chord-aware); fast rap gets choppy
  harmonies (meant for hooks / ad-libs); octave down is the most artificial-sounding.

## Thread handoff (2026-10-06): add-ons thread -> "Pitch Improvement" thread
Add-ons thread finished: v0.3 Dynamic EQ, v0.3.1 fixes, v0.4 Pops + Breaths, v0.5 Reference Match, v0.6 Unmask (BEAT mode),
v0.7 harmony voices + formant. Last green Windows build: Actions run 37408152948 (v0.7.0). The user hasn't reported Cubase
results for v0.4-v0.7 yet: ask them (harmonies on their voice, Unmask linking, Pops/Breaths, Reference Match).
New thread "Pitch Improvement" (user-requested): the Pitch module (dsp PitchCorrector, TD-PSOLA, YIN detection, ~32 ms latency)
and probably Honey Tune. Known facts to start from: the user sings quite out of tune (avg ~36 cents off on Don_Birthday_2024);
their key app says C major; the voice alone reads G in the first ~50 s (see v0.3.1 notes); key guess now flags ambiguity.
Real test audio (session scratch only, re-request if gone): the user's dry vocal Don_Birthday_2024_Vox_only.mp3 (105 s, f0 ~246 Hz).
PitchCorrector now also has formant (grain read speed) and harmony mode (pulse-aligned grains for ratio < 0.6): keep the
pitch / Honey Tune / voices tests green when changing it. Start by asking the user what to improve (sound quality, artefacts,
speed of tracking, key handling, Honey Tune editing?) and propose a short plan with warnings.

## v0.8.0 Pitch modes (2026-10-06, "Pitch Improvement" thread)
User asked for a "more robust, in-depth" tuner: mostly a human voice with corrected notes, but a robotic sound on demand.
Plan agreed (my call): step 1 modes + vibrato + scales (this); step 2 sound quality on raspy / breathy notes (two-band or
epoch marks, see v0.2.1 notes); step 3 MIDI note control + custom note on/off + Honey Tune upgrades.
- PitchParams.mode (kPitchNatural 0 / kPitchClassic 1 / kPitchRobot 2; struct default Classic so Voices / Honey Tune / old
  tests are untouched; the plug-in param ptMode defaults to Natural) and PitchParams.vibrato (% -100 flat .. +100 double).
- Natural: note centre = two 80 ms one-poles over the sung pitch (reset at a new note: start of a phrase or 0.8 st off the
  centre two readings running); the note is picked from the centre (a wide vibrato can't flip it); correction glides to
  note - centre at Retune speed (Humanize as before); no-overshoot clamp for the first 0.12-0.3 s of a note (a scoop never
  goes past the note); Vibrato adds (vib/100) x (midi - centre). Classic = the old code path exactly. Robot = corr = note -
  midi every reading, ignores Retune / Humanize, no clarity scaling (grit gets tuned too).
- Scales: + Dorian, Phrygian, Mixolydian, Blues (kScales 10; Honey Tune's list picks them up).
- Measured (tests/test_pitch.cpp, 4 new): G3 35 cents sharp +-40 vibrato -> Natural mean -0.6 cents, vibrato spread 77 -> 83
  (kept); Vibrato -100 -> spread 7, +100 -> 165; drift -30..+30 cents held within 10; scoop overshoot 0.06 cents; Robot with
  Retune 400 / Humanize 100 -> mean -0.2, spread 58 -> 10. 57 test cases pass.
- UI: Pitch page now two rows: Mode (Natural / Classic / Robot), Amount, Retune ("how fast"), Vibrato (bipolar, "as sung"),
  Humanize, Formant; Key, Scale (2 columns), Tune readout. Knobs the mode ignores are dimmed (.cell.inactive). Learn text
  rewritten; new tip ROBOT + CHROMATIC. Browser preview: copy plugin/ui + JUCE's native/javascript/{index,check_native_interop}.js
  into ui/juce, serve, screenshot with Playwright (chromium at /opt/pw-browsers).
- Auto-Edit: Trap Lead Classic 10 ms, Rap Natural 60 ms 70 %, Melodic Classic 5 ms, Ad-libs Robot, R&B Natural 40 ms
  humanize 50; new "Mode" reason line; Pitch-off (rap) leaves Mode on Natural.
v0.8.0 CI green: Actions run 37456434434.

## v0.9.0 Pitch step 2: no buzz on breath / rasp + Natural reworked (2026-10-06)
User's dry vocal re-sent in this thread: Don_Birthday_2024_Vox_only.mp3 (105 s; session upload, scratch only, not in repo).
Test harness (scratch, rebuild if gone): render.cpp (old engine = previous commit's PitchCorrector compiled into namespace
voxold vs new; prints buzz windows), offkey.cpp (per-note median cents off in C major), dump.cpp (pitch readings).
- Two bands (PitchCorrector kSplitHz 2 kHz, LR4 low band ring `lo`; high = in - lo): grains carry only the low band; the high
  band is read at the grains' offset, interpolated between grain Marks (pos, off, preOff, join, split), so it is resampled by
  the same ratio; at a join (cycle repeat / skip) it crossfades old -> new offset over that grain gap (Hann, like the grains).
  Only when correcting a single voice (harmony == 0 and formant == 0: those need the whole voice in the grains). No correction
  = exact low + high = input. Synthetic breathy voice: high-band pulse at the output pitch 0.14-0.17 -> ~0.01 (= input);
  user's vocal: buzzy 40 ms windows 21-24 -> 0-1 of 2624 (all modes). CPU ~ +0.3 % of a core.
- Natural reworked after the real vocal: the user's pitch wanders (0.3-0.5 st swings at 2-4 Hz) and the centre-tracking design
  kept it (note centres 28 -> 20 cents off only). Now: corr glides to (note - midi + kept vibrato) at Retune speed; kept vibrato =
  band-pass 5.5 Hz Q 1.5 over (midi - centre) per reading, faded in over noteAge 0.1-0.25 s, reset at a new note; Vibrato knob
  adds (vib/100) x kept. Centre (2 x 80 ms) still picks the note and spots new notes; no-overshoot clamp kept. On the vocal (C
  major): note centres off 27.9 -> Natural 25 ms 13.5 (10 ms 9.6), Classic 10 ms 10.6, Robot 5.6. Synthetic tests unchanged.
- Auto-Edit R&B Natural 25 ms. Test "breath and rasp in a note don't turn into a buzz" added (58 cases).
- Sent the user renders (C major): Natural 25 ms, Classic 10 ms, Robot, Classic before the buzz fix.
Known: very raspy notes (clarity < 0.5, ~10 % of the user's readings) still get less tuning in Natural / Classic (clarity
scaling); could relax now that the high band can't buzz - check by ear first.
NEXT: user listens; step 3 = MIDI note control, per-note on/off, Honey Tune gets the two-band engine automatically (check).

## v0.10.0 Key from the beat (2026-10-06)
User asked "is this the best pitch?" - honest no; ranked next levels: 1 key from the beat, 2 low-latency recording mode,
3 MIDI / note control, 4 better big-shift engine (harmonies, formant), 5 AI pitch detection (Honey Tune first), 6 Honey Tune
editing (timing / length, per-note formant, partial re-render). User chose 1 now; recommended order after: 3, 2, 4/5.
- dsp BeatKey (BeatKey.h/.cpp): 6 kHz copy, 4096 FFT every 0.25 s, peaks 50 Hz - 2 kHz that stand 12 dB over their +-40 Hz
  neighbourhood -> pitch-class histogram (sqrt level), tuning = weighted circular mean of peak offsets (> 100 Hz); fades ~40 s;
  ready after 6 s of tonal frames; key via keyFromHistogram (detectKey refactored: histogram part shared). KeyGuess gained
  notesConfidence (margin vs the best key with a DIFFERENT note set: relative major / minor don't count).
- PitchParams.tuneCents (-50..50): sung midi measured in the beat's tuning.
- UnmaskLink: per-slot beat key (seqlock atomics) publishKey / clearKey / readBeatKey (surest ready beat); release() clears.
  Kept while the instance lives (stopped transport keeps it).
- Plug-in: param ptKeySrc {From Beat (default), Manual}. BEAT mode feeds BeatKey from its input and publishes each block;
  leaving BEAT clears it. VOCAL + From Beat + a ready beat with notesConfidence >= 0.5: followBeatKey (beat gives the notes;
  the user's Scale keeps its flavour: minor-type scales on the minor tonic, major-type on the major tonic, Chromatic -> beat's
  Major / Minor) + tuneCents; else manual Key / Scale. Meters bkState (0 manual, 1 following, 2 no beat, 3 listening; BEAT 4/5),
  bkKey/bkMinor/bkConf/bkTune/bkHeard, keyUsed/scaleUsed. Auto-Edit: settings.beatKeyKnown -> Key reason "From beat", no KEY
  UNSURE note.
- UI: Key cell has BEAT | MANUAL switch, status line ("beat: C / Am", "listening...", "no beat linked", "you set it"); key and
  scale in use glow gold (.beat); clicking a key while following switches to Manual. BEAT page: Beat Key readout (name, % sure,
  tuning). Tips NO BEAT LINKED, BEAT DETUNED. Pitch hex stat shows the key in use.
- Tests tests/test_beatkey.cpp: Am-F-C-G loop with 808 + drums at 0 / -30 / +22 cents -> A minor notes, notes conf 1, tuning
  within 0.1 cent; C minor loop; drums only -> not sure; followBeatKey flavours; link end-to-end (detuned beat -> vocal E3
  lands 30 cents low; release clears). 62 test cases.
- CI green: Actions run 37461483269 (v0.10.0; includes v0.9.0, whose own run was cancelled).
- Limits to tell the user: needs a second Voxology on the beat in BEAT mode, same project (process); needs ~6 s of playback;
  key changes are followed slowly (~40 s memory); relative major / minor can't be told apart (same notes: doesn't matter for
  tuning). Honey Tune (separate plug-in binary) can't see the link - later: ARA key signatures from Cubase.

## v0.10.1 Beat key by NOTE SET + saved test songs (2026-10-06)
- User's test songs are now in the repo: test-audio/ (see its README: Don_Birthday vocal, Gallas rap / sing clip with beat, mix
  and master, Don & Lysette acoustic clip with backing vocal). Private repo; user asked to keep them for all future threads and
  plug-ins. Earlier notes saying "scratch only" are superseded.
- First real-beat run of v0.10.0 found flip-flopping: Gallas beat (B minor) went 100 % <-> 40 % sure (ambiguity cap: C vs C#
  barely played); Don & Lysette (E with a D chord) flipped E major <-> A major. Fix: BeatKey now picks the 7-note set holding
  most of the histogram (hysteresis: a new set must win by 1 % of all), then the home note = set note with the most level +
  1/4 of its fifth -> tonicOffset (mode). Result {setRoot, tonicOffset, confidence = in-set share mapped 0.70-0.85 -> 0-1,
  unclear}. followBeatKey(beat, userScale): 7-note scales keep the beat's exact notes (Major +0, Minor / Harm Minor / Minor
  Penta / Blues +9, Dorian +2, Phrygian +4, Mixolydian +7, Major Penta +0); Chromatic = the beat's own tonic + mode. KeyGuess
  .notesConfidence removed. Vocal side hysteresis: start following at 0.5, keep down to 0.3. UI names "B minor", "E mixolydian".
- Real beats now: Gallas B minor (D major notes) conf 1 for the whole clip, tune -3; Don & Lysette E mixolydian (A major
  notes) conf 1, tune +4. Natural 25 ms in those keys: Gallas note centres 28 -> 21 cents (lots of rap), Don & Lysette 23 -> 14.
  Sent the user both mixes (tuned vocal + beat).
- Test: synthetic E - D - A - E loop -> A major notes, home E (mixolydian); vi-IV-I-V accepts A or C home (same notes).
- Schaf clips added (test-audio). Its beat plays neither D nor D# (F# home): sets A major / E major are a toss-up and flipped
  at 35 s. Fix: set hysteresis 0 for the first 15 s of listening, then 3 % of all (was 1 %); Result.openNote = the runner-up
  set's note when unclear; followBeatKey(..., &extraNotes) allows it too with 7-note scales (PitchParams.extraNotes bitmask,
  targetNote(..., extraNotes)). All 3 real beats now hold one answer for the whole clip: Gallas B minor, Don & Lysette E
  mixolydian, Schaf F# dorian (D / D# open). UI Beat Key shows "D / D# open". Test added (63 cases).
- CI green: Actions run 37470452372 (v0.10.1 with the Schaf fix). Test clips' peaks over 0 dB are intact (float in MP3, not
  flattened): scale them down when mixing / exporting renders.

## v0.11.0 MIDI + note control (2026-10-06)
- UI fix from the user's Cubase screenshot: Scale list sat on the window frame -> Pitch row 1 172 px (was 178), scale buttons
  19 px, margin 3 (rows ~15 px higher).
- PitchParams: onlyNotes (bitmask; when set ONLY these pitch classes, any octave), removedNotes (never these), transpose (-12..12
  st, added after tuning, not glided; harmony voices ignore it). targetNote(..., extra, only, removed) searches +-6 st;
  allowedMask() (all removed -> all 12). Two-band split only for |transpose| <= 2. Reading.targetMidi includes transpose.
- Plug-in: NEEDS_MIDI_INPUT TRUE, acceptsMidi true, AU type MusicEffect (Mac: AU identity changes - fine, no Mac users yet).
  Params ptMidi {Off, Notes, Learn}, ptTranspose, ptRm0..11 (Pitch Remove C..B). Notes mode: onlyNotes = pitch classes held
  now (none held = key as usual). Learn: notes played after letting go of everything start a new learned set (atomic, saved in
  state XML "midiLearned"). Meters midiNotes (held / learned), notesUsed (allowedMask). BEAT mode ignores MIDI.
- UI: Notes cell (row 2, right): 12 note buttons (lit = may be used, struck red = off, blue glow = MIDI), MIDI OFF | NOTES |
  LEARN, transpose - / +. Learn text + tip LEARN IS WAITING.
- Tests: MIDI-only target (A3 -> C4 with a C held), removed notes, all-off fallback, transpose +3 after Robot, -12 at Amount 0
  (an octave down, untuned). 64 cases.
- CI green: Actions run 37477442784.
- Cubase how-to for the user: MIDI track -> output = Voxology (insert on the vocal track); "Notes" = play / draw the melody.
- v0.11.1: user tested v0.11.0 in Cubase (BEAT on "Acoustic- Main" read G mixolydian 100 %, vocal followed "beat: G mix";
  Classic 5 ms). UI fix: Beat Key name was too big for "G mixolydian" -> font 22 / 18 / 15 px by length, nowrap, centred.

## v0.12.0 Record mode (low latency) + Honey Tune playhead fix (2026-10-06)
- User: Honey Tune playhead missing in Cubase (ruler click seeks fine, no playhead / auto-scroll while playing). The editor relied
  only on the playback renderer's stamp (SourceState.playPosition / playStamp). Now HoneyProcessor::processBlock records the host
  song position (songSeconds / songStamp atomics) and the editor maps it into the clip (song - timeline.songOffset), falling
  back to the renderer stamp; stale after 400 ms. NOT verified in Cubase yet (no ARA host here) - ask the user.
- Record mode: PitchCorrector::prepare(sr, ch, lowLatency). Low: latency 5 ms (240 @ 48k); delay-line shifter (processLow):
  read point lowD behind the newest input moves by 1 - ratio per sample; kept in [lowMin 2.5 ms, lowMin + P]; splices +-P at a
  matching waveform point (spliceTarget: NCC over one past period, +-15 % P) with a Hann crossfade over P/2; unvoiced / off ->
  back to the reported latency (exact delayed pass-through when off). Detection unchanged (uses the newest frame). Formant and
  harmony voices need normal mode (VocalChain skips voices when pitch.isLowLatency()). Tests: 3 pitches within 0.2 cents,
  latency 240, no clicks, level kept, off = exact delay. On the user's Don vocal (Natural 25 ms): note centres 12.2 cents off
  (normal 13.5), Robot 4.3; no buzz windows.
- Plug-in: toggle "recMode" (Record Mode); two VocalChains (chain + recChain, both prepared); switching resets the new one and
  sets latency via AsyncUpdater (wantedLatency). BEAT mode always normal. Meters recMode, latencyMs10. UI: header REC chip (red
  dot), status "REC 6.1 ms", Pitch tip RECORD MODE, Learn line. Header tightened (gap 11, Auto-Edit 226 px) to fit.

## v0.12.1 Honey Tune: Undo / Redo + fast edits (2026-10-06)
Honey Tune upgrade plan (user: "move forward with Honey Tune upgrades"): 1 fast edits + undo / redo (DONE), 2 note timing &
length (time-stretch: move notes, stretch ends), 3 per-note formant. Later: key from Cubase (ARA key signatures?), Capture mode.
- Undo / Redo: SourceState.undoStack / redoStack (whole edit lists, 100 deep); pushUndo on setEdit (one step per gesture: same
  note within 0.7 s = one step), forced on Reset all; cleared on re-analysis (attach). Model::undo() / redo() (defaults false).
  Panel buttons Undo / Redo (left of Snap note; pair sliders min 230 px), Ctrl + Z / Ctrl + Y / Ctrl + Shift + Z in the roll.
- Partial re-render: honey::changedRegion(before, after, clip, sr, from, to) = middle of the gap before the first changed note
  to the middle of the gap after the last (neighbours < 0.15 s apart join in); renderPart() re-runs the shifter from 0.3 s
  before (Plan got a start offset: the shifter's time 0 = clip sample `from`) and S-crossfades 10 ms into the old render.
  renderNow uses it when the track is the same, note count equal and the region < 60 % of the clip (SourceState.renderedNotes /
  renderedTrack). Don vocal (105 s, 363 notes): full render 1.84 s per channel, one-note edit 64 ms (region 2.9 s).
- Test: edit note 1 of a 4-phrase line -> region covers it, < 60 % of the clip, outside bit-identical to the old render, notes'
  pitches = full render within 3 cents, level within 1.5 dB (PSOLA level varies +-1 dB with the shifter's start), no clicks.
- CI green: Actions run 37499282269 (v0.12.1, includes v0.12.0).
- Syntax-check Honey Tune locally: ARA SDK cloned at /tmp/claude-0/sc/ara (releases/2.3.0) + JucePlugin_* stub defines.

## v0.13.0 Honey Tune: move notes in time, stretch / shorten them, per-note formant (2026-10-06)
- Repo: user made DK7602/Voxology PUBLIC (chose to leave test-audio public). Reminder scheduled: send_later trigger
  trig_01KYSkur9ifims1G57npJ9Qw fires 2026-11-01 15:00 UTC into this session -> tell them to make it private again.
- Engine (dsp HoneyTune): Note.outStart / outEnd (samples; < 0 = as sung), soundStart() / soundEnd() / timeMoved(), Note.formant.
  TimeMap (knots: each note's start / end input -> output; gaps stretch / squeeze; clip keeps its length; min gap 5 ms, min
  note 30 ms; order kept) with inAt / outAt. warp(): pitch-synchronous OLA, grains one period apart in the output read where the
  map says plus a smooth drift (a period repeated / skipped at a matching point past P/2, like the shifter); unvoiced: 5 ms
  grains at the mapped spot. render(): no timing edits -> as before; else retime (warped audio + readings at their new times +
  notes at their new places) then the usual shifter pass. Per-note formant: Guide::formantAt (Plan from planFormant: the note's
  value faded over 20 ms), Frame.formant (live frames carry params.formant), shifter reads fr.formant (split off when non-zero).
  changedRegion compares timing / formant too; a timing edit takes its neighbours along; renderPart retimes just its segment.
- Tests: move +100 ms -> sound starts / ends +0.09 / +0.10 s, pitch kept, others untouched; stretch 1.5x -> 1.46x; formant +4
  on one note -> its centroid +10 %, the others unchanged; timing edit partial == full (edges within 11 ms). 67 cases.
- UI: NoteEdit.shift (s), length (ratio), formant (st); applyEdits(..., sampleRate). Roll: drag decides by the first 6 px:
  up / down = pitch, sideways = time; grabbing a note's end (7 px) stretches from that end; cursor shows it; cells, links and
  the pitch line are drawn where the note sounds (Original: as sung). Panel: NOTE DRIFT / NOTE VIBRATO / NOTE FORMANT (-6..+6
  st, double-click 0); note info shows "+80 ms, 120 % long". Archive HNY3 adds shift / length / formant per edit (HNY2 / v1 load).
- CI green: Actions run 37510226963. Sent the user a demo (Don vocal 8-16 s: note #6 stretched 1.4x, #8 moved +80 ms; no clicks, level same).
- Limits: big stretches of noisy / breathy parts can sound smeary; a note can't be moved past its neighbours (clamped).

## v0.14.0 Big shifts: octave down fixed (2026-10-06)
User picked "4, big-shift engine". Measured first (scratch /tmp/claude-0/sc/big/eval.cpp: source-filter vowels ah / ee / oo at
130 / 220 / 330 Hz, shifts -12 -7 -3 +4 +7 +12 and formant +-4, vs an ideal reference = the same vowel resynthesised at the new
pitch (natural pulse) or with the same pulse length (same-pulse ref); metrics: harmonic-envelope error dB, inharmonic energy,
pitch). Baseline mean envelope error 5.2 dB; octave down 11-23 dB and 2 of 9 cases kept the ORIGINAL pitch.
- Cause: downward shifts lay grains further apart than they are long; (1) where the window sum fell under 0.05 the output fell
  back to the raw delayed input -> fragments of the voice at its old pitch spliced in (the "artificial" octave down);
  (2) dividing by the window sum squared the grains off. Fix: the delayed input only fills in before the first grain
  (synthStart); after that a gap is silence; grains with ratio < 0.95 mark wfloor = 1 / sqrt(ratio) and those samples are
  acc / max(ws, 1) x gain (not normalised; the gain keeps the level: half the pulses = half the power).
- Result: octave down 16.6 -> 3.7 dB, 5th down 4.1 -> 2.9, 3rd down 3.5 -> 2.9; up-shifts and formant +4 unchanged (2-3.7);
  wrong octave 2 -> 0; mean 5.2 -> 3.4 dB. User's Gallas acapella, transpose -12: notes landing an octave down 68 -> 86 %,
  staying at the original pitch 22 -> 0 %; level -1 dB. All 67 old tests pass (untouched = unchanged, voices, Honey Tune).
- Tried and reverted: longer grains for formant down (no average gain). Left: formant -4 and high "oo" vowels (F1 below f0)
  ~6-15 dB on the synthetic test - edge cases (singers change the vowel there).
- Test added: octave down of a source-filter vowel within 4 dB of the ideal (got 1.0), pitch within 10 cents, level within 2 dB.
- Sent renders: Gallas acapella + its octave-down double, BEFORE (v0.13) and AFTER. CI green: Actions run 37514662285.

## v0.15.0 AI pitch check in Honey Tune (CREPE tiny) (2026-10-06)
- Model: CREPE "tiny" (marl/crepe, MIT; weights from raw.githubusercontent.com/marl/crepe/models/model-tiny.h5.bz2 - the
  github.com/.../raw URL is 403 behind the proxy; old PyPI sdists only hold the 88 MB full model). 487,096 weights stored as
  float16 bits in dsp/src/CrepeWeights.cpp (generated: per conv layer kernel (w x in x out), bias, BN gamma / beta / mean / var;
  then dense 256x360 + bias; float16 = identical results to float32 on the checks). License: dsp/third_party/CREPE-LICENSE.txt,
  README "Third-party".
- dsp Crepe.h / .cpp: vox::crepe::Tiny (6 x [conv 'same' -> ReLU -> BN (eps 1e-3, folded to scale / shift) -> maxpool 2], time-
  major flatten 4x64, dense sigmoid 360; decode = salience-weighted mean of +-4 bins around the peak, cents = 1997.38 + 20 x bin;
  Hz = 10 x 2^(c/1200)); per-frame mean / std normalisation. Matches a numpy reference exactly (110 / 220 / 440 / 330 Hz ->
  109.89 / 220.24 / 440.61 / 329.67). ~7 ms per estimate at -O3 (Crepe.cpp gets -O3 in Release for GCC / Clang).
  resampleTo16k: Blackman windowed sinc.
- honey::aiCheck (also public) run by analyse(..., ai = true): every 30 ms where the 16 kHz frame is within 40 dB of the clip's
  loudest, on up to 8 threads; where detector and AI (conf > 0.6) are an octave (or two) apart, whichever is closer to the
  median of the agreeing moments within +-120 ms wins (no context: AI if conf > 0.8) -> readings within +-15 ms shifted by
  octaves; unvoiced readings where the AI is > 0.75 sure and the level is within 20 dB of the loudest become notes (clarity =
  0.5 x conf). Track.aiChecked / aiFixed / aiFound; Honey Tune status line shows them.
- Evidence (user's vocals): Don, octave disagreements settled by context: AI right 62, detector right 10; Gallas 3 cases,
  detector right 3 (the context rule handles both). Results: Don 65 slips fixed + 42 missed notes found; Gallas 0 + 36; Schaf
  4 + 32; Don & Lysette 66 + 55 (two singers on one track: some may follow the backing voice). Time here (4 cores): +19 s per
  105 s of audio.
- Tests: network accuracy 100 - 523 Hz within 12 cents, conf > 0.7; resampler keeps pitch; a planted octave slip is repaired
  (30 readings back), a clean track is untouched. Partial-render click check now vs the input's own steepest step. 69 cases.
- Live Voxology chain does NOT use it (too heavy for real time).
- CI green: Actions run 37520640704. All six "top tier" items done; open: blind A / B vs Auto-Tune / Melodyne if the user has one.

## v0.16.0 De-clip (Cleanup) (2026-10-06)
- Why: user's Gallas punch-in crackled after Voxology. Their raw AND processed exports both hard-clip at exactly
  +-0.8861352 (-1.05 dB), so something AFTER Voxology (Stereo Out limiter / clipper at ~-1 dB, or the export) clips both.
  The raw even has MORE clipped samples (1018+131 per ch) than the processed (124+320), yet the user hears no crackle on
  it -> clipping is probably NOT the crackle. My render's crackle candidates (1.851 / 5.391 / 7.182 / 8.277 s raw time,
  "PITCH-ONLY bursts") have 0-3 clipped samples nearby, and De-clip doesn't change them. OPEN: ask the user the exact second
  of the crackle in their file + what's on their Stereo Out; then re-check Pitch there.
- dsp DeClip.h / .cpp: runs of >= 3 equal loud samples (within 0.01 %, > 0.01 and > 25 % of the recent peak, run <= 64)
  are redrawn by Janssen least squares: order-32 all-pole model from 512 samples each side (Hann-tapered autocorrelation,
  Levinson), Toeplitz Rc normal equations, Cholesky; result held to [clip, 4 x clip] with the clip's sign. kLookahead 640
  (13 ms at 48 kHz), constant even when off; bit-exact delayed pass-through on clean audio. 128-sample context made it WORSE
  (-8 dB): shorter than one voice cycle. Tried in Python and dropped: Hermite, constrained active set (tiny gain), AR + pitch
  predictor, a frame-wise sparse (IHT) approach (worse, and far too heavy for real time).
- Measured: synthetic vowel clipped at 70 % of peak: error in the clipped stretches 7.1 dB smaller, added top end 4.0 dB less.
  Real vocal (Don) in Python: ~3 dB / ~3.5 dB. CPU: 20 s clipped hard at -6 dB, 2796 runs, 0.8 % of one core.
- Chain: first (before Pitch; the pops / breaths side-chain now hears the de-clipped input); off in Record mode (no added
  latency there). CleanupParams.declip (default on); ChainMeters.declipRuns. Plug-in: "clDeclip" toggle (Auto-Edit sets it on),
  meters.declipRuns (running total) -> editor declipNow (decaying ~1 s) / declipTotal. UI: Cleanup page 7 cells (100 px, nowrap
  subs), De-clip ON / OFF first, header stat "de-clip N", Learn text + tip CLIPPED RECORDING. 71 test cases.

## v0.16.1 De-clip repair REMOVED -> Clip watch (warnings only) (2026-10-06)
- Why: user's "master chain off" export of the Honey-Tune-only track: no flat tops at all (crest 22 dB) but the vocal peaks
  +3..+7 dBFS everywhere and +14 dB at 9-11 s (the punch-in). Their Stereo Out limiter (ceiling -1.05 dB) was squashing
  4-8 dB, ~15 dB at the punch-in -> THAT is the crackle. De-clip on the master-on file: 550 redraws, no measurable HF
  change, peaks to +2 dBFS. Told the user: lower punch-in clip gain 6-7 dB, vocal ~8-10 dB, limiter should shave 1-3 dB.
  User agreed to remove the repair and keep detection.
- dsp ClipWatch.h / .cpp (replaces DeClip): read-only, no latency. runs = 3+ equal loud samples (> 0.01, > 25 % of
  recent peak, within 1e-6) at ANY level; overs = samples |x| > 1. VocalChain runs it on the input (also in Record
  mode and bypass); ChainMeters.input {runs, overs}. Latency back to Pitch + Saturation. CleanupParams.declip gone.
- Auto-Edit: clippedRuns now from ClipWatch (old rule only caught >= 0.989, missed the -1.05 dB limiter); new TOO HOT note
  when the clip peaks over 0 dBFS.
- Plug-in: clDeclip param gone. meters.clipRuns / overs (running totals); editor sends clipNow / overNow (~1 s decay),
  clipTotal (since editor opened), hotPeak (input peak, held 10 s then falls 1 dB / s). UI: Cleanup back to 6 cells;
  hex stat "clipped in!" / "too hot in!"; inputTips() (CLIPPED RECORDING, TOO HOT) on Cleanup and Output Learn pages.
- On the user's files: master-on 1070 clipped stretches / 0 overs; master-off 0 / 58,214 overs; raw punch 277 / 0.
  71 test cases.
- CI green: Actions run 37529268173 (v0.16.0 run 37526831096 was green too, superseded).

## v0.16.2 Whole-step moves keep the voice's tone (Honey Tune + Pitch) (2026-10-07)
- User: Honey Tune note 26 (Gallas, sung G3 +46 c) moved to A3 / F3 "not in the right octave or something". Their
  vocal-only exports (Error*.wav, saved as test-audio/Gallas_2026_Note26_*): pitch and octave were RIGHT (A3 = 220 Hz
  fundamental), but the tone changed: on A3 the 3.7 kHz resonance moved to 4.2 kHz, 4-6 kHz +11..13 dB (thin); on F3
  1-1.6 kHz +7.6 dB. (The first look, at a screen recording with the beat mixed in, wrongly suggested a weak fundamental.)
- Cause: PitchCorrector's two-band mode (> 2 kHz read at the grains' sliding offset = resampled) moves the high band's
  formants by the pitch ratio. Fine for nudges, wrong for whole steps. Fix: split only when |corr| <= kSplitMaxSemis
  (1.0 st); bigger moves put the whole voice in the grains (PSOLA keeps formants). Marks already crossfade split on/off.
- Measured: synthetic voice, shifter vs ideal per band: before up to +-13 dB, after within ~2 dB (one 600 Hz band -5..-7
  both before and after). User's note: A3 4-6 kHz +13.2 -> -0.3 dB; F3 1-1.6 kHz +7.6 -> +0.2. HF pitch-pulse ("buzz")
  metric 32-34 -> 36-37 dB on the moved note (raw 32): slightly more, watch for it.
- Test: "moving a note a whole step keeps the voice's tone": error above 2 kHz vs ideal 6.6 / 7.1 dB before, 1.3 / 1.1
  after. Sent the user BEFORE / AFTER renders of note 26 on A3 and F3. 72 test cases.

## v0.17.0 Pitch audit: long notes no longer warp (Natural) (2026-10-07)
- User: "G3 sounds warped too ... Voxology made that note sound weird"; "warping long notes in other songs, supposed to
  sound natural"; "audit the pitch correction in Voxology and Honey Tune"; "getting way better results with Waves Tune
  Real-Time". Audit tools now in tools/audit/ (README there). Reference = Honey Tune's offline notes of each vocal; all
  five test vocals (Don, Gallas, Gallas note 26, Schaf, Don & Lysette), Natural 25 / 60 ms and Classic 10 ms.
- ROOT CAUSE of the warp: Natural restarted a note (centre = the instantaneous pitch, vibrato band reset, onset clamp
  re-armed) whenever the pitch was 0.8 st off the centre for 2 readings (5 ms). A wide wobble (note 26: +-0.8 st at ~6 Hz)
  hit that at its peaks; the new centre sat on a peak, so the next swing restarted it again: the target flip-flopped
  G3 <-> G#3 (18 flips in 1.5 s on a replica), correction steps up to 40 - 66 cents in one reading.
- Fix (PitchCorrector::analyse): for a note's first 0.25 s the centre is the average of everything sung since it began;
  a mid-note restart needs the pitch off the centre by 0.8 AND nearer another note AND (>= 1.5 st, or out for 45 ms);
  then 0.15 s cooldown (unless >= 2 st). Replica: biggest step 0.9 c, 0 flips.
- Also: clarity smoothing 0.5 per reading -> 40 ms one-pole (its flicker scaled the correction: a wobble) - jumps -27 %.
  Two-band hysteresis: off above 1.0 st, back on below 0.8 (splitBig).
- Tried and dropped (scored worse on the fair test): note "persistence" (a new note must win 12 - 40 ms: delayed real
  changes, and a buggy first version stuck between two notes); a vibrato-depth-raised restart threshold (notes landed
  late); a centre-only Natural (output = note + sung - slow centre: no jumps but notes 25 - 40 c off on p90, and
  overshoots after dips) - code kept in the audit history only.
- Fair score (released v0.16.2 -> v0.17.0), Natural 25 ms: centre error p90 69 -> 58 c, wrong-note time 20.6 -> 18.7 %,
  jumps -21 %; Natural 60 ms: p90 57 -> 49, 19.2 -> 16.8 %, jumps -23 %; median centre +0.8 c (noise); Classic: same.
  Shape change (movement above 1 Hz vs sung) stays ~13 - 19 c median: Natural still evens out non-vibrato movement.
- Honey Tune audit: notes land within 0.2 - 0.4 c median (p90 0.9 - 2 c); shape kept ~4 - 7 c rms; pitch "glitches" are
  mostly the measuring tracker's own noise (32 - 106 / min on untouched audio). Guide path unaffected by the Natural fix.
- Test: "Natural doesn't restart a long note with a wide vibrato (no warp)" (+-0.9 st, 40 c sharp): step < 5 c.
  Sent the user BEFORE / AFTER: note-26 clip through Auto-Edit Rap, Don's long notes (Natural 25 ms). 73 test cases.
- Open: Natural's evening-out of non-vibrato movement (shape change) is a design trade-off; compare with Waves Tune RT
  by ear once the user has v0.17.0.
- CI green: Actions run 37570962193 (v0.16.2 run 37568620976 green too).

## v0.18.0 Auto key (beat, side-chain or voice) + header + Pop / Folk / Natural Singer (2026-10-07, "key detection" thread)
User video: vocal-only session, Key Compass says D minor, Voxology fell back to A Chromatic (no beat linked) and sounded
off; D minor / D mixolydian sounded great. Asked: 1) key detection with OR without Voxology on the beat ("ideally I'm
playing with music on so it can detect key from the beat during play"); 2) header re-order + round power button;
3) styles Pop, Folk, Natural Singer. Their "Test for Claude" WAV (vocal + beat, D minor) saved as
test-audio/DMinor_Test_2026_Clip_Music_Vox.mp3: BeatKey reads it C-major notes, Bb open, home D = D minor, conf 1.
- Header (commit 2d33f86, CI green run 37629922384): UNDO, COMPARE, MATCH, REC, wordmark (margin-left auto; 0 in BEAT),
  power (flex-shrink 0: round 46 x 46). Checked in Chromium with mock.js at 1600 px.
- Styles appended (indices 5 Pop, 6 Folk, 7 Natural Singer: saved projects keep theirs): kSpecs, pitch tunes (all
  Natural: 15 / 50 / 40 ms; amount 100 / 70 / 80), breathBase 7 / 3 / 4, isSungStyle(); Folk / Natural Singer no doubler,
  no delay (delay "Off" reason, keep(Module::delay)); presence 3.5 kHz for R&B / Folk / Natural. Picker: long names 13 px.
- Key source param ptKeySrc renamed {Auto, Manual} (same index). VOCAL + Auto picks the surest of, in order:
  2 = the beat on Voxology's new SIDE-CHAIN input (bus "Beat (side-chain)", stereo, off by default; a second BeatKey,
  sideKey, read first in processBlock since its channels alias the outputs), 1 = a Voxology on the beat (link, as
  before), 3 = the voice (VoiceKey). Hysteresis per source: start 0.5, keep 0.3. Meter bkSource (0 none / 1 link /
  2 side-chain / 3 voice); bkState 1 following, 3 listening, 2 nothing heard. numIn is now getMainBusNumInputChannels().
- dsp: pickNoteSet() factored out of BeatKey::analyse (returns ties: sets within 3 %). VoiceKey: fed one Pitch reading
  per host block (voiced, sungMidi, clarity >= 0.5); counts readings within 0.4 st of a 60 ms smoothed pitch (held notes,
  vibrato ok, glides no); 10-cent histogram, the singer's own sharp / flat (circular mean) taken out before folding
  into notes; ~60 s memory (fades only while singing); ready after 6 s held; confidence share 0.68 -> 0, 0.88 -> 1,
  capped 0.25 if 2+ ties or < 5 notes at >= 3 %. tuneCents 0.
- Voice-only results (probe, block 128 / 512 / 2048 all alike): Don & Lysette A major notes (E mixolydian) sure at
  ~25 s = the beat's; Don: unsure 45 s (holds G 70 %), then G major notes, F open later (song C major per user's app:
  one note apart); Gallas, Schaf (rap): max conf 0.41, never followed -> Chromatic. First tries without the fixes were
  sure of wrong keys (D# major on Don, F# major on Schaf): the 5-note rule, offset removal and 0.68-0.88 fixed those.
- Auto-Edit: AutoEditController.liveKeySource (set by the processor from the meters) fills settings.beatKey*; new
  beatKeyFromVoice -> Key reason "From your voice: ..."; KEY UNSURE note steps point to side-chain / Auto.
- UI: Key switch AUTO | MANUAL; status "beat: Dm" / "voice: Dm" / "voice: listening..." / "sing or play"; tip NO BEAT
  HEARD (side-chain steps for Cubase) replaces NO BEAT LINKED; Learn text updated. Version 0.18.0.
- Tests: "Auto-Edit: Pop, Folk and Natural Singer styles", "Voice key: a sung D minor melody, one held note, rap
  glides". 75 cases. Plug-in compiled on Linux (apt: X11 / GTK / WebKit dev libs) before pushing.
- Open: user to try side-chain routing in Cubase (Artist 14: side-chain button in the plug-in window, then a Send from
  the beat track to "Voxology - Side-Chain").
- CI green: Actions run 37634314512 (v0.18.0, commit 8de7309: engine ASan tests, Windows build + tests, pluginval
  strictness 10 + VST3 validator, with the new side-chain bus).

## v0.18.1 Beat key home from the 808 + side-chain status + bigger Pitch titles (2026-10-07)
- User test (video, "Gal Bears" = the Gallas clip): side-chain on, but the beat track's send was off -> Voxology only
  heard the voice ("voice: A mix", flip-flopping). Send on, side-chained to the RHYTHM KEYS track only: "beat: Bm";
  Key Compass: Em. User's chord list (F#m E D C#7) does NOT match the audio (G, not G#, in the beat; numpy chroma).
- Root cause: BeatKey's home note came from the chords only (B 25 %); the 808 sits on E (E1 = 41 Hz, under the old
  50 Hz floor; its 3rd harmonic B2 fooled a first bass try). Fix: per analysis the LOWEST prominent peak 28 - 160 Hz is
  the bass note, weighted by its level vs the frame's loudest peak (an 808 counts fully, an acoustic guitar's low strings
  little), faded like the chroma; home score = chroma + 1/4 fifth + bass (pickNoteSet(..., &bass)). Also: when two sets
  tie on one barely played note, name the one where home is minor / major (E minor, not E dorian; same notes allowed).
  Real beats: Gallas E minor (was B minor), Schaf F# minor (A major notes, D# open), D-minor test D minor, Don & Lysette
  notes A major, home now B dorian (was E mixolydian; never confirmed by the user; its lowest notes are mostly B).
- Side-chain status: meter scState (0 off, 1 on but under -80 dBFS for 2 s, 2 sound); Key status "beat: no sound" and
  warn tip SIDE-CHAIN SILENT (Cubase steps) when the vocal plays but the side-chain is silent.
- VoiceKey: once sure (>= 0.5), the few-notes / ties cap no longer applies (no flip-flopping between "listening" and a key).
- UI: Key / Scale / Tune / Notes title and status on one pill line, status 12.5 px ("KEY · beat: Em"); Tune's status
  "live". Checked in Chromium (serve plugin/ui over http with JUCE's javascript/ as juce/: app.js is a module).
- Tools (local, -DVOX_BUILD_LINKCHECK=ON): vox_sidecheck (the processor with a beat on its side-chain: prints side-chain
  state / source / key); vox_vst3sidecheck (loads the real Voxology.vst3 like a host, side-chain on, F4 sine vocal:
  "moved" = the beat's key followed; MANUAL_BMINOR=1 control). Linux plug-in build needs apt X11 / GTK / WebKit dev
  libs; build with --parallel 2 - 3 (8 ran out of memory and restarted the worker).
- Advice given: side-chain the whole beat (a Group of all music tracks, or the 2-track beat), not one instrument and not
  Stereo Out (it has the vocal in it). Key changes mid-song are followed slowly (15 - 40 s). Guitar-only: notes right,
  home name less sure.
- Test "Beat key: the 808 names the home note" (Bm - G - Bm - D over an 808 on E1 -> E minor, C# open). 76 cases.
- CI green: Actions run 37671076436 (v0.18.1, commit 972bc23).

## Thread handoff (2026-10-07): "key detection" thread -> "Voxology audit" thread
- Key detection state: v0.18.1 (CI green). User's setup advice given: one Voxology in BEAT mode on a Group of all music
  tracks ("Beat"; Cubase 14: right-click > Add Track > Group Track to Selected Channels), Voxology on each vocal track
  with Key on AUTO (no side-chains needed); side-chain only for a single vocal. Never Pitch on a vocal group (monophonic).
- Open: user to confirm "beat: Em" on Gallas with the full beat; voice-only key can land one note off (Gal Bears vocal
  read A mixolydian); Don & Lysette home now B dorian (unconfirmed).

## Cleanup audit (2026-10-07, "Voxology audit" thread) - findings only, no code changed yet
Tool: tools/audit/cleanup_audit.cpp (4 acapellas, Auto-Edit settings: Gallas / Schaf Rap, Don Melodic, Don & Lysette R&B).
- Low cut: fine (0.72 x lowest notes: 90 - 135 Hz; Don's rumble handled).
- Breath control: fine. 0 ducks over loud voiced sound on all four (Don: 37 breaths, 5.6 s turned down).
- Gate: inside words fine (0.5 - 2.5 % of word frames touched, 0.00 dB lost). PROBLEM: phrase starts. It has no
  look-ahead, so soft starts are cut until they cross the threshold: Don 12 of 20 phrase starts lose > 3 dB (median
  -8.5 dB), fully open a median 40 ms after the word starts (worst 373 ms). Others mild (1 start each).
- Pops: the big cuts (15 - 19 dB) hit real thumps (under-100 Hz 10 - 28 dB over the voice). PROBLEMS: (1) the cut
  hangs on 50 - 140 ms > 6 dB (30 ms detector release + 50 ms cut release), into the vowel after the "p"; (2) ~half
  the events are light 3 - 6 dB cuts on ordinary voiced words (low band only ~10 dB over its norm): small thinning.
- Proposed plan (awaiting the user's OK): 1) gate listens to the side-chain (free look-ahead, like pops / breaths) and
  opens ~10 ms before the word; 2) pops let go within ~20 - 30 ms of the thump, and ignore the small 3 - 6 dB cases;
  re-run the audit + tests, then build.

## v0.18.2 Cleanup fixes (2026-10-07): gate look-ahead, pops let go sooner
- CORRECTION to the audit above: most of Don's "chopped phrase starts" were BREATHS before phrases (unvoiced,
  ~-35 dB, 200 - 370 ms), which the gate is meant to turn down. Real voiced starts lost 0 - 1 dB on Don. The real
  chopped starts were soft sung ones: Don & Lysette 16.04 s (-6.6 dB) and 24.17 s (-2.5), Gallas 30.75 s (-4.2).
  Pop tail also smaller than first said: cut > 6 dB on sound with no thump was 0.1 - 0.64 s per clip (~15 - 20 ms
  per pop), not 50 - 140 ms (most of that time the thump is still there).
- Gate: Cleanup::listen() hears the chain's input (before Pitch, its own copy of the low cut) and the gate's peak
  detector reads it through a delay line so it leads the audio by 10 ms (kLookAheadSeconds); hold + 10 ms so tails
  aren't cut earlier. Record mode: ~5 ms lead (all there is). Standalone (no listen) unchanged. Results: soft sung
  starts -6.6 -> -2.1, -2.5 -> -0.3, Gallas -4.2 -> -1.4 dB; voiced frames touched roughly halved (Don 17 -> 8).
- Pops: cut release 50 -> 20 ms; threshold 9 -> 10 dB (11 failed the synthetic 6 dB pop test by 0.01 dB; 12 missed
  real thumps). Cut on no-thump sound: Gallas 0.46 -> 0.16 s, Schaf 0.64 -> 0.10, Don 0.10 -> 0.01; small (< 8 dB)
  catches 12 -> 10, 11 -> 8, 12 -> 7; deep cuts on real thumps kept (13 / 20 / 16).
- Tests: "In the chain the gate opens before a soft word start", plus the vowel after each pop gets its low end back
  (within 1 dB, 100 - 200 ms after the pop starts). Both fail on v0.18.1, pass now. 77 cases.
- Low cut, breath control: no change (fine).
- CI green: Actions run 37702101577 (v0.18.2, commit 0555a36).

## Tone EQ audit (2026-10-07) - findings only, no code changed yet
Tool: tools/audit/eq_audit.cpp. Same 4 vocals / styles as the Cleanup audit.
- Filters: fine. Measured response = what the UI / Auto-Edit predict (within ~0.1 dB; glides, exact bypass at 0 dB).
- Auto-Edit gets only part of the way: mean distance from the style target 3.4 -> 2.5 (Gallas), 3.5 -> 3.0 (Schaf),
  2.3 -> 1.8 (Don), 4.1 -> 2.9 dB (Don & Lysette). Three causes:
  1) Mud aims at the wrong spot: all four vocals are 4 - 7 dB hot at 315 - 630 Hz (boxy), but Mud lands at 200 Hz on
     Gallas / Schaf (already Body's job) and cuts only ~2 dB; 315 - 400 Hz stays +4.5 to +6 dB after.
  2) Presence boosts at a fixed 4 kHz; the real dip is 2.5 - 3.15 kHz (-4 to -7.6 dB) and stays -3.5 to -4.7 after.
  3) Body judges bands under the singer's lowest note (Don & Lysette: 160 Hz, which the low cut is removing anyway)
     and boosts +1.9 dB there.
- Caveat: the target curve is built in, not measured from real finished vocals; 4 different singers all reading
  "boxy" could partly be the target. Any fix should be A/B'd by ear.
- Proposed plan: Mud searches 250 - 630 Hz and cuts a bit more of the excess; Presence boosts where the dip actually
  is; Body only judges bands at / above the lowest notes. Re-run the audit + tests, send before / after clips.

## v0.19.0 Tone EQ from pro vocals (2026-10-08)
- Pro data: MUSDB18 7-second preview set (github.com/sigsep/sigsep-mus-db releases v0.4.0, MUSDB18-7-STEMS.zip, 144
  released songs, vocals = stream 4 of each .stem.mp4; research / non-commercial: measurements only in the code, audio
  NOT committed). 143 usable. Mostly rock / indie (few rap): their top end is darker than modern rap / trap.
- Finding: above 630 Hz pro vocals agree (spread +-1 dB at 500 Hz - 1.6 kHz); below it the tone follows the voice's
  pitch. So styleTarget (style, f0) = pro median above 630 Hz + pitch-matched medians below (voices at 148 / 193 /
  255 / 335 Hz, blended by the singer's f0Median) + the style's body / presence / air offsets.
- Auto-Edit Tone EQ (no reference) now uses fitTone (Reference Match's fitter) for all 5 bands, toward a partial
  target: only the part of the gap beyond the normal pro spread (half the IQR per band, after pitch matching:
  5.9 dB at 100 Hz .. 0.8 at 800 Hz .. 4.5 at 16 kHz) is corrected, 75 % of the way at medium Intensity. Limits:
  Body -4..+3 and only from the voice's lowest note up; Mud (>= 200 Hz) / Nasal cut only; Presence 2 - 5 kHz, -2..+5;
  Air >= 8 kHz, -1.5..+6 (+2 on a hissy take); 5.5 - 7.5 kHz not judged (the De-Esser's "s" zone); each dB^2 of gain
  costs 0.02 in the fit (stops bands cancelling each other to chase tiny errors). Reference Match path unchanged.
- "Do no harm" on the 143 finished pro vocals (style Rap if mostly rapped, else Pop): total EQ move median 7.5 dB
  (old rules 8.1); first tries without the tolerance / cost moved them MORE (13 dB) - kept as the reason for both.
- The user's vocals mostly sit inside the pro range: the moves are now gentler and better aimed (Gallas Body -1.5 @
  325, Schaf Body -1.5 @ 400, Don Mud -1.5 @ 548, Don & Lysette Mud -2 @ 483). Before / after clips (Auto-Edit whole
  chain, 20 s, loudness within 0.1 LU) sent to the user.
- Cambridge-MT (user's link) is behind a Cloudflare check (no automated download) and is RAW multitracks: good for
  raw-vocal robustness tests if the user downloads some; not finished vocals. Asked the user for their own finished
  vocal stems (best genre-matched target data).
- Test "Auto-Edit Tone EQ: target from pro vocals follows the voice's pitch; moves stay in their jobs". 78 cases.
- CI green: Actions run 37711674326 (v0.19.0, commit c199333).

## Dynamic EQ audit (2026-10-08) - findings only, no code changed yet
Tool: tools/audit/dyneq_audit.cpp (+ a scratch batch over the 143 MUSDB18 pro vocals).
- DSP: fine. Detector = the bell's own slice vs the rest of the voice, learned 60th-percentile normal, "s" hold for
  Harsh; envelopes smooth enough down to 80 Hz; exact pass-through. Cuts do NOT follow the melody (a low harmonic in
  the bell: 70 - 85 % of singing vs 78 - 87 % of cut moments: barely above chance).
- PROBLEM 1 (Auto-Edit): it switches bands on for normal vowel-to-vowel variation. On the 143 finished pro vocals it
  turns on ~2 bands each (Boom 22 %, Mud 64 %, Nasal 66 %, Harsh 46 %; only 19 get none). The user's jumps (Auto-Edit's
  p95 cut at 50 %: Mud 4.4 - 7.8, Nasal 4.7, Harsh 4.0 - 5.6) are about the pros' (median 4.2 - 4.5, p75 4.8 - 5.8);
  only Schaf's Mud (7.8, about the pros' p90) stands out. (Pros are 7 s clips, the user's 35 - 105 s: longer audio
  reads a little higher, so the user's are even less unusual.)
- PROBLEM 2 (behaviour once on): each band cuts 13 - 19 % of the singing, usually all the way to its max (p90 = max).
- Text bug: the reason says "rise about X dB past your normal" but X is the p95 CUT at 50 % sensitivity (the rise is
  ~4 dB + X / 1.5).
- Proposed plan: switch a band on only when its jumps are beyond the pros' upper quarter (measured per 7 s so long
  takes compare fairly); Max Cut = the excess over a typical pro; fix the text; re-run on pros ("do no harm") + the
  user's songs; clips.

## v0.19.1 Dynamic EQ: only jumps beyond finished pro vocals (2026-10-08)
- Auto-Edit's measure (p95 of the band's cut at 50 % Sensitivity, best third-octave in the zone, share <= 20 %) is now
  taken per 7 s piece and the median used (fair vs the 7 s pro clips; a long take otherwise reads higher). A band is
  switched on only above the pros' top quarter (Boom 4.8, Mud 5.8, Nasal 5.2, Harsh 4.9; pros' typical 3.8 / 4.2 /
  4.5 / 4.3). Max Cut = 1.5 x (jump - pro typical), 2 - 6 dB. Reason text now gives the real rise (thr + cut / 1.5).
- Do no harm on 143 pros: bands on per vocal 1.99 -> 0.49; none on 19 -> 92 of 143.
- User's songs: Gallas Mud 4.5 -> off; Schaf Mud 6 -> off (per 7 s its jumps are normal; the whole-clip 7.8 was the
  long-take effect); Don Mud / Nasal off, Harsh 5.5 -> 2 dB @ 2.5 kHz; Don & Lysette all off. Before / after clips sent.
- Test "Auto-Edit leaves the Dynamic EQ off for word-to-word changes a finished vocal also has" (12 dB bloom: off;
  v0.19.0 cut it 3 dB; 18 dB still caught). 79 cases.
- CI green: Actions run 37715221627 (v0.19.1, commit de9409a).

## v0.19.2 De-Esser: Auto-Edit checks the "s" again after the compressor (2026-10-08)
- Audit (tools/audit/deess_audit.cpp): the module itself is fine. On Don & Lysette (18 % at 6.8 kHz) it cut 97 % of
  "s" frames (avg 2.1 dB), touched only 5 % of vowel frames (avg 0.13 dB), and caught "s" onsets (first 5 ms -1.1 dB
  vs -1.2 later: no leak). Targets vs pros: pro "s" median -5.1 dB vs voice (rap-like -4.4); targets Rap / Trap -4,
  Melodic / Pop -5, R&B / Folk / Natural -6: sensible.
- PROBLEM: Auto-Edit judged the "s" before the rider and compressor, which bring the quieter "s" up 0.6 - 1.4 dB
  (saturation: 0). So it left the De-Esser off on Gallas, Schaf and Don, and the chain's output "s" ended 1 - 2 dB over
  target.
- Fix: "De-Esser, second look" after Saturation is decided: render the chain up to the De-Esser once, then run De-Esser
  -> Rider -> Compressor on it (modules directly, Saturation skipped: it doesn't move the "s"), and binary-search the
  amount until the "s" is on target. Auto-Edit time +27 % (Don 105 s: 46 -> 59 s; a full-chain version was +130 %).
- User's songs (Auto-Edit): Gallas 0 -> 10 %, Schaf 0 -> 22 %, Don 0 -> 28 %, Don & Lysette 18 -> 54 %. Pros: on for
  78 / 143 (was 53), median 55 % (Voxology's own compression lifts their "s" too).
- Test "Auto-Edit's De-Esser keeps the s on target at the end of the inserts (after the compressor)" (fails on
  v0.19.1: s ended at -0.2 / +0.5 dB vs the -4 target). 80 cases. Before / after clips sent.
- CI green: Actions run 37720067094 (v0.19.2, commit fbebd37).

## Rider audit (2026-10-08) - findings only, no code changed yet
Tool: tools/audit/rider_audit.cpp (optional range override to test the module itself).
- As Auto-Edit sets it: Off on Gallas / Schaf (lines only ~4 - 5 dB apart), +-2 dB slow on Don, +-1 dB on Don & Lysette:
  no measurable effect (line spread 8.0 -> 8.0, 7.7 -> 7.9). The compressor does all the evening.
- The module with real room (+-6 dB, Auto-Edit's target / speed): it makes lines LESS even (Don 8.0 -> 9.1 dB, Don &
  Lysette 7.7 -> 8.7) and lifts breaths / airy bits (p90 +1.9 .. +3.1 dB) and quiet voiced bits (p90 +3.1 .. +4.3).
  Causes: (1) it holds its gain through gaps, then glides at 0.4 - 0.8 s, so each new line starts with the LAST line's
  gain (lines last 1 - 3 s: the lag dominates); (2) anything within 24 dB of the target counts as voice, so breaths,
  word tails and quiet consonants are turned up toward the target.
- Proposed plan: (1) ride on voiced sound only (body vs air like Breath Control: breaths / "s" / tails hold the gain);
  (2) phrase-start catch-up: after a gap, set the gain from the new line's first ~150 ms quickly instead of carrying
  the last line's (use the 32 ms free look-ahead from Pitch's latency too); then re-run (+-6 dB must make lines more
  even, not less) and only then let Auto-Edit use bigger ranges where lines really are uneven.

## Overnight run plan (2026-10-08, user asleep: "continue with audits and edits until all are complete")
Order: Rider fix -> Compressor -> Saturation -> Voices (doubler / harmonies) -> Delay -> Reverb -> Output / loudness ->
Auto-Edit whole-chain check on the pros + user's songs. Each module: audit tool in tools/audit/, fix, tests, version
bump, commit + push, notes here. If usage runs low: commit what's done, note where to resume here.

## v0.19.3 Rider follows the line on voiced sound only + "Ad-libs" style renamed "Robot" (2026-10-08)
- Rider rebuilt: the gain follows the LINE's level (voiced sound only, averaged 0.8 / 0.4 / 0.25 s for Slow / Medium /
  Fast, fader glide 0.25 / 0.12 / 0.08 s) instead of a 150 ms RMS chased with a 0.8 - 0.2 s lag. Only sung / spoken
  sound teaches it: more energy under 800 Hz than over 1.5 kHz (breaths, "s" hold it) and within 15 dB of the recent
  loud words (fading tails hold it); first word primes the level. Tried: very fast (0.3 / 0.15 / 0.08 + 0.1 - 0.03
  glide) evened most but pumped (3 dB per 50 ms) and lifted breaths again; slow (1.6 s) kept the old lag problem.
- Result with +-6 dB (rider_audit, override): Don 400 ms spread 8.0 -> 7.4 (medium) / 6.9 (fast), phrase to phrase
  3.6 -> 1.7 / 1.4 dB (old module: 8.0 -> 9.1, i.e. worse). Don & Lysette (already very even, 6 phrases): 0.7 ->
  1.2 - 1.6 phrase (small). With Auto-Edit's own settings: Don phrases 3.6 -> 2.6, Don & Lysette 0.7 -> 0.4.
- Auto-Edit range: (spread - 6) x 0.75 (was x 0.5) x style scale; still off on Gallas / Schaf (lines 4 - 5 dB apart).
- Test "Rider evens loud and quiet lines and doesn't lift the breaths between them" (a behaviour lock: the old rider
  also passes it on long steady lines; the real-song numbers above are the proof). 81 cases.
- User request: style "Ad-libs" is now "Robot" (index 3 unchanged, so saved projects keep it): kStyleNames, app.js,
  mock.js, Learn text, Auto-Edit reasons / suggestion ("Try Robot style on your ad-lib track").
- CI green: Actions run 37724525642 (v0.19.3, commit 942c3d4).

## Compressor audit (2026-10-08): no change
- tools/audit/comp_audit.cpp. Distortion on a loud 110 Hz note: THD+N -66 .. -79 dB (inaudible). Auto-Edit's fixed
  squeeze per style leaves punch (microDyn) at 2.7 - 3.4 dB vs pros 3.5 typical (middle half 2.7 - 5.0): inside the pro
  range, slightly on the tight side, and evens lines well (Don 10.5 -> 5.6, Don & Lysette 8.9 -> 5.5 dB).
- Tried and reverted: aiming the leveler at the pros' punch (3.5 dB) like Reference Match does: the leveler then
  barely works (thresholds -0 .. -5.5 dB) because the peak stage alone brings the punch down, and lines got less even
  (Don 5.6 -> 8.1 dB). Pros' line-to-line range can't be measured on 7 s clips, so the evidence doesn't support it.

## Saturation audit (2026-10-08): no change
- tools/audit/sat_audit.cpp. Auto-Edit's estimate = the real oversampled module within 0.4 dB (-34.2 .. -42.4 dB of
  harmonics at Mix 50 %). Aliasing with a loud 9 kHz tone: -127 dB (Tape), -71 dB (Tube, its 2nd harmonic at 18 kHz is
  -39 dB). Note: the curve is level-dependent (bends relative to full scale, Polisher's design); the user's float
  acapellas reach it peaking +5 .. +9 dBFS, so Auto-Edit picks low Drive (1 - 3 dB). Re-run Auto-Edit after changing
  the vocal's level before Voxology.

## Doubler / Delay / Reverb / Output audits (2026-10-08): no change
- Doubler (12 / 17.5 ms copies, slow drift): comb ripple vs the lead at Auto-Edit's amounts 20 - 50 %: std dev 0.5 -
  1.2 dB in one ear, 0.4 - 1.0 dB in mono (100 %: 2.2 / 1.8): normal double-track character. Delay / Reverb: tests
  cover beat grid, ducking, decay; space after phrases on the user's Auto-Edit outputs -22.4 .. -29.7 dB vs pros -25.6
  median (only 10 of 143 7 s clips measurable). Output: loudness-matched to the input (no limiter: a channel plug-in).

## v0.19.4 Whole-chain "do no harm": Compressor punch floor (2026-10-08)
- tools/audit/whole_chain.cpp: Auto-Edit's whole insert chain (space off) on the 143 pro vocals: tone change median
  1.9 dB, "s" kept, loudness matched, but punch 3.5 -> 2.2 dB (below the pros' bottom quarter 2.7): the style's fixed
  squeeze flattened already-compressed vocals.
- Fix (Auto-Edit compressor, no reference): after the style's squeeze, if the punch (Auto-Edit's punchDb) falls below
  min (2.7 +-0.4 by Intensity, the take's own punch), relax: raise the leveler threshold until it's back, or if the
  leveler alone can't, turn it off and ease the peak stage. Reason text says so ("Off: already as controlled as a
  finished vocal" / "Less than usual ...").
- Pros now: punch 3.5 -> 2.7 (p10 2.1), tone change 1.7 dB. User's songs unchanged (their squeeze stays above the
  floor: Gallas 2.7, Schaf 3.4, Don 2.7, Don & Lysette 2.9).
- Test "Auto-Edit doesn't flatten a vocal that's already compressed (a second pass keeps the punch)" (v0.19.3 took the
  test take to 1.7 dB on the first pass; now 2.65, second pass 2.65). 82 cases.
- CI green: Actions run 37727725597 (v0.19.4, commit ece62d5).

## v0.19.5 Reference Match: disciplined fit + reference low end moved to your pitch (2026-10-08)
- Check (scratch refcheck: MUSDB rap stems "Little Chicago's Finest - My Own", "PR - Oh No" as references on Gallas /
  Don): the reference fit slammed bands to +-8 dB (total 25 - 37 dB), stacked Presence +3 and Air +8 at 8 kHz, boosted
  Body +8 at 80 Hz under a 120 Hz low cut, and copied the reference SINGER's low end (pitch-dependent).
- Fix: ReferenceProfile.f0Median (saved in the plug-in state as "f0"; older saves = 0 = no pitch move). Under 630 Hz the
  wanted tone = reference + (pro target at your pitch - pro target at theirs). Fit limits like the style fit with a bit
  more room: Body -6..+4 from your lowest note up, Mud (>= 200 Hz) / Nasal -8..+1, Presence 2 - 5 kHz -4..+6, Air >= 8 kHz
  -3..+6 (+2 if hissy), 5.5 - 7.5 kHz not judged, cost 0.02 / dB^2. Low cut may rise only to 0.85 x your lowest notes
  (was 0.95: the fit leaned on it once EQ moves cost something).
- Result: totals 17 - 23 dB, no stacking, nothing under the low cut; tone match about as close (2.5 - 3.1 dB left vs
  2.0 - 3.4 before).
- Test "Reference Match keeps each band on its job (no stacking, nothing under the voice or in the s zone)". 83 cases.
- CI green: Actions run 37729920905 (v0.19.5, commit 3674eaf).

## Unmask quick check (2026-10-08): no change
- Gallas beat (stereo) + Gallas acapella, Amount 100 %, centre only (scratch unmask_check): average dip while singing
  200 Hz -2.0, 400 -3.4, 800 -4.6, 1.6k -5.5, 3.2k -5.6, 6.3k -3.3 dB (follows kUnmaskWeight); while silent -0.2 ..
  -0.5 dB (lets go); side (L - R) untouched (-300 dB). Works as designed; 100 % is deep, 30 - 60 % is the usual range.

## Thread handoff (2026-10-08): overnight audit COMPLETE (v0.19.5, CI green)
- Every module audited this thread: Cleanup (v0.18.2), Tone EQ (v0.19.0), Dynamic EQ (v0.19.1), De-Esser (v0.19.2),
  Rider + "Robot" rename (v0.19.3), Compressor (no change, then punch floor v0.19.4), Saturation / Doubler / Delay /
  Reverb / Output / Unmask (no change), Reference Match (v0.19.5). Pitch / Honey Tune / key: earlier threads.
- Clips for the user: tonight's START (v0.18.2) vs NOW (v0.19.4 = v0.19.5 without a reference), Auto-Edit whole chain.
- Open: user to listen and report; user's own finished vocal stems would sharpen the pro targets for trap / rap
  (MUSDB18 is mostly rock / indie). Cambridge-MT needs the user to download (Cloudflare blocks automation).

## v0.20.0 Reference library: built-in pro references + "Yours" (2026-10-08)
- User asked for a ready-made reference database (male / female, several genres) they can add to.
- Built-in (dsp/src/ReferenceLibrary.cpp, builtinReferences()): 6 profiles, medians of MUSDB18 groups (measurements
  only, no audio): Pro male singer (18 clips), Pro male rap / rhythmic (12), Pro female singer bright (26) / warm (25:
  split at the median 8 - 12.5 kHz), Pro female rap / rhythmic (35), Pro average (143). Male = f0 < 190 Hz, female
  > 230; singer = held >= 30 %. tailDb -120 (space can't be measured on 7 s clips: follows the style). MUSDB has few
  real rap tracks, so "rap / rhythmic" means rhythmic delivery; the user's own picks fill the trap gap.
- ReferenceProfile gained about / builtin. Plug-in: every vocal file loaded with REF is measured once and saved as
  JSON in Documents/Voxology/References (userReferenceFolder()); listReferences / selectReference / deleteReference
  native functions; the file picker starts in Downloads and remembers the last folder.
- UI: REF opens a menu: BUILT-IN (finished pro vocals), YOURS (with ✕ to remove), + Add a vocal file…, No reference.
  Checked in Chromium with mock.js (no errors); solid background. Plug-in compiled on Linux (VST3) before pushing.
- Test "Built-in references: six pro groups, usable by Auto-Edit". 84 cases.
- CI green: Actions run 37768426720 (v0.20.0, commit 05d5317).

## v0.20.1 Wet references kept sane + built-in "Trap rap, finished (male)" (2026-10-08)
- User link: slooply.com sample packs (royalty-free). Only page 1 of each pack's sample list is public (page 2+ = 403
  without login: respected). Public preview MP3s (cdn.slooply.com demo files). Rapper Vocals Vol. 1 (Trap Music, The
  Drum Bank) has the same 144 s song as Dry and Wet; Top Chart Vocals = dry male melodic only (raw: not a target).
  Audio kept in the scratchpad only, never committed.
- Wet trap stem vs pros: low end cut hard (-41 dB at 100 Hz), brighter (8 kHz -11.7 vs -13.5), s +1.7 dB (pros -5),
  much louder / compressed than its dry; its echoes made punch read 7.9 and tail -11 dB.
- Found: a wet reference (most online acapellas) made Auto-Edit set 60 % reverb, switch the compressor off and skip
  de-essing. Fix: refWet = tail > -18 dB or punch > 5.5 or s > -2 dB; then only tone + s (s target clamped -10 .. -2)
  are taken, space and compression follow the style (punch floor applies); reverb match capped at 40 %; a WET
  REFERENCE note explains it. Gallas / Schaf with the wet trap stem: EQ toward it, comp as the style, reverb 7 %.
- Built-in #7 "Trap rap, finished (male)": that stem's tone (f0 146), s stored -2, punch 0 (= style), no tail.
- Test "A wet reference (echoes baked in) gives its tone, not 60 % reverb and no compression". 85 cases.
- CI green: Actions run 37777844119 (v0.20.1, commit 28fb33f).

## Thread handoff (2026-10-08): "Voxology audit" thread -> "Honey Tune audit" thread
- State: v0.20.1 (CI green, run 37777844119). Voxology insert chain audited end to end this thread (see the sections
  above); reference library (7 built-ins + YOURS) shipped.
- Next: Honey Tune audit (the standalone note editor / ARA-style tuner in honeytune/). Earlier Honey Tune checks:
  v0.12.1 undo/redo, v0.13.0 move / stretch / per-note formant, v0.15.0 CREPE check, v0.16.2 whole-step tone fix,
  v0.17.0 audit (notes land within 0.2 - 0.4 c median, shape kept 4 - 7 c rms). tools/audit/honey_tune_audit.cpp exists.
- Method that worked here: an audit tool in tools/audit/ per area, real songs (test-audio/) + MUSDB18 pro stems
  (scratch only: github.com/sigsep/sigsep-mus-db releases v0.4.0 MUSDB18-7-STEMS.zip, vocals = stream 4), "do no
  harm" checks, a test that fails on the old code, before / after clips, version bump, commit + push, CI check.
- User prefs (unchanged): short replies, plain language, honest assessments, a plan with every warning; Actions link
  when green + Chrome Ctrl+J -> Keep; keep this file updated; push to claude/voxology; no PRs. Linux builds:
  --parallel 2 - 3. Repo is PUBLIC until the user makes it private (Nov 1).

## Honey Tune audit (2026-10-08, "Honey Tune audit" thread) - findings only, no code changed yet
User report: "off-key notes no longer highlight red". Tools: HoneyPreview (cmake -DVOX_HONEY_PREVIEW=ON; Linux needs
libx11 / xrandr / xinerama / xcursor / freetype / fontconfig / asound dev packages), tools/audit/honey_tune_audit.cpp,
scratch keyck.cpp (Auto key per vocal). 85 tests pass.
- RED GLOW: not a regression (logic unchanged since v0.11 Round 7): red = will SOUND off-key (NoteView.off from the target).
  Snap defaults to 100 %, so in the Tuned view every note lands on a note -> nothing is ever red (sung-off notes turn
  gold). Red only shows in Original or with Snap < ~75 %. Confirmed on Gallas: Snap 100 % = 0 red, Snap 0 % = 80 red.
- AUTO KEY falls back to Chromatic when < 45 % sure: Don (C major, 40 %, "or G") and Gallas (said D major or G
  major 40 %; real E minor = G major notes) both -> Chromatic. Then "off-key" only means "between two semitones" and
  wrong notes vs the song's key are never flagged or fixed. Schaf F# minor 87 %, Don & Lysette A major 100 % (Voxology's
  beat key said E mixolydian = same notes) are fine. Honey Tune doesn't use the host's key or Voxology's beat key.
- SOUND (snap every note, keep drift + vibrato): unchanged from v0.17 - lands within 0.2 - 0.4 c median (p90 0.9 - 2 c),
  shape kept 4 - 7 c rms median; glitch counts = the measuring tracker's own noise.
- Code read: the playback renderer outputs SILENCE if the clip's sample rate differs from the project's (comment says
  the host plays it untouched - JUCE ignores the false return; buffer is cleared). Cubase usually converts on import, so
  rare; unverified. Minor: Ctrl+wheel zoom max 1500 px/s vs + / - keys 2000.
- Proposed plan (awaiting the user's OK): 1) red glow = SUNG off-key in both views (gold body = now tuned onto the key,
  blue = plays as sung), legend "sung off-key" / "tuned to key"; 2) key: read the host's key signature (ARA musical
  context; Cubase sends it when the project has one) for Auto; when unsure, keep Chromatic snapping but say so plainly
  in red ("Key unsure: pick your song's key") with the two candidates; 3) sample-rate mismatch: play the recording
  untouched (or resample) instead of silence; 4) test for the red rule.

## v0.21.0 Honey Tune: red = sung off-key, project key for Auto, "key unsure" warning, sample-rate fix (2026-10-08)
User OK'd all four audit items.
- Red glow: honeyui::glowsRed (wasOff, offWhereItLands, original) = wasOff || (Tuned && off). Gold body = fixed (unchanged).
  Legend: in key / sung off-key (red ring) / tuned into key (gold + red ring); legend card 122 px.
- Auto key: HostKey from ARA kARAContentTypeKeySignatures (first key signature of the first musical context;
  root on the circle of fifths -> pitch class (root x 7) mod 12; intervals -> closest of our scales, never Chromatic).
  Controller refreshHostKey() on listen(), didEndEditing, doUpdateMusicalContextContent (affectHarmonies; we create
  the musical contexts and listen to them); change -> re-render all + editor refresh. resolveKey(s, guess, key, scale,
  host): Auto + host key wins (a picked Key wins over it). Status says "(from the project)". NOT verified in Cubase:
  unknown whether Cubase sends a key signature (Melodyne docs say Cubase / Studio One share chord / key info).
- keyUnsure (Auto, no host key, voice < 45 %): status line turns red: "KEY UNSURE: pick your song's key in KEY (heard
  X or Y); until then notes snap to the nearest note, any note".
- Playback renderer: reads the clip at its own sample rate (cubic) when it differs from the song's instead of silence;
  same rate = identical to before (srcStart = mod start + offset).
- Test file tests/test_honey_view.cpp (2 cases; vox_tests now includes honeytune/ for HoneyView.h). 87 cases pass.
  HoneyTune_VST3 + HoneyPreview built on Linux. Preview: Gallas Auto = red warning + red glows; E minor = 125 red-glow gold.
- User question: does Voxology re-tune after Honey Tune? Yes - no link between them; Voxology (insert) processes Honey
  Tune's output. Advice: Pitch off / Amount 0 in Voxology on a track tuned with Honey Tune.
- CI green: Actions run 37790294525 (v0.21.0, commit 5f94307).

## v0.22.0 Honey Tune takes Voxology's beat key (2026-10-08)
- User: "Voxology can determine key by beat, isn't it more accurate?" Yes (Gallas: beat E minor = right; voice D major
  40 % = wrong). Honey Tune only gets its clip, and the two plug-in files share no memory (UnmaskLink is a static inside
  each binary), so: vox::keyshare (dsp KeyShare.h / .cpp) puts "VOXOLOGY_BEAT_KEY" = "v1 key scale conf steadyMs" in the
  HOST PROCESS's environment (Windows: Set/GetEnvironmentVariableA - the static CRT gives each DLL its own getenv
  table; POSIX setenv / getenv). Voxology's 1 Hz processor timer publishes the surest ready BEAT-mode key (conf >= 0.5,
  followBeatKey(..., 0) = the beat's own mode). Honey Tune polls once a second (TimedCallback started in listen()),
  ignores it when > 5 s old. Same process only: another program never sees it.
- Order for Auto: Key you pick > project key signature (ARA) > Voxology's beat key > voice (red KEY UNSURE when < 45 %).
  honeyui::outsideKey(project, beat); HostKey.fromBeat; status "(from Voxology's beat)". A change re-tunes every clip.
- Limits: the beat key appears once Voxology (BEAT) has heard ~6 s of the song playing (after a project reload too);
  until then Honey Tune uses the voice, then re-tunes. The beat's open note (extraNotes) isn't used by Honey Tune.
  Two projects open in one Cubase could share a beat key (status line shows where it came from).
- Test "Voxology's beat key reaches Honey Tune (fresh only); the project's key comes first". 88 cases.
  Voxology_VST3 + HoneyTune_VST3 compiled on Linux (needed libgtk-3-dev / libwebkit2gtk-4.1-dev here).
- CI green: Actions run 37794074158 (v0.22.0, commit afd843d).

## v0.22.1 Red = will PLAY off-key only (2026-10-08)
- User (Cubase screenshot, v0.22.0: "key D Major (from Voxology's beat)" works): "Notes should only glow red if they are
  off key. If I move a note to an off-key note it should turn red, but no red glow when in key." So the red rule goes
  back to v0.11's meaning: glowsRed = Original ? wasOff : off (where it lands). Snap's fixes = gold, no glow. Legend
  "in key / off-key / tuned into key" (red ring only on off-key). The original "no red" report was this working as
  designed with Snap 100 %. Test updated (Snap 100 % = no red; Snap 0 % = sung-off red; dragged off-key = red). 88 cases.

## Thread handoff (2026-10-08): "Honey Tune audit" thread -> "Voxology UI easter egg" thread
- State: v0.22.1 pushed (commit 243a1b3; CI check pending when this was written - the old thread has a reminder
  for it). Honey Tune audit done this thread: v0.21.0 (project key via ARA, KEY UNSURE warning, sample-rate fix),
  v0.22.0 (Voxology's beat key shared to Honey Tune via the host process environment, vox::keyshare), v0.22.1 (red =
  will play off-key only). Not verified in Cubase yet: project key signature from Cubase; user confirmed the beat key works.
- Advice given: on a vocal tuned in Honey Tune, switch Voxology's Pitch off (Amount 0) - Voxology re-tunes its input.
  Offered later: Voxology could notice an already-tuned vocal and leave pitch alone.
- Next thread: "Voxology UI easter egg" - the user hasn't described it yet: ask what they want before changing code.
  UI lives in plugin/ui (index.html, app.js; WebView editor), mock.js for checking in Chromium.
- Linux build here needed: libx11 / xrandr / xinerama / xcursor / freetype / fontconfig / asound / gtk-3 /
  webkit2gtk-4.1 dev packages; build with --parallel 3.

## v0.23.0 Easter egg: click the logo, blue turns red (2026-10-08, "Voxology UI easter egg" thread)
- User: "click the logo: all the blue parts turn red (background, buttons, glows...), other colours stay; click again =
  blue." Saved with the project (v0.23.1, below).
- CSS: every blue now lives in :root vars (--blue*, --glow*, --midi-rgb, --knob-arc / --knob-track, --art-* image urls);
  :root.red overrides them (same lightness, hue -> red; --blue-deep red is darker, #7d1520, so button text reads).
- Art: tools/ui/make_red_assets.py makes *_red.webp twins (honeycomb, logo, title, marble_blue / blue2 / cream, 5 knobs):
  only blue-ish pixels change (hue 75 - 280, any colour at all), gold / ivory / white untouched. Re-run it if the art changes.
- app.js: logo click toggles html.red, swaps <img> art (logo, title, knobs) via art(), re-reads PAL (spectrum canvas
  colours) and redraws. Hive tiles use var(--art-marble-*).
- Honest limits: in red mode the calm (blue) Learn tips turn red too, so they look closer to the warnings; the red
  "REC" text sits on a red button. Checked in Chromium (mock.js + JUCE's index.js served over http): no errors,
  blue -> red -> blue. Plug-in not compiled locally (UI-only; assets come in through the existing glob): CI builds it.

## v0.23.1 Red mode: dark red streaks in the background + saved with the project (2026-10-08)
- User (screenshot of the red knobs): "Background red is mostly pink. Add dark red streaks like the knobs throughout the
  background; it should save the colour choice with the project."
- make_red_assets.py: per-file (boost, deep). honeycomb deep = 1: the stronger the blue streak (sat 0.07 - 0.24), the
  closer it goes to the knobs' red (sat 0.88, hue 359, 28 % darker); pale areas stay light. Button marble unchanged.
- Saved: processor uiRed (atomic bool), state attribute "uiRed"; native functions getUiRed / setUiRed (mock.js too).
  The UI asks on open and turns red if saved red. Checked in Chromium: click -> saved, click again -> cleared, opening
  with red saved starts red; no errors. Voxology_VST3 compiled on Linux.
- CI green: Actions run 37840666127 (v0.23.1, commit 49976ed).

## v0.24.0 Four more built-in references from MoisesDB (2026-10-09)
- User wanted free pro male / female singing, rap and trap references. Selekt Audio (Vercel bot check) and Slooply (sample
  API now needs login, 401) were blocked: respected, not worked around. Paid packs found (Function Loops Male Pop Vocals,
  Loopmasters Aylene New Wave Trap Vocals, Function Loops Female Trap...) if the user ever buys some.
- MoisesDB (music.ai/research, form -> signed R2 link valid 7 days, 88 GB zip, CC BY-NC-SA 4.0): read over HTTP ranges
  (zip directory + 240 metadata JSONs + only the chosen lead vocal WAVs, 3.6 GB; scratch only, deleted after). Genres:
  rock 105, singer_songwriter 45, pop 39, rap 17, electronic 14 ... No female rap, no trap label.
- Measured whole songs with tools/audit/tone_profile.cpp (mono, 44.1 -> 48 kHz). Medians per group -> 4 built-ins:
  Pro rap, full songs (male) 17 (f0 238: energetic delivery, higher than MUSDB's 158), Pro pop singer (male) 15,
  Pro pop singer (female) 26, Pro electronic singer (female) 13. Stems look processed (low end cut, rms ~-30 dBFS).
  Stored s capped at -2 (male pop measured -0.5) and electronic punch 5.7 stored as 0 (= style), so they aren't
  treated as wet references. Test: 11 built-ins, all usable (EQ within 8 dB). 88 cases pass. Voxology_VST3 compiled.
- CI green: Actions run 37883627931 (v0.24.0, commit 6ee36e8).
- Licence note told to the user: MUSDB18 and MoisesDB are research / non-commercial; only measurements are stored. Get a
  quick legal check before selling Voxology.

## v0.25.0 Manual built into both plug-ins (2026-10-09)
- User asked for a manual (made as a Claude Doc first), then: "add the manual to the plug-in and update when changes are
  made". docs/MANUAL.md = master. Voxology: VoxologyUIData embeds it (served as MANUAL.md, text/markdown), round ? next
  to LEARN opens an overlay (contents list left, markdownToHtml in app.js: headings, lists, pipe tables, **bold**,
  `code`; Esc / CLOSE). Honey Tune: HoneyAssets embeds it (MANUAL_md), ? button left of Fit opens HoneyManual (read-only
  styled TextEditor: headings, bullets, tables as "first cell - rest" lines; Close / Esc). HoneyPreview: HONEY_MANUAL=1.
- tests/test_manual.cpp: version line + VOXOLOGY vX in the manual and index.html, every style and built-in reference
  named. 89 cases pass. Voxology_VST3 + HoneyTune_VST3 compiled on Linux; both manuals checked by screenshot.
- Pre-existing, not changed: at 1200 px wide Honey Tune's "KEEP VIBRATO" label is clipped (sliders at their 120 px min).
- CI green: Actions run 37982646791 (v0.25.0, commit 7aae106).

## Thread handoff (2026-10-10): "Voxology UI easter egg" thread -> "Voxology manual values" thread
- State: v0.25.0 (CI green, run 37982646791). This thread: v0.23.0 / v0.23.1 logo easter egg (blue -> red, dark red
  streaks, saved with the project), v0.24.0 four MoisesDB built-in references (11 built-ins), v0.25.0 manual built into
  both plug-ins (docs/MANUAL.md = master, ? buttons, test_manual.cpp keeps it in step: see the MANUAL standing rule).
- Open with the user: 1) confirm the Honey Tune menu path in Cubase (manual says Audio > Extensions > Honey Tune; the
  Claude Doc has a comment asking); 2) offered: fix the clipped "KEEP VIBRATO" label at Honey Tune's smallest width;
  3) female trap / female rap references still missing (paid packs or the user's own files).
- Next thread: "Voxology manual values" - the user hasn't said what it means yet. Likely: knob ranges / defaults /
  typical values per module in the manual. Ask before changing code or the manual.
- Selekt Audio (bot check) and Slooply (API login) are blocked: respected. MoisesDB signed link expired after 7 days
  (2026-10-16); any new download needs the user to fill the form again.
- User prefs (unchanged): short replies, plain language, honest assessments, a plan with every warning; Actions link when
  green + Chrome Ctrl+J -> Keep; keep this file AND docs/MANUAL.md updated; push to claude/voxology; no PRs. Linux builds:
  --parallel 3 (apt: X11 / freetype / fontconfig / asound / gtk-3 / webkit2gtk-4.1 dev packages).

## v0.26.0 Type exact values (2026-10-10, "Voxology manual values" thread)
- "Manual values" = the user wants to double-click a value and type it (Polisher got the same on 2026-10-10, branch
  claude/eloquent-einstein-sscadx, commit d054c5c). Voxology: double-click the number under ANY knob (all go through
  knob() in app.js) or press Enter on a focused knob -> text box (typeIn): Enter sets, Esc cancels, clicking away sets,
  unchanged text = no change; one host undo step (sliderDragStarted / Ended). Double-click on the knob still resets.
  The Pitch page's Transpose readout works the same way.
- parseTyped: "−3" / "-3 dB", "1.2k" / "1.2 kHz", "4:1", "250 ms" / "0.25 s" (converted to the knob's unit), "50 %", the
  knob's own words ("off", "flat", "as sung": matched against its formatter at start / end / default / 0); a Hz knob
  reads "8" as 8 kHz when 8 Hz is below its range; one-way knobs ignore the sign (Breaths "-6" = 6, Threshold "18" =
  -18); clamped to the range; no number = no change.
- Honey Tune: its slider number boxes were already click-to-type (JUCE TextBoxRight, editable). Fixed: text without a
  number used to set 0; now keeps the value (valueFromTextFunction), Unicode minus and decimal comma accepted.
- Checked: browser preview (mock.js + JUCE 8.0.15 javascript) with Playwright, 34 typed-value cases on Cleanup, De-Esser,
  Compressor, Reverb, Output, Pitch (+ Transpose), Tone EQ, Dynamic EQ and BEAT/Unmask pages, all as expected.
- Manual: "The 12 modules" knob list (double-click knob = default, double-click number = type) + Honey Tune slider line.
- To check in Cubase: typing goes to the box, not to Cubase's key commands (click the box first).

## v0.27.0 Cymatics vocals: 2 built-in references, labelled test set, Auto-Edit key fix (2026-10-10)
- User uploaded 54 vocals from Cymatics sample packs they own (royalty-free; mixed male / female, unlabelled): 25 loops,
  13 acapellas + "Deliberation" (wet lead + dry lead / adlib / background stems, dry and wet), 10 wet hooks. Saved as mono
  MP3 in test-audio/cymatics/ (14 MB), named with the key actually sung; labels.csv + README there. Keep the repo private.
- Keys: 24 of 54 pack names are a semitone off what's sung (e.g. Burial "C Min" = C# minor). Labelled by an independent
  method (harmonic-sum FFT pitch -> note histogram -> best 7-note set; sets within 3 % = "also fits"), cross-checked with
  YIN, re-checked on the MP3s. Held (mostly rapped) = unclear.
- Male / female: formant spacing (LPC F1-F4, dF > 1120 female, < 1060 male): acapellas 11 female, 1 male (Too Easy),
  2 unclear; unreliable on high / pitched loops (marked).
- References (ReferenceLibrary.cpp, 13 built-ins now): "Pro R&B singer (female), modern" (13 acapellas; Deliberation from
  its dry stem; f0 233, s -2.7, punch 3.9; nearest old built-in: electronic female 2.7 dB) and "Sung hooks, finished (mostly
  female)" (10 wet hooks; s -4.7 = median of the 7 where an s was heard, punch 7.5 stored 0; darker: Auto-Edit cuts ~300 Hz
  and 4-8 kHz up to 6 dB on the user's vocals). Loops NOT used: filtered for background (-40 dB at 8 kHz, -35 at 200 Hz).
  On the user's vocals with the R&B reference: EQ within +-3 dB, tone distance 2.8-4.9 dB.
- Deliberation dry -> wet (the producer's own before / after; the dry stem is already EQ'd + compressed, wet = + space):
  Auto-Edit with the wet as reference: tail -24.5 vs the producer's -24.1 dB, tone within 0.4 dB; style only -21.6.
- Key benchmark tools/audit/keybench.cpp (45 labelled vocals). Live AUTO key (VoiceKey): 24 right, 1 wrong (No More:
  D vs D# barely sung, flagged open note), 20 unsure. Auto-Edit's detectKey (Key / Scale fallback + Honey Tune's voice
  fallback) was sure and WRONG on 11 (one note off: Krumhansl profiles lean on resting notes). Fix in detectKey: cross-check
  with the note-set method (noteSetOf = VoiceKey's: 10-cent histogram, singer offset out, pickNoteSet); sure only if both
  agree (profile's set within 3 % of the best set's share) or the set is clear alone (>= 60 %, 5+ notes, no tie, not
  unclear: then it decides); else ambiguous (alt = the set's key), confidence <= 0.4. Result: 22 right, 2 wrong (near-ties),
  21 unsure. User's own vocals (Don_Birthday, Don & Lysette, Gallas, Schaf): unchanged (Honey Tune still sure + right on
  Don & Lysette A, Schaf F#m). A stricter first try (any disagreement = unsure) broke those two: near-ties must count as agree.
- Test "Key detection: never sure of a key one note off" (Not Mine / Away note shares; fails on the old code). 90 cases.
- Manual: 2 new built-ins in the table (13), troubleshooting row "sample-pack names are often wrong about the key".
- CI green: Actions run 38075164832 (v0.27.0, commit a8d9f2f). v0.26.0 green: run 38060744752. Both on branch
  claude/upbeat-faraday-iyzicv (this session could only push there), not yet on claude/voxology: ask the user.
- Next: user is digging for MALE vocals in their packs (acapellas or dry / wet stems, 5+ per group): male trap / rap and
  male R&B / melodic references. Female rap / trap still missing too.

## v0.28.0 Male / Female / Mixed reference sections, Male R&B singer, voices by the user's labels (2026-10-11)
- User sent 8 male sets (Cymatics: Deliberation, In My Life, Ja Ja, Make Love, No Good Reason, Reminisce lead 1, Light,
  hook Our Love; dry + wet, Reminisce wet only) and labelled 4 acapellas female (Wake Up, Make Me Crazy, Not Mine, What I
  Do). LESSON: formant spacing (LPC dF) can't tell male from female on these processed R&B voices: 5 male singers read
  1123-1153 Hz ("female"), Reminisce lead 1 (male) 1196. Use the user's labels only; labels.csv `voice` column now = user.
- v0.27.0's "Pro R&B singer (female), modern" had 5 male voices in it: replaced by "Female R&B singer" (4 songs, f0 260,
  s -2.4, punch 3.6) + new "Male R&B singer" (7 leads, mostly dry stems, 367 s voiced, f0 221, s -5.2, punch 3.2; nearest
  old built-in 2.3 dB). Hooks: + Our Love -> 11 ("Sung hooks, wet", s -4.7, punch 0).
- Renamed for consistent naming, in sections (ReferenceProfile.section; menu headers MALE / FEMALE / MIXED):
  Male pop singer, Male R&B singer, Male singer rock / indie, Male rap released songs, Male rap rhythmic, Male trap rap wet
  stem | Female pop singer, Female R&B singer, Female singer bright, Female singer warm, Female electronic singer, Female
  rap rhythmic | Sung hooks wet, All voices pro average. findBuiltinReference(name) also takes the pre-v0.28 names;
  restoreReference swaps a saved built-in for today's (new name + updated measurements); selectReference uses it too.
- Test-audio: +14 male files (68 total, 21 MB). Dry -> wet with the wet as reference: space within 0.4 dB of the producer's
  on all 4 measurable pairs (style alone 1.5 - 3.9 dB off). Key benchmark (59 labelled): Auto-Edit 27 right / 3 wrong /
  29 unsure; live 35 / 1 / 23.
- Tests: built-ins 14; new "sections in order, Male / Female name prefixes, old names still found". 91 cases.
  Voxology_VST3 + HoneyTune_VST3 compiled on Linux. Manual: reference table by section, rename note; version 0.28.0.
- v0.28.0 CI green: Actions run 38099336496 (commit c8518f5).

## v0.29.0 Pitch tag on every built-in reference (2026-10-11)
- User asked for an italic "Pitch: Natural / Robot ..." tag after each reference title, to pick a sound that fits the mix.
  ReferenceProfile.pitch (listReferences "pitch"); menu shows it as an italic span (.ref-pitch); manual table column +
  explanation; both manual viewers now render *italic* (app.js markdownToHtml <em>, HoneyManual Font::italic).
- MEASURED, not guessed (scratch tool tunedness.cpp): per note >= 0.25 s (Honey Tune analysis, singer's offset removed)
  the centre's distance from the nearest semitone and the pitch movement inside the note (std over its middle 60 %).
  Calibrated on Cymatics dry leads rendered through Pitch: Natural (25 ms) ~10-14 c movement, Classic (10 ms) ~7-10,
  Robot ~3-6. Cymatics "dry" leads are already tuned (centres 2-4 c; the user's raw Don_Birthday 21 c).
  MUSDB18-7 re-downloaded (zenodo 3270814, STEMS 147 MB, scratch only): singers centres 9-14 c, movement 17-23 -> Natural;
  rap groups few held notes, movement 37-91 -> Off. Cymatics R&B / hooks: centres 2-5 c, movement 11-20 -> Natural.
  No built-in sounds like Classic or Robot (said in the manual). MoisesDB (link expired) + the trap stem: by kind.
- Tags: Natural for all singers, hooks and pro average; Off for the 4 rap references. Test: every built-in has a valid tag.

## v0.30.0 Male trap references: "Male trap, melodic" (Pitch: Classic) + "Male trap rap" (2026-10-11)
- User sent 33 wet male trap vocals (hash / "stream_N" / "demo_N" file names, source not stated; NOT added to test-audio:
  ask the user where they're from first; audio kept in session scratch only). Sorted by measurement (scratch scripts
  trap_ingest.sh / trap_groups.py / trap_update.py): melodic = held notes >= 30 % and centred within 5 c (3+ notes);
  rap = held < 30 %; left out: one filtered like a background loop (-48 dB at 8 kHz), sung but loosely tuned / < 3 notes.
- "Male trap, melodic" (7 clips, 118 s voiced, f0 196, s -3.7, punch 3.2): Pitch measured CLASSIC (centres 0.7 - 4 c,
  movement 5.5 - 11.6, median 9.8; two near Robot): the first non-Natural tag. Thin low mids (-11..-14 dB at 200-250 Hz):
  on the user's vocals Auto-Edit cuts 6-8 dB there + up to +4.5 dB at 2 kHz (that IS the sound; tone 6.0-8.9 -> 4.2-5.6 dB).
- "Male trap rap" (22 clips, 383 s, f0 192, s -2.7, punch 4.0, Pitch Off): replaces v0.28's
  one-stem "Male trap rap, wet stem" (alias kept, plus "Trap rap, finished (male)"). Nearest old built-in "Male rap,
  released songs" ~2.7 dB. On the user's vocals: EQ <= 6 dB, tone 4.1-5.6 -> 2.5-3.3 dB.
- Built-ins 15. Manual table + Pitch text (Classic explained); mock.js. Female trap / rap still missing.

## v0.31.0 Voices: Unison (a second singer on the lead's own notes) (2026-10-11)
- User: Voice 1 / 2 only offered harmonies (3rd / 5th / octave up or down): wanted voices that keep the same octave.
  kHarmonyIntervals += "Unison" (index 8 = kHarmonyUnison, appended so saved hv1 / hv2 choices keep their meaning;
  kHarmonies 9). Harmony mode with steps 0 = the lead's own snapped note.
- So it isn't a copy combing with the lead: HarmonyVoices::kUnisonCents { +9, -9 } (voice 1 up, voice 2 down, via
  PitchParams.tuneCents) and kUnisonMs { 19, 27 } (a per-voice delay line, only for Unison; cleared when the interval
  changes). Measured: on a sung A3 voice 1 221.25 Hz, voice 2 218.75 Hz; onset ~15 ms after the lead; level ~-7.5 dB.
- Also: the voices now follow the beat's tuning (lead.tuneCents) like the lead (before they ignored it: a beat tuned
  30 cents flat put harmonies 30 cents off the lead).
- UI: grids show Off | Unison, then up | down rows, octaves together on the last row (seg / grid take an `order`, -1 = gap);
  sub-labels "left voice" / "right voice"; Learn text; CHROMATIC KEY tip ignores Unison (can't clash). Manual Voices row.
- Test "Voices: Unison = a second voice on the lead's own notes, a few cents off and a little later". 92 cases.
- v0.30.0 (Male trap references) pushed before this: Actions run 38175753932.
- LICENCE NOTE (2026-10-11): the 33 trap clips behind "Male trap, melodic" / "Male trap rap" were captured by the user
  with Sample Snagger (sample-site preview audio, not licensed to the user). Kept OUT of the repo on purpose (session
  scratch only); only averaged measurements ship. Add to the legal check before selling (with MUSDB18 / MoisesDB). Clean
  option: user buys trap vocal packs -> rebuild both references from those (and they can go in test-audio).
- CI green: Actions run 38176808096 (v0.31.0, commit 46f3de3; includes v0.30.0, whose own run was cancelled by the newer push).

## Thread handoff (2026-10-12): "Voxology manual values" thread -> "Voxology upgrades" thread
- State: v0.31.0, CI green (run 38176808096). ALL of this thread's work is on branch claude/upbeat-faraday-iyzicv
  (that session could only push there); claude/voxology is still at v0.25.0 + notes. The new thread should start from
  claude/upbeat-faraday-iyzicv (or merge it into claude/voxology if the user agrees).
- This thread: v0.26.0 double-click a knob's number to type a value (Honey Tune boxes were already click-to-type);
  v0.27.0 Cymatics test set (test-audio/cymatics, keys labelled as SUNG: pack names often a semitone off) + Auto-Edit
  key cross-check (keybench); v0.28.0 reference sections MALE / FEMALE / MIXED, consistent names, Male / Female R&B;
  v0.29.0 italic measured "Pitch:" tag per reference; v0.30.0 Male trap melodic (Classic) + Male trap rap (from
  Sample Snagger previews: measurements only, test-audio/trap-measurements, legal check before selling);
  v0.31.0 Voices: Unison.
- Lessons: never guess male / female from formants (use the user's labels); label keys from what's sung, not file names;
  measure Pitch tags, don't guess; keep unlicensed audio out of the repo.
- Open: female trap / rap references (none yet); more melodic trap clips would firm up "Male trap, melodic" (7);
  confirm Honey Tune menu path in Cubase; clipped "KEEP VIBRATO" label at Honey Tune's smallest width; ask the user to
  test v0.31 in Cubase (typing values, reference menu, Unison voices).
- User prefs (unchanged): short replies, plain language, honest, a plan with warnings; Actions link when green +
  Ctrl+J -> Keep; keep this file AND docs/MANUAL.md updated (MANUAL rule); no PRs.

## v0.32.0 Vocal Fit, step 1: Auto-Edit hears the beat (2026-10-12, "Voxology upgrades" thread)
- User asked about ChatGPT's upgrade list: 6 of its 8 items were already built (Dynamic EQ, Breath, Unmask, Voices,
  Gate, Formant, Reference Match, tempo-locked delay). Its one new idea, "Vocal Fit" (Auto-Edit listens to vocal + beat
  and fits the vocal to THIS beat), was approved as a 3-step plan: step 1 hear + report (this), step 2 the settings follow
  it (v0.33), step 3 Unmask suggestion, beat-has-vocals warning, polish (v0.34).
- Faders: no VST3 plug-in can move the DAW's faders. Voxology can move its own Output (= a fader with the Cubase fader
  at 0 dB). Step 1 only ADVISES how far to move the vocal fader ("Vocal vs beat" line). Whether step 2 sets Output to
  the pro level (opt-in) is the user's call: it breaks the "Output = input loudness, fader stays put" rule.
- Capture: AutoEditController::capture (buffer, numIn, side) now records the side-chain (mono avg) into captureBeat at
  the same indices as the vocal (same skipped silent blocks); called at the TOP of processAnyPrecision (before the mono
  copy overwrites the side-chain's shared channels). sideSeen -> settings.beat (shared_ptr kept alive by the job).
- dsp: BeatAnalysis + analyseBeat (beat, vocal, sr): beat seconds / under the voice (heard = >= kBeatMinSeconds 4 s),
  beat LUFS, vocalOverBeatDb, beat bandDb (vs its 500 Hz-2 kHz), overDb (vocal minus beat per band, level-free),
  brightDb (5-12 kHz vs 500 Hz-2 kHz), lowDb (< 100 Hz vs all), busyDb (P90-P10 of 50 ms levels).
  autoEdit(): after Output, vocalFit() compares the PROCESSED vocal (full render x Output gain) with the beat and fills
  r.fit (module "fit": Beat heard, Vocal vs beat, Top end, Low end, Movement, Covers your voice) + r.beat. Silent
  side-chain -> "BEAT SILENT" note (NEED / STEP); no side-chain -> a suggestion. Params are NOT changed (test: renders
  bit-identical with / without a beat).
- Study (tools/audit/fit_study.cpp, test-audio/fit-measurements/: numbers only): MUSDB18-7, 143 songs (vocal stem vs
  drums+bass+other). Pro vocal vs beat: median -2.1 LU (P25 -4.1, P75 -0.6), rapped -2.0. Vocal tone vs beat tone: weak
  POSITIVE links (r 0.1-0.3: bright beats -> slightly brighter vocals), so "less air on bright hats" is DROPPED from
  step 2. Strongest link: vocal punch vs beat movement r +0.42 (slope 0.25 dB/dB: steady beats -> more compressed
  vocals) -> step 2 Compressor. Space can't be measured on 7 s clips -> step 2 reverb / delay needs full songs (or skip).
  Covers-your-voice threshold: overDb below the pro P25 by > 2 dB, 250 Hz - 6.3 kHz.
- User songs (fit_report): Gallas vocal +6.4 dB over beat (acapella export is hot: not trustworthy), Schaf +1.7; both
  beats "bright" + "punchy" vs MUSDB (rock / pop); nothing covers the voice. Only Don & Lysette's stems sum exactly to
  its mix (vocal +2.75 over the guitar); Gallas / Schaf mixes were processed further.
- UI: report section "VOCAL FIT · YOUR BEAT" (report.fit) before the modules; mock.js has sample lines. Browser preview
  needs plugin/ui/juce/{index.js,check_native_interop.js} from JUCE 8.0.15 modules/juce_gui_extra/native/javascript
  (gitignored), served over http (python3 -m http.server in plugin/ui).
- Manual: "The beat: key detection, Vocal Fit and Unmask" + Vocal Fit table, Learn panel line, troubleshooting row.
- Tests: tests/test_vocalfit.cpp (4 cases). Local check of plug-in sources: g++ -fsyntax-only against a JUCE 8.0.15
  clone (-DJUCE_GLOBAL_MODULE_SETTINGS_INCLUDED=1 -DJUCE_MODULE_AVAILABLE_juce_gui_extra=1 -DJucePlugin_Name='"Voxology"').
- v0.32.0 CI green: Actions run 38200642607 (commit 0e97b3b).

## v0.33.0 Vocal Fit, step 2: the chain follows the beat + FIT LEVEL button (2026-10-12)
- User chose option C for the level: FIT LEVEL is a button in the report (never automatic). Options weighed: A advice
  only (safe, easy to ignore), B auto-set Output (wrong by however far the fader / send is off; jumps; pro target is
  rock / pop), C advice + button (shows the move first, press again = put back, at most kFitLevelMaxDb 6 dB).
- autoEdit(): beatFit (analyseBeat (beat, RAW vocal)) right after the warnings -> BeatFit { toneDb[3], punchDb }:
  - Tone: kFitRegions low-mids 250-400 Hz slope 0.39 (beat median +3.1), presence 2-5 kHz 0.34 (-3.4), air 8-12.5 kHz
    0.15 (-10.9): target move = slope x (beat region - median), +-1.5 dB, added to the style target (plainTarget kept
    for the BOOMY MIC note) or the reference's `want`, before fitTone. Tolerance zones still apply, so a band only moves
    when the vocal is near / outside the pro spread.
  - Compressor: aim = style's punch + 0.25 x (beat busy - 6.3), -0.75..+1 dB. Punch is NOT monotonic in the leveler
    threshold (Schaf: more squeeze = MORE punch; a bisection slid to thr 0 and moved the wrong way). So: grid of
    thresholds within +-8 dB of the style's (1 dB steps), score = |punch - aim| + 0.03 x |dB moved|, squeeze < 10 dB,
    applied only if 0.25 dB closer -> can never end further from the aim. r.fitPunchDb = ACHIEVED change. Then the punch
    floor as before. Adds ~2-3 s to a 30 s Auto-Edit.
  - Results (fit_report): Gallas (Trap Lead) presence -1.5, low-mids +0.9, air +1.0, +0.8 dB punch; Schaf: tone +1.3 /
    +0.4 / +1.3, punch "can't move it that way" (no change); Don & Lysette: +1.1 punch on R&B.
- vocalFit() (end, PROCESSED vocal): level line + r.fitLevelDb / fitLevelFullDb (pro median -2.1 minus reading, 0.5 dB
  steps, only if >= 1 dB, capped +-6); lines "Tone for this beat", "Compressor for this beat"; module reasons
  "Vocal Fit" in eq and comp. Report JSON fitLevel { db, full, output = Auto-Edit's Output + db, clamped +-24 }.
- UI: fitLevelButton() under "Vocal vs beat": "FIT LEVEL: OUTPUT TO x dB" -> sets outGain (absolute) and becomes
  "PUT OUTPUT BACK TO y dB" (fitLevelUndo keyed by report.time); styles .fit-level. Mock has fitLevel.
- Not done (no data): reverb / delay for the beat (7 s MUSDB clips can't measure space). Step 3 (v0.34): Unmask
  suggestion polish, "beat has vocals" warning, maybe space if full-song data turns up.
- Tests: test_vocalfit.cpp 7 cases (hears + reports; < 4 s of beat = bit-identical chain to no beat; presence target
  follows the beat; punchy beat +punch / steady never +; level + FIT LEVEL math; covers-your-voice; silent / none).
- v0.33.0 CI green: Actions run 38203353460 (commit e49e048).

## v0.34.0 Vocal Fit, step 3: "your vocal is in the beat" + Unmask card (2026-10-12)
- Study (scratch voxdetect.py / lagtest.py, then the C++ in fit_study): on MUSDB, beat alone vs the song's own full mix
  vs another song's full mix. Own vocal in the side-chain is easy: correlation of the 1 - 4 kHz 10 ms level curves
  (vocal vs beat, while singing, best lag within +-250 ms): beats max 0.523, other songs' mixes max 0.403, own mixes
  median 0.80 (121 / 143 >= 0.6). +-1 s lag adds false alarms (0.59), so +-250 ms. Someone ELSE's vocal (a sampled hook)
  is NOT detectable reliably (pitched share AUC 0.64, pitch median 0.74, syllable modulation 0.32): no warning for it.
  User files: Gallas_with_music 0.87, Don_Lysette_Music_Vox 0.92 (caught); instrumentals 0.03 - 0.10. Schaf's acapella
  is not the vocal in its mix (stem fit failed earlier), so it reads 0.03 - correct.
- BeatAnalysis.yourVocalCorr / hasYourVocal (kYourVocalCorr 0.6). beatFit: hasYourVocal -> off (yourVocal flag).
  vocalFit: YOUR VOCAL IS IN THE BEAT note (NEED: Yes, steps: send only the instrumental / music-only group); only the
  "Beat heard: with your vocal in it" line; no FIT LEVEL; chain bit-identical to no beat (test).
- Unmask card: when "Covers your voice" flags (overDb below pro P25 by > 2 dB), a calm BEAT COVERS YOUR VOICE note:
  steps to add Voxology in BEAT mode on the beat, or (settings.unmaskOnBeat: UnmaskLink::readBeatKey (slot).present,
  via AutoEditController::unmaskOnBeatSource) check "Make room for" + raise Amount to ~70 %.
- Measurements: test-audio/fit-measurements/musdb18_fit.csv gains `yourVocal`; musdb18_your_vocal.csv (beat / own mix /
  other mix). Manual: Vocal Fit "send the beat only" paragraph, Covers row, troubleshooting row. 8 Vocal Fit tests.
- Vocal Fit plan (3 steps) COMPLETE. Left: reverb / delay for the beat (needs full-song data); user's Cubase test.
- v0.34.0 CI green: Actions run 38206016363 (commit 9f46b80).

## v0.34.1 Honey Tune: narrow windows wrap instead of hiding controls (2026-10-12)
- The "clipped KEEP VIBRATO" item was worse than a label: below ~1240 px the top row overflowed (1200 default: "KEEP
  VIBRAT"; 1050: KEEP VIBRATO gone; 900 (the minimum): both KEEP sliders gone, and Undo / Redo / Snap note hidden in
  the bottom bar).
- HoneyPanel::layoutBars (twoRowTop, twoRowBottom) -> {topFits, bottomFits}; resized() lays out on one row each, and
  redoes it with a second row for whichever didn't fit (top +52 px: the three KEEP sliders under key ... legend;
  bottom +32 px: buttons under the note sliders). Slider columns >= their label's real width (GlyphArrangement::
  getStringWidth, 12.5 px bold, as paint draws them). Legend drawn only if legendArea isn't empty (always fits >= 900).
- Default editor size 1200 -> 1280 x 720 (one row). Also fixed: HoneyRoll::fitAll now returns false when the roll is
  too small (< 40 px tall) and refresh / resized only mark it fitted once it really fitted (before, a host opening the
  editor tiny left the notes off-centre for good); no "keep the middle" shift in the same resize that first fits.
- Checked with the preview tool (HONEY_W / HONEY_H env, -DVOX_HONEY_PREVIEW=ON; built on Linux after apt-get
  libxrandr-dev libxinerama-dev libxcursor-dev libxcomposite-dev libasound2-dev) at 900x460, 900, 1050, 1200, 1280,
  1400; HoneyTune_VST3 compiled on Linux. Manual: Honey Tune "Window size" paragraph.
- v0.34.1 CI green: Actions run 38246439658 (commit 20a699c).

## User's upgrade queue (2026-10-12): "go in order 1-7 then your 2 ideas"
1 noise & room cleanup (v0.35), 2 mouth de-click, 3 more voices + MIDI harmonies (Nectar: up to 8 + MIDI mode),
4 presets / my chains, 5 Dimension (chorus / flanger / phaser), 6 Backer (other-singer background vocals: needs AI voice
models -> assess honestly first), 7 Audiolens (vocal separated from a full song as a reference: needs a separation
model -> assess first), then 8 auto throws (delay / reverb throw on the last word of a line), 9 resonance smoother
(soothe-style). Gap analysis vs Nectar 4 Advanced (Auto-Level, Voices 8 + MIDI, Backer, Audiolens, Dimension, Follow EQ,
13 component plug-ins) and RX / VoiceAssist (de-noise, de-reverb, mouth de-click).

## v0.35.0 Noise + Room (Cleanup) (2026-10-12)
- dsp/Denoise.h/.cpp Denoiser: STFT (frameSize ~21 ms: 1024 @ 44.1/48k, 2048 @ 96k; hop n/4; sqrt-Hann both ways,
  x0.5 OLA), latency = n ALWAYS (neutral = an exact delay line, bit for bit; the STFT path always runs so switching on
  has no stale frames). Linked channels (one gain).
  - Noise PSD: minimum statistics (Martin) over 1.5 s (8 sub-windows) of the 30 ms-smoothed power, ONLY on quiet frames
    (frame level 100 Hz - 8 kHz within 12 dB of its 5 s minimum, after ~1 s): long held notes are never learned as
    noise (they were: -0.6 dB / altered before the quiet gate). kMinimumBias 2.9 (calibrated vs the sqrt-Hann
    expectation sigma^2 N/2; a Hann-window reference had misled it to 2.25, 1.2 dB low).
  - Gain: Ephraim-Malah log-spectral MMSE, decision-directed a priori SNR (0.98), floor = the setting; over-subtraction
    1 + max(0, dB-6)/12; min a priori SNR follows the depth (-(depth+6) dB) or the gain stops ~16 dB. 3-tap smoothing
    across bins. Measured on steady noise: 6 -> 6.0, 12 -> 11.8, 18 -> 17.2, 24 -> 22.0 dB; words -0.04..-0.07 dB;
    residual level wobble 0.3 dB (input 0.6): no twinkle.
  - Room (Lebart / Habets late-reverb PSD): kappa (Room%^2) x 3 (tail over-subtraction) x decay(T60 0.8 s over 50 ms) x
    the smoothed power 50 ms ago, ONLY while the overall level is 1.5 - 4 dB+ under its 150 ms peak (a fading tail):
    held / rising notes untouched (they lost 2 - 3 dB without that). Floor Room% x 12 dB. Result on a T60 0.45 s room:
    echo in the gaps -4.5 dB at 100 %, words -0.2 dB; dry held note bit-exact, dry rap words -0.3 dB. Honest limit: a
    tail shortener, not a full de-reverb (AI).
- Chain: Denoiser FIRST (before Pitch and the gate / pops / breaths side-chain, whose look-ahead timing stays right),
  always processed (also while A / bypass); latencySamples = denoise n + Pitch + Saturation (Record mode: no denoise,
  latency unchanged ~6 ms). Normal latency ~33 -> ~55 ms. CleanupParams += noiseDb, roomPct (Cleanup off = neutral).
  Meter ChainMeters.noiseDb -> meters.noise -> UI "noise" (Working meter lane N).
- Params clNoise (0-24 dB), clRoom (0-100 %). UI: Cleanup gets Noise + Room knobs (dB face for Noise), two-row layout
  (data-cols 5 like the EQs), Learn text + DEEP NOISE CUT tip (>= 18 dB), REC tip mentions Noise / Room off.
- Auto-Edit (before Low Cut): Noise when gaps' SNR < kNoiseTargetSnr 48 - 3: round((48 - SNR) x k) dB, 3..15 (Strong 18),
  Light x0.7 / Strong x1.2. Room: tail (spaceDb) measured AFTER rendering the noise reduction, if > kRoomTailFrom -34 dB
  and > residual noise + 6: round((tail + 34) x 6 x k / 5) x 5 %, 15..70 (Strong 85); ALREADY ECHOEY note if tail > -20.
  Data (vstat): dry pro stems SNR 41-56 (median ~50), tail -37..-55 (one -29); user's takes SNR 34-43, tail -25..-29.
  Picks: Schaf -15 dB / 60 %, Gallas -14 / 25 %, Don&Lysette -12 / off, Don_Birthday -5 / 20 %; clean pro dry mostly
  off. Known limit: wet pro hooks (reverb printed) get Room 55-70 % (Voxology is for raw takes).
- Auto-Edit Noise only when worth >= 6 dB (SNR under ~42): a near-studio take (SNR 43-44) is left alone.
- Found by the full suite (test "De-Esser keeps the s on target"): the denoiser's constant 1024-sample delay shifts
  Pitch's analysis grid, outputs move ~0.1 %, and the De-Esser second look (a quick De-Esser -> Rider -> Comp sim)
  read the "s" 4.5 dB lower than the real chain (signals only -24.5 dB apart: the "s" measure is a cliff where frames
  barely count as "s"). Fixes in the second look: Saturation included in the sim; "s" vs the voice's MEDIAN level
  (like analyseVocal and the targets; it used the mean energy); the doubler / delay / reverb off in its render (the
  target is for the inserts); and a final check on the REAL inserts (renderMono, space off): still > target + 1 dB ->
  step the amount up (+max(3, 15 %), up to 4 renders), reason text says so.
- Tests: tests/test_denoise.cpp (7): exact delayed pass-through + block independence; reduction per setting + noise
  estimate within 1 dB; noisy vocal gaps -10 dB, words +-0.2; clean vocal + held note untouched (Noise and Room);
  Room -3 dB+ echo, words > -0.5; chain latency + Record mode + stereo linked; Auto-Edit noisy vs clean.
- Built on Linux now needs: apt-get libxrandr-dev libxinerama-dev libxcursor-dev libxcomposite-dev libasound2-dev
  libgtk-3-dev libwebkit2gtk-4.1-dev libcurl4-openssl-dev; build-hp = full configure (plugins ON, JUCE from the scratch
  clone via -DFETCHCONTENT_SOURCE_DIR_JUCE=...).

- v0.35.0 CI green: Actions run 38256141294 (commit 010676b; ~30 min: Windows + engine tests under ASan / UBSan).

## v0.36.0 Mouth de-click (Cleanup "Clicks") (2026-10-12)
- dsp/DeClick.h/.cpp: works on the side-chain (Pitch's latency ahead, like Pops / Breaths); off (isAvailable false)
  when the look-ahead < (context + max click + 2 blocks) + pad ~16 ms: Record mode (5 ms).
- Detector: top end (2x HP 1.5 kHz) peak per 0.5 ms block vs the 85th percentile of the block peaks 10 ms on BOTH sides
  (ring of 2 x context + maxBlocks + 4 blocks). A first version (fast peak vs mean energy) flagged ~1000 "clicks" in
  12 s: every glottal pulse of the buzzy test voice. Flag: peak > ratio x typical (18 dB at 0 % .. 14 dB at 100 %;
  10 - 12 dB had many false hits) and > -70 dBFS; runs <= 4 ms (8 blocks) = click, longer = consonant ("t" 12 ms bursts
  untouched).
- Edge rule (both sides of the burst, full band, P85 of 10 ms): quiet on one side and the voice on the other (within
  12 dB of the burst) = a word's hard start / end, a "b"/"d" release, a final "t": left alone. Without it the clean
  test voice got 5 - 16 false clicks (its abrupt word starts / ends); with it 0 at every setting.
- Repair: the WHOLE sound turned down for the click (+-0.8 ms pad, 0.5 ms fades), depth = min(maxCut = 30 dB x amount,
  top-end excess - 6, full-band excess): a gap click goes fully, inside a word the dip stays tiny. (Ducking only the
  top end via HP subtraction left ~-3 dB: the HP's phase shift.) Gap clicks: 30 % -9 dB, 60 % -18, 100 % -27.7.
- Chain: after Pops (side-chain), CleanupParams.clickAmount; meters clickDb / clicks -> UI "click" / "clicks" (lane C,
  stat "click fixed"). Param clClicks 0-100 %. Cleanup page: 9 controls in two rows.
- Auto-Edit: runs DeClick at 60 % on the cleaned vocal (audio delayed 34 ms vs a side-chain copy), counts clicks:
  >= 3 and >= 4 / min -> 40 / 60 / 80 % (Light / Balanced / Strong); > 20 / min -> DRY MOUTH note. Real vocals: 0 - 2
  clicks on all but one pro dry stem (Make_Love 6 -> 60 %).
- Tests: tests/test_declick.cpp (3).
- v0.36.0 CI green: Actions run 38259827951 (commit 6242ce2).

## v0.37.0 Voices: 8 voices, Stack, MIDI chords (2026-10-12)
- dsp/Voices.h/.cpp: kMaxVoices 8 PitchCorrector slots. Slot {on, harmony, fixedNote, cents, lateMs, pan}. Normal mode:
  Voice 1 / 2 (as before) + Stack (hvStack Off / 2 / 4 / 6): unison singers, cents {14,-14,6,-6,20,-20}, late ms
  {23,31,15,35,11,39}, pan {-.6,.6,-.9,.9,-.3,.3} x Width. Bus weight sqrt(2 / voices) (smoothed): a stack is bigger,
  not louder (measured: Stack 2 / 4 / 6 all ~-6 dB vs the lead at Level 50, L/R within 0.03 dB).
- MIDI (hvMidi): the voices sing the held notes (PitchParams.fixedNote: desired = fixedNote - sung, any key), lowest
  left .. highest right, cents {3,-3,5,-5,2,-2,4,-4}, late {0,7,13,4,10,2,15,9} ms. Voice allocation is stateful
  (midiSlots): a note still held keeps its voice; a new note takes a voice just let go of (nearest within 5 semitones:
  it glides, no gap), else a silent voice, else the nearest busy one. Per-voice fades (20 ms); a voice let go of keeps
  singing for its latency first (hold[]: the fade lands on the note-off, not 34 ms early); a voice started from silence
  is reset and runs unheard for its latency + late ms (warm[]: its first output is zeros), then fades in with its level
  reading started from the other voices' (or the lead's). Before that fix a chord change left a ~20 ms gap and a 3x
  burst (level follow from a silent reading). Pan / weight smoothed 50 ms. Level follow only counts heard voices.
- Plugin: PitchCorrector fixedNote; meters hvNotes x8, heldNotes; processor fills voices.notes from midiHeld (up to 8,
  lowest first); params hvStack (combo), hvMidi (toggle); module OFF also zeroes stack / MIDI.
- UI: Voices page two rows (CSS grid areas: Double / Width | Voice 1 | Voice 2 | Stack over Level / Formant ... MIDI);
  MIDI on dims Voice 1 / 2 / Stack; stat shows the notes ("N notes" over 4), "MIDI · n held" / "MIDI: no notes"; tip
  PLAY A CHORD. Fixed (old bug): the Pitch page's Mode click didn't dim Retune / Humanize / Vibrato until the page was
  reopened (a click doesn't come back as a valueChanged event): click listeners call refresh.
- Tests: test_voices.cpp +3 (Stack counts / pitch / balance / level; MIDI notes sung (C-E-G over a sung A: 52 dB over
  A3), none held = bit-exact; chord change C -> Dm (old chord 43 dB down, top-end peak at the change <= held), release,
  add a note, chord from nothing (level within 3 dB of a held chord, nothing before)).
- CPU: ~2 % of a core per voice (8 voices ~16 %).
- v0.37.0 CI green: Actions run 38263807774 (commit be16e97).

## v0.38.0 My Chains + Quick Looks (2026-10-12)
- plugin/ChainLibrary.h/.cpp (JUCE, message thread): Documents/Voxology/Chains/<legal name>.voxchain = JSON {voxology
  version, name, values {id: real value}} of every chain parameter (all but recMode, bypass, listenA, levelMatch,
  aeStyle, aeIntensity, mode, umAmount, umFocus). load("yours"): every chain param; a param missing from the file (older
  Voxology) -> its default (new features start off). keepKey (UI checkbox, localStorage, default on) skips ptKey,
  ptScale, ptKeySrc, ptMidi, ptRm*. load("look"): 8 built-in Quick Looks set only their own params (Hard Robot, Smooth
  Tune, Stacked Hook, Harmony 3rd + 5th, Deep Ad-lib, Phone Voice, Ad-lib Echo, Big Space). load("fresh"): every chain
  param -> default. Every load: AutoEditController::takeUndoSnapshot(false) first -> UNDO restores it (and leaves the
  Auto-Edit report; an Auto-Edit undo still clears it). processor.chainName saved with the project (chip shows it).
- Editor native functions: listChains, getChainName, saveChain(name), loadChain(kind, name, keepKey), deleteChain(name).
- UI: MY CHAINS chip under INTENSITY (aligns the INTENSITY label with STYLE); menu reuses .ref-menu: MY CHAINS list (x =
  delete), name box + SAVE (Enter), keep-key checkbox, QUICK LOOKS, Start fresh. Mock has the functions.
- Verified with a scratch harness linked against the real SharedCode (scratchpad/harness, not in the repo): save ->
  fresh -> undo -> load, keepKey both ways, recMode untouched, older file (missing hvStack) -> default, all 8 looks'
  ids exist, bad name / missing chain / unknown look rejected, delete. No Catch2 test (JUCE-only code).
- Gemini reference-data advice assessed for the user: MVSEP Multisong = 100 one-minute internet songs, only mixtures
  downloadable, stems hidden on the server for scoring, no licence -> unusable. spotDL / yt-dlp + Demucs scraping ->
  copyright + streaming terms problem (same as Sample Snagger) and separated vocals skew exactly what references
  measure (s brightness, punch, top end). Recommended: commissioned vocals with a written licence (work-for-hire:
  dry + pro-mixed acapellas, male / female trap, rap, R&B), or written permission from a pack vendor, or CC BY acapellas
  (ccMixter: commercial use with credit, little trap).
- v0.38.0 CI green: Actions run 38267675669 (commit 0199bd3).

## v0.39.0 Dimension module (chorus / flanger / phaser) (2026-10-12)
- dsp/Dimension.h/.cpp: on the finished vocal (after Voices' doubler, before Delay / Reverb, which still hear the plain
  mono vocal), in place, 1 or 2 channels, no latency (works in Record mode). Chorus: FracDelay 12 ms +- 1.5 ms, copy at
  0.7 x Amount. Flanger: 2.5 +- 2 ms, feedback 0.5. Phaser: 6 first-order all-passes swept 300 Hz - 3 kHz
  (exponential), feedback 0.4. Feedback copies scaled by sqrt(1 - fb^2) (their average power gain); output x
  1/sqrt(1 + 0.6 mix^2): measured on the test vocal, level -0.25 / +0.15 / +0.9 dB at 100 % (first try with
  (1 - fb) scaling: flanger -2.4, phaser -2.1 dB). LFO sine, right channel up to half a cycle behind (Width).
  Amount 0 / off = bit-exact (returns before touching); off or a mode change glides the mix out (30 ms one-pole down to
  1e-4), then stops / switches with cleared lines: no clicks (tested: top-end peak at the switches < 1.3 x a steady
  flanger). Params dmOn, dmMode (Chorus / Flanger / Phaser), dmAmount (0), dmRate (0.05 - 5 Hz, 0.5), dmWidth (70).
  Auto-Edit never writes them (creative choice; forEachValue doesn't set them).
- Module enum: dimension appended LAST (after output) so saved reports' "kept" arrays keep their meaning; the UI maps
  kept by key (ENGINE_ORDER / keptFor). UI order: 10 DIMENSION, 11 Delay, 12 Reverb, 13 Output.
- Honeycomb: 13 cells, still two per row (Output alone at the bottom): hexes 108 x 124 (were 124 x 143), step 96 / 79,
  centred; name 12.5 px, stat 11 px nowrap. Dimension page: Mode list + Amount, Speed (Hz face), Width. Learn text +
  SEASICK? tip (fast, deep chorus). Quick Look "Wide Chorus" (9 looks now). Manual: "The 13 modules", Dimension row +
  paragraph, Quick Looks list.
- Tests: tests/test_dimension.cpp (2). Chains harness re-run on the new build: ALL OK (9 looks, dm* round trip).
- v0.39.0 CI green: Actions run 38271196402 (commit 9dc78a2).

## v0.40.0 Crew (#6, "Backer-lite"; user chose the option and asked for a new name) (2026-10-12)
- #6 / #7 assessed for the user first (AskUserQuestion): true AI voice swap = voice-conversion models (500+ MB,
  render-only on CPU, needs consenting singers per voice; community models are mostly celebrity clones) -> parked;
  user picked Backer-lite, renamed "Crew". #7: separation weights aren't cleared for sale (Demucs v4 weights reported
  research-only, Spleeter models no stated licence; Deezer sells Spleeter Pro) -> user picked the "split-vocal check"
  (they split with UVR themselves; Voxology detects a separated vocal and matches tone only).
- dsp/Voices: VoicesParams.crew (%). Per slot at 100 %: formant kCrewFormant {-2.5, 2, -1.5, 3, -3, 1.5, -1, 2.5} st
  (added to Formant, clamped +-6), tone high shelf 2.5 kHz kCrewToneDb {-3, 2, -2, 3, -4, 1, -1, 2} (deeper = darker),
  later kCrewMs {12, 4, 20, 8, 16, 2, 24, 10}, tuning kCrewCents {6, -5, -8, 4, 9, -3, -6, 7}. 0 % = untouched (filter
  skipped, offsets 0). Late lines rewritten: always written, integer taps, a delay change cross-fades A -> B over 30 ms
  (no clear, no click, no pitch bend; the old "clear on lateMs change" is gone). kMaxLateMs 70. hold[] now includes the
  voice's late delay.
- Measured (test): Stack 2, right / left spectral centroid 0.99 plain -> 1.35 Crew 100; onset +19 ms; level within
  2 dB; Crew 0 -> 100 mid-note: top-end peak <= the steady Crew sound per channel.
- Param hvCrew (0 - 100 %). UI: Voices page column 5 = Stack (Off / 2 / 4 / 6 + a wide "MIDI chords" button that
  toggles hvMidi; numbers set hvMidi off) over the Crew knob (the MIDI toggle cell is gone). MIDI dims Voice 1 / 2.
  Stat adds "crew". Stacked Hook look now sets Crew 50. Manual + Learn updated. Chains harness: ALL OK.
- v0.40.0 CI green: Actions run 38275055595 (commit 8fd59ed).

## v0.41.0 Split-vocal references (#7, "Audiolens-lite") (2026-10-12)
- Study (scratch, nothing shipped): MUSDB18-7 (144 excerpts, 142 with >= 3 s voice), mixtures split with UVR's
  MDX-Net "UVR-MDX-NET-Voc_FT" (pip audio-separator[cpu] in a venv; model from github.com/TRvlvr/model_repo; the Demucs
  model host was 403 from here), real vocal stems vs split, Auto-Edit's analysis (tools/audit/split_study.cpp,
  split_separate.py, split_compare.py; numbers in test-audio/split-measurements/). Split - real: s +0.06 dB (90 %
  within 1.5), punch +0.10 (0.8), tone 250 Hz - 10 kHz within ~1 dB (90 %: <= 3.6), 100 / 125 Hz -9.1 / -7.0 dB,
  200 Hz 90 % within 9.7, space measurable on 7 of 142. My first guess ("s and punch skew, tone only") was wrong:
  told the user, built "everything but the low end and space" instead.
- Detecting a split vocal from the audio alone: best single feature (spectral holes 2 - 5 kHz) 70 % right on these
  clips -> not used. Detection = file name (looksSplit: "(vocals)", "[vocals]", "uvr", "mdx", "demucs", "spleeter",
  "voc_ft", "kim_vocal", "roformer", "lalal", "moises", "_vocals", "-vocals", or exactly "vocals") + a manual
  toggle (✂ per YOURS item in the reference menu; native setReferenceSplit; saved in the reference JSON as "split";
  older files fall back to the name).
- Auto-Edit with ref->split: want[] under kSplitLowHz (250 Hz) = the style target for your voice (styleTarget(style,
  f0)); refTail ignored (space follows the style, also for refWet); summary drops "and its space"; note SPLIT
  REFERENCE. Full-song warning now suggests UVR (Vocals only). Reference chip shows ✂ for a split reference.
- Test (test_reference.cpp +1): looksSplit cases; a synthetic split (HP 220 Hz x2, a 90 ms room) flagged split vs
  the same audio named "acapella": Body -3 dB vs -6 dB (split doesn't thin you out), presence the same (+-1 dB),
  reverb = style, note present.
- v0.41.0 CI green: Actions run 38278925346 (commit 6c29fda).

## v0.42.0 Throws (#8): echo / reverb wash on the last word of each line (2026-10-12)
- dsp/Throws.h/.cpp: watches the mono vocal (after inserts + voices) in 10 ms levels. A line = level > -50 dBFS, ends
  when 24 dB under the line's peak (or < -60) for 0.25 s and it lasted >= 0.8 s. Last word = back from the last loud
  block to the last dip 10 dB under what follows (<= 0.6 s). Late "send": the word (HP 250 Hz, 10 / 30 ms fades) is
  added into a random-access ping-pong line at the slot it would have been written in: age = now - t, k = age / D + 1,
  slot `age - (k - 1) D` back, gain fb^(k - 1) -> its echo lands at t + kD, on the beat (a repeat due before the line
  end was known is skipped). Feedback 0.45, LP 4.5 kHz in the loop, -8 dB while singing (next line). Wash = its own
  Reverb (2.8 s, 100 % wet) fed by the echo. Off -> echo fades 50 ms, wash rings out (kWashSeconds + 1 s), then
  reset = bit-exact. Time = the Delay's (division, bpm); echo off with Delay off, wash off with Reverb off.
- Measured (test): first echo -6.8 dB under the word (60 %, HP takes the 220 Hz fundamental), on time (nothing in
  the 0.3 s before), next repeat -8 dB on the other side, nothing thrown mid-line (40 ms word gaps), 4 lines -> 4 throws.
- Params dlThrow, rvThrow (0 - 100 %, Auto-Edit never writes them). UI: Throw knob on Delay (page now two rows) and
  Reverb; stats "+ throws"; faceFor: Throw before "Thr" (it got the +dB face). Quick Look "Line Throws" (10 looks).
  Meter ChainMeters.throws (not shown yet). Manual: module rows + Throws paragraph. Chains harness: ALL OK.

## v0.43.0 Smooth: resonance smoother (#9, soothe-style), in the Dynamic EQ (2026-10-12)
- Runs inside the Denoiser's STFT (no added latency; off in Record mode like Noise / Room; DenoiseParams.smoothPct =
  DynEqParams.smoothPct when the Dynamic EQ is on). Per frame, 800 Hz - 7 kHz, only while singing (frame level within
  30 dB of the 150 ms peak) and where power > 10 x the learned noise.
- Finding them (4 variants measured on a +10 dB Q 8 ringing peak at 3.15 kHz on the synthetic vocal AND on three real
  dry vocals, test-audio Don_Birthday / Don_Lysette / Gallas): per-frame tops vs their third-octave average barely
  acted (the window held the peak); vs 1/6 - 1/2 octave surroundings it took the peak down but also 2 - 4 dB out of
  the whole 1.25 - 6.3 kHz of REAL vocals (their formants look like resonances frame by frame) and 1.8 dB at 8 - 10 kHz
  (noisy top end; fixed by the 30 ms smoothed spectrum and the 7 kHz top limit); medians too weak. Chosen: the
  long-term spectrum (2 s while singing: vowels average out, a fixed resonance stays), harmonic tops (max within
  ~100 Hz) vs their average 1/6 - 1/2 octave either side; excess over 5 - 2 x amount dB, x (1 + 0.8 amount), max 9 dB x
  amount, applied while it rings (the smoothed level there at / over its long-term level, 0 .. 1 over -3 .. +3 dB).
  Attack one frame, release 60 ms, 3-tap smoothing across bins.
- Measured: the test peak's third-octave bump 5.9 -> 3.6 dB (40 %), 1.7 dB (80 %); synthetic plain vocal every band
  within 1.5 dB at 80 %; the three real vocals at 60 %: most third octaves within 0.5 dB, a few spots -1 .. -1.6 dB.
- Param dqSmooth (0 - 100 %; Auto-Edit doesn't write it). Meter ChainMeters.smoothDb -> "smooth" (stat "smooth -x dB").
  UI: Dynamic EQ page six across (cells 116 px): bands, meter, Smooth; frequencies + Sensitivity below. Learn + manual;
  Record-mode text lists Smooth. Tests: tests/test_smooth.cpp (2).
- v0.42.0 + v0.43.0 pushed together: CI green, Actions run 38283301876 (commit 5dac551).

## v0.44.0 Trap references from licensed packs (Cymatics Infinity) (2026-10-12)
- User sent two wormhole.app links (24 h; end-to-end encrypted, key in the URL fragment): downloaded with headless
  Chromium (Playwright, proxy 127.0.0.1:45699, "Download all files" -> zip; male 1.5 GB / 87 WAVs, female 394 MB / 37).
  Saved as mono MP3 V5 in test-audio/cymatics-infinity/{male,female}/ (54 MB, 124 files; commit c00e260 pushed first so
  they're safe) + labels.csv + README. None needed looping (39 - 405 s; the user had offered). Song keys from each
  song's full acapella (scratch wh/sungkey.py: harmonic sum, note histogram, major-scale sets): pack names right for
  14 / 15; Make Love ("A Maj") is A mixolydian (G natural). Stem keys kept per file.
- Measured (scratch: split_study for Auto-Edit's analysis, wh/tunedness.cpp rebuilt for the Pitch tag): every lead
  is SUNG (held 42 - 73 %), no rap in either set; wet leads tuned tightly but naturally (male centres 2.7 c, movement
  14 c, 9.9 - 19; female 3.0 / 15) = Natural (the Sample Snagger clips were Classic).
- ReferenceLibrary: "Male trap, melodic" = median of the 15 male wet leads (575 s, f0 220, s -2.0, punch 2.9, Natural);
  NEW "Female trap singer" = 6 female wet leads (219 s, f0 286, s -1.2 stored -2.0, punch 4.8, Natural); "Male trap rap"
  (Sample Snagger, 22 rap clips) REMOVED: no licensed rap to replace it; its name (and the older aliases) now find
  "Male rap, released songs". Still 15 built-ins. No built-in is Classic any more (manual text says so).
- Check on the user's vocals (scratch wh/refcheck.cpp): Male trap, melodic: EQ <= 7 dB, tone distance 3.5 -> 2.7,
  5.5 -> 3.8, 4.4 -> 3.3. Female trap singer on female dry leads: already 1.4 - 3.2 dB away, moves <= 3 dB.
- Remaining licence questions (before selling): MUSDB18 / MoisesDB groups (research data, measurements only); the
  Cymatics packs (royalty-free for music: ask Cymatics in writing about shipping measurements). Male trap RAP needs
  licensed rap acapellas from the user.
- v0.44.0 CI green: Actions run 38293055158 (commit c3bd839, + the Euphoria clips).
- User then sent 5 Cymatics "Euphoria" clips as trap rap (test-audio/cymatics-euphoria): 3 processed rap phrases (6.5 s
  voiced) + 2 sung chops: too little; looped, 4.1 / 4.2 dB from the old trap rap / released rap. Not used.

## v0.45.0 "Male trap rap" back, from Looperman acapellas (2026-10-12)
- User sent 5 Looperman acapellas "cleared for commercial use" + 1 female rap (test-audio/looperman, README has the
  per-file measurements and a licence-proof reminder). Voxology's own full-song check flagged "die slow" and "dope
  fein" (beat / 808 under them); UVR split (scratch lp/sep2.py) kept their low end: it's the voices (deep, f0 ~100,
  pitched down). Yardstick: the v0.30 22-clip trap rap bands (from git, unlicensed, NOT shipped): hook 2.6, dope
  (split) 2.7, faceshot 3.5, die slow 3.6, ugly eyes 4.2; median of hook + dope + faceshot 1.7 dB (Male rap, released
  songs 2.9). -> "Male trap rap" = that median (256 s voiced, f0 105, s -3.5, punch 5.0, Pitch Off), 16 built-ins.
- Their low end is extreme (100 Hz: +5.9 / -2.9 / -13.3 dB): new ReferenceProfile.lowFromStyle (built-in): Auto-Edit
  aims under kSplitLowHz at the style target (as for split references) + note LOW END FROM YOUR STYLE. Aliases "Trap
  rap, finished (male)" / "Male trap rap, wet stem" -> "Male trap rap" again.
- Female rap: one vocal (this is revolution: rapped, untuned, clean) -> not a built-in (one voice = one artist's tone);
  told the user to add it under YOURS (+ REFERENCE) and send 2 - 3 more.

- v0.45.0 CI green: run 38298482361 (commit 86ac392). Next idea offered: a rename button for YOURS references (today the name = the audio file name).

## v0.46.0 Voices "4th up" + built-in "Female trap rap" (2026-10-12)
- User spotted the empty slot in the Voice 1 / 2 grid: no 4th up (left out since v0.7, no reason recorded: just a short
  list). kHarmonyIntervals gains { "4th up", 3, 5 } at index 9 (appended, so saved projects / chains keep Unison = 8 etc.;
  host automation of hv1 / hv2 maps to 10 steps now). UI order rows: Off|Unison, 3rd, 4th, 5th, 8ve (up | down).
  Test: sung A3 in C major -> 4th up D4 293.7, 4th down E3 164.8.
- "Female trap rap" (FEMALE, Pitch Off): the user's own cut of lil woodie wood "this is revolution" (Looperman), the user
  asked for it as a built-in although it's one voice. Bands = its analyseVocal bands (not boomy: low end used), f0 288,
  s -0.7 -> -2, punch 4.9. Top 4 - 10 kHz ~8 dB brighter than "Female rap, rhythmic". refcheck on 3 Cymatics female dry
  leads: EQ up to +4.5 @ 5 kHz / +6 @ 8 kHz, tone distance 6.5 -> 3.3, 5.6 -> 5.0, 6.6 -> 6.1 dB. 17 built-ins.
- File: test-audio/looperman/Female_Trap_Rap_user-cut-of-this-is-revolution.mp3.
- v0.46.0 CI green: run 38309203335 (commit 3623d52).

## v0.47.0 The suite link: Mixology sees Voxology (2026-10-14)
- The user asked whether Voxology, Mixology and Masterology talk to each other; Mixology's M6 adds it. One named shared
  block per host process, "VoxMixMasterSuite.v1.<pid>": `dsp/include/suite/SuiteLink.h` + `dsp/src/SuiteLink.cpp`, THE SAME
  FILES in all three repos (Mixology DK7602/mixology is the master copy; change there, copy here, bump kLayout when the
  memory layout changes). Lock-free (seqlocks), heartbeats (kAliveMs 2 s), stale slots taken over by CAS on the heartbeat.
- Voxology publishes (processor timer, now 4 Hz; the old 1 Hz work runs every 4th tick): the track name (from
  updateTrackProperties), flags from the ChainParams + each module's isNeutral (processing = not bypassed, beat = BEAT mode,
  compressor = Compressor or Rider active, deEsser, reverb incl. Throw wash, delay incl. Throw echo, doubler / voices,
  pitch, eq (a band >= 0.5 dB), saturation, gate), aeStyle + 1 as the style, reverb / delay mix, and the compression
  lately (meters.suiteGr: -(peakGr + levelGr), held max, decays x0.9 per tick).
- Mixology (0.8.0) then: the track is a vocal (ad-libs if its name says so), Polish adds no second compressor / lead reverb /
  ad-lib delay where Voxology does that, a gold VOX tag (BEAT for BEAT mode) on its Tracks page.
- Voxology's bottom bar shows "· MIXOLOGY ✓" when a Mixology publishes its hand-off in the project (mixologyHere).
- Tests: tests/test_suite.cpp (same as Mixology's, minus its bridge hash check). Checked against the real plug-ins:
  Mixology's linkcheck loads Voxology.vst3 (optional 3rd argument), names the track "Lead Vox", sees it, its compressor and
  reverb once on, and nothing after removal.
- v0.47.0 CI green: run 38655919112 (commit a226824).

## Thread handoff (2026-10-15): "Voxology upgrades" thread -> "Voxology Auto Analyze" thread
- State: v0.47.0, CI green (run 38655919112, commit a226824; v0.47 = the suite link, done from the Mixology thread:
  dsp/include/suite/SuiteLink.h + dsp/src/SuiteLink.cpp, master copy in DK7602/mixology). ALL work since v0.26 is on branch
  claude/upbeat-faraday-iyzicv; claude/voxology is still at v0.25.0 + notes (offered to fast-forward it: 0 commits
  behind, no conflicts; the user hasn't answered yet - ask before touching it). Start from claude/upbeat-faraday-iyzicv.
- This thread: v0.32 - v0.34 Vocal Fit (Auto-Edit hears the beat, FIT LEVEL, Unmask card); v0.34.1 Honey Tune narrow
  windows; then the user's upgrade queue, all done: v0.35 Noise + Room, v0.36 mouth de-click, v0.37 Voices (8 voices,
  Stack, MIDI chords), v0.38 My Chains + Quick Looks, v0.39 Dimension, v0.40 Crew, v0.41 split-vocal references,
  v0.42 Throws, v0.43 Smooth (resonance smoother); references: v0.44 Cymatics Infinity trap (licensed packs),
  v0.45 Male trap rap from Looperman (lowFromStyle), v0.46 Voices 4th up + Female trap rap (one voice, very bright).
  17 built-in references.
- Lessons: licence first (Sample Snagger, MUSDB18 / MoisesDB audio stay out of the repo, measurements only; Looperman
  and Cymatics files the user cleared are in test-audio/); one voice = one artist's tone (say so in its "about");
  split / boomy sources: use the STYLE's low end; measure Pitch tags; never guess voice gender or key from file names.
- Open: Cubase test by the user of MIDI chords routing, the My Chains name box (typing), Throws timing; more female trap
  rap vocals would broaden "Female trap rap"; licence proof (Looperman page screenshots, Cymatics licence) before
  selling; optional rename button for YOURS references (name = audio file name today); claude/voxology fast-forward.
- Next thread: "Voxology Auto Analyze" - the user hasn't described it yet: ask what they want before changing code.
- User prefs (unchanged): short replies, plain language, honest, a plan with warnings; Actions link when green +
  Ctrl+J -> Keep; keep this file AND docs/MANUAL.md updated (MANUAL rule); no PRs; no model names in commits.

## v0.48.0 Auto Analyze (2026-10-15, "Voxology Auto Analyze" thread)
- User's ask: like Mixology's new Auto Analyze (Mixology v0.11, dsp/include/mixology/AutoAnalyze.h there): once Auto-Edit has
  run, Voxology should have an Auto Analyze option that keeps listening and offers edits in the Learn window as it picks up
  changes and new edit needs.
- Built: switch ON / OFF in the AUTO-EDIT REPORT tab (section AUTO ANALYZE, under the summary; saved with the project as
  state attribute "aeWatch", default off, not a host parameter). While on + a report with measurements + window open + song
  playing (not offline): AutoEditController reuses the capture buffers (states watching = 3 / checking = 4; getState() shows
  them as idle so AUTO-EDIT stays free). Every 12 s of voice (or 30 s total) a pool job runs analyseVocal + analyseBeat
  (~0.2 s) -> vox::findNewNeeds (dsp/src/AutoAnalyze.cpp) against the report's measurements; only if a need has modules to
  retune (or FIT LEVEL) does it run the full autoEdit (~12 s CPU on 14 s of audio, background) with the current style /
  intensity / reference. Needs: clip, level (4 dB), noise (6 dB, above -70), low (rumble +6 dB / lowest note 3 st lower),
  sib (+3 / -4 dB), tone (3 dB, 3-band smoothed, 120 Hz - 10 kHz), dynamics (punch 2.5 / range 4 dB), beatnew, beatlevel
  (1.5 dB), yourvocal. Each = a Learn card in the usual NEED / STEP format + "APPLY sets (now -> new)" list (the fresh
  Auto-Edit's values for that need's modules, kept when >= 3 % of the knob's range; band frequencies only when the band is
  in use; Output = fresh output + fitLevel) + APPLY (takeUndoSnapshot(false): UNDO puts it back, report stays) / DISMISS
  (that key hidden until the next Auto-Edit) / GOT IT (advice-only). Cards merge by key (newest reading), stay until applied
  or dismissed; a need the current settings already cover gives no card. Tab reads "REPORT · n NEW". Cards aren't saved.
- Report JSON now also keeps analysis.heardGaps / clipped / rumbleDb / f0Low / punchDb and beat.yourVocal (older reports:
  those checks are skipped). Meters frame: aaState (0 off, 1 needs Auto-Edit, 2 listening, 3 checking, 4 paused), aaProgress,
  aaVersion; native functions getAutoAnalyze / setAutoAnalyze / applyAutoAnalyze / dismissAutoAnalyze (mock.js has them).
- Tests: tests/test_autoanalyze.cpp (4 cases: no needs on the same vocal / small changes, every kind with its modules +
  note format, older reports skipped, real analyseVocal: same take quiet, hotter + noisier take flagged). UI checked in
  headless Chromium with mock.js (served over http with JUCE's javascript/index.js copied to juce/).
- Honest limits (told the user): it listens to the raw vocal, so it doesn't judge the user's own knob changes; a louder
  hook is normal (the card's NEED says so); APPLY retunes for that part, not the whole song; Cubase test still needed.
- v0.48 CI green: run 38752042630 (commit 8e14283; Windows build + tests + pluginval 10 + VST3 validator, ASan/UBSan tests).
  Next: the user's Cubase test of Auto Analyze (switch on after Auto-Edit, play a louder / noisier part, APPLY, UNDO).

## v0.49.0: one song style for the trio (2026-10-15, done from Mixology's "Mixology part 2" thread)
- User (in the Mixology thread): one style list for all three (Mixology's 14 genres / 75 styles), a pop-up picker in
  each, a change in one changes all in the project. "yes go ahead, do it here". Also: all three keep Auto Analyze on
  across sessions (v0.48 already saves aeWatch + the report, so it does; reports from before v0.48 need one Auto-Edit).
- suite/SuiteLink.h + .cpp (master copy in DK7602/mixology), kLayout 2: StyleSlot + StyleInfo + SongStyle (pick, sync,
  save/restore "key|name|pickedAt|from", leave). The newest pick wins, also after reopening. tests/test_suite.cpp = the
  same file as Masterology's, with the new song-style case.
- plugin/ui/mixstyles.js: Mixology's list, THE SAME FILE IN ALL THREE (keys never change).
- dsp/include/vox/SongStyle.h: vocalStyleFor(key) -> aeStyle index (hip hop Rap, hard trap Trap Lead, melodic trap /
  plugg / reggaeton / afro Melodic, R&B, pop Pop, hyperpop Robot, rock / country / gospel Natural Singer, folk Folk...).
  tests/test_songstyle.cpp checks all 75 keys of mixstyles.js map (VOX_UI_STYLES).
- Processor: songStyle (styleLock), vocalStyleMine (saved "vsMine"; a project from before "songStyle" existed counts
  as mine, so its vocal style never changes), pickStyle(), publishSuite() syncs; an adopted / picked style calls
  suggestVocalStyle(): aeStyle = vocalStyleFor(key) unless mine or Beat mode. Editor: native pickStyle,
  setVocalStyleMine; frame.songStyle {key, name, from, version, vocalMine}.
- UI: SONG chip on the STYLE label line (.h-label-row / .song-chip), #song-picker (the manual's look: genres left,
  styles right); the STYLE arrows call setVocalStyleMine(true). mock.js: Mixology picked Hip Hop - G-Funk.
- Manual: top-bar table (STYLE, SONG chip) and With Mixology and Masterology.

## v0.49.1 Header: SONG / STYLE / REFERENCE as three equal pills (2026-10-15)
- User (Cubase screenshot, v0.49.0): the SONG chip was too small; stack style, Auto-Edit target and reference as equal-sized
  pills, all three pop-ups. Now .style-pill x3 in .g-style (236 x 31 px, label left, value, caret): SONG opens the song
  picker, STYLE opens a ref-menu-style list of the 8 styles with a one-line "about" each (picking one = vocalStyleMine, as
  the arrows did), REFERENCE opens the reference menu (the separate ✕ is gone; "No reference (use the style)" in the menu).
  Old .picker / .song-chip / .h-label-row CSS removed. Manual updated (top bar, quick start, references, suite section).

## v0.49.2 No song picker in Voxology: STYLE follows the song from Mixology / Masterology (2026-10-15)
- User asked "aren't song and style the same thing?"; agreed option: drop the SONG pill from Voxology (the song's style is
  picked in Mixology or Masterology; Voxology still receives it over the suite link and suggests the vocal STYLE).
- UI: two pills (STYLE, REFERENCE; 236 x 38 px). The STYLE list starts with "Follow the song: <style>" (Song: <genre -
  style>) when a song style is known, then "OR PICK ONE FOR THIS TRACK" and the 8 styles (the suggested one tagged "the
  song's pick"); with no song style a hint says to pick it in Mixology or Masterology. Follow the song =
  setVocalStyleMine(false), which now calls suggestVocalStyle() (PluginProcessor.h). Meters frame songStyle gets
  "suggest" (vox::songstyle::vocalStyleFor). #song-picker section, its CSS and openSongPicker removed; mixstyles.js stays
  (names; tests/test_songstyle.cpp). Native pickStyle kept (unused by the UI) for the suite. Manual updated.

## v0.50.0: your DAW, shared, and "recorded too hot" told to Mixology (2026-10-15, from Mixology's "Mixology part 2" thread)
- User: a DAW line in each plug-in's settings; pick the DAW and the Learn windows give that DAW's ways to fix things;
  changing it in one updates the rest. Also: Mixology's Auto Mix should say when Voxology found the vocal recorded too hot
  (the two reports looked like they conflicted: Voxology = recording peaks before any plug-in, Mixology = the balance).
- suite/SuiteLink.h + .cpp (master in DK7602/mixology), kLayout 3: Choice {style, daw} with one ChoiceSlot each
  (shareChoice / readChoice / leaveChoice; shareStyle etc. are wrappers); SharedChoice(from, Choice) with
  SongStyle = SharedChoice; dawFromHostPath(JUCE PluginHostType::getHostPath()) -> "cubase" (+ Nuendo), "studioone",
  "fl", "ableton", "reaper", "bitwig", "logic", "other"; dawName(). VocalInfo: flags recordedHot / recordedClipped +
  recordedPeakDb, clippedSpots. tests/test_suite.cpp: two new cases (same file in Masterology).
- plugin/ui/daws.js: THE SAME FILE IN ALL THREE: DAWS list + phrasebook (clip, mixer, master, loadOnMaster, clipGain,
  automate, sidechain, midiToVoxology, monoTrack, toMono, declipper, loopOff, rescan, exportDepth, trackOutput, and
  Mixology's monoMeter, monoBusFix, outputsStereo, sendHow, linkAfterVoxology, manyAtOnce, monoLows, noFaderLink);
  say(daw, phrase), fillDaw(text, daw) for {daw} / {daw:phrase} tokens. Mixology's tools/dawcheck checks every phrase
  has words for every DAW and every token exists (run it on this repo too: node <mixology>/tools/dawcheck/dawcheck.mjs
  plugin/ui/daws.js dsp plugin).
- Engine text (AutoEdit.cpp, AutoAnalyze.cpp) uses tokens; app.js: D() / para() / list() / tip() fill them, and the
  report / Auto Analyze note parsers. DAW = {key, picked, detected, from}; the bottom bar's #daw-select ("Found: X" =
  "" = back to the one found). Processor: daw (SharedChoice, styleLock), setUnpicked(detected) at start, pickDaw(),
  synced in publishSuite, saved as "daw" only when picked; frame.daw {key, picked, from, detected}.
- publishSuite: recordedPeakDb / clippedSpots from AutoEditController (parsed from the report's analysis peakDb /
  clipped in setReport); flags recordedHot (peak > 0) and recordedClipped (>= 3 spots), the TOO HOT / CLIPPED rules.
- Bottom bar: meter bars 170 px, readouts 156 px, status never shrinks, so the DAW pick fits on one line.

## v0.50.1: Cakewalk (BandLab) in the DAW list (2026-10-15, from Mixology's thread)
- User: "add bandlab to the DAWs list". BandLab's web studio can't host plug-ins; added "cakewalk" (Cakewalk by BandLab,
  Sonar) to daws.js and SuiteLink.h (dawFromHostPath / dawName, tests). No layout change.
- CI green: run 38806349818 (832610a; includes v0.50.0, whose own run was cancelled). Download: its Voxology-Windows.
- CI: v0.49.2's run (and v0.50.0's) were cancelled by the next pushes from the Mixology thread; v0.50.1 run 38806349818
  (commit 832610a, includes v0.48 Auto Analyze and v0.49.2's STYLE pill) is fully green (Windows + pluginval + VST3
  validator, ASan / UBSan tests).

## v0.50.2 Power button removed from the top bar (2026-10-16)
- User: Voxology's own power button looked out of place; the DAW's plug-in window has one. Removed #bypass / .power from
  the header (the wordmark now ends the bar). The "bypass" parameter stays (older projects, automation): when it's on the
  footer status reads "BYPASSED · CLICK TO SWITCH ON" (#status.bypassed, warn colour) and a click turns it off. Manual:
  top-bar table row "Bypass" points to the DAW's power button.
- v0.50.2 CI green: run 38847590331 (commit 8157917).

## v0.50.3 Sonicology (2026-10-16, from Mixology's "Mixology part 2" thread)
- Company name Sonicology (plugin + honeytune CMakeLists COMPANY_NAME); the manual says Voxology is part of the
  Sonicology suite. The suite installers are built in the Mixology repo (Actions -> Sonicology suite), which also
  builds Voxology for macOS (VST3 + AU).
- daws.js synced with Mixology 0.18.0 (faders in FL Studio and Ableton Live; the same file in all three).
- v0.50.3's own CI was cancelled; the next run (aa09d6d) caught the manual's "for example VOXOLOGY v0.50.2" line: fixed.

## v0.51.0 Pitch: a steadier hard tune (2026-10-17)
- User test: the same section tuned at Amount 100 / Retune 0 in Voxology, Cubase Pitch Correct and Waves Tune Real-Time
  ("pitch correct and waves are way smoother"), as full mixes, then acapellas, then the raw vocal (sung off-key on purpose
  for the robot effect). Files only in the session scratchpad (the user's audio; not in the repo).
- Measured (harmonic tracker + Voxology's own YIN tracker, outputs aligned to the raw): wobble inside held notes raw 15 c,
  Voxology export 14 c, Cubase 4.5 - 7, Waves 2 - 5; time > 30 c off a note 20 % vs 7 - 11 %. Running the engine on the raw
  showed the export matches Classic, D major notes (= Cubase / Waves' notes), Retune ~10 - 20 ms (median 3.9 c from it),
  not 0 (asked the user to check the knob). Also: the Voxology vocal was ~55 - 57 ms late in both exports (= its full
  latency at 44.1 kHz: Cubase didn't compensate; told the user to check Constrain Delay Compensation / REC toggles; cause
  not found).
- Root cause of the remaining gap at a true Retune 0: the live detector, not the shifter (the same PSOLA driven by an
  independent pitch line reached 2.7 c, Waves 2.2). Fixes in PitchCorrector::analyse: (1) the NCC refine reads 2 - 3
  periods (up to 20 ms; one period followed each glottal cycle's jitter), stamped at the middle of what it read;
  (2) the median of three is stamped at the middle reading's time (rawT; it was stamped "now": ~3 ms late on moving
  pitch); (3) Natural's new-note wait / cooling / onset averaging scale with Retune: <= 5 ms: 10 ms / 40 ms / 80 ms,
  >= 20 ms: the old 45 ms / 0.15 s / 0.25 s (wide-vibrato test at 25 ms still passes).
- Results at Retune 0: detector error vs reference median 3.3 -> 1.2 c (p90 18.5 -> 6.4), time offset -4.5 -> -1.0 ms;
  user's raw, Robot: wobble 6.0 -> 3.4 c, off-note 10.2 -> 7.0 % (Waves 7.0 %). hardtune audit (wrong-note time, Robot):
  Gallas 17.4 -> 8.8 %, Schaf 24.0 -> 12.2 %, Don 9.0 -> 5.4 %; Natural blips >= 40 ms 58 / 62 / 108 -> 13 / 7 / 33.
  live_pitch_audit at 25 - 60 ms: same or better everywhere (shifter err 1.5 -> 1.0 c, fewer jumps / flips). CPU +0.2 -
  0.5 % of a core. New tests: readings' time stamps on a glide, a hard tune flat on a rough (0.5 % jitter) voice (was
  18 c of wobble, now ~1.6), Natural at 0 / 5 ms takes each 120 ms note within 35 ms. Learn: "WANT THE ROBOT SOUND?" tip
  (Natural, Amount >= 90, Retune <= 10 ms). REC tooltip / Learn now say ~6 ms instead of ~55 (was "33").
- Tools used (scratchpad, not kept): hardtune_audit (vs an ideal hard tune), deterr (live readings vs a reference line),
  an oracle Guide driving the shifter with an external pitch line. Next: the user's A/B of the same section again.
- v0.51.0 CI green: run 39001452817 (commit e15bd4d), ~29 min.

## v0.52.0 The full audit + suite link 4 (2026-10-17, from Mixology's "Mixology audit" thread)
- User: "run a full audit on Mixology ... After Mixology we'll do the same with Voxology and Masterology." Five parallel
  reviews (audio thread, Auto-Edit engine, UI, plug-in / threads, suite + docs), then fixes by area (helpers on
  branches audit-audio, audit-engine, audit-ui, merged here). Released with Mixology 0.21.0 and Masterology 0.29.3.
- Suite link layout 4 (SuiteLink.h / .cpp, same files in all three, Mixology is the master copy): Mixology answers
  each vocal (VocalAck: matched / noLink / noName / sharedName / notVocal / beatTrack, balancesLevel, heard + vocalDb /
  targetDb), tied to that slot claim (generation) and track-name hash. Voxology: mixologyNow() -> frame.mixology ->
  footer MIXOLOGY ✓ / ADD LINK / RENAME TRACK / NO TRACK NAME / NOT A VOCAL THERE (+ FIT LEVEL line when Mixology moves
  the fader). The beat key (KeyShare) goes through the link's KeySlot (was setenv: not thread-safe on macOS).
  Reverb / delay count for Mixology from 5 %; "recorded too hot" clears after 20 s of clean voice; processing flag off
  while the DAW bypasses Voxology.
- Audio: the DAW's bypass (processBlockBypassed) = Voxology's own bypass (delayed dry, both sides, 20 ms glide;
  JUCE's default played ~58 ms early: the user's "55 ms late" A/B), NaN / inf no longer silences until the next play,
  64-bit sample clocks (Throws, de-click), no click switching modules off, tail 60 s, REC switches without a reset on
  the audio thread, MIDI notes released in BEAT mode, Auto-Edit buffers only while listening, closing a project
  cancels a running Auto-Edit.
- Honey Tune: no silent blocks when a render lands, exports wait for it, long takes don't crash ("too long" status),
  project values checked, how to open it per DAW (status line), auval aufx Hny1 Voxa.
- Auto-Edit: a failed try keeps the last report (+ failed {summary, tip}), Key MANUAL kept, UNDO only what Auto-Edit /
  APPLY / a chain changed, stale checks dropped, clip watch: no false "clipped" on 16-bit, notes that change the level
  say to run Auto-Edit again (live TOO HOT / CLIPPED RECORDING tips too), Unmask keeps the beat full in a long break
  (slow vocal level, bands within 30 dB). Behaviour changes to listen for: Pitch goes by held notes (< 25 % held = off
  in every style but Robot; Trap Lead gets a PITCH OFF FOR RAP card; the user's Gallas / Schaf rap read 11 - 14 %), a
  reference moves the de-ess "s" target at most 3 dB (Gallas + "Female singer, warm" 93 -> 73 %), the spectrum reads
  the same at any rate (FFT grows with the rate, partial bins, DC removed: 125 - 250 Hz moved up to 2.5 dB at 48 k), a
  full-song check counts only 40 - 100 Hz (-15 dB), QUIET RECORDING is a calm card (clip gain up, AUTO-EDIT again),
  silent phrase tails read as dry.
- Plug-in: the 74 parameter pointers resolved once (attach), not by name each block. tools/linkcheck/hostcheck.cpp
  (vox_hostcheck, local only, off by default): the real processor driven like a DAW (bypass, REC switch, MIDI in BEAT).
  Audible: Delay / Reverb off fade in ~30 ms (no ring-out), the DAW's bypass glides 20 ms, a REC switch ~40 - 60 ms
  crossfade (short smear), 60 s tail (hosts may process silent tracks longer). De-Esser, Dynamic EQ, Saturation still
  jump when switched off (not in the audit).
- Threads: chain name / unmask source under styleLock, Auto-Edit restore on the message thread, gestures for every
  change Voxology makes itself, AU track name via callAsync.
- UI: dots / cells click the right module, knobs (wheel, arrow keys, one undo step per move), MY CHAINS name on open,
  DAW words everywhere, menus fit small windows, older macOS fallbacks, no false CHROMATIC KEY, REC tooltip, keyboard /
  screen readers, failed Auto-Edit banner, mock.js covers every native function.
- Build: build.yml packages Voxology-Windows (VST3 + docs/INSTALL.txt) and runs auval (aumf Vox1 Voxa, aufx Hny1 Voxa)
  on the Mac job. README rewritten (13 modules). Manual: install, MIXOLOGY states, minimum versions, Honey Tune per DAW.
- v0.52.0 CI green: run 39078738782 (after a test fix: MSVC's std::normal_distribution draws other numbers than GCC's,
  so tests/Signals.h now uses a portable Box-Muller generator). In the Beta 3 suite installers (Mixology run 39075478035).

## v0.52.1 With the Masterology audit (2026-10-18)
- Released with Masterology 0.29.4 and Mixology 0.21.1. SuiteLink.h (layout stays 4) gains suite::Presence and
  suite::dawFromHost: Voxology joins the link at prepareToPlay and leaves at releaseResources (vocal slot, shared style
  / DAW, beat key), so an inactive project neither takes another song's style nor shows in Mixology; "Found: <DAW>" is
  a fresh pick; a preset follows the project's style (followLiveChoice); the DAW also from JUCE's host name.
- JUCE's index.js served with its private class method renamed (macOS 11 / Safari 14 couldn't parse it: no UI there).
- daws.js: realtimeExport (the same file in all three). Mac CI: auval needs Apple's success line.

## v0.53.0 No plug-in feedback loop (2026-11-03)
- The user asked whether Voxology, Mixology and Masterology's Auto Analyze could chase each other. Audit: nothing
  applies by itself (every suggestion waits for APPLY); Voxology listens to the raw vocal (first slot, before
  processing), Masterology to its untouched input. The one loop: Mixology's Balance / Auto Mix split a vocal-level fix
  half on the vocal faders, half on the music faders; the music feeds Voxology's side-chain post-fader, so Voxology's
  Auto Analyze offered THE BEAT IS LOUDER / QUIETER HERE (Output), Mixology answered back, and so on (halving each round).
- Fix: Voxology leaves the vocal's level to Mixology when Mixology's answer is matched + (balancesLevel or heard)
  (`VoxologyAudioProcessor::levelByMixology`): findNewNeeds (..., levelByMixology) drops "beatlevel" and FIT LEVEL from
  "beatnew" (Tone EQ + Compressor still), AutoEditController::setLevelByMixology removes those cards / Output moves on
  the spot, the report's FIT LEVEL button is replaced by the MIXOLOGY line (frame.mixology.ownsLevel; a FIT LEVEL
  pressed before keeps PUT OUTPUT BACK). Test: "Auto Analyze: when Mixology sets the vocal's level...".
- With Mixology 0.24.0 (publishes suite::MixInfo::changing while it changes the mix) and Masterology 0.30.0 (Auto
  Analyze waits, drops its edits and listens afresh). SuiteLink.h gains only that flag bit: layout stays 4.

## v0.54.0: Honey Tune audit 2 (2026-11-06; released as Voxology 0.54.0 with Mixology 0.25.2)
- User: Voxology + Honey Tune on the chorus vox; "tried to fix a couple wobbly sounding vocals in honeytune but nothing
  helped". Answers relayed: Voxology's 01 Pitch was ON (style Folk: Natural 50 ms, Humanize 60, Amount 70, F minor from
  the beat on its side-chain); they only MOVED notes (never touched DRIFT / VIBRATO); switch was on Tuned; Honey Tune's
  KEY showed Auto with SCALE "Chromatic".
- Measured (tools/audit/honey_wobble_audit.cpp; synthetic wobbly line 2 - 7 Hz 20 - 80 c + drift, and the test-audio vocals):
  the engine flattens fine when asked: DRIFT 0 + VIBRATO 0 22.4 -> 1.0 c rms (p5-p95 72 -> 3); real vocals 24 - 45 ->
  3 - 8 c. Moving / snapping keeps the wobble (by design). KEEP DRIFT 0 alone did nothing (22.4 -> 22.7: the 360 ms
  moving average's side lobes made a 3.5 - 5 Hz wobble deeper); now a Gaussian split (sigma 75 ms, ~2.5 Hz): 22.4 -> 17.3.
  Steady notes moved +2 / -3: 0.9 - 1.0 c rms, level flutter 0.22 - 0.40 dB (input 0.30): the shifter adds no warble.
  Stereo sides rendered alone: 0.87 c apart, side/mid unchanged. Voxology Pitch after a flat Honey Tune render, same key:
  no wobble back (1.0 c, all styles). Different key (the user's case: Honey Tune Chromatic, Voxology F minor Folk): every
  note outside F minor pulled 64 - 70 c away from where Honey Tune put it (3 of 8 in the test line).
- Key bug: a vocal Voxology that hears the beat on its SIDE-CHAIN never shared it (only BEAT mode did): Honey Tune fell back
  to the voice (unsure -> Chromatic). And Honey Tune's SCALE combo always read "Chromatic" on Auto. Fixed: keyshare::offer
  (side-chain key too; a different fresh key from another Voxology only replaced when 0.1 surer), SCALE shows "Auto: F Minor".
- One tuner at a time: vox::honeylink (dsp HoneyLink.h/.cpp, Voxology's OWN shared block "VoxologyHoneyLink.v1.<pid>";
  SuiteLink.h untouched). Honey Tune publishes the names of tracks (ARA region sequences) with its clips (only while a
  playback renderer is prepared; waits 2 quiet polls); Voxology publishes its track hash, Pitch state and key + source.
  Match by track name (unnamed / shared names: never acted on, warned). Voxology's Pitch rests (chainParams.pitch.enabled =
  false; also in the suite flags), un-rests 3 s after Honey Tune is gone; TUNE HERE ANYWAY / LET PITCH REST in 01 Pitch's
  Learn (state attribute "pitchAnyway"); footer PITCH RESTS; Auto-Edit leaves pt* params alone (settings.honeyTunesTrack).
  Honey Tune's status line: "Voxology's Pitch rests on this track" or a red warning; Auto key order now: picked > project >
  the Voxology on this track (beat / manual) > Voxology's beat key > voice (sure) > that Voxology's voice key.
- Honey Tune UI (look unchanged): the line in a cell is what will PLAY (soundingLine: steadied notes draw flat; it used to
  draw the sung line whatever DRIFT / VIBRATO said); the note line says "wobbles N cents: NOTE DRIFT + NOTE VIBRATO at 0
  make it steady (moving it keeps the wobble)" / "steadied: wobble N -> M cents"; an edit made on Original switches to Tuned.
- NOT verified (no DAW here): that Cubase names ARA region sequences with the track name (Voxology's name comes from VST3
  IInfoListener); if it doesn't, nothing rests and Honey Tune shows no Voxology line (the manual says to switch Pitch off).
- Commits on honey-audit: 74aa50a (the line shows what plays; Gaussian drift split; audit tool), 81e7935 (Pitch rests with
  Honey Tune, key sharing from the side-chain, SCALE "Auto: F Minor", status / note lines, manual), 5d2ee49 (tracks read
  from the timer only). 170 engine tests (Release and ASan / UBSan).
  Voxology + Honey Tune (VST3) and HoneyPreview built Release on Linux; Voxology UI checked in headless Chromium with
  mock.js ?honey / ?honey=shared; Honey Tune with HoneyPreview (new env: HONEY_BEAT, HONEY_VOXOLOGY, HONEY_STEADY=n).
- Open ideas: a wobbly note can split into 2 cells (contiguous neighbours < 1 st apart: Don 62 / 332 notes, Don & Lysette
  56 / 204); merging needs care (saved edits are keyed by note start). A one-click "Steady" button was not added (look locked).
- Released: Voxology 0.54.0 = 73856bc; Build & Test 42238110260 green (Windows + ASan/UBSan); Sonicology Beta 13 = Mixology run 42238119394
  (Sonicology-Windows + Sonicology-macOS, with Mixology 0.25.2 and Masterology 0.30.1).
- Verified by the user in Cubase Artist 14 (Windows, Beta 13): PITCH RESTS shows on the chorus vox with Honey Tune on it,
  so Cubase names Honey Tune's ARA region sequences with the track name and the match works there.
- Also verified by the user (Beta 13, Cubase): Honey Tune's SCALE shows "Auto: F Minor" (the key from Voxology's
  side-chain), and the wobbly chorus notes sound steady with NOTE DRIFT + NOTE VIBRATO at 0. Honey Tune audit 2 closed.

## Sonicology Rack, stage 2 (started 2026-11-16; Mixology's RESUME-HERE "NOW: Sonicology Rack, stage 2" leads)
- Step 1 (the plumbing: requests from a Rack view to the plug-in that owns a module) built in Mixology; RackLink.h /
  .cpp / test_rack_link.cpp copied here unchanged (layout 2; Unit gained lock + generation with defaults, so
  publishRack and Honey Tune compile as they are). [rack] tests pass here. Step 3 wires serve() into publishRack and
  Honey Tune (lock while Auto-Edit runs).
- Step 2 built (2026-11-16): every Rack knob names its parameter (Value::key = the id in plugin/Params.h; steps for
  choices), modules switchable (switchOf: "vox.comp" -> "cpOn"); vox::rackunit::fromKnob() turns the Rack's 0..1
  back into the parameter value (one knob table, kKnobs, places and reads back); Honey Tune: snap / drift / vibrato
  (honeyui::rackSet), Key / Scale shown only. Tests check every key exists in Params.h.
- Step 3 built (2026-11-16), Voxology 0.56.0: the Rack's knobs and switches work here. applyRack (fromKnob /
  switchOf -> plugin/RackHost.h, shared: one host gesture per drag), rackLock (Auto-Edit listening / analysing), a
  25 Hz rackTimer while a Rack is open (main timer 4 Hz), rackRequest / rackAnswer native functions, app.js passes
  request / answer to the Rack. Honey Tune: serveRack (10 Hz while a Rack is open; applies a drag where it stops,
  Snap / Drift / Vibrato are its settings for all its clips). Manual's Rack section updated; window label v0.56.0.
  Not in a DAW yet; Beta 16.

## NOW: Sonicology Rack, stage 1 (planned 2026-11-14; steps 1 - 3 built 2026-11-15; next: step 4)
- The plan lives in Mixology: docs/rack/RACK-PLAN.md (branch claude/mixology), with the concept art in docs/rack/concepts.
- A view inside all three plug-ins (a RACK button on Voxology's top bar, beside MY CHAINS in the row under INTENSITY: the
  only change to its locked look; the top and bottom bars have no free space) that shows every Sonicology plug-in's modules per track and how they work together. Voxology's part
  in stage 1: publish its 13 cells (state, summaries, knob values, EQ bands, meters) and Honey Tune on its track into
  the new shared block RackLink (same files in all three), serve the shared rack.js / rack.css, the RACK button.
- Step 2 done (2026-11-15): dsp/include/suite/RackLink.h, dsp/src/RackLink.cpp, tests/test_rack_link.cpp copied from
  Mixology (the master copy; the suite's shared-files job checks they match), in this repo's dsp library and tests.
  Nothing in the plug-in used them in step 2.
- Step 3 done (2026-11-15): dsp/include/vox/RackUnit.h + src/RackUnit.cpp (the 13 cells, the Beat Listener; tests in
  tests/test_rack_unit.cpp), published from VoxologyAudioProcessor::publishRack (timer; its own meter copies, the vocal's
  spectrum while a Rack watches; starts / stops with prepareToPlay / releaseResources). Honey Tune publishes itself:
  HoneyDocumentController::publishRack, one Rack entry per track with its clips (honeyui::RackTrack / rackModule in
  HoneyView.h, tested). Next: step 4 (the RACK button beside MY CHAINS, serve rack.js / rack.css / art, getRack()).
- Step 4 (2026-11-16): the RACK pill beside MY CHAINS (index.html, styles.css #rack, app.js), getRack / getRackTheme /
  setRackTheme in VoxWebEditor.cpp (rack::viewJson; opens on this track via rackTrackHash()), rack.js / rack.css /
  ui/rack/ copied from Mixology (the master copy; shared-files job), mock.js answers the Rack in the browser preview.
- Voxology 0.55.0 (2026-11-16, step 5): the manual's "Sonicology Rack: your whole suite in one view" section, version,
  README. Goes out in Sonicology Beta 14 with Mixology 0.26.0 and Masterology 0.31.0.
  Beta 14 built 2026-11-16: Mixology's Sonicology suite run 43876865629 (label "Beta 14", version 0.14.0), all green.
- Voxology 0.55.1 (2026-11-16, Beta 14 feedback: light liquid glass flat, knobs appearing / disappearing, the Rack slow): the
  shared rack.js / rack.css / light liquid art / RackLink from Mixology (details: Mixology's RESUME-HERE), getRack(track)
  asks only for the shown track's details. Goes out in Sonicology Beta 15 with Mixology 0.26.1 and Masterology 0.31.1.
  Here also: the honey link's kAliveMs 8000 and kHoneyHoldMs 10000 (Pitch no longer flips ON / RESTS when Cubase's
  window thread stalls).
  Beta 15 built 2026-11-16: Mixology's Sonicology suite run 43896548580 (label "Beta 15", version 0.15.0; Mixology
  0.26.1 89c9c01, Voxology 0.55.1 d32231c, Masterology 0.31.1 6f9ab1e), all green, both installers. Build & Test:
  Mixology 43896414539 green; Voxology 43896452035 and Masterology 43896463325 green on Windows (+ UI smoke), their
  ASan jobs ran on after. Next: the user checks the Rack again in Cubase.
- Voxology 0.57.0 (2026-11-17, Sonicology Beta 18: the Rack audit's fixes, docs/rack/AUDIT-2026-11-17.md in
  Mixology): shared RackLink layout 3 / RackHost.h / rack.js / rack.css from Mixology (details: Mixology's
  RESUME-HERE). Here: a 25 Hz Rack timer only while a Rack shows this vocal (`rk.shows`), details only then;
  applyRack takes Change::reset (setDefault); Honey Tune resets too (honeyui::rackReset); getAutoAnalyze /
  getAutoEditReport / listReferences / listChains / getReference return objects (rack::host::jsonObject; app.js
  jsonText() makes them text again): JUCE escapes long native-function text in time that grows with its square;
  getRack returns base64; the window grows while the Rack is open (rackWindow native). RackUnit.cpp: Value's
  missing initializers (a warning). Tested here: [rack], [manual], the full suite; editors compiled against JUCE.
- Voxology 0.58.0 (2026-11-17, Sonicology Beta 19, the user's order: "listen to what's removed, Air, FET / opto"; the
  user is away and said "keep building, once you finish a version move on to the next"):
  - LISTEN: `vox/Listen.h` (listen modes 1 Cleanup, 2 Dynamic EQ, 3 De-Esser; ListenMix ported from Masterology's
    Monitoring.h: arm, measure, 15 ms fades, "hear it" gain toward 12 dB under the vocal, max +30 dB). VocalChain forms
    the take-out: the Denoiser's from its own spectra (setListen 1 = Noise + Room, 2 = Smooth; an extra IFFT only while
    on), the later stages' as input minus output; the early part waits Pitch's latency, all of it Saturation's, so it
    lines up. Only on B; A / bypass fade it out. Processor: `listenRequest` (not a parameter), forced 0 offline and on
    the beat, reset when the editor closes; MATCH doesn't learn B while listening. UI: LISTEN chip next to ON on
    Cleanup / Dynamic EQ / De-Esser; opening another module follows it there or stops it; the line by the name says
    what plays and the gain. Test: normal + listened = original (1e-6) for all five cases.
  - Compressor Style (`CompStyle`, param `cpStyle`, default Clean = the original): FET (peak detector, 0.2 ms up /
    50 ms down, 0.8 ms gain attack, 50 - 400 ms release, 2 dB knee), Opto (RMS, 10 dB knee, half the reduction
    releases in 60 ms, half over 0.5 - 3 s). Auto-Edit: FET for Trap Lead / Rap, Opto for R&B / Folk / Natural Singer
    (kCompStyleOf), with a report line. The Compressor page is now two rows (7 cells).
  - Air (Saturation, param `saAir`): x^2 + 0.5 |x| of the top (above 3.5 kHz, normalised by its envelope), kept above
    8 kHz (4th order), x kAirMax 1.0, a quarter on an "s"; in the 4x path with the curve's residual (one set of filters
    down). First tries (Chebyshev T2 / T3, kept above 5 kHz) cut the existing 5 - 8 kHz (the odd term's copy, and
    products landing on the voice's own harmonics): measured, then fixed. Auto-Edit: kAirOf per style x 0.6 / 1.4 by
    intensity, none with a reference. Measured: Air 60 % +4 - 6 dB at 12 - 20 kHz, 100 Hz - 2 kHz unchanged; a 9 kHz
    tone's alias > 50 dB under its 18 kHz harmonic.
  - Rack: Style and Air are values in the Rack (RackUnit kKnobs cpStyle / saAir); rack.js catalog text (shared file).
- Voxology 0.59.0 (2026-11-17, Sonicology Beta 20): the Rack's BYPASS reaches Voxology's own bypass (Change::power in
  applyRack); Honey Tune refuses power (no bypass of its own). Shared RackLink / rack.js / rack.css from Mixology (the
  Rack's UNDO / REDO, A / B, BYPASS: Mixology's RESUME-HERE). Manual: the Rack's top-bar tools.
- Voxology 0.60.0 (2026-11-17, Sonicology Beta 21: more reverb and delay character): `ReverbParams::type` (param
  `rvType`: Plate = the original, Room 0.5x lines + early reflections 0.35, Hall 1.6x + more diffusion, Chamber 0.75x +
  ER 0.2; lines allocated for 1.6x; a type change waits for the tail to fade (wet < 0.001), then reshapes) and
  `DelayParams::character` (param `dlChar`: Clean = the original, bit for bit; Tape: wow 0.7 Hz 0.18 % + flutter 5.5
  Hz 0.06 % of the time, tanh 1.3 in the loop, 150 Hz HP in the loop, top capped at 7 kHz; Analog: drift 0.35 Hz
  0.08 %, tanh 1.1, top capped at 3.2 kHz). Auto-Edit: kReverbTypeOf / kDelayCharOf per style, report lines. Pages:
  Type / Character segs; Reverb page now two rows. Rack values Type and Character. Tests (test_character.cpp): each
  type keeps its RT60 within a third, Room / Chamber more early energy, type change has no jump; Tape wavers (zero-
  crossing spread), Analog's echo top >= 6 dB down.
- Voxology 0.61.0 (2026-11-17, Sonicology Beta 23): shared rack.js / rack.css from Mixology (the Rack's SESSION page,
  gain staging in the Rack Coach, TURN ON HERE: Mixology's RESUME-HERE). No Voxology code changed. Manual: the Rack
  section.
- Voxology 0.62.0 (2026-11-17, Sonicology Beta 24): the Rack's SAVE on Voxology's row: `rack::Change::save` in applyRack
  saves a My Chain named "<track> <d Mon HH.MM>" (ChainLibrary::save). Honey Tune refuses a save. Shared RackLink /
  rack.js from Mixology (the track's fader in the Rack, the Link's RACK button: Mixology's RESUME-HERE).
- Voxology 0.63.0 (2026-11-17, Sonicology Beta 25): the Output's PEAKS: `vox/OutputPeaks.h` / `src/OutputPeaks.cpp`
  (Off; Clip = SoftClipper::shape with softness 0.5, knee 3 dB under the Ceiling, never past it; Limit = instant-attack
  stereo-linked gain to the Ceiling, 80 ms one-pole back; no lookahead / oversampling: no latency). In VocalChain's
  output loop after outGain, on the processed side only (before MATCH's gainB; A and bypass untouched). Params
  `outPeaks` (choice) and `outCeil` (-6..0 dB, -1) at the end of the ids; NOT in the Auto-Edit writer (Auto-Edit leaves
  them). Page: OUTPUT cells Output | Peaks seg | Ceiling | Out Peak; the cell's status adds "· clip / limit". Rack
  values Peaks / Ceiling. Tests: tests/test_output_peaks.cpp. Shared rack.js: the insert-order check (Mixology's
  RESUME-HERE).
- 2026-11-18 CI: tests/test_output_peaks.cpp used M_PI (MSVC has none): Windows CI couldn't build the tests; fixed (kPi).
  Shared plugin/RackHost.h: viewResource only `#if JUCE_WEB_BROWSER` (Masterology's headless plug-in tests). Windows CI
  green again at 03b4e19 (unit tests, pluginval 10, VST3 validator). Beta 25 installer (Mixology run 44195754708) green.
- Voxology 0.64.0 (2026-11-18, Sonicology Beta 26): the Rack's Coach for a vocal (stage 3, vocals first; the page is
  shared rack.js, see Mixology's RESUME-HERE). `vox/CoachPlan.h` / `src/CoachPlan.cpp` (namespace vox::coach):
  regions (low 100-160, mud 200-400, boxy 500-800, honk 1-1.6k, harsh 2-5k, air 10-16k; over / under limits), issues
  (regions vs the target, sibilance > aim + 2, swing > 9 dB (red > 12), noise in the gaps, clipping; red first, <= 8),
  results (before -> after through the plan, <= 6), planJson (heard, issues, chain of 13 with each setting's reason,
  bands before / after / target, results, first; shortens then drops texts to fit kPlanBytes 7600; always valid JSON).
  vox/AutoEdit.h: toneTarget (style or reference, as Auto-Edit aims) and sibilanceTargetDb. AutoEditController:
  startPlan (= start + plan mode), the job renders the take through the plan (VocalChain::render) and measures it
  (analyseVocal), timerCallback keeps the plan instead of applying; applyPlan = apply (one UNDO snapshot); undo turns
  applied back into ready; start / discardPlan clear it. applyRack: Change::coach (plan / apply / undo; refused in BEAT
  mode and while Auto-Edit is busy); coachReport -> Unit::report (state, progress, hearing, style / intensity + names,
  reference, canUndo, plan). RackUnit knobs aeStyle / aeIntensity (the page's STYLE / INTENSITY). Tests:
  tests/test_coach.cpp (issues / results on a made-up take; a real synthetic take through Auto-Edit: valid JSON, 13
  modules in order, squeezed still valid; a too-short take explains why). Manual: Quick start note + the Rack's COACH.
- Voxology 0.65.0 (2026-11-18, Sonicology Beta 27): the user heard the song cut out a couple of times while the Coach
  analysed. vox/Pace.h + src/Pace.cpp: per-thread Scope (work ms, rest ms), tick() in the long loops (checkCancel,
  VocalChain::render's chunks, highPass stages, runComp / runBand frames, the De-Esser trials, the end-of-chain trial
  blocks); every AutoEditController job runs under Scope (20, 8). Same decisions (tests/test_realtime.cpp, which also
  shows the chain never allocates while it plays, with a replaced operator new). Manual: Quick start step 5 says it
  works in bursts and takes about 10 - 30 s. (Mixology's RESUME-HERE has the rest of Beta 27.)
- Voxology 0.66.0 (2026-11-18, Sonicology Beta 28): shared RackLink.cpp (viewJson keeps a report about the shown
  track) and rack.js (the COACH page on Mixology's tracks: Mixology builds those plans). No Voxology code changed.
- Voxology 0.67.0 (2026-11-18, Sonicology Beta 29): shared RackLink (Change::coach passes a unit's lock) and rack.js
  (the COACH page on the master, through Masterology; STOP while the Coach listens). applyRack: Coach steps refused
  with the lock while Auto-Edit runs from Voxology's own window (AutoEditController::isPlanMode()); new step "cancel"
  stops the Coach's own listen (discardPlan). Manual: the Coach on the master. (Mixology's RESUME-HERE has the rest.)
- CI (2026-11-18): the ASan + UBSan job failed on Beta 28 (Beta 27's run was cancelled before reaching it): the Coach
  tests aborted with alloc-dealloc-mismatch because test_realtime.cpp replaced operator new / delete but not the
  no-throw new that std::stable_sort's buffer uses (ASan's new, our free). Test-only: the no-throw forms are replaced
  too (reproduced and fixed in a small ASan program here). Not in any plug-in.
- Voxology 0.68.0 (2026-11-18, Sonicology Beta 30): the user's Coach on backup vocals gave the same plan after APPLY
  (Auto-Edit decides from the raw take). AutoEditController's plan job now reads the settings now (VoxParams::Reader,
  values + ranges per forEachValue id), renders the take through them, and passes vox::coach::Now to planJson
  (issues / before through the settings now; "same" per module; "changes" = ids that differ; "upToDate"). RACK chip is
  the word (no emblem). Manual: "After APPLY". (Mixology's RESUME-HERE has the rest.)
- Voxology 0.69.0 (2026-11-18, Sonicology Beta 31): shared rack.js / rack.css (WHAT TO FIX FIRST on the SESSION
  page). No Voxology code changed. Manual. (Mixology's RESUME-HERE has the rest.)
- Voxology 0.70.0 (2026-11-18, Sonicology Beta 32): the Coach's PREVIEW and a review of Betas 26 - 31.
  AutoEditController: startPreview / flipPreview / keepPreview / endPreview (the plan set without UNDO, yours kept as
  normalised values and put back; the plan job also measures the gap: planGapDb = the plan's input LUFS minus yours,
  from its renders); PluginProcessor: while a preview plays (realtime only) gainProcessedDb = previewGainDb() (the
  louder side down, MATCH's place), coachReport adds "preview" / "previewGainDb" / "planGapDb", getStateInformation
  writes yours into the PARAM children during a preview, publishRack ends it after 4 s without a Rack on the track.
  Review fixes: a check's result is dropped once the plan was discarded; DISCARD while the job works stops it; APPLY
  clears a running check; UNDO returns the plan to ready only when the last undo snapshot was the plan's (undoIsPlan);
  a loaded state resets the plan; a stale listening / working flag clears when the job is idle; locale-free num() in
  CoachPlan.cpp; the reference name cut to 60 characters. No unit test for the controller (it needs the plug-in);
  compiled against JUCE here. Manual: PREVIEW. (Mixology's RESUME-HERE has the rest.)
- Voxology 0.71.0 (2026-11-18, Sonicology Beta 33): a chain you can reorder from the Rack. vox::InsertOrder (VocalChain.h:
  kDefaultOrder, validOrder, movedTo, orderText / orderFromText, packOrder / unpackOrder, insertKey); ChainParams::order;
  VocalChain runs the six movable inserts in activeOrder (LISTEN's keep / take-out with each module wherever it is) and
  dips their output over one chunk to switch (reset() and render() take the order at once). Plug-in: insertOrder atomic
  (Reader::attachOrder: the audio thread, publishRack and the Coach's job read it), the state's "insertOrder" property,
  applyRack Change::order (refused in BEAT mode or for a fixed module), MY CHAINS save / load the order (a Quick Look or
  Fresh: Voxology's own); the Coach measures the take through your order. RackUnit: movable / moved. Tests: test_chain
  [order], test_rack_unit. Shared RackLink / rack.js. Manual: move a module. (Mixology's RESUME-HERE has the rest.)
- Voxology 0.71.1 (2026-11-20, Sonicology Beta 34): the user's Beta 33 test. Shared RackLink (a moved module lands
  where it's dropped: the new place was clamped to 0..1), rack.js (BACK fits a smaller Rack; "Mixology's" in the
  warnings). The Coach after APPLY: closeEnough (AutoEditController.cpp: 1.5 dB, 15 % Hz, 25 % ms, 8 points of a %)
  instead of 2 % of a knob's range, so ANALYZE AGAIN on the same take says already set. (Mixology's RESUME-HERE has more.)
- Voxology 0.72.0 (2026-11-20, Sonicology Beta 35): shared rack.js / rack.css: GUIDED MIX on the Rack's SESSION page (a
  first mix step by step; Mixology starts Analyze Mix for it). No Voxology code changed. Manual. (Mixology's
  RESUME-HERE has the rest.)
- 2026-11-20 AI voice / room / noise cleanup, STEP 1 (feasibility, no plug-in code): docs/ai-cleanup/STEP1.md,
  tools/ai_cleanup/. DeepFilterNet3 (MIT / Apache, ONNX + our numpy DSP, checked on speech: +9.6 dB SI-SDR) removes far
  more noise than vox::Denoiser but cuts held sung notes and a deep trap chant (15-57 % of voiced moments down > 6 dB);
  great on speech-like female rap. Room: nothing removes a bedroom (good de-reverb models are GPL / non-commercial).
  Cost fine (~3-5 % of a core, ~30 ms, 8.6 MB). Sent the user a listening page (file, not published: their songs are
  private). NEXT (user decides): fine-tune DF3 on singing (Kaggle GPU; VocalSet CC BY 4.0; check pack terms for AI
  training), or improve the classic Room.
- 2026-11-20 AI cleanup STEP 2 (user: "teach the AI to handle singing and then lets retest"): fine-tune DeepFilterNet3
  on VocalSet 1.1 + VCTK + MUSAN noise + procedural noise + simulated rooms (all CC BY 4.0 / generated; the user's songs
  and packs only for the retest, never uploaded). tools/ai_cleanup/train_sing.py runs as the user's PRIVATE Kaggle
  kernel davekingiii/sonicology-sing-cleanup (GPU T4, internet; inputs: private dataset davekingiii/sonicology-dfx =
  model code + checkpoint, kynthesis/vctk-corpus, nhattruongdev/musan-noise; VocalSet downloaded from Zenodo in the
  kernel, ~10 min). Version 2 launched 17:21 UTC for 5.5 h (v1 failed: loguru missing). Fetch: `kaggle kernels output
  davekingiii/sonicology-sing-cleanup` (best.pt, latest.pt, val.json, log.txt); then retest.py <pt> sing, export_onnx.py.
  UPDATE 17:31: the user checked their Cymatics / Looperman terms: AI training allowed. Added 70 dry stems (88 min; no
  wet stems; the retest's songs Make Me Crazy, No Good Reason, This Is Revolution, Dark Trap Hook and the beat-bleed /
  effect files left out) as the PRIVATE dataset davekingiii/sonicology-packs (FLAC; "Out_Of_Time" held out for
  validation). Also fixed NaN gradients on digital silence (abs / angle of exact zeros: loss now in real arithmetic
  with an epsilon; non-finite steps skipped). Old kernel deleted; NEW kernel davekingiii/sonicology-sing-cleanup-v3
  launched 17:31 UTC for 5.5 h (ends ~23:00). Mix: speech 30 %, packs 32 %, VocalSet 38 %.
  Kaggle CLI here: venv in scratch, KAGGLE_USERNAME + a dummy KAGGLE_KEY (the proxy adds the real one).
  RESULT 23:02 (docs/ai-cleanup/STEP2.md, step2-results.json): the run finished, but BatchNorm running averages had
  gone NaN (silent pack crops + noise -> NaN level -> NaN input; BN updates in the forward pass before the skip), so
  every val after step 1000 read NaN and no best.pt was saved. Weights fine: tools/ai_cleanup/calib.py recomputed the
  averages locally -> model v1, kept in the PRIVATE Kaggle dataset davekingiii/sonicology-ai-models (sing_v1.pt,
  sing_v1.onnx). train_sing.py fixed (silent-crop level fallback, no-NaN maker, BN restored on a skipped step).
  Retest: male singer 21.4 dB / 0 % dropouts (Voxology now 11.5), female rap 18.5 / 1 % (13.2): pass; female singer
  13.5 / 8 % (16.5) and male chant 6.7 / 12 % (13.0): not yet. Far more noise removed; bedroom a little better.
  Sent the user five 4-version MP3s (1-4 beeps). NEXT (user decides): a second training round (penalty for cutting the
  voice, more female held notes / deep processed voices; ~5.5 GPU h), or build v1 into Cleanup with a strength
  control, or stop.
  ROUND 2 (user: "Lets go with your recommendation option 1"): PRIVATE kernel davekingiii/sonicology-sing-cleanup-r2
  launched 23:23 UTC for 5.5 h (ends ~05:05 UTC 11-21). Starts from sing_v1.pt (input dataset
  davekingiii/sonicology-ai-models); settings in the kernel header: LR 1e-4, UNDER_W 2 (output quieter than the
  target costs extra), LEVEL_W 2 (dB a voiced moment is down beyond 1 dB), speech 20 % / packs 36 % / VocalSet 44 %,
  VocalSet female singers and long tones / excerpts x2, pitch change 35 % down to -7 semitones, saturation 22 %,
  snapshots every 4000 steps. Loss sizes on v1 (lossprobe.py): base 10.7, under 1.9, level 2.0 per unit weight.
  When done: kaggle kernels output -> retest.py best / latest / snaps, compare.py (add the r2 column), clips, report.
  ROUND 2 RESULT (STEP2.md "Round 2"): ran clean (0 skipped; val dropouts 4.9 -> 0.6 %). Fixed the chant (1 %), the
  female singer in noise (0 %); male singer / rap still far ahead. STILL WRONG: the female singer's quieter held notes
  on a CLEAN take (22 % cut 20-40 dB; the model's lsnr says "noise only"; DF's stage gating makes it worse). Round 2 is
  gentler (less gap noise removed than round 1, still >= classic). sing_r2.pt / .onnx in the private dataset. Sent six
  4-version MP3s (1-4 beeps: before, Voxology now, round 1, round 2). Waiting for the user's call.
  ROOT CAUSE (user asked; STEP2.md "Root cause"): (1) dead top end: her dark clean held notes have nothing above 8 kHz
  -> top ERB features far below their running mean -> lsnr "noise only"; training has it in 0.2-1.5 % of voiced
  moments (noise fills the rest). (2) noise that jumps / drops: ~0.3 s cuts after. SAFETY NET proven: features from
  take + hiss above 8 kHz at -50 dBFS, mask on the real take (featdither.py): clean take 22 -> 0 %, others unchanged.
  Round 3 proposed (studio-clean voices, changing noise, new val checks); waiting for the user's go (Kaggle: 30 h
  left per `kaggle quota`, resets 2026-11-28 00:00 UTC; round 2 may still be charged).
  ROUND 3 (user: "Yes start round 3"; nothing else of theirs was running on Kaggle): PRIVATE kernel
  davekingiii/sonicology-sing-cleanup-r3 pushed 05:54 UTC (queued), 5.5 h. From sing_r2.pt; new in train_sing.py:
  studio() (brick-wall low-pass 7-16 kHz, darker shelf, gated digital silence) on 30 % of voices (half clean-only),
  clean-only 15 % of the rest, SNR up to 60 dB (SNR_P 0.22,0.43,0.22,0.13), noise_env() (on / dipped / off, jumps or
  fades) on 35 % of noisy clips, knocks() 15 %; val adds 32 "dark" (studio-clean alone) + 32 "pulse" clips; best =
  val loss + 20 x (dark + pulse dropouts). Round 2 on the dark check (smoke): 8 % dropouts. When done: retest with and
  without featdither, compare (add r3), clips, report.
  ROUND 3 DONE (06:05-11:35 UTC, 30,908 steps, no bad steps; GPU used 5.52 h, 24.5 h left to 2026-11-28): own checks
  dark 6 -> 0 %, pulse SI-SDR 16.7 -> 20.3. sing_r3.pt / .onnx in the private dataset (ONNX parity ~1e-6). Retest
  (retest3.py, STEP2.md "Round 3"): alone, female clean take 22 -> 13 % cut, bedroom+noise 6 -> 1 %; WITH the net
  every clean take 0 %, real noise 5 % (r2+net 10 %), female clean 32.8 SI-SDR (classic 26.1); male cleaner gaps
  (-23 dB); nothing worse. Left: her darkest notes without the net (-84 dBFS above 8 kHz), and the chant on steady
  noise 10.4 vs classic 13.0. Sent six MP3s (1-4 beeps: before, Voxology now, round 2, round 3 + net). Candidate for
  step 3 = sing_r3 + featdither in Voxology's Cleanup, ONLY if the user says so. Waiting for the user.

## v0.73.0 AI cleanup in Voxology (2026-11-21, AI step 3; the user: "Yes, build it into Voxology")
- docs/ai-cleanup/STEP3.md has it all. Cleanup's Mode (clMode: Classic / AI, default Classic) -> vox::AiCleanup
  (dsp/include/vox/AiCleanup.h, src/AiCleanup.cpp + generated AiCleanupWeights.cpp from tools/ai_cleanup/export_cpp.py,
  round-3 model sing_r3.pt): first in the chain (before the Denoiser, which keeps Smooth), Noise = its strength (24 =
  "AI full" = no limit), Room = the AI's. Latency +50 ms constant (2 frames + a hop: the network runs in 6 pieces over
  the hop, Net::stage; chain ~106 ms at 48 kHz; Record mode without it).
  Safety-net hiss 28 dB under the voice's running level; 44.1 kHz top bins mirrored in its features. Auto-Edit picks AI
  when the classic rules want Noise or Room (full on Balanced / Strong; allowAi false = classic); AiPass caches the AI on
  the capture per run. UI: Mode seg as the 10th Cleanup cell (the empty slot; nothing moved), Room dimmed in AI mode.
  Manual updated (Noise and Room section, REC delay ~105 ms). Tests: tests/test_aicleanup.cpp (+ tests/data/ai_ref_48k.f32).
  Fresh-eyes review (subagent) fixes: staged network, Rack Mode (gate as one value: 8 max), unsupported rate -> classic,
  LISTEN line always moving, channel growth cleared, classic covers the AI's warm-up, UI Noise follows a Mode switch.
  Also fixed an older classic-reducer bug: after digital silence (DAW stopped) it learned no noise for ~5 s.
  All 239 engine tests pass (c52e350; CI green: Windows tests, pluginval 10, VST3 validator, ASan + UBSan).
  Installer: Sonicology Beta 36 (Mixology run 44925218071, 0.36.0), green.
- Voxology 0.73.1 (2026-11-21, Beta 37): the user's Beta 36 test: "sounds good", but the audio cut out twice while
  Mixology re-analysed the mix. Not reproducible here; the new load is the AI, so it's lighter: no network / FFTs on
  digital silence (silence 0.06 % of a core), the background AI pass and AI renders rest half the time (pace::Gentler),
  the hiss level computed exactly (no noise made per prepare). STEP3.md "Beta 36 test". 240 engine tests pass.
  Asked the user: did Beta 35 cut out on the same re-analysis; how many tracks run Mode AI.
  Beta 37 installer green (Mixology run 44938605290). 2026-11-22, user: "i re analyzed and no cut out". Waiting.

## v0.74.0 Honey Tune audit 3 + new look (2026-11-22, Beta 38)
- User: "thoroughly audit honey tune ... as good as the best or better. i dont want melodyne touching it!" + look:
  no drips, cream marble, notes as waveforms (24k gold / light blue, red glow off-key), more defined, quieter rows
  outside the key, the pitch line black and running on between notes (no connectors), playhead stays when stopped.
  Asked mid-way about the gold bars (-> sand-gold lanes + hairlines, as Melodyne / VariAudio shade them) and the cream
  marble (left as is; the honeycomb lines softened instead).
- Everything is in docs/honey-audit/: PLAN.md (what's done, what's next), AUDIT-CODE.md, AUDIT-FEATURES.md,
  AUDIT-ENGINE.md (sound measurements: when that review lands). Reproducers: tools/audit/honey-repro/.
- Look commit a1a1e34; then the fixes and quick wins (PLAN.md "Beta 38"). Preview: HoneyPreview (build dir
  /tmp/claude-0/hp: -DVOX_BUILD_PLUGIN=ON -DVOX_HONEY_PREVIEW=ON with FETCHCONTENT_SOURCE_DIR_JUCE=/tmp/claude-0/juce,
  _ARA_SDK=/tmp/claude-0/ara); env HONEY_PLAYHEAD / HONEY_STOPPED new. Screens sent to the user.
- Proposed next betas (PLAN.md "Next"): 39 multi-select + split / merge + hear a note while stopped + sound fixes;
  40 note level / mute, notes-to-check finder, beat grid, key extras; later multi-clip / per-copy edits.
- Beta 38 = Voxology 2dbd9c1 (0.74.0 + the NaN hang fix: AUDIT-ENGINE.md #0), installer run 44993753339 green; told
  the user (2026-11-22).
- v0.75.0 (Beta 39): the engine review's sound fixes, measured (docs/honey-audit/PLAN.md "Beta 39": a moved note's
  attack / release move with it, loudness kept, stereo through one shifter, legato not split, untouched notes exact
  after silence) + several notes at once (Ctrl / Shift click, box, Ctrl+A, keyboard key, one undo step).
  render() / renderPart() / warp() now take Channels (mono overloads kept). Track::filled marks the attack / release
  readings analyse() fills in. The review's tools: /tmp/claude-0/audit-eng-work (scratch; `mine/` = builds against this
  tree). Private decoded audio there: delete when done (audio/).
- v0.76.0 (Beta 40): split / join notes (vox::honey::Layout, reshape, HNY5 archive; Alt + double-click, J), hear a
  note while stopped (HoneyEditorRenderer; untested without an ARA host: check in Cubase), consonants move whole with
  their note (timeMap with the track; AUDIT-ENGINE.md #5), octave errors on high / breathy voices (checkPeriods,
  holdVoicing; AUDIT-ENGINE.md #13). docs/honey-audit/PLAN.md "Beta 40" has the numbers. Next: PLAN.md "Next"
  (Beta 41 needs the user's go).
- v0.77.0 (Beta 41, the user's go): note level and mute (Note.gainDb / muted, applyLevels after matchLoudness; Ctrl +
  drag, M), notes to check (findChecks: split / outOfKey / between / wobbly; amber dot, N next, D fix, "It's fine"),
  time moves on the beat (Timeline::nearestLine; Alt free), key notes in / out (Settings.added / removed, KeyGrid; Alt +
  click a key, right-click a key) and tuning (Settings.a4; Auto = the beat's tuneCents from Voxology, honeylink layout
  2), archive HNY6; the ? opens Honey Tune's quick start + keys table first (HoneyManual). Moved notes' starts
  (AUDIT-ENGINE.md #1: planShift's change in the note that moves less, Track.filled 2 voiced gaps, guided offset reset
  at -60 dB): first 40 ms 49 / 43 / 25 -> 19 / 22 / 11 c at +5 / -5 / +2 st. Tests: tests/test_honey_edit.cpp.
  docs/honey-audit/PLAN.md "Beta 41" has the details. Next: PLAN.md "Next" (later items need the user's go).
- v0.78.0 (Beta 42, the user's go, 2026-12-10, thread "Mixology part 2"): Saturation's Drive tuned like analog-style
  saturators. The user (Lil Wayne style, Robot, Tube) turned Drive to full and heard little more than at 10: the curve
  bent at +7.5 dBFS - Drive, so a normally recorded vocal (peaks around -6 dBFS) barely reached it. Now
  Saturation::kBendDb = -2.5 (10 dB lower): on the test vocal peaking at -6 dBFS, Mix 50 %, Tube Drive 10 -> about
  -15 dB of harmonics (was -24), full -> -11 (was -16); low Drive stays gentle. Auto-Edit's Drive search adapts by
  itself (it aims at the same harmonics level, so it now picks lower Drive). Older projects keep their sound: hidden,
  non-automatable choice parameter saScale ("Current" / "Before 0.78"; SaturationParams::olderScale, bend 10 dB
  higher); setStateInformation adds saScale = 1 when a saved state has none; chains saved before (no saScale in the
  .voxchain) load with 1; Auto-Edit (forEachValue) and Quick Looks set 0 (Phone Voice Drive 10 -> 5). Saturation's
  Learn panel shows OLDER DRIVE SCALE with USE THE NEW DRIVE SCALE (Drive - 10, at least 1 dB, then saScale 0: the
  same sound with 10 dB more above it). Browser preview: ?oldsat. Tests: test_character.cpp (Drive bites on a normal
  vocal; the older scale is exactly the new curve 10 dB higher). Checked with a harness: a fresh instance 0, an older
  state 1 (and still 1 after saving again), a new state 0. Manual: "Saturation's Drive" paragraph + a Troubleshooting
  row. Local Linux note: GCC 13 fails on shared plugin/RackHost.h's juce::jmax<juce::int64> (JUCE SIMD overload);
  Windows CI is fine; patched only locally for the build.
- v0.78.1 (Beta 43, 2026-12-11, user's screenshot): Reverb's Type (Plate / Room / Hall / Chamber, 4 buttons in one row)
  ran under the Decay knob: now a 2 x 2 grid (vseg, like Delay's Time). .cell .seg buttons 1 px narrower padding (8 px),
  so Saturation's Mode no longer touches the Drive knob. Checked every module at 1280 x 800 and 800 x 500 in the preview.
- v0.79.0 (Beta 44, 2026-12-11, the user's go: "build the throw improvement"): Delay's Throw gave no echo on the user's
  tight hook (little space between lines). Throws (dsp/Throws.h): kQuietDb 24 -> 20; the hold (how long the quiet must
  last) learns from the singer's pauses between words: 1.5 x wordGap (running average of gaps that didn't end a line)
  + 20 ms, between kHoldSeconds 0.12 s and kMaxHoldSeconds 0.25 s (the old fixed hold); a fixed 0.12 s made every word
  of testsig::vocal (120 ms word gaps) its own too-short line (0 throws). The detector hears the chain's `detect` feed
  (after Cleanup, before the movable inserts: compressor makeup and saturation no longer fill the gaps in); the echo still
  throws the finished vocal. Tests (test_throws.cpp): tight lines with a breath 22 dB down in 0.15 s gaps -> 6 / 6 (old:
  0); 80 ms word dips never end a line; in the chain with FET -40 dB / +18 dB makeup -> thrown (old: 0); testsig::vocal
  8 - 10 (old 9). Delay's (and Reverb's) Learn panel: THROW IS WORKING (count since the window opened) or NO LINE ENDS
  HEARD after 12 s of vocal with Throw on (meters.throws, editor throwsSeen / throwWait; preview ?nothrows).
- v0.80.0 (Beta 46, 2026-12-12, the user: "yes build the Voxology input knob fix"; their four vocal tracks came in
  +7.8 to +11.1 dB): Input. ChainParams::inputDb (kMinInputDb -30 .. kMaxInputDb +12), applied in processChunk after
  the dry copy (bypass and A untouched), gliding over the chunk; ClipWatch and everything after hear it. Parameter
  "inGain" (Output page, first knob; Rack's vox.output "Input"; not in My Chains: ChainLibrary session list). IN meter
  and the Rack's in-peak read after Input. Auto-Edit (autoEdit() wrapper): a take whose sample peak is over 0 dBFS is
  scaled to kInputAimDb (-6) first, listenAndDecide runs on that, params.inputDb set, note "INPUT TURNED DOWN" (no TOO
  HOT note: analysis.peakDb is after Input), reason "out / Input". AutoEditSettings::setInput false for Auto Analyze's
  checks (AutoEditController::launchCheck scales the capture by the current Input first, as the baseline was measured).
  Report analysis "inputDb": recordedPeak (to Mixology) = peakDb - inputDb, and publishSuite adds the current Input.
  vox::withInput (VocalChain.h): Input + gate threshold / Rider target / Compressor Peak (unless off) and Threshold
  (ratio > 1) shifted, Saturation Drive the other way. VoxologyAudioProcessor::fixInput(): from rawPeakSinceFix (or the
  report's peak) to -6 dB peaks via withInput; the TOO HOT card's TURN INPUT DOWN (native fixInput) and the Rack coach
  request "fixinput" (Mixology 0.43's FIX IT). Tests: test_chain.cpp [input] (Input -10 dB = -10 dB out; withInput's
  difference > 30 dB under the vocal), test_autoedit.cpp (+8 dB take -> Input -14, settings as for the same take at
  -6 dB). Preview: TURN INPUT DOWN in the mock moves the knobs.
- v0.81.0 (Beta 61, 2026-12-31, the user: "yes build the Voxology fix"): Mixology 0.57's FIX IT for "Boxy mids" when most
  of the mix's 500 - 800 Hz is the vocal. Rack coach request "boxcut:<hz>:<db>" (module "vox.eq"):
  VoxologyAudioProcessor::boxCut -> vox::boxCut (VocalChain.h): a Mud / Nasal band already working within half an
  octave of hz goes db lower (Mud stops at -6, Nasal at -5, Auto-Edit's limits); else a band at 0 moves there (Nasal
  first from 630 Hz up, else Mud); else refused with why (Mixology shows it). Tone EQ off with settings in it: refused;
  off and flat: switched on. "boxundo": the band back (eqOn too) only if it is still as the cut left it
  (boxUndoState, message thread, session only). Tests: test_chain.cpp [boxcut]. Manual: "With Mixology and Masterology".
