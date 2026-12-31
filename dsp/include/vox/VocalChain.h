#pragma once

#include "ClipWatch.h"
#include <array>
#include <string>
#include "DeClick.h"
#include "Dimension.h"
#include "AiCleanup.h"
#include "Denoise.h"
#include "Listen.h"
#include "DynamicEq.h"
#include "Modules.h"
#include "OutputPeaks.h"
#include "PopBreath.h"
#include "PitchCorrector.h"
#include "Saturation.h"
#include "Space.h"
#include "Throws.h"
#include "Voices.h"

#include <array>
#include <atomic>
#include <cmath>
#include <vector>

namespace vox {

/** Every setting of the chain (the plug-in fills this from its parameters each block). */
/** Beta 33: the inserts you can put in another order (from the Rack): Tone EQ, Dynamic EQ, De-Esser, Rider, Compressor,
    Saturation (Module values, below). Noise / Room, Pitch and Cleanup stay first; the space and the Output after. */
inline constexpr int kMovable = 6;
using InsertOrder = std::array<int, kMovable>;   // Module values

struct ChainParams
{
    PitchParams pitch;
    CleanupParams cleanup;
    EqParams eq;
    DynEqParams dynEq;
    DeEsserParams deEsser;
    RiderParams rider;
    CompParams comp;
    SaturationParams saturation;
    DoublerParams doubler;
    VoicesParams voices;      // harmonies (the VOICES module = doubler + harmonies; doubler.enabled switches both)
    DimensionParams dimension;
    ThrowParams throws;       // echo: Delay's Throw, wash: Reverb's Throw (each off with its module; time = the Delay's)
    DelayParams delay;
    ReverbParams reverb;
    double outputDb = 0.0;
    double inputDb = 0.0;        // v0.80 Input: the vocal's level into Voxology (kMinInputDb .. kMaxInputDb; Auto-Edit turns it down
                                 // when the recording comes in too hot). Bypass and A hear the untouched input.
    int peakMode = 0;            // the Output's PEAKS: PeakMode (OutputPeaks.h): Off, Clip, Limit
    double ceilingDb = -1.0;     // ... and its Ceiling (dBFS)
    bool bypass = false;      // whole plug-in off (delayed dry, so the timing never jumps)
    bool listenOriginal = false;   // A/B: hear the untouched vocal (delayed to line up)
    double gainOriginalDb = 0.0, gainProcessedDb = 0.0;   // MATCH turn-downs (<= 0)
    int listenMode = listen::off;   // LISTEN (monitoring only, never offline): hear what one module takes out (Listen.h)
    InsertOrder order { 2, 3, 4, 5, 6, 7 };   // Beta 33: the movable inserts in the order they play (Voxology's own: kDefaultOrder)
};

inline constexpr double kMinInputDb = -30.0, kMaxInputDb = 12.0;

/** v0.80: these settings with Input at inputDb, the level-bound controls moved with it (the gate's threshold, the
    Rider's target, the Compressor's Peak and Threshold by the same dB; Saturation's Drive the other way), so the
    vocal sounds the same, only that much quieter (or louder) from the start. What a clamp stops (a Threshold already
    at the bottom, Drive at full) changes the sound a little. */
ChainParams withInput (ChainParams p, double inputDb) noexcept;

/** v0.81: Mixology's FIX IT for a boxy mix that is mostly this vocal (its 500 - 800 Hz over the style's): `db` more cut
    around `hz` on the Tone EQ's Mud or Nasal band. A band already working within half an octave of hz goes `db` lower;
    else a band doing nothing moves there (Nasal first from 630 Hz up, else Mud); else nothing, and why says so. Mud stops
    at -6 dB, Nasal at -5 (Auto-Edit's own limits). EQ switched off with settings in it: nothing (switching it on would
    bring those back); switched off and flat: switched on for this cut. */
struct BoxCut
{
    bool ok = false;
    int band = -1;            // 1 Mud, 2 Nasal
    EqParams after;
    std::string why;          // not ok: the reason, as Mixology shows it
};
BoxCut boxCut (const EqParams& eq, double hz, double db);

/** The modules in signal order, for the UI and the report. */
// (Dimension sits between Voices and Delay in the chain, but is numbered last here so reports saved before it keep
// their meaning.)
enum class Module { pitch = 0, cleanup, eq, dynEq, deEsser, rider, comp, saturation, doubler, delay, reverb, output, dimension, count };
inline constexpr int kModules = static_cast<int> (Module::count);

/** Beta 33: Voxology's own order of the movable inserts (Tone EQ -> Dynamic EQ -> De-Esser -> Rider -> Compressor ->
    Saturation), and helpers for orders from the Rack and the plug-in's state. */
inline constexpr InsertOrder kDefaultOrder { static_cast<int> (Module::eq), static_cast<int> (Module::dynEq), static_cast<int> (Module::deEsser),
                                             static_cast<int> (Module::rider), static_cast<int> (Module::comp), static_cast<int> (Module::saturation) };
bool isMovable (int module) noexcept;
/** Each movable insert exactly once. */
bool validOrder (const InsertOrder&) noexcept;
/** `o` with `module` moved to place `to` (0 first, clamped); `o` unchanged when the module isn't movable. */
InsertOrder movedTo (InsertOrder o, int module, int to) noexcept;
/** "eq,dyneq,deess,rider,comp,sat" (the Rack's keys without "vox."), for the plug-in's state; and back (Voxology's own
    order when the text is missing or damaged). */
std::string orderText (const InsertOrder&);
InsertOrder orderFromText (const std::string&);
/** The Rack's key part of a movable insert ("eq", "dyneq", ...), "" for the others. */
const char* insertKey (int module) noexcept;
/** One number for an atomic (4 bits a place); back: Voxology's own order when it isn't a valid one. */
std::uint32_t packOrder (const InsertOrder&) noexcept;
InsertOrder unpackOrder (std::uint32_t) noexcept;

/** What the meters read since the last takeMeters() call. */
struct ChainMeters
{
    double gateDb = 0.0;        // deepest gate turn-down (<= 0)
    double noiseDb = 0.0;       // noise / room reduction: how far the sound was turned down on average (<= 0)
    double smoothDb = 0.0;      // Smooth: the deepest resonance cut (<= 0)
    double popDb = 0.0;         // deepest plosive cut (<= 0)
    double clickDb = 0.0;       // deepest mouth-click cut (<= 0)
    int clicks = 0;             // mouth clicks fixed
    int throws = 0;             // lines thrown (Throws)
    double breathDb = 0.0;      // deepest breath turn-down (<= 0)
    std::array<double, kDynBands> dynEqDb {};   // deepest Dynamic EQ cut per band (<= 0)
    double deEssDb = 0.0;       // deepest de-esser cut (<= 0)
    double riderDb = 0.0;       // rider gain now
    double peakGrDb = 0.0, levelGrDb = 0.0;   // compressor stages (<= 0)
    double satResidual = 0.0, satSignal = 0.0;   // saturation energies
    PitchCorrector::Reading pitch;                // what Pitch hears and does right now
    std::array<int, kMaxVoices> voiceNotes { -1, -1, -1, -1, -1, -1, -1, -1 };   // the harmony voices' notes (MIDI, -1 = none)
    ClipWatch::Counts input;                      // the incoming vocal: clipped stretches, samples over full scale
    int listenPlaying = listen::off;              // LISTEN: the mode heard now (off while it starts)
    double listenGainDb = 0.0, listenUnderDb = -100.0;   // how far it's turned up; how far under the vocal it really is
};

/** Voxology's vocal chain:
      AI cleanup (Cleanup's AI mode) -> Noise / Room reduction (Cleanup's classic mode, and the Dynamic EQ's Smooth; first so
      everything after hears the cleaner vocal) ->
      Pitch -> Cleanup (low cut, gate, pops, mouth clicks, breaths) -> Tone EQ -> Dynamic EQ -> De-Esser -> Rider -> Compressor -> Saturation      (inserts, linked)
      -> Doubler -> Delay -> Reverb (added to the vocal, stereo) -> Output gain
    Constant latency (the AI's 2 frames and a hop + the noise reducer's frame + Pitch look-ahead + Saturation oversampling; Record mode: no
    AI or noise reducer). Framework-free: the plug-in, Auto-Edit and the
    tests all run this same class. prepare() allocates; process() never does (any block size). */
class VocalChain
{
public:
    static constexpr int kChunk = 256;
    /** The AI's 2 frames and a hop + the noise reducer's frame + Pitch's look-ahead + Saturation's oversampling; constant for a given
        sample rate (on or off). */
    int latencySamples() const noexcept
    {
        return (pitch.isLowLatency() ? 0 : ai.latencySamples() + denoise.latencySamples()) + pitch.latencySamples() + Saturation::kLatency;
    }

    /** lowLatency: Record mode (~6 ms instead of ~33): Pitch's low-latency shifter; harmony voices and
        Formant are off (they need the normal look-ahead). */
    void prepare (double sampleRate, int numChannels, bool lowLatency = false);
    void reset() noexcept;
    void setParams (const ChainParams& p) noexcept;
    const ChainParams& getParams() const noexcept { return params; }

    /** In place: channels hold the vocal in (mono or stereo) and the processed vocal out. */
    template <typename Sample>
    void process (Sample* const* channels, int numChannels, int numSamples) noexcept
    {
        const int nch = std::min (numChannels, chanCount);
        for (int start = 0; start < numSamples; start += kChunk)
        {
            const int len = std::min (kChunk, numSamples - start);
            // A bad sample (NaN / inf) comes in as silence: in a filter or a delay line it would stay forever.
            for (int c = 0; c < nch; ++c)
                for (int i = 0; i < len; ++i)
                {
                    const auto x = static_cast<double> (channels[c][start + i]);
                    work[static_cast<size_t> (c)][static_cast<size_t> (i)] = std::isfinite (x) ? x : 0.0;
                }
            processChunk (nch, len);
            for (int c = 0; c < nch; ++c)
                for (int i = 0; i < len; ++i)
                    channels[c][start + i] = static_cast<Sample> (work[static_cast<size_t> (c)][static_cast<size_t> (i)]);
        }
    }

    ChainMeters takeMeters() noexcept;
    /** LISTEN's "hear it" gain on (the plug-in) or off (tests: the take-out at its real level). */
    void setListenAutoLevel (bool on) noexcept { listenMix.setAutoLevel (on); }
    double getSampleRate() const noexcept { return sr; }

    /** Renders a whole clip offline (latency removed), for Auto-Edit and the tests. Stops early (the rest silent)
        once `cancel` is set (another thread: the plug-in closing). */
    static std::vector<std::vector<float>> render (const std::vector<std::vector<float>>& in, double sampleRate, const ChainParams& p,
                                                   const std::atomic<bool>* cancel = nullptr);

private:
    void processChunk (int nch, int len) noexcept;
    void clearListenLines() noexcept;

    ChainParams params;
    double sr = 48000.0;
    int chanCount = 2;
    ClipWatch clipWatch;   // watches the input (read-only)
    AiCleanup ai;          // Cleanup's AI mode (first)
    Denoiser denoise;
    PitchCorrector pitch;
    Cleanup cleanup;
    PopRemover pops;
    DeClick declick;
    BreathControl breaths;
    VocalEQ eq;
    DynamicEq dynEq;
    DeEsser deEsser;
    Rider rider;
    VocalCompressor comp;
    Saturation saturation;
    HarmonyVoices voices;
    Doubler doubler;
    Dimension dimension;
    Throws throws;
    EchoDelay delay;
    Reverb reverb;
    ListenMix listenMix;
    OutputPeaks peaks;   // the Output's PEAKS (after the Output level, on the processed side only)
    // LISTEN: what the Noise / Room / Smooth stage took out waits Pitch's latency (earlyLine) to join what the later
    // modules took out, then Saturation's (lateLine), so it lines up with the vocal it replaces.
    std::array<std::vector<double>, kMaxChannels> earlyLine, lateLine;
    int earlyPos = 0, latePos = 0;
    // LISTEN in AI mode: what the AI took out waits the noise reducer's frame to join what that took out.
    std::array<std::vector<double>, kMaxChannels> aiLine;
    int aiPos = 0;
    // Noise / Room now; the classic reducer's last settings (it covers the AI's warm-up when you switch to AI).
    bool aiModeNow = false;
    int aiSettledFor = 0;   // samples the AI has been fully on
    DenoiseParams denoiseNow {}, denoiseClassic {};
    std::array<std::vector<double>, kMaxChannels> work;
    std::array<std::vector<double>, kMaxChannels> dryLine;   // latency-delayed input (bypass / A)
    int dryPos = 0;
    std::vector<double> mono, side, detect;   // detect: the vocal after Cleanup, before the dynamics (Throws' line ends)
    double outGain = 1.0, outGlide = 0.0;
    double inGain = 1.0;          // Input (glides over each chunk)
    double mixB = 1.0, gainA = 1.0, gainB = 1.0, abGlide = 0.0;
    // Beta 33: the order the inserts play in now; a new order dips the inserts' output for a chunk, switches while silent,
    // then comes back over the next chunk (no click; the space's tails carry on).
    InsertOrder activeOrder = kDefaultOrder;
    double orderGain = 1.0;
    ChainMeters meters;
};

} // namespace vox
