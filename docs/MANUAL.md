# Voxology & Honey Tune Manual

Voxology is part of **Sonicology**: Voxology (vocals), Mixology (the mix) and Masterology (mastering), made to work
together. In your DAW's plug-in list they are all under Sonicology.

Manual for version 0.81.0. It's built into both plug-ins (the ? button) and updated with every release.

## Install and first run

Voxology goes on your vocal track as an insert; Honey Tune is a separate note editor that sits on the vocal clip (ARA). Both come from the same download.

**Easiest: the Sonicology installer** (Voxology, Honey Tune, Mixology and Masterology in one go, Windows or Mac).
Close your DAW first, run it and keep the plug-ins it ticks. On a Mac it's the only way that isn't blocked by macOS.

**By hand (Windows)**:

1. Download **Voxology-Windows** (the Voxology download) and unzip it. In Chrome press **Ctrl+J** and click **Keep** if
   it warns about the download (the plug-ins aren't code-signed yet).
2. Copy **Voxology.vst3** and **Honey Tune.vst3** from its VST3 folder to `C:\Program Files\Common Files\VST3`.
   Replace the old ones if Windows asks. (INSTALL.txt in the download has the Mac steps.)
3. Close Cubase if it is open, then start it. Open **Studio > VST Plug-in Manager** and click **Rescan** if the new
   version does not show. Both are listed under Sonicology.
4. Check the version: Voxology shows it at the bottom right (for example **VOXOLOGY v0.81.0**).

Needs Windows 10 or 11 (64-bit), or macOS 11.3 or newer.

Where each one goes in Cubase:

| Plug-in | Where | What it does |
| --- | --- | --- |
| Voxology | Insert slot on the vocal track (first slot) | The whole vocal chain: pitch, cleanup, EQ, de-ess, compression, space, output |
| Honey Tune | On the vocal clip as an ARA extension (Audio > Extensions > Honey Tune) | Edit each note by hand: pitch, timing, length, formant |
| Voxology (BEAT mode) | Optional: an insert on the beat / instrumental track | Hears the beat to find its key and make room for the vocal |

## Quick start: a finished vocal in 5 minutes

Auto-Edit does the whole chain for you: pick a style, press one button, play the song.

1. Put **Voxology** in the first insert slot of your vocal track. Leave the switch at the top left of SIGNAL CHAIN on **VOCAL**.
2. Click the **STYLE** pill and pick one (Trap Lead, Rap, Melodic, Robot, R&B, Pop, Folk, Natural Singer) and an **INTENSITY** (Light, Balanced, Strong).
3. Optional: click the **REFERENCE** pill and pick a built-in pro vocal, or add a vocal you love (see References).
4. Press **AUTO-EDIT**, then play a part of the song where you are rapping or singing.
5. After about 12 seconds of voice it works out every module (keep the song playing: it works in short bursts with
   pauses, so your playback stays smooth, and takes about 10 - 30 seconds) and sets them. The **LEARN** panel switches to the **AUTO-EDIT REPORT** and explains each choice.
6. Turn on **MATCH**, then click **A** (your original) and **B** (Voxology) to compare at the same loudness.
7. Don't like it? Press **UNDO** to get your old settings back.

Tip: run Auto-Edit on the busiest, loudest part of the song (the hook), not a quiet intro.

Want to see the plan before anything changes? The Sonicology Rack's **COACH** page runs the same Auto-Edit, shows what
it would do and why, measured on your take, and sets it only when you click **APPLY TO TRACK** (see Sonicology Rack).

## Voxology screen: the top bar and the meters

On the left, two pills stacked: **STYLE** and **REFERENCE**. Each opens its own list.

The top bar holds everything you need for a quick mix; the panels below are for fine-tuning.

| Control | What it does | When to use it |
| --- | --- | --- |
| Logo | Click it: every blue part turns red. Click again: blue. Saved with your project | Just for fun |
| STYLE pill | What the finished vocal should sound like. Auto-Edit aims for it. Click it for the list. When the song's style is picked in Mixology or Masterology, the list starts with **Follow the song** (for example "Follow the song: Rap"): the track follows it until you pick a style yourself, and choosing Follow the song again goes back | Pick before Auto-Edit |
| INTENSITY | Light, Balanced or Strong: how far Auto-Edit pushes | Light for a good recording, Strong for a rough one |
| REFERENCE pill | Aim at a pro vocal's sound instead of the style's target ("None" until you pick one) | When you want a specific sound |
| MY CHAINS | Save your whole setup under a name and load it on any song; Quick Looks (Hard Robot, Stacked Hook ...) | Your next song with the same voice and mic |
| AUTO-EDIT | Listens to about 12 s of voice, then sets every module | Start of every mix |
| UNDO | Puts back the settings from before the last Auto-Edit, chain or Quick Look | If you don't like the result |
| A / B | A = your original vocal, B = through Voxology | Checking it really is better |
| MATCH | A and B play at the same loudness | Always on while comparing (louder always sounds better) |
| REC | Record mode: about 6 ms delay instead of about 105 ms, so you hear yourself tuned while recording. A little rougher; Voices, Formant, Noise, Room, Clicks and Smooth are off | On while recording, off for mixing |
| Bypass | Use your DAW's power button on the plug-in window (Cubase: the button at the top left of the window). Voxology has no button of its own; if a project was saved with Voxology's own bypass on, the bottom bar says BYPASSED: click it to switch Voxology back on | Quick before / after (or use A / B with MATCH) |

The round **?** next to LEARN opens this manual (Esc or CLOSE to go back). The bottom bar shows **IN** and **OUT** loudness (LUFS) and peak level, your **DAW** and the version number.

**Your DAW** (bottom bar, next to the version): Voxology finds the program it runs in (Cubase, Studio One, FL Studio,
Ableton Live, REAPER, Bitwig Studio, Logic Pro, Cakewalk by BandLab / Sonar) and writes every tip and report line for it: how to lower a clip's gain,
send the beat to the side-chain, play MIDI into Voxology, record in mono, automate a switch. "Found: ..." uses the one it
found; pick another if it got it wrong. Mixology and Masterology share it: pick it in any of the three and the others
follow (the newest choice wins, also after you reopen the project). Logic can't send MIDI to an audio effect, so there
Voxology tells you to use Key AUTO instead of MIDI notes. BandLab: pick **Cakewalk** (BandLab's desktop DAW for
Windows); BandLab's web studio (browser or app) can't load plug-ins. The middle card, **VOCAL SPECTRUM**, shows your vocal (grey-blue), the result (gold), the Tone EQ curve (blue line, drag its 5 points) and Dynamic EQ cuts (orange).

## The 13 modules

The honeycomb on the left is the chain, run top to bottom: click a cell to open it, click its dot to switch it on or off.

Every knob:

- Drag up / down, or use the mouse wheel for small steps (hold **Shift** for finer). Clicked or tabbed to, the
  **arrow keys** step it too (**Shift** for finer).
- **Double-click the knob**: back to its default.
- **Double-click the number** under it: type an exact value, then press **Enter** (**Esc** cancels, clicking away keeps it). Units are optional: `-3`, `120` (Hz), `1.2k` (1.2 kHz), `4` (4:1), `250 ms`, `off`. A knob that only goes one way doesn't need the minus (Threshold `18` = −18 dB). Values past the end stop at the end. With a knob selected, **Enter** opens the box too. Transpose on the Pitch page works the same way.

| # | Module | What it does | Main controls |
| --- | --- | --- | --- |
| 01 | Pitch | Auto-tune, from natural to the hard robot effect | Mode (Natural, Classic, Robot), Amount, Retune (speed), Vibrato, Humanize (long notes stay live), Formant, Key (Auto / Manual + note), Scale, Notes (MIDI off / notes / learn), Transpose |
| 02 | Cleanup | Cleans the recording | Mode (Classic or AI: who takes noise and room out), Noise (steady hiss, fan, AC or hum turned down, even under the words), Room (the echo of your room after words, shortened), Low Cut (rumble), Pops (p and b thumps), Clicks (mouth clicks and lip smacks), Breaths (turned down), Gate + Gate Range (quiets the gaps). Warns "clipped in!" if the recording itself is distorted |
| 03 | Tone EQ | Shapes the tone: body, mud, nasal, presence, air | 5 bands, each Gain + Frequency. Or drag the 5 points on the spectrum (double-click a point = flat) |
| 04 | Dynamic EQ | Cuts boom, mud, honk and harshness only when they jump out; Smooth tames ringing resonances | 4 bands, each Max Cut + Frequency, Sensitivity, Smooth |
| 05 | De-Esser | Tames sharp s, t, sh and ch | Amount, Sensitivity, Frequency |
| 06 | Rider | Rides the level word by word, like a hand on the fader | Target, Range, Speed (Slow, Med, Fast) |
| 07 | Compressor | Evens the performance | Style (Clean, FET, Opto), Peak (catches spikes), Threshold + Ratio (smooth leveler), Makeup, Mix (parallel blend) |
| 08 | Saturation | Adds harmonics: warmth, density, presence, and Air on top | Mode (Tape, Tube, Clip), Drive, Mix, Air (sparkle above 8 kHz) |
| 09 | Voices | Doubles, extra voices and harmonies in key, up to 8 voices | Double, Width, Voice 1 (left) + Voice 2 (right): **Unison** (a second singer on your own notes, same octave) or a harmony: 3rd, 4th, 5th or octave, up or down, Stack (2, 4 or 6 more singers on your notes, or **MIDI chords**: the voices sing the chords you play), Crew (each voice its own singer), Level, Formant |
| 10 | Dimension | Movement and width: chorus, flanger or phaser | Mode (Chorus, Flanger, Phaser), Amount, Speed, Width |
| 11 | Delay | Echoes locked to the song's tempo | Character (Clean, Tape, Analog), Time (note value), Feedback, Mix, Tone, Duck (quiet while you sing), Ping-Pong, Throw (an echo on each line's last word) |
| 12 | Reverb | A space for the voice: plate, room, hall or chamber | Type (Plate, Room, Hall, Chamber), Decay, Pre-delay (keeps words clear), Mix, Tone, Duck (blooms in the gaps), Throw (a wash after each line) |
| 13 | Output | The level coming in (Input), the final level into your mix, and its loudest moments kept under a ceiling | Input, Output gain, Peaks (Off, Clip, Limit), Ceiling |

**Pitch: which mode for which sound.**

- **Robot**: the hard robot / T-Pain effect. Every moment sits on the note, whatever Retune says. Use it to pull a line you sang off-key onto the notes on purpose.
- **Classic**: at Retune 0 - 10 ms the hard melodic-trap tune (notes snap, slides become steps); slower, a softer tune that only fixes drift.
- **Natural**: each note lands at the Retune speed while your vibrato (and the start of a scoop) stays, so it's never quite flat: for the flat robot sound pick Robot. At Retune 5 ms and faster it changes notes as fast as you sing (within about 25 ms); from 20 ms up it waits a little longer to be sure, so a wide vibrato never flips to the next note.
- Pitch reads your pitch over two or three cycles of your voice and stamps each reading with the exact moment it describes (v0.51). Every real voice is a little uneven from cycle to cycle; reading one cycle at a time followed that unevenness, and a hard tune came out wobbly. Measured on a raw vocal at Retune 0 against Cubase Pitch Correct and Waves Tune Real-Time at their fastest: Robot now lands on the notes as reliably as Waves (about 7 % of the time more than 30 cents off a note, mostly the slides between notes) with about 3 - 4 cents of wobble left inside held notes (it was about 6).
- **With Honey Tune on the same track Pitch rests** (one tuner at a time): see Using both together.
- **Auto-Edit and rap**: Auto-Edit tunes only a take with held notes. Rap is often clearly pitched, but it glides: on real raps under 25 % of the pitched part is held notes, on sung parts usually 35 % or more. Under 25 % Pitch stays off in every style except Robot (there the effect is the point). In Trap Lead a card says how to get the robotic trap sound anyway: Mode Robot (or Classic at Retune 0 - 10 ms) and Amount 100 %. The report's "you sing N cents away" is measured from the notes Pitch will pull to: your key's scale, or all 12 notes on Chromatic.

**LISTEN: hear what a module takes out** (Cleanup, Dynamic EQ and De-Esser, the **LISTEN** button at the top right of
the module, next to ON). It plays only what that module removes from your vocal, instead of the vocal, turned up so you
can hear it (the line next to the module's name says by how much). It's the quickest way to set these modules right:

- **De-Esser:** you should hear only the "s", "t", "sh" and "ch" sounds. If you hear whole words or vowels, Amount or
  Sensitivity is too high, or Frequency too low.
- **Cleanup:** you should hear the hiss, room echo, rumble, thumps, clicks and breaths it takes out (and the gaps the
  gate turns down). If words or the start of notes are in it, a setting is too strong: back it off.
- **Dynamic EQ:** you should hear the boom, mud or ringing it cuts, not whole words.
- It's for listening only: it plays on B (A and bypass play as usual), opening another module switches LISTEN to that
  module (or off, on a module without it), it switches off when you close Voxology, and it's never in a bounce or an
  export.

**Compressor Style.** The leveler (Threshold + Ratio) comes in three characters; Peak works the same in all three, and
the same settings take about the same amount off a held note (measured within 1.5 dB):

- **Clean** (the original): even and transparent.
- **FET**: grabs the front of each word (about 1 ms, where Clean takes about 10) and lets go quicker: upfront and
  aggressive, the 1176 school. Great for rap and trap leads.
- **Opto**: smooth and slow to let go: half the reduction lets go in about 60 ms, the rest over half a second to three
  seconds (longer after long, deep reduction), with a soft knee: the LA-2A school. The vocal stays even without
  pumping. Great for sung R&B, ballads and natural singers.
- Auto-Edit picks it for your style: FET for Trap Lead and Rap, Opto for R&B, Folk and Natural Singer, Clean for the
  rest. Switching while it works never jumps.

**Saturation's Drive** works like the analog-style saturators engineers use: it's set for a vocal recorded at a
normal level (about -18 dB on average, peaks around -6 dB). Measured on a test vocal at that level, Mix 50 %: Drive
2 - 6 dB is felt more than heard (the goal for a lead), 10 dB is clearly there and 18 dB is dirty, an effect for hooks
and ad-libs. Turning Drive up never makes the vocal louder, only grittier. Since 0.78: before it, Drive expected a
vocal peaking near the top of the meter, so a normally recorded one stayed fairly clean even at full Drive. A
project saved before 0.78 keeps the older Drive, so it sounds as you left it; Saturation's Learn panel then shows
**OLDER DRIVE SCALE** with a **USE THE NEW DRIVE SCALE** button (Drive moves down 10 dB so it sounds the same, with
10 dB more grit above it). Chains saved before 0.78 load with the older Drive too; Auto-Edit always sets the new one.

**Air (Saturation)** adds sparkle on top: it makes new harmonics from the top of your voice (above about 3.5 kHz) and
adds only what lands above 8 kHz, so the vocal sounds open and expensive without getting harsher where "s" sounds and
harshness live. It works even with Drive at 0. It does less on an "s" (where the top is most of the sound), and nothing
folds back as aliasing (it runs in Saturation's 4x oversampling). Measured on a test vocal at 60 %: the top (12 - 20
kHz) up about 4 - 6 dB, 100 Hz - 2 kHz unchanged. 20 - 40 % is felt more than heard. Auto-Edit adds 10 - 30 % for most
styles (more on Strong, less on Light), none when you aim at a reference.

**Reverb Type and Delay Character** give the space a sound of its own:

- **Reverb Type:** **Plate** (the original: smooth and bright, the classic vocal sound), **Room** (small: dense early
  reflections and a tight tail, so rap stays upfront), **Hall** (big: a longer, smoother build-up for sung lines to
  bloom), **Chamber** (between: some early reflections, a warm, even tail). Decay sets how long the tail lasts in each
  (measured within a third of the setting in all four). Changing the type while it rings fades the old tail out first.
- **Delay Character:** **Clean** (the original: repeats exactly like your voice), **Tape** (the repeats waver a little,
  wow and flutter, and warm up and darken as they go round: lo-fi, melodic), **Analog** (dark, soft repeats, a little
  drift: they sit behind the voice).
- Auto-Edit picks both for your style (for example Rap: Room + Tape, R&B: Hall + Analog, Trap Lead: Plate + Clean).

**Noise and Room (Cleanup)** work before anything else in the chain, so Pitch and the gate already hear the cleaner vocal.

- **Noise** learns your background noise by itself from the quiet moments (it needs about a second of the song), then turns it down, also under the words where the gate can't reach. 6 - 12 dB sounds natural; past 18 dB the quiet ends of words can turn watery. Measured on steady noise: 6 dB takes out 6, 12 takes out 12, 18 about 17, 24 about 22. A clean recording and long held notes are left exactly as they are.
- **Room** shortens the echo of a bare room after your words (by up to about 5 dB), and leaves held notes alone. It isn't a full de-reverb, so a very echoey take still sounds roomy: try Mode **AI**, or record in a smaller space with soft things around you.
- **Mode AI** (the **Mode** buttons, bottom right of Cleanup): an AI noise and room remover, trained on sung and rapped vocals. It takes steady and changing noise (fans, AC, traffic, a TV next door) and the room's echo out together, under the words too, and keeps held notes, even dark, very clean ones. In AI mode **Noise** sets how far it may turn the sound down (**AI full**, the top, takes out all it hears; lower leaves a little of the room and noise for a more natural sound) and **Room** is the AI's job (shown dimmed). It learns as it goes, so there's nothing to set up. Measured on test vocals: noise between phrases 20 - 27 dB down, no notes lost on clean takes. It uses more of your computer than Classic (about 4 - 8 % of one core per Voxology while your voice plays, spread evenly so small buffers don't crackle; next to nothing in the silence between clips or when it's off). When you switch to AI, the classic reducer keeps working for the 0.2 s the AI needs to start, so there's no gap. At a sample rate it can't use (for example 22.05 kHz), Mode AI uses the classic reducer. It works at 32, 44.1, 48, 88.2 and 96 kHz. Switching Mode by hand moves Noise to fit: to AI with Noise (nearly) off gives AI full; to Classic from above 15 dB gives 12 dB.
- Auto-Edit sets them: when your gaps have noise less than about 42 dB under your voice (dry pro vocals: about 50 dB), or more than -34 dB rings on after your phrases (dry pro vocals: -37 dB or less), it picks **Mode AI** (Noise **AI full**; on Light a limit of 12 - 24 dB). A studio-quiet, dry take is left exactly as it is. If your vocal already has reverb on it, the AI shortens that too: set Mode to Classic (Room off) if it's on purpose. Mode **Classic** works as it always did, and projects from before keep Classic.
- Together they add about 71 ms to Voxology's delay (the AI 50, the classic reducer 21), on or off and in either Mode, so the timing never changes (Cubase makes up for it automatically). Record mode leaves them out.

**Clicks (Cleanup)** takes out mouth noises: lip smacks, tongue clicks and the sticky "tk" of a dry mouth, each a few milliseconds long. Voxology hears each one coming (it listens a little ahead), checks it's really a click and not a consonant, and turns just those milliseconds down.

- A click in a gap goes down by up to the setting (30 % about 9 dB, 60 % about 18, 100 % about 28). Inside a word your voice already covers it, so it barely touches anything there.
- "t", "k" and "s" are left alone, and so are the hard starts and ends of words (the release of a "b" or "d", a final "t").
- 40 - 60 % catches most clicks. Auto-Edit turns it on when it hears a few clicks a minute, and says how many it found. If it hears a lot, you get a DRY MOUTH tip (water, a bite of green apple).
- Record mode leaves it out: it needs to listen about 16 ms ahead.

**Stack, MIDI chords and Crew (Voices)** make the voices bigger.

- **Stack** adds 2, 4 or 6 more singers on your own notes, spread left and right, each a little off and a little late, like a stacked hook. More singers make it bigger, not louder: the stack stays at the Level you set.
- **MIDI chords** (the wide button under Stack) makes the voices sing the notes you hold on a keyboard, whatever note you sing (up to 8 notes; Voice 1 and Voice 2 are dimmed and ignored; click it again to go back). Lowest note on the left, highest on the right. Change the chord and each voice slides to the nearest new note; let go and they fade out. Play the chord with the words and hold it through them.
- To play chords into Voxology in Cubase: add a MIDI track (no instrument), open its output menu (the routing at the top of the Inspector) and choose Voxology on your vocal track. Record or draw the chords on that track, under the vocal part.
- **Crew** makes every backing voice its own singer: each gets its own voice (formant, deeper or brighter), tone (darker or brighter), timing (a little later) and tuning (a few cents off). 0 % = all your own voice; 40 - 70 % sounds like your crew behind you. It isn't AI: it won't sound like a stranger, but the stack stops sounding like copies of you. Turning it never clicks.
- Each voice costs about 2 % of one CPU core: 8 voices about 16 %. Record mode leaves the voices out.

**Smooth (Dynamic EQ)** is a resonance smoother, like soothe: it finds the narrow spots that ring in your voice (a whistly, harsh or nasal resonance from the room, the mic or your nose) and turns just those down while they ring.

- It listens for a couple of seconds first: the vowels move around and average out, a resonance stays in the same place and sticks out. A smooth voice is left alone (on three real dry vocals at 60 %, most of the range moved less than 0.5 dB; a few spots 1 - 1.5 dB).
- 30 - 60 % is natural; 100 % takes a ringing peak down by up to 9 dB. It works 800 Hz - 7 kHz (the "s" zone above is the De-Esser's job).
- It rides on the same analysis as Noise and Room, so it adds no delay. Like them, it's off in Record mode. The Dynamic EQ's switch turns it off too.

**Throws (Delay and Reverb)** do what engineers do by hand: an echo or a reverb wash on the **last word of each line**, while the rest of the line stays dry.

- Voxology hears a line end (you sang for about a second or more, then paused: a short breath is enough) and throws its last word into an echo at the Delay's **Time**, on the beat: the echo lands exactly where it would have if the word had been sent while you sang it. It repeats a few times, darker each time, bouncing left and right.
- **Throw** on the Delay page = how loud that echo is (100 % = as loud as the word); **Throw** on the Reverb page = a long reverb wash (its own plate) after each line. They work even with Mix at 0, and switch off with their module.
- 30 - 60 % suits trap hooks and ad-lib lines. If you start the next line while it's still echoing, the echo steps back about 8 dB.
- How long the pause must be is learned from your own pauses between words: a little longer than those, between about
  0.12 s (tight hooks with only a breath between lines) and 0.25 s (a slow singer who leaves gaps between words). It
  listens before the Compressor and Saturation, which fill the gaps in; Cleanup's Gate and Breaths make the gaps quieter
  and help it. Since 0.79 (before, it needed a quarter-second pause, so tight hooks got no throws).
- The Learn panel (Delay or Reverb) shows **THROW IS WORKING** with how many line ends it has heard since you opened
  Voxology, or **NO LINE ENDS HEARD** after 12 s of singing without one, with what to change.
- Because the end of a line is only known a quarter of a second after it, an echo due before that (a very short Time like 1/16) is skipped; the next repeat comes in at its proper level.

**Dimension** adds movement and width to the finished vocal (after Voices; the delay and reverb hear the vocal without it).

- **Chorus**: a slowly moving copy of your voice, left and right moving opposite ways. Thicker and wider, like a second singer right next to you. 20 - 35 % at a Speed around 0.5 Hz widens a hook or a stack without sounding like an effect.
- **Flanger**: the jet "whoosh" sweep. **Phaser**: the swirling, watery sweep. Both are effects you notice: use them on an ad-lib, an intro or one line (automate the module's ON button in Cubase).
- **Speed**: slow (0.1 - 0.5 Hz) is smooth; fast (2 - 5 Hz) wobbles. **Width**: 0 = the same both sides, 100 = left and right move opposite ways.
- The level stays the same at any Amount (within 1 dB). No added delay, so it works in Record mode too. Auto-Edit never changes it.

**Peaks (Output)** keeps the loudest moments of the finished vocal under the **Ceiling** (−6 to 0 dB, −1 by default):

- **Off**: as before.
- **Clip**: rounds off what reaches past the Ceiling (from 3 dB under it), a touch of grit when it works hard; below
  that, nothing changes.
- **Limit**: turns the whole vocal down for an instant when a word would pass the Ceiling, then back up (about 80 ms).
  Cleaner than Clip.
- It works after the Output knob, adds no delay, and A / B's **A** and BYPASS stay untouched. Auto-Edit leaves it as
  you set it. Most vocals never reach it; it's a safety for the loud words.

Each cell shows a short status under its name (for example "idle", "flat", "cut 80 Hz"). Cleanup's status reads "clipped in!" or "too hot in!" when the recording itself is distorted: fix that at the recording stage. "Clipped" means flat-topped peaks cut off by a clipper; the rounded peaks of a quiet 16-bit recording don't count.

## Learn panel: explanations, warnings and the report

The right-hand panel tells you what each module does, why Auto-Edit chose its settings, and what to fix. It has two tabs:

- **THIS MODULE**: what the open module does, how to use each control, and live warnings about it.
- **AUTO-EDIT REPORT**: after Auto-Edit, one line per setting it chose and why. "CHECKED · KEPT" means it looked at a module and left it alone on purpose. With the beat on the side-chain, a **VOCAL FIT · YOUR BEAT** section comes first (see Vocal Fit).

**AUTO ANALYZE** (in the report, after your first Auto-Edit). Switch it **ON** and Voxology keeps listening while the
song plays. Every 12 seconds of voice it checks that part against what Auto-Edit heard, and when a part needs something new
it adds a card here (the tab then reads "REPORT · 1 NEW"):

| Card | What changed | What APPLY sets |
| --- | --- | --- |
| LOUDER HERE / QUIETER HERE | Your vocal comes in 4 dB or more louder or quieter (a new take, or closer to / farther from the mic) | Gate, Rider and Compressor |
| MORE NOISE HERE | The gaps are 6 dB or more noisier (fan, AC, another room) | Cleanup (Noise, gate) |
| MORE RUMBLE HERE / LOWER NOTES HERE | More energy under 60 Hz, or notes 3+ semitones lower than before | Cleanup (Low Cut, Pops) |
| MORE S HERE / SOFTER S HERE | The s sounds are 3 dB sharper (or 4 dB softer) | De-Esser |
| NEW TONE HERE | 3 dB or more change in part of the voice (another mic position, take or voice) | Tone EQ and Dynamic EQ |
| MORE MOVEMENT HERE / STEADIER HERE | Your delivery jumps more, or stays more even, between loud and soft words | Rider and Compressor |
| THE BEAT IS HERE NOW | Auto-Edit ran without a beat, and now one plays on the side-chain | Tone EQ, Compressor, and Output (FIT LEVEL). When Mixology sets this vocal's level: Tone EQ and Compressor only |
| THE BEAT IS LOUDER / QUIETER HERE | The beat moved 1.5 dB or more against your vocal | Output (FIT LEVEL). Never shown when Mixology sets this vocal's level (see below) |
| CLIPPED HERE, YOUR VOCAL IS IN THE BEAT | Something only you can fix (no APPLY) | Nothing: follow the steps, then GOT IT |

Each card lists every move it would make, **now → new**, picked by running Auto-Edit on that part (same style,
intensity and reference). **Nothing changes until you press APPLY**, and **UNDO** puts the moves back (the report stays).
**DISMISS** hides a card; that kind of change isn't shown again until your next Auto-Edit. A card stays until you apply
or dismiss it, so a hook that needed something is still listed while the verse plays. If a part changed but your
settings already handle it, there's no card. Read the "Do I need to fix it?" line first: a hook that's louder than the
verse is normal (the Rider evens it out), so LOUDER HERE matters only when the whole song is like that part.

It listens only while the song plays and Voxology's window is open, pauses while Auto-Edit listens, and never listens to
a bounce. It hears your vocal as it comes in (before Voxology), so your own knob changes are never "corrected". Your
ON / OFF choice is saved with the project; the cards aren't (they come back as it listens again). Each check takes a
fraction of a second; only when it finds something does it run the full Auto-Edit in the background (a few seconds).

How to read a warning card:

- **Red card** = worth your attention (for example CLIPPED RECORDING).
- **Blue card** = calm: optional or just information. In red mode (logo clicked) these turn red too.
- Every card answers **"Do I need to fix it?"** and then gives numbered steps. If the answer is "No" or "Optional", you can ignore it.
- **Input (since 0.80, on the Output page)**: the vocal's level into Voxology, before everything else (bypass and A still
  play the vocal as it came in). A take that comes in over the top of the meter (TOO HOT) gets it turned down by itself:
  Auto-Edit sets Input so the loudest words peak around -6 dB, then sets everything else for that level, and its report
  says **INPUT TURNED DOWN**. Already fixed at the source (clip gain or Pre-Gain lowered)? Then Auto-Edit leaves Input at
  0. The TOO HOT card has a **TURN INPUT DOWN** button: one click sets Input and moves the gate's threshold, the Rider's
  target, the Compressor's Peak and Threshold and Saturation's Drive with it, so the vocal sounds the same, only at a
  normal level (Mixology's **FIX IT** does the same on every vocal it lists). IN at the bottom reads the level after
  Input. Fixing it at the source is still a little better: your DAW's own meters then read right too. Input isn't saved
  in My Chains (it follows the take, not the voice).
- A card that has you change the vocal's level (TOO HOT, QUIET RECORDING, ONE-SIDED TRACK, CLIPPED RECORDING) ends with **press AUTO-EDIT again**: the gate, Rider and Compressor are set for the level Auto-Edit heard, so after a clip-gain change the gate would cut words and the compressor stop working. Voxology's Output keeps your vocal at the level it came in, so a quiet recording stays quiet: turn its clip gain up, then run Auto-Edit again.

## My Chains: your setup, on every song

Click **MY CHAINS** (under INTENSITY).

- **Save**: get a sound you like (Auto-Edit, then your own tweaks), type a name in the box (for example "My Lead") and press **Enter** or **SAVE**. It's saved on your computer (Documents\Voxology\Chains), so it's there in every project. Saving with a name you already have replaces it. The button then shows the chain's name, also after you reopen the project (deleting that chain clears it).
- **Load**: click a name. Every module is set the way you saved it. With **Keep this song's key when loading** ticked (the default), the song's Key, Scale, key source, MIDI mode and switched-off notes stay as they are.
- Not part of a chain: REC, bypass, A / B, MATCH, Auto-Edit's Style and Intensity, and BEAT mode.
- **✕** next to a name deletes it.
- **Quick Looks** change only their own modules, on top of what you have: **Hard Robot** and **Smooth Tune** (Pitch), **Stacked Hook** (with Crew), **Harmony 3rd + 5th** and **Deep Ad-lib** (Voices), **Phone Voice** (Low Cut, Tone EQ, Saturation), **Wide Chorus** (Dimension), **Ad-lib Echo** (Delay), **Line Throws** (Delay and Reverb throws) and **Big Space** (Reverb).
- **Start fresh** sets every module back to neutral (the key stays when ticked).
- **UNDO** takes back the last chain, look or Start fresh (the Auto-Edit report stays).
- A chain saved with an older Voxology still loads; anything newer than the chain starts off.
- **From the Sonicology Rack**: **SAVE** on Voxology's row saves this setup too, named after the track and the time
  ("Lead Vox 17 Nov 22.41").

Tip: one chain per kind of part works well: "Lead", "Hook stack", "Ad-libs". Auto-Edit fits a chain to a new recording, but it sets every module, so run Auto-Edit first and load a Quick Look on top, not the other way round.

## References: aim at a pro sound

A reference makes Auto-Edit aim at the tone of a real finished vocal instead of the style's target. Click the **REFERENCE** pill (it shows the reference's name once one is loaded) to open the menu; **No reference (use the style)** at the bottom removes it:

- **BUILT-IN**: 17 measured groups of finished pro vocals, in three sections: MALE, FEMALE and MIXED. Only measurements are stored, never audio. Projects saved with an older version keep their reference (renamed to today's name).
- **YOURS**: every vocal file you've added. Click ✕ to remove one, ✂ to mark one as split from a full song (see below).
- **+ Add a vocal file…**: pick a WAV, AIFF, FLAC, MP3 or OGG file. It's measured once and saved in Documents\Voxology\References, so it's there in every project.
- **No reference**: back to the style's own target.

| Section | Built-in | Pitch | Measured from |
| --- | --- | --- | --- |
| Male | Male pop singer | *Natural* | 15 released pop songs (MoisesDB) |
| Male | Male R&B singer | *Natural* | 7 R&B lead vocals (Cymatics sample packs, mostly dry stems) |
| Male | Male trap, melodic | *Natural* | 15 melodic trap lead vocals, the finished (wet) mix (Cymatics Infinity sample packs) |
| Male | Male singer, rock / indie | *Natural* | 18 finished mixes (MUSDB18) |
| Male | Male rap, released songs | *Off* | 17 released rap songs (MoisesDB) |
| Male | Male rap, rhythmic | *Off* | 12 finished mixes (MUSDB18) |
| Male | Male trap rap | *Off* | 3 trap rap vocals, finished (Looperman, cleared for commercial use); their boomy low end follows your STYLE |
| Female | Female pop singer | *Natural* | 26 released pop songs (MoisesDB) |
| Female | Female R&B singer | *Natural* | 4 R&B acapellas (Cymatics sample packs) |
| Female | Female trap singer | *Natural* | 6 melodic trap lead vocals, the finished (wet) mix (Cymatics Infinity sample packs) |
| Female | Female singer, bright | *Natural* | 26 finished mixes, the brighter half (MUSDB18) |
| Female | Female singer, warm | *Natural* | 25 finished mixes, the warmer half (MUSDB18) |
| Female | Female electronic singer | *Natural* | 13 released electronic / dance songs (MoisesDB) |
| Female | Female rap, rhythmic | *Off* | 35 finished mixes (MUSDB18) |
| Female | Female trap rap | *Off* | 1 trap rap vocal, finished (Looperman, cleared for commercial use): very bright top; one rapper, so it leans toward her tone |
| Mixed | Sung hooks, wet | *Natural* | 11 finished hooks, male and female, effects baked in (Cymatics) |
| Mixed | All voices, pro average | *Natural* | all 143 MUSDB18 vocals |

The *Pitch* tag after each name (in italics in the menu) says how tuned that reference sounds, as one of Voxology's Pitch modes, so you can pick one that fits your mix. *Natural* = notes centred on pitch with the voice's own movement kept; *Off* = rapped, no audible tuning; *Classic* = the hard auto-tune sound: notes snapped close to pitch with little movement left inside them. Measured on the vocals themselves; the MoisesDB groups are labelled by kind. No built-in sounds like Classic or Robot (even the trap ones are tuned tightly but naturally): for that sound, set Pitch's Mode (or pick the Robot style; Trap Lead tunes hard too, but leaves a rapped take untuned). The tag is a guide only: Pitch still follows your STYLE.

After picking a reference, press **AUTO-EDIT** again so it re-aims.

A reference's "s" brightness moves the De-Esser's aim at most 3 dB from your STYLE's own, so a soft singer's gentle "s" (Female singer, warm) can't de-ess a rap vocal into a lisp. The report then says the "s" is "brighter than the reference's" (not "sharp") when it's fine for your style.

Best files to add: the **acapella or vocal stem** of a song you love, dry or lightly processed. A full song (with the beat) only works roughly; the Learn panel warns "FULL SONG?". It listens for a kick and 808 (40 - 100 Hz), so rumble under your own acapella (AC, traffic, a desk) doesn't count as a beat. Most online acapellas are **wet** (reverb or echo baked in): Voxology notices, takes only their tone and "s" brightness, and leaves space and compression to your STYLE.

**No acapella? Split the song yourself.** The free app UVR (Ultimate Vocal Remover) pulls the vocal out of a full song on your computer: pick a vocal model (for example MDX-Net "Voc_FT"), choose Vocals only, and load the vocal it makes with **+ Add a vocal file…**. Use it for your own reference only.

- Voxology spots a split vocal by its file name (UVR's "(Vocals)", Demucs' "vocals", model names) and marks it with ✂. Rename it, or click ✂ in the menu, to change that.
- For a split vocal, Auto-Edit matches its tone from 250 Hz up, its "s" brightness and its punch, which measure the same as the real vocal track (tested on 142 songs split with UVR: "s" and punch within about 1 dB, tone from 250 Hz up typically within 1 dB). It leaves out the low end (a splitter gives part of it to the bass: 9 dB too low at 100 Hz) and the space (the reverb goes with the music): those follow your STYLE.

## The beat: key detection, Vocal Fit and Unmask

Let Voxology hear your beat and it gets the key right, checks how your vocal sits against it, and makes room for the vocal. The beat is the surest way to find the key; the voice alone is often unsure, especially on rap.

**Pitch key, Auto (the default)** uses the surest of these, in this order:

1. **Side-chain**: the beat sent into the vocal's Voxology. Cubase: click the side-chain button at the top of the Voxology window, then on the beat track add a Send to "Voxology - Side-Chain".
2. **A second Voxology on the beat** in BEAT mode (below).
3. **Your voice**: needs about 6 seconds of held notes. If it stays unsure, Pitch snaps to the nearest note (Chromatic) until you pick the key under **MANUAL**.

The Pitch page shows where the key came from ("beat: Dm", "voice: Dm", "voice: listening…"). Honey Tune's Auto key gets the beat's key either way (a side-chain or a Voxology in BEAT mode).

**Vocal Fit**: with the beat on the side-chain (step 1 above), Auto-Edit records the beat while it listens to your vocal and sets the chain for that beat. It nudges two modules the way pro vocals sit in their own beats:

- **Tone EQ**: pro vocals follow their beat's tone a little. Over a beat with more presence (2 - 5 kHz) the vocal gets a bit more too, so the words aren't buried; the same for low-mids and air. The target moves at most 1.5 dB, and a band only moves when your vocal is outside the normal range.
- **Compressor**: over a punchy beat (space between the hits) your words keep up to 1 dB more punch; over a steady, wall-of-sound beat the vocal is smoothed a little more. If the compressor can't get there on your take, it leaves it as the style set it and says so.

The report's **VOCAL FIT · YOUR BEAT** section (and a "Vocal Fit" line in those two modules) shows:

| Line | What it tells you |
| --- | --- |
| Beat heard | How many seconds of beat played under your voice (it needs 4 s; with less, the chain is set as if there were no beat) |
| Vocal vs beat | Your finished vocal's loudness against the beat's. Pro mixes put the vocal about 2 dB under the beat (most between 0.6 and 4 dB under) |
| FIT LEVEL button | When Mixology sets this vocal's level, a line in its place says so and there's no button (see With Mixology and Masterology). Otherwise it appears when your vocal is 1 dB or more off that. It shows the move first ("FIT LEVEL: OUTPUT TO −2.5 dB"); click it to set Voxology's Output there, click again to put it back. It moves Output at most 6 dB (the rest is the fader's). Nothing changes unless you click |
| Top end (hi-hats) | How bright the beat is (dark, typical, bright) |
| Low end (808 / kick) | How heavy the beat's low end is (light, typical, heavy) |
| Movement | Steady (a wall of sound) or punchy (space between the hits) |
| Tone for this beat | How far the Tone EQ target moved for this beat |
| Compressor for this beat | How much more (+) or less (−) punch your words keep |
| Covers your voice | Where the beat covers your words more than in pro mixes, if anywhere. Then a **BEAT COVERS YOUR VOICE** card gives the steps to make room there with Unmask (below), or, if a Voxology in BEAT mode is already in the project, how to make it dip deeper |

The level reading and FIT LEVEL are only right with the **vocal fader at 0 dB** and the beat's side-chain send at **0 dB, post-fader**: Voxology can't see or move Cubase's faders (no plug-in can). Rap often sits a little louder than the pro middle: skip FIT LEVEL if you like your vocal up front. If the report says **BEAT SILENT**, the side-chain is on but no beat reached it: switch the beat track's send on (0 dB) and run Auto-Edit again while the beat plays.

Send the **beat only**. If what reaches the side-chain has your own vocal in it (a full mix, a bounce with vocals, or a bus with the vocal on it), the report says **YOUR VOCAL IS IN THE BEAT** and Vocal Fit stays out: it would be fitting your voice to itself. Send the instrumental (or a group with just the music) and run Auto-Edit again. Voxology can tell your own vocal by how the sound follows your words; it can't reliably tell a different singer's vocal (a sampled hook) in a beat, so it doesn't warn about that.

Without a beat, Auto-Edit works exactly as before. The pro numbers come from 143 released songs (MUSDB18, mostly rock and pop; trap beats often read brighter and punchier).

**Unmask (BEAT mode)**: put a second Voxology on the beat track and flip its switch to **BEAT**. While you sing, it dips the beat only in the frequency bands where your voice sits, so the vocal cuts through without turning it up. In the gaps the beat comes back full.

- **Amount**: how deep the dips go (default 50 %).
- **Focus**: Centre (dips only the middle of the beat; keeps its width) or Full.
- **Make room for**: all vocals, or one vocal track by name.
- Both Voxologys must be in the same project. If the Learn panel says NO VOCAL HEARD, check the vocal's Voxology is on and playing.

## Honey Tune: edit every note

Honey Tune shows each sung note as its waveform on a piano roll, so you can fix single notes by hand. It needs a DAW with ARA (Cubase Artist or Pro, Studio One, Logic, Reaper, Cakewalk). Cubase Elements has no ARA.

**Quick start** (the **?** button, or the **?** key, opens this page)

1. Open Honey Tune on your vocal clip and wait a few seconds while it listens.
2. Check **KEY**: Auto finds it. If it says **KEY UNSURE** in red, pick your song's key.
3. Set **SNAP TO NOTE**: click its **▾** for a starting point (**Natural** suits most songs).
4. Press **N** to go through the notes with an **amber dot** (notes to check): each plays, its line says what's up, and **D** fixes it.
5. Drag any note that still sounds wrong: up / down for pitch, sideways for timing. Press **B** to compare with the original, **Ctrl+Z** to undo.

**Keys and mouse** (on a Mac: Cmd for Ctrl, Option for Alt)

| Key / mouse | What it does |
| --- | --- |
| Click a note | Select it (and hear it while your DAW is stopped) |
| Ctrl-click, Shift-click, drag a box | Select several notes |
| Drag a note up / down | Pitch: the next notes of the key (Shift: any semitone; Alt: free, in cents) |
| Drag a note sideways | Earlier / later, onto the beat (Alt: anywhere) |
| Drag a note's end | Longer / shorter |
| Ctrl + drag up / down | Louder / quieter |
| Double-click a note | Snap it to the key |
| Alt + double-click a note | Split it in two there |
| Click a key on the left | Select every note at that pitch |
| Alt + click a key on the left | That note into / out of the key |
| Right-click | The note's menu (on a key: the key's notes and the tuning) |
| S | Snap the note to the key |
| D | Fix a note to check (any other note: steady it) |
| N | Next note to check |
| M | Mute / unmute |
| J | Join with the next note |
| Delete | Reset the note |
| Up / Down arrow | The next note of the key (Shift: a semitone; Alt: 5 cents) |
| Left / Right arrow | The note before / after |
| L | Loop and play the note in your DAW |
| Enter | Play / stop from the playhead |
| B | Original / Tuned |
| F | The whole clip / back to the close-up |
| Esc | Select none, stop hearing a note |
| Ctrl+A | Select all notes |
| Ctrl+Z / Ctrl+Y | Undo / redo |
| Mouse wheel | Scroll up / down (Shift: in time; Ctrl, or + / -: zoom) |
| Alt + wheel, Alt + / - | Taller / shorter rows |
| ? | This page |


**Open it in Cubase**: select the vocal clip, then **Audio > Extensions > Honey Tune**. It listens to the clip first (a few seconds per minute of audio), including an AI pitch check that fixes octave slips and finds missed notes. High notes (up past a soprano's top C) and breathy or raspy voices are read in the octave you sang, each as one note. The status line reports what it found. The **?** button at the top right opens this manual.

**Other DAWs** (before a clip is open, Honey Tune's status line says how for yours):

- **Studio One**: right-click the vocal event > **Edit with Honey Tune**.
- **Logic Pro**: put it in the vocal track's first plug-in slot, then select the region.
- **REAPER**: add it as a take FX on the vocal item (right-click the item > Take > Take FX chain).
- **Cakewalk**: right-click the vocal clip > **Region FX > Honey Tune**.
- **Ableton Live** doesn't run ARA plug-ins: use Voxology's Pitch there.

**Window size**: drag the window's corner to resize it. It opens 1280 px wide with every control on one row. In a narrower window (down to 900 px) the KEEP sliders and the Undo / Snap / Reset buttons move to a second row, so nothing gets cut off.

**Reading the notes**

| Look | Meaning |
| --- | --- |
| Light blue note | The note plays as sung, in key |
| Its shape | The sung waveform: taller = louder (the clip's loud singing is the full height); the darker core is its average loudness |
| Gold note | Honey Tune pulled it onto the key |
| Red glow | It will play off-key (also when you drag a note onto an off-key note) |
| Dashed outline | Where the note was sung, after you move it |
| Dashed outline, no fill | A muted note (M brings it back) |
| Amber dot | A note to check: press N to go to it, D to fix it |
| Black line | The pitch the note will play, with its drift and vibrato as you keep them (Original: as sung). A note you steady draws flat. It runs on into the next note when you sang them in one breath: the slide between them |
| Sand-gold lanes | Notes outside the key (on Chromatic: the black keys) |

**Top bar**

- **KEY / SCALE**: Auto finds the key in this order: the key you pick, the project's key (Cubase key signature), the key Voxology's Pitch uses on this track (from the beat on its side-chain, or picked there), Voxology's beat key (any Voxology in the project that hears the beat: on its side-chain or in BEAT mode), then the voice. On Auto, SCALE shows the key in use (**Auto: F Minor**) and the status line says where it came from. If it says **KEY UNSURE** in red, pick your song's key.
- **SNAP TO NOTE**: how hard the notes are pulled onto the key. 100 % = every note all the way. Below that, the notes that are further off are pulled harder: at 70 % a note sung 50 cents off ends about 4 cents off, while one only 5 cents off is barely touched (it keeps its life). Click the **SNAP TO NOTE ▾** label for starting points: **Natural** (fixes what sounds wrong, keeps the life), **Polished**, **Tight** (modern pop, steady notes), **Hard** (the tuned effect).
- **KEEP DRIFT / KEEP VIBRATO**: how much of the movement inside each note stays, for every note you haven't changed with its own sliders. Drift is the slow part (the note sagging or creeping, slower than about 2.5 times a second); vibrato is everything faster, including the wobble of a shaky voice. Both at 0 % = steady notes.
- **Original / Tuned** (or press **B**): hear and see the clip as recorded or with your edits. While Original is on, the status line says so in red: what plays, and what an export gets, is the untuned take.
- **Fit** (or **F**): the whole clip; click again for the close-up view around the playhead. **Undo / Redo** take back note edits and changes to KEY, SCALE and the three sliders alike.
- **Your own key notes**: **Alt + click** a key on the left keyboard to switch that note into the key (a wider, brighter gold mark) or out of it (a small red ×). Use it for a song that borrows a note (an F# in C major, say): Snap then leaves your F#s alone. The status line shows it (**key C Major + F#**). Picking another KEY or SCALE starts again from its own notes; right-click a key for **Back to the key's own notes**.
- **Tuning** (right-click a key > **Tuning**): where A sits. **Auto** (the default) takes the beat's tuning from the Voxology on this track when it hears the beat (a beat tuned to A = 443 Hz puts every "in tune" note 12 cents up, so the vocal sits with the beat instead of clashing). Or pick a fixed one (432 to 446 Hz). The status line shows it when it isn't 440.

**Selecting notes**: click a note; **Ctrl-click** adds or removes one; **Shift-click** takes every note from the selected one to that one; drag a box on the empty grid (Ctrl: adds to what's selected); **Ctrl+A** selects all; click a key on the left keyboard for every note at that pitch; **Esc** selects none. Everything below then works on all the selected notes at once (one Undo step): dragging one moves them all by the same step (in time: as far as the nearest note that isn't selected lets them), the keys, the right-click menu and the bottom bar's sliders and buttons.

**Editing a note** (click it to select):

- Drag up / down: move it to the next notes of the key (**Shift**: any semitone; **Alt**: free, cent by cent).
- Drag the middle sideways: move it in time. Drag an end: make it longer or shorter. With your DAW's bars and beats, the note's start (or the end you drag) lands on the nearest beat, or half / quarter beat when you zoom in (a line shows where); hold **Alt** to place it anywhere. A note stops at its neighbours and at the clip's ends (it can't be pushed into another note).
- **Level**: **Ctrl + drag** a note up or down to make it louder or quieter (it shows the dB; **Shift** for finer steps); its shape grows or shrinks to match. **M** mutes it (it shows as a dashed outline) and **M** again brings it back. The right-click menu has **Louder (+3 dB)**, **Quieter (-3 dB)**, **Mute** and **Reset level**. The change eases in and out over 10 ms, so it never clicks.
- Double-click: snap it to the key. **Delete**: reset it. Arrow keys: up / down = the next note of the key (**Shift**: a semitone, **Alt**: 5 cents), left / right = next note.
- **Split a note in two**: hold **Alt** over it (a line shows where) and double-click there. Each part then has its own pitch and snaps on its own: use it when Honey Tune heard two sung notes as one (a slide up into a new note, say). **Join notes into one**: **J** joins the selected note with the next one (or the selected neighbours into one): use it when one sung note shows as two. Both are in the right-click menu too, undo like any edit and are saved with the project. Splitting where you joined (or joining where you split) puts the notes back as Honey Tune found them.
- **Hear a note**: while your DAW is stopped, clicking a note plays it (on its own track; your DAW's playhead stays where it is), and after you change a note it plays the result once it's ready. **Esc** stops it; the right-click menu turns it off ("Hear notes as you click and change them").
- **Notes to check**: an **amber dot** marks a note Honey Tune isn't sure it got right, and the status line counts them (**3 notes to check**). Press **N** to go to the next one (it's selected and plays while your DAW is stopped); its line says what's up and what **D** does about it:
  - **looks like one note cut in two**: D joins it with its neighbour;
  - **sung as F#, which isn't in the key**: Snap moves it a semitone; D keeps the note you sang (or Alt + click F# on the keyboard to add it to the key);
  - **sung between E and F**: Snap may pick the wrong one; D moves it to the other;
  - **a long note that wanders off pitch**: D holds it steady (no drift; its vibrato stays).
  A note you change is no longer flagged. If it sounds right as it is, right-click it > **It's fine: stop flagging it**.
- **Right-click** a note for its menu: snap to the key, steady it, fix a note to check, louder / quieter / mute, loop and play it, play from here, split it or join it, and reset just its pitch, its timing, its tone, its drift and vibrato or its level (or everything).
- Keys: **S** snap, **D** fix a note to check (any other note: steady it, no drift, no vibrato), **N** next note to check, **M** mute, **J** join, **L** loop and play the note in your DAW, **Enter** play / stop from the playhead, **Esc** deselect.
- Steadying keeps the very start and end of a note as you sang them (the scoop into it and the fall off it, up to 60 ms each): only the sustain goes straight, so it doesn't sound robotic.
- A moved note moves whole: its attack and release go with it (no scoop from the old pitch), it stays as loud as you sang it, and between two notes sung straight into each other the change follows your own slide. Moved in time, it takes its consonants along whole (the "s" or "t" before it, its ending after it); only the silence or breath between notes stretches or squeezes. Notes you didn't change come out exactly as recorded, and a stereo take keeps its stereo image.
- Bottom bar for the selected note: **NOTE DRIFT**, **NOTE VIBRATO**, **NOTE FORMANT** (+ thinner, − deeper; pitch stays), **Snap note to key**, **Reset note**, **Reset all notes**.
- **A wobbly note**: moving a note (or snapping it) keeps its wobble, on purpose: it moves the note as sung. To steady it, set **NOTE DRIFT** and **NOTE VIBRATO** to 0 (both: the wobble of a shaky voice is mostly "vibrato", and DRIFT alone leaves most of it). The note's line says "wobbles 30 cents..." while it moves, and "steadied" after; the line through the note goes flat. For the whole clip use KEEP DRIFT / KEEP VIBRATO. A very wobbly note can show as two notes: steady both.
- Every slider (top and bottom bar): click the number box next to it to type an exact value, then press **Enter**.
- **Ctrl+Z** undo, **Ctrl+Y** redo. Mouse wheel scrolls; Ctrl+wheel or + / − zooms in time; **Alt+wheel** or **Alt + / −** makes the rows taller or shorter.
- **Playhead**: it follows the song while it plays and stays where playback stops (or wherever the DAW's cursor is), so you can see where you are while you edit. Click or drag the ruler to move it; **double-click the ruler** to play from there. Scroll away while it plays and the view stays where you look (until the next play, a ruler click or F).

Your edits (and your splits and joins) are saved with the Cubase project.

**Voxology on the same track**: Voxology's Pitch rests there by itself while Honey Tune tunes the track, and Honey Tune's status line says so ("Voxology's Pitch rests on this track"). If it shows in red that Voxology's Pitch tunes this track too, Voxology re-tunes what you fix here: see Using both together.

## Using both together

Use Honey Tune for the tuning and Voxology for everything else. Voxology processes whatever Honey Tune plays, so its Pitch would tune the vocal a second time: it pulls the notes you placed by hand to its own key (in a test, every note outside Voxology's key moved about 70 cents away from where Honey Tune put it) and runs your voice through a second shifter. So **Voxology's Pitch rests by itself** on a track where Honey Tune tunes a clip:

- They find each other by the **track's name** (Cubase tells both). Voxology's 01 Pitch then says **HONEY TUNE TUNES THIS TRACK** and its bottom bar **PITCH RESTS**; Pitch keeps its settings for when Honey Tune is gone. Honey Tune's status line says "Voxology's Pitch rests on this track".
- Want Pitch's effect on top anyway (like the Robot sound)? Click **TUNE HERE ANYWAY** in 01 Pitch's Learn panel (**LET PITCH REST** undoes it). Voxology keeps that with the project, and Honey Tune's status line warns in red.
- Two tracks with the same name: they can't tell which one it is, so Pitch keeps tuning and both say so. Rename one of the tracks (or switch Pitch off by hand: click its dot).
- **AUTO-EDIT** leaves Pitch as it is while Honey Tune tunes the track.

1. Record the vocal (REC on in Voxology if you want to hear yourself tuned while recording; switch it off after).
2. Open the clip in **Honey Tune**. Let it snap the notes, then fix the few that sound wrong by hand (wobbly notes: NOTE DRIFT and NOTE VIBRATO to 0).
3. Check Voxology's bottom bar on that track says **PITCH RESTS** (with an older Voxology, or a DAW that doesn't name tracks: switch 01 Pitch off yourself).
4. Run **AUTO-EDIT** in Voxology for the rest of the chain.
5. Let Voxology hear the beat (on its side-chain, or a second Voxology on the beat in **BEAT** mode). Honey Tune's Auto key then follows the beat too, and Voxology makes room for the vocal.

Quick rule: a fast trap or robot effect = Voxology's Pitch alone (Robot or Classic mode). A natural, polished sung vocal = Honey Tune + Voxology with Pitch resting.

## With Mixology and Masterology

**Voxology** makes each vocal sound great, **Mixology** makes all your tracks work together, **Masterology** turns the
finished mix into the master. In the same Cubase project they tell each other what they do: nothing to set up.

- Voxology tells Mixology the track it sits on and what it does there (its compressor, de-esser, reverb, delay...).
  Mixology then treats that track as a vocal and never adds a second compressor, reverb or delay on top of
  Voxology's. Mixology's Tracks page shows a gold **VOX** tag on the track (**BEAT** for Voxology in BEAT mode).
- The bottom bar says what Mixology knows about this track (hover it for the details):
  - **MIXOLOGY ✓**: Mixology found this vocal and won't double Voxology's compressor, reverb or delay. Once Analyze Mix
    has heard it, the hover also says how loud the vocal sits against the beat and what your style wants.
  - **MIXOLOGY: ADD LINK**: Mixology can't hear this track. Put **Mixology Link** on it, after Voxology.
  - **MIXOLOGY: RENAME TRACK**: another track has the same name. Rename one so Mixology can tell them apart.
  - **MIXOLOGY: NO TRACK NAME**: your DAW doesn't tell plug-ins the track's name, so Mixology can't match it.
  - **MIXOLOGY: NOT A VOCAL THERE**: on Mixology's Tracks page this track isn't a vocal. Change its role there if it is one.
  - **MIXOLOGY** alone: Mixology is in the project but hasn't matched this track yet (give it a second).
- **Who sets the vocal's level? Mixology, when it's there.** Once Mixology found this vocal (**MIXOLOGY ✓**) and either
  moves its fader (its bridge is connected) or its Analyze Mix has heard it, the vocal's level against the beat is
  Mixology's job: FIT LEVEL is replaced by a line that says so, and Auto Analyze never shows **THE BEAT IS LOUDER /
  QUIETER HERE** (a beat that arrives still gets its Tone EQ and Compressor, but Output stays put). Why: Mixology's
  Balance moves the music faders as well as the vocal's, and those reach Voxology's side-chain (it's post-fader). If
  Voxology answered each of those moves with its Output, Mixology would answer back, and the two would keep correcting
  each other. Everything else Auto Analyze watches (a new take, noise, s sounds, tone, delivery) is still Voxology's: it
  listens to your raw vocal before any plug-in, so nothing Mixology or Masterology does changes those readings. Nothing
  changes by itself in any of the three: every suggestion waits for your click. A FIT LEVEL you pressed before Mixology
  took over can still be put back.
- **Recorded too hot?** When Auto-Edit finds the vocal clipped or over the top of the meter in the recording itself,
  Voxology tells Mixology: its Auto Mix, Balance, Polish and Vocal Pocket then say "fix this first" above their changes
  (lower the clip gain, press AUTO-EDIT in Voxology again, then let Mixology hear it again), because their level moves depend on it.
  Since 0.80 Mixology's box has a **FIX IT** button: it turns Input down in each of those Voxologys (TURN INPUT DOWN),
  and a vocal Input has turned down is no longer reported too hot.
- **A boxy mix that is mostly your vocal** (since 0.81): when Mixology's Analyze Mix finds the whole mix boxy (500 - 800 Hz
  over your song style's pro songs) and most of that is the vocal, its **FIX IT**, Polish and Auto Mix list a change on the
  vocal: "Voxology Tone EQ: 1.5 dB more out around 630 Hz". Applied, Voxology takes it out on the Tone EQ's **Mud** or
  **Nasal** band: one already working near there goes that much lower, else a band doing nothing moves there (Mud stops at
  -6 dB, Nasal at -5, Auto-Edit's own limits). If both bands are busy elsewhere, Mixology tells you to cut it by hand.
  Mixology's **Undo** puts the band back, unless you changed it since (then it stays yours).
- **One DAW for all three**: the DAW in the bottom bar is shared the same way as the song style.
- **One song style for all three**: pick the song's genre and style in **Mixology or Masterology** (the list of 75).
  Voxology knows it within a second, also after you reopen the project; there's no song picker in Voxology itself,
  because there it only suggests the vocal STYLE: Rap for Hip Hop, Trap Lead for hard trap, Melodic for melodic trap
  and Afrobeats, R&B for R&B, Pop for Pop, Natural Singer for Rock, Folk for Folk. It does that only on a track
  where you haven't picked the STYLE yourself (or chose **Follow the song** in the STYLE list): a song with rap verses and a melodic hook keeps each track's vocal style.
  Projects from before the shared style keep their vocal style as it was.
- **The beat's key** found by a Voxology in BEAT mode reaches Honey Tune and every Voxology in the project.
- **Only the project that plays.** With two projects open, the one that isn't active doesn't change the other's style
  or DAW, and loading a preset doesn't switch the song's style when the project already has one.
- **Same DAW, same process.** The link only works inside one program. DAWs that can run each plug-in in its own process
  keep them apart: in Bitwig set Settings > Plug-ins > Plug-in hosting to "By manufacturer" or "Together", in REAPER
  don't run them as separate / dedicated processes, in FL Studio don't make them bridged.
- Needs Voxology 0.52, Mixology 0.21 and Masterology 0.29.3 or newer, all three (the Sonicology installer puts in a
  matching set). Older and newer ones don't see each other: update all three together. Leaving the vocal's level to
  Mixology needs Voxology 0.53 (with Mixology 0.24 and Masterology 0.30 the three never chase each other's changes).

## Sonicology Rack: your whole suite in one view

The Sonicology Rack shows every Sonicology plug-in in your project in one place: Voxology and Honey Tune on your
vocals, Mixology Link on your tracks, Mixology on the Full Mix and Masterology on the master. You see each track's
chain, what every module is doing, and how the plug-ins work together. You can also **turn knobs and switch modules** right in the Rack: the plug-in that owns them makes the change,
exactly as if you had done it in its own window (Cubase records it, and you can automate it).

**Open it:** the **RACK** button beside **MY CHAINS** (under INTENSITY, top bar). It opens over this window, and the
window grows to about 85 % of your screen's height while it's open (the Rack shows a lot); **BACK TO VOXOLOGY** (or
Esc) brings you back, at the size the window had before.

**What it needs**
- Every Sonicology plug-in in the project at this version or newer (Voxology 0.57, Mixology 0.28, Masterology 0.33).
  An older one is missing from the Rack, and the Rack Coach warns you when it finds one: install the same beta of all
  three.
- **Press play.** Plug-ins join the Rack while your project plays (and only the project that plays), like the rest of
  the suite link. A stopped project shows "No Sonicology plug-ins are playing".
- **Named tracks.** The Rack matches plug-ins to tracks by the track's name. Two tracks with the same name get a
  warning: rename one.

**The RACK page**
- **The track picker** (top right, with arrows and a list): every track with a Sonicology plug-in, plus the Full Mix
  and the Master. The Rack starts on this vocal's track.
- **Signal Chain** (left): the picked track's modules top to bottom, grouped by plug-in, in the order the sound goes
  through them. Each says **ON**, **OFF**, **IDLE** (switched on but set to do nothing yet) or **RESTS** (Voxology's
  Pitch while Honey Tune tunes that track). Click one to look at it. **Chain Flow** (top) shows the same chain as a
  row of icons.
- **The module** (middle): its curve for an EQ (with the sound behind it) or its gain reduction / level over the last
  12 seconds, and its knobs exactly as set.
- **Change it from the Rack:**
  - **Drag a knob** up or down (hold **Shift** for fine moves). One drag is one move in Cubase's automation. The value
    under the knob follows as you drag.
  - **Mouse wheel** over a knob: a small nudge (hold **Shift** for a finer one); on a knob with a few options, the next
    or previous one.
  - **Double-click a knob** to put it back to its default.
  - **Click a knob with a few options** (Mode, Speed, Character...) to step to the next one.
  - **Click ON / OFF** at the top right of the module to switch it.
  - The line under the knobs says what you can do. Knobs that only show something (the key Pitch follows, what the
    Beat Listener hears, Masterology's Dynamics bands and loudness target) don't turn.
  - When a plug-in can't make a change, the Rack says why for a few seconds and the knob goes back.
  - **The knob jumps back by itself?** That track's automation is on Read (in Cubase, the **R** button is lit): Cubase
    plays its automation and moves the knob back. The Rack tells you. Switch Read off, or switch on Write (**W**) to
    record your move.
  - **Move a module** (new in Beta 33): drag its row in the Signal Chain up or down (the rows you can move have six
    dots on the right). Voxology lets you move Tone EQ, Dynamic EQ, De-Esser, Rider, Compressor and Saturation;
    Mixology Link (and Mixology on the Full Mix) EQ, Compressor, Multiband, Transients, Tone Balance, Loudness,
    Harmonics, Analog, Clipper and Width. The rest stay where they must be (Voxology's tuning and cleanup first, the
    space and the Output last; Mixology's Gate first, Final Touch, Space and the Limiter last), and Masterology keeps
    its mastering order. The sound dips for a split second while the module changes place. **RESET ORDER** (under the
    rows) puts back the plug-in's own order; **UNDO** takes a move back. The order is saved with your project (and in
    Voxology's MY CHAINS). Common moves: the EQ after the compressor (it shapes the squeezed sound), the De-Esser after
    the compressor (it catches the "s" sounds the compressor brought up), Saturation before the compressor (warmer, the
    compressor evens it out). The plug-ins' own windows keep their usual layout.
- **The top bar's tools** (on the RACK page, for the track you picked):
  - **UNDO / REDO** (the curved arrows): the Rack's own changes, one at a time (a drag, a click, a switch, a fix, a
    whole A / B flip or BYPASS). Your DAW's undo doesn't cover plug-in knobs; this does, for what you changed in the
    Rack (up to 60 steps, while the Rack's page is open).
  - **A / B**: two versions of this track's settings (every knob and switch the Rack shows for it). Click **B** and it
    starts as a copy of A; change things, then click **A** or **B** to flip: the Rack sends just the differences. Each
    flip is one UNDO step.
  - **BYPASS**: this track's Sonicology plug-ins off (each one's own bypass: Voxology's, Mixology Link's processing,
    Masterology's), to hear before and after. Click it again, or leave the Rack, and they come back on. Honey Tune
    keeps playing what it tuned (it has no bypass of its own). For a fair comparison on a vocal, switch on Voxology's
    MATCH first (Voxology's processed sound is often louder).
- **Rack Coach** (right): **How they work together** (green: fine, blue: good to know, red: fix it, for example two
  compressors on one vocal, Pitch and Honey Tune both tuning, two Masterologys, or Mixology's Limiter before
  Masterology), the chain overview, and what the picked module is for. Many red lines come with **one-click fixes**
  (for example "Turn Mixology's Compressor off" or "Turn Voxology's Compressor off"): click one and the plug-in that
  owns that module switches it off; **UNDO** in the message switches it back on.
- **Gain staging** (in the Rack Coach, for the track you picked): each plug-in's level going in and coming out (peaks,
  live) and how much it adds. It warns when one makes the track much louder (louder sounds better by itself, so
  compare at the same level: Voxology's MATCH does it for you) or peaks close to 0 dB. Masterology is meant to make
  the mix louder, so only its peaks count.
  - **Track fader**: the track's fader in your DAW, as Mixology's DAW bridge reads it (so only with Mixology on the
    master and its bridge connected). Turn it like any knob in the Rack (drag, mouse wheel, double-click for 0 dB,
    UNDO); Mixology moves the fader, and its History has the move. It moves when the track is among the channels the
    DAW shows Mixology right now (Mixology's Tracks page); for another, the Rack says so.
- **SAVE** (on Voxology's row in the Signal Chain): keeps this vocal's whole Voxology setup in Voxology's **MY
  CHAINS**, named after the track and the time ("Lead Vox 17 Nov 22.41"), to use on your next song.
- **Insert order** (in the Rack Coach): Mixology Link belongs in the last insert slot, after Voxology, so Mixology
  hears the finished vocal. Your DAW doesn't tell the plug-ins their order, so the Rack listens: while the vocal plays,
  it compares how the Link's input moves with Voxology's input and output. When the Link plainly hears the vocal before
  Voxology, a red line says so. It needs several seconds of singing and a Voxology that changes the vocal (its
  compressor or Rider working); otherwise it says nothing rather than guess.
- **The bottom bar:** IN and OUT of the picked plug-in, and the mix's loudness (from Mixology, or what reaches
  Masterology). A dash means nothing has measured it yet.

**The MODULES page:** every module in the suite as a card: search, filter by kind (vocal, mixing, dynamics, space,
mastering...), what it's for, and where it plays in your project (click to jump to it on the RACK page). When the
module is off on the track you picked, **TURN ON HERE** switches it on there; **UNDO** in the message switches it back
off.

**The SESSION page:** every track in your project on one screen, each with what plays on it: one pill per module,
grouped by plug-in (dim pills are off), and how many things on it are worth fixing. Click a pill to open that module on
the RACK page.

**WHAT TO FIX FIRST** (the SESSION page's right side): one list for the whole project, worst first, numbered. It puts
together Mixology's setup check (things no mixing move fixes, such as a vocal without Mixology Link or two tracks with
one name), what the plug-ins do together that works against you (two reverbs on one vocal, two tuners...), Mixology's
**Mix Assistant** points from **Analyze Mix** (a buried vocal, a kick and 808 that clash, mud...; Mixology 0.39 or newer
on your master channel), and a Link in the wrong insert slot. Each point names its tracks: click a track to open it on
the RACK page, **COACH** to let the Coach build that track, or a one-click fix where there is one. "In Mixology:
Balance" (or Clean Up, Polish, Vocal Pocket) names the smart tool that fixes it. Points a tool already fixed since
Mixology listened come last, ticked. Until Analyze Mix has listened the list says so, with the Rack's own points.

**GUIDED MIX** (new in Beta 35; the button at the top of the SESSION page): your first mix, one step at a time. The
steps take the left column while it runs (on the COACH page, in place of the signal chain): **check the setup** (fix
the red points in WHAT TO FIX FIRST), **let Mixology hear the mix** (ANALYZE MIX from the guide: play the busiest part
of the song; FINISH once it has heard enough), **what to fix first** (read the list), then **the Coach on each track**
(vocals first, then bass, drums, the beat and the rest: ANALYZE & BUILD, PREVIEW, then KEEP PLAN or BACK TO YOURS),
**the master**, and **finished** (what you kept and skipped). NEXT and the arrow go forward and back, SKIP leaves a
track as it is, and you can click any step. Close it with the X and **GO ON WITH GUIDED MIX** picks up where you were
(while the Rack stays in the same plug-in). Pro? Just don't press it: nothing changes unless you start it.

**The COACH page:** the Coach builds a track's whole chain for you, shows you why, and shows the result before you take
it. It works through the plug-in that owns the track: a **vocal with Voxology** (0.64 or newer, not in BEAT mode)
through Voxology's Auto-Edit (below), **any other track with Mixology Link** through Mixology (see "The Coach on a
Mixology track"), and **the master** through Masterology's Auto-Master (see "The Coach on the master").

For a vocal:
1. **AUTO RACK SETUP:** pick the **STYLE** and **INTENSITY** to aim for (the same choices as Voxology's Auto-Edit; a
   reference you picked in Voxology counts too). Press **ANALYZE & BUILD** and play the song: Voxology listens to about
   12 seconds of singing, works out every module, then plays your take through the plan and measures it again.
   Nothing changes your sound yet.
2. **ANALYSIS RESULTS:** your take's tone (blue) against what Auto-Edit aims for (the dashed line), and **what stands
   out** (red: worth fixing, amber: good to know): mud, harshness, sibilance, not enough air, an uneven level, noise.
3. **RECOMMENDED CHAIN:** the modules the plan uses, in signal order. Click one: **WHY I BUILT THIS RACK** (right)
   lights up its settings and the reason for each.
4. **BEFORE vs PROPOSED** and **RESULTS:** measured on your own take, before and through the plan (for example "Mud
   +3.4 → +0.8 dB"). No guesses.
5. **APPLY TO TRACK** sets every module as planned, in one step: **UNDO** puts back what you had (and the plan can be
   applied again). **SAVE CHAIN** keeps the result in Voxology's My Chains; **TWEAK MANUALLY** opens the RACK page.
   **ADJUST FIRST** (right) says which knobs to try first if you want it a little different.

Auto-Edit in Voxology's own window still works as before (it applies straight away).

**The Coach on a Mixology track** (a beat, drums, bass, keys, any track with Mixology Link; Mixology 0.36 or newer on
your master channel): **ANALYZE & BUILD** runs Mixology's AUTO rules on all five pages at once (EQ, Dynamics, Space,
Tone, Stereo), so each fix goes on the page that suits it and nothing is done twice. It works from what Analyze Mix
heard; when Mixology hasn't heard the track play, the Coach listens to it first: play a part where it plays (about 8
seconds of it). The page shows the track's **ROLE**, the **STYLE** and how long Mixology **HEARD** it; **what stands
out** (mud, a dull top, harshness, boom, an uneven level, a dry or narrow track...); the Link's modules the plan uses,
each setting with its reason ("EQ: Flat → −3.0 dB at 315 Hz: 250 - 500 Hz is 7.9 dB over its mids"); and the track's
tone now and with the plan's EQ and Tone Balance (from those filters' own curves). **APPLY TO TRACK** sets it all as
one step in Mixology's History; **UNDO** takes it back.

**The Coach on the master** (pick **Master** in the Rack; Masterology 0.41 or newer on your master channel): the Coach
works out the whole master through Masterology's **Auto-Master**, without changing anything. Pick the **GENRE**,
**INTENSITY** and **TARGET** (how loud: Streaming, Loud release or Club; the same choices as Auto-Master; a reference
loaded in Masterology's Match ref counts too), press **ANALYZE & BUILD** and play the song. Masterology listens to the
whole song if you let it (best), or press **BUILD NOW** once it has heard 12 seconds; **STOP** stops listening. It
then plays the loudest part of your mix through the plan and measures it again. The page shows **what stands out**
against your genre's masters (too much low end, not enough low mids, too much air, quieter than the target, peaks at
0 dB...), the modules the plan turns on with each setting's reason ("Maximizer: Drive +23.9 dB: lands this part at
−9.0 LUFS, your Loud target"), your mix's tone and the master's, and the **RESULTS** measured on your mix (loudness,
true peak, punch, stereo bass, each tone band against the aim). **APPLY TO MASTER** sets it all as one step in
Masterology's UNDO; **UNDO** takes it back. Auto-Master in Masterology's own window still works as before.

**After APPLY:** press **ANALYZE AGAIN** whenever you like. The Coach compares its plan with the settings the plug-in has
now (and, for a vocal, measures your take through them): each module already set as planned says **Already set**, and
when nothing is left to change it says so and the button reads **NOTHING TO CHANGE** (it no longer offers the same plan
again).

**PREVIEW (hear it before you apply it):** when a plan is ready, press **PREVIEW**: the plan plays on the track (or the
master), but nothing is kept yet and nothing goes into UNDO or Mixology's History. While the song plays, flip
**PLAN / YOURS** to compare. The louder of the two is turned down to match the other, so you judge the sound, not the
volume; the bottom bar says by how much (on a Mixology track it's an estimate from the plan's EQ and Tone Balance;
Voxology and Masterology measure it). **KEEP PLAN** applies it, as APPLY does (one UNDO step); **BACK TO YOURS** puts
your settings back. If no Rack shows the track for a few seconds, the preview ends by itself and your settings come
back. Saving the project during a preview keeps your settings in Voxology and Masterology; on a Mixology track, press
KEEP PLAN or BACK TO YOURS before you save.

**Light or dark:** click the spinning cube at the top left. All three plug-ins remember your choice.

**Good to know**
- Honey Tune has no RACK button: it shows up in the Rack above Voxology on the track it tunes.
- Mixology Link has a RACK button too (top right of its window): the Rack opens on the Link's track.
- The Rack costs nothing while it's closed: the plug-ins send their details only while a Rack is open.
- **Locked for a moment:** while Voxology's Auto-Edit or Masterology's Auto-Master listens or works, the Rack can't
  change that plug-in (a lock and the reason show under its knobs). It can again as soon as it has finished.
- **Mixology's padlock** stops Mixology's automatic moves (Auto Mix, AUTO), not your own: you can still change a
  padlocked track's Link from the Rack, as on Mixology's own pages.
- **Mixology's processing off on a track:** switching a module on in the Rack also switches the processing on, unless
  other modules would start with it; then the Rack asks you to do it in Mixology.
- **Honey Tune:** Snap to Note, Keep Drift and Keep Vibrato are its settings for all its clips (as in its window), so a
  change from the Rack re-tunes every clip. A drag is applied once, where you let go. Key and Scale stay Honey Tune's
  own choice.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Chrome says the download is dangerous | Ctrl+J, then Keep. The plug-ins aren't code-signed yet |
| Voxology or Honey Tune doesn't show in Cubase | Check the .vst3 files are in C:\Program Files\Common Files\VST3, then Studio > VST Plug-in Manager > Rescan. Voxology is in the Vocals folder |
| Voxology shows plain sliders instead of the honeycomb | WebView2 is missing on Windows. Install Microsoft Edge WebView2 Runtime, then reopen |
| Auto-Edit says TRY AGAIN | It heard less than 3 seconds of voice. Play a part with singing or rapping (about 12 seconds of voice works best). If an earlier Auto-Edit worked, its settings stay on and its report stays below the warning |
| No echo at the ends of lines (Delay's Throw) | Look at Delay's Learn panel: NO LINE ENDS HEARD means your lines run into each other. Leave a short breath between lines, or raise Cleanup's Gate Range and Breaths. For lines with no gaps at all, use Mix 15 - 20 % with Duck 10 - 20 % |
| Saturation barely changes, even at full Drive | In a project saved before 0.78, Saturation's Learn panel says OLDER DRIVE SCALE: click USE THE NEW DRIVE SCALE. Or use Clip or Tube and a higher Mix |
| Crackle or harsh distortion | Look at Cleanup: "clipped in!" means the recording itself is clipped. Record again with the mic gain lower |
| Pitch sounds off-key | Check the key on the Pitch page. Send the beat to the side-chain, or pick the key under MANUAL |
| A sample-pack vocal or beat sounds off-key | Pack file names are often wrong about the key (in one tested pack, 24 of 54 were a semitone off). Leave Key on AUTO, or check the key by ear or with a key app |
| Honey Tune says KEY UNSURE | Pick the song's key in KEY, or put a Voxology on the beat (BEAT mode) and play the song for about 6 s |
| Honey Tune isn't in Audio > Extensions | Your Cubase edition needs ARA (Artist or Pro). Elements doesn't have it |
| The vocal sounds tuned twice or warbly | Voxology's Pitch tunes after Honey Tune. Its bottom bar should say PITCH RESTS: if it doesn't, give the track its own name, or switch Pitch off there (and LET PITCH REST if you clicked TUNE HERE ANYWAY) |
| I edited a note in Honey Tune and nothing changed | Moving or snapping a note keeps its wobble: set NOTE DRIFT and NOTE VIBRATO to 0 (both). A very wobbly note can be two cells: steady both. Check Voxology's Pitch rests on that track (it pulls notes outside its key back). Check the switch says **Tuned**, not Original. Still wobbly with Voxology bypassed in the DAW? Then the wobble is after Honey Tune (Voices' Double or Dimension in Voxology, another plug-in). Two singers on one track (a stacked chorus): Honey Tune follows one voice; the beating between voices isn't one pitch it can steady |
| Honey Tune's SCALE said Chromatic while Voxology knew the key | Fixed: Auto now takes the key Voxology hears from the beat on its side-chain too, and SCALE shows it (**Auto: F Minor**) |
| Auto-Edit report has no VOCAL FIT section | The beat isn't on the side-chain. Click the side-chain button at the top of Voxology, add a Send to "Voxology - Side-Chain" on the beat track, play the beat with the vocal and run Auto-Edit again |
| Report says YOUR VOCAL IS IN THE BEAT | The side-chain gets a mix with your vocal in it. Send only the instrumental track (or a music-only group) to "Voxology - Side-Chain", then run Auto-Edit again |
| Unmask doesn't dip the beat | Both Voxologys must be in the same project, and the vocal must be playing. The beat's Learn panel says NO VOCAL HEARD if the link is missing |
| Hearing yourself late while recording | Turn on REC in Voxology's top bar (about 6 ms). Turn it off for mixing |
| MIDI chords is on in Voices but nothing sings | The voices sing only while a MIDI note is held. Set a MIDI track's output to Voxology and play or draw notes (see Stack, MIDI chords and Crew) |
| Auto Analyze says "Run Auto-Edit first" | It compares every part with what Auto-Edit heard. Run Auto-Edit once, then it starts listening |
| Auto Analyze never adds a card | Good news: every part so far fits your settings ("this part fits your settings"). It also needs the window open and the song playing |
| A hard tune sounds wobbly, not robotic | Use **Robot** mode (or Classic with Retune at 0). Natural keeps your vibrato on purpose, and a Retune of 10 - 20 ms leaves a lot of your own wobble in |
| The tuned vocal is late against the beat in an export | Voxology delays the vocal about 105 ms (REC: about 6 ms) and tells your DAW, which plays the track that much earlier to make up for it. If it still comes out late, your DAW didn't make up for it: in Cubase switch **Constrain Delay Compensation** off (toolbar), and don't switch REC on or off just before exporting |
| With the DAW's power button, the bypassed vocal sat early (and a mono vocal only on the left) | Fixed in 0.52: the bypassed vocal now stays in time, on both sides. Before, it played about 55 ms early, so a bypassed export didn't line up with one through Voxology |
| B always sounds better than A | Turn on MATCH so both play at the same loudness |
| Mixology doesn't show the VOX tag on your vocal | Update Voxology (0.47+) and Mixology (0.8+). The tag follows the track's name: if two tracks share a name, rename one |
