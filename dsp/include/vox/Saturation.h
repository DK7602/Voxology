#pragma once

#include "Biquad.h"
#include "FilterDesign.h"
#include "SoftClipper.h"   // HalfbandStage

#include <algorithm>
#include <array>
#include <cmath>
#include <vector>

namespace vox {

enum class SaturationMode { tape = 0, tube = 1, clip = 2 };

struct SaturationParams
{
    bool enabled = true;
    SaturationMode mode = SaturationMode::tape;
    double driveDb = 0.0;   // 0 = off (exact pass-through) ... kMaxDriveDb
    double mix = 100.0;     // % of the saturated signal (parallel blend)
    double air = 0.0;       // Air: 0..100 %, sparkle on top (an exciter; works with Drive at 0)
    bool olderScale = false; // Drive's scale before v0.78 (the curve bent kOlderScaleDb higher): projects saved before
                             // it keep it, so they sound as they were left
};

/** Mastering saturation: adds harmonics that make a master feel denser and help bass translate
    to small speakers.

    - Curves (per channel, 4x oversampled so the new harmonics don't fold back as aliasing):
        tape  y = S tanh(x / S)                          smooth, odd harmonics
        tube  asymmetric tanh (bias 0.35), slope 1 at 0   warm, mostly 2nd harmonic
        clip  y = x / (1 + |x/S|^4)^(1/4)                firmer knee, brighter odd harmonics
      S (where the curve bends) sits at kBendDb (-2.5 dBFS) at Drive 0 and comes down 1 dB per dB of Drive, so
      quieter material passes at unity gain and only the louder moments are shaped; the effect fades in over the
      first 3 dB of Drive, so leaving 0 never jumps. Level stays put as you add Drive. Calibrated (v0.78) like
      analog-style saturators, for a vocal at a normal recording level (about -18 dBFS average, peaks near -6 dBFS):
      Drive 10 is clearly there, 18 is dirty. Before v0.78 the curve bent kOlderScaleDb higher (it expected a
      vocal peaking near 0 dBFS, so a normally recorded one barely reached it even at full Drive); olderScale keeps
      that for projects saved before it.
    - Only what the curve adds (harmonics and peak rounding) goes through the oversampling filters
      (and, for tube only, a 1 Hz high-pass that removes the DC its asymmetry creates); it is mixed
      back onto the dry signal, so the clean signal is never filtered and Mix is a true parallel blend.
    - Constant latency (kLatency) in every state; exact pass-through (delayed) when off, at Drive 0
      or Mix 0, with 20 ms cross-fades (after reset() it starts fully in the set state). Drive glides, so moves never zipper.

    prepare() allocates; process() does not. */
class Saturation
{
public:
    static constexpr int kMaxChannels = 8;
    static constexpr int kLatency = 55;          // 2x (95 taps) + 4x (33 taps) round trip
    static constexpr double kMaxDriveDb = 18.0;
    static constexpr double kBendDb = -2.5;       // S at Drive 0 (dBFS)
    static constexpr double kOlderScaleDb = 10.0; // before v0.78 S sat this much higher (olderScale)
    static constexpr double kFadeInDb = 3.0;     // the effect fades in over the first dB of Drive
    static constexpr double kTubeBias = 0.35;
    /** Air: the top of the vocal (above kAirFromHz) makes new even harmonics (of it normalised by its own envelope,
        so they follow its level instead of growing with its square), and only what lands above kAirKeepHz is added,
        at up to kAirMax of the top's level (Air 100 %). Turned down to a quarter where the
        top is most of the sound (an "s": the De-Esser's job, not more sparkle). In the 4x oversampled path with the
        curve's harmonics, so nothing folds back. */
    static constexpr double kAirFromHz = 3500.0, kAirKeepHz = 8000.0, kAirMax = 1.0;

    void prepare (double sampleRate, int numChannels);
    void reset() noexcept;
    void setParams (const SaturationParams& p) noexcept { params = p; }
    const SaturationParams& getParams() const noexcept { return params; }
    static bool isNeutral (const SaturationParams& p) noexcept
    {
        return ! p.enabled || ((p.driveDb < 0.05 || p.mix < 0.05) && p.air < 0.05);
    }
    /** The saturation curve's blend actually used: Mix, faded in over the first kFadeInDb of Drive (0 when it's off,
        whatever Air does). */
    static double effectiveMix (const SaturationParams& p) noexcept
    {
        return ! p.enabled || p.driveDb < 0.05 || p.mix < 0.05 ? 0.0
             : std::clamp (p.mix, 0.0, 100.0) / 100.0 * std::min (1.0, p.driveDb / kFadeInDb);
    }
    static constexpr int latencySamples() noexcept { return kLatency; }

    /** Where the curve bends (linear) for these settings. */
    static double bendFor (const SaturationParams& p) noexcept
    {
        return std::pow (10.0, (kBendDb + (p.olderScale ? kOlderScaleDb : 0.0) - std::clamp (p.driveDb, 0.0, kMaxDriveDb)) / 20.0);
    }

    /** The static curve at a given bend point S (exposed for tests and the UI). */
    static double shape (double x, SaturationMode mode, double s) noexcept;

    /** Quick estimate of the harmonics level (dB, at the set Mix) a clip would get, without
        oversampling: for choosing a Drive offline, where speed matters more than the last dB. */
    static double estimateHarmonicsDb (const std::vector<std::vector<float>>& channels, const SaturationParams& p);

    void processFrame (double* frame, int numChannels) noexcept;

    template <typename Sample>
    void process (Sample* const* channels, int numChannels, int numSamples) noexcept
    {
        std::array<double, kMaxChannels> frame {};
        const int nch = std::min (numChannels, channelCount);
        for (int i = 0; i < numSamples; ++i)
        {
            for (int c = 0; c < nch; ++c) frame[static_cast<size_t> (c)] = static_cast<double> (channels[c][i]);
            processFrame (frame.data(), nch);
            for (int c = 0; c < nch; ++c) channels[c][i] = static_cast<Sample> (frame[static_cast<size_t> (c)]);
        }
    }

    /** Level of the added harmonics relative to the signal since the last call (dB; -100 when
        nothing was added). */
    /** Energy of the added harmonics and of the signal since the last call (for meters that
        average over their own window: average energies, never dB, or quiet gaps drag it down). */
    void takeEnergies (double& residual, double& signal) noexcept
    {
        residual = resEnergy;
        signal = sigEnergy;
        resEnergy = sigEnergy = 0.0;
    }

    double takeHarmonicsDb() noexcept
    {
        const double r = sigEnergy > 1e-20 ? resEnergy / sigEnergy : 0.0;
        resEnergy = sigEnergy = 0.0;
        return r > 1e-10 ? 10.0 * std::log10 (r) : -100.0;
    }

private:
    struct Channel
    {
        std::array<HalfbandStage, 2> stages { HalfbandStage (95), HalfbandStage (33) };
        std::vector<double> dry;   // latency-matched dry path
        int dryPos = 0;
        double hpX = 0.0, hpY = 0.0;
        Biquad airTop, airKeepA, airKeepB;   // Air (at 4x): the top it hears; what it keeps (4th order)
        double envTop = 0.0, envAll = 0.0;
    };
    double airHarmonics (Channel& ch, double v) noexcept;
    void resetAir (Channel& ch) noexcept;

    double curve (double x) const noexcept { return shape (x, params.mode, bend); }

    SaturationParams params;
    int channelCount = 2;
    std::vector<Channel> channelState;
    double bend = 4.0, bendTarget = 4.0, glideCoeff = 0.0;
    double mix = 0.0, mixCoeff = 0.0, hpCoeff = 0.0;
    double airGain = 0.0, airAtk = 0.0, airRel = 0.0;
    design::Coeffs airTopC {}, airKeepC {};
    double resEnergy = 0.0, sigEnergy = 0.0;
    int warmup = 0;
    bool running = false;
};

} // namespace vox
