#include "PluginProcessor.h"
#include "vox/KeyShare.h"
#include "vox/SongStyle.h"
#include "VoxWebEditor.h"
#include "RackHost.h"

#include <cstdlib>

VoxologyAudioProcessor::VoxologyAudioProcessor()
    : AudioProcessor (BusesProperties()
                          .withInput  ("Input",  juce::AudioChannelSet::mono(), true)
                          .withOutput ("Output", juce::AudioChannelSet::stereo(), true)
                          .withInput  ("Beat (side-chain)", juce::AudioChannelSet::stereo(), false)),
      parameters (*this, nullptr, "VoxologyParams", createParameterLayout())
{
    reader.attach (parameters);
    reader.attachOrder (&insertOrder);
    autoEdit.insertOrder = &insertOrder;
    chains.setOrder = [this] (const juce::String& text) { setInsertOrder (vox::orderFromText (text.toStdString())); };
    levelMatchParam = parameters.getRawParameterValue ("levelMatch");
    modeParam = parameters.getRawParameterValue ("mode");
    umAmountParam = parameters.getRawParameterValue ("umAmount");
    umFocusParam = parameters.getRawParameterValue ("umFocus");
    keySrcParam = parameters.getRawParameterValue ("ptKeySrc");
    midiParam = parameters.getRawParameterValue ("ptMidi");
    recParam = parameters.getRawParameterValue ("recMode");
    linkSlot = vox::UnmaskLink::instance().claim();
    autoEdit.liveKeySource = [this] (vox::AutoEditSettings& s)
    {
        // The key the audio thread follows (Key on Auto): Auto-Edit keeps it instead of guessing from the voice.
        const int source = meters.bkSource.load();
        s.beatKeyKnown = meters.bkState.load() == 1 && source > 0;
        if (! s.beatKeyKnown) return;
        vox::BeatKey::Result r;
        r.ready = true;
        r.setRoot = meters.bkSet.load();
        r.tonicOffset = meters.bkMode.load();
        vox::followBeatKey (r, 0, s.beatKeyNote, s.beatScale);
        s.beatKeyName = std::string (vox::kNoteNames[static_cast<size_t> (r.tonic())]) + " " + vox::modeName (r.tonicOffset);
        s.beatKeyFromVoice = source == 3;
    };
    autoEdit.unmaskOnBeatSource = [this] { return vox::UnmaskLink::instance().readBeatKey (linkSlot).present; };
    autoEdit.honeyTunesSource = [this] { return isPitchResting(); };   // Pitch rests: Auto-Edit leaves it alone
    chains.beforeLoad = [this] { autoEdit.takeUndoSnapshot (false); };
    suiteId = static_cast<std::uint64_t> (juce::Random::getSystemRandom().nextInt64()) ^ reinterpret_cast<std::uintptr_t> (this);
    if (suiteId == 0) suiteId = 1;
    daw.setUnpicked (detectedDaw, suite::dawName (detectedDaw));   // until you pick one (here or in Mixology / Masterology)
    startTimerHz (4);
}

namespace
{
    // A state loaded while a different style (or DAW) is already live in the project (a preset, A / B compare) comes
    // back as not picked, so it follows the project instead of switching all three plug-ins.
    void followLiveChoice (suite::SharedChoice& c, suite::Choice which)
    {
        suite::StyleInfo live;
        if (c.style().pickedAt != 0 && suite::Link::process().readChoice (which, live, suite::nowMs()) && live.key != c.style().key)
            c.setUnpicked (c.style().key, c.style().name);
    }
}

VoxologyAudioProcessor::~VoxologyAudioProcessor()
{
    stopTimer();
    rackTimer.stopTimer();
    cancelPendingUpdate();
    vox::UnmaskLink::instance().release (linkSlot);
    suite::Link::process().releaseVocal (suiteSlot, suiteId);
    vox::honeylink::Link::process().leaveVox (suiteId);
    const juce::ScopedLock sl (styleLock);
    songStyle.leave (suite::Link::process(), suiteId);
    daw.leave (suite::Link::process(), suiteId);
}

void VoxologyAudioProcessor::storeBeatMeters (const vox::BeatKey::Result& r) noexcept
{
    meters.bkKey.store (r.tonic());
    meters.bkMode.store (r.tonicOffset);
    meters.bkSet.store (r.setRoot);
    meters.bkUnclear.store (r.unclear ? 1 : 0);
    meters.bkOpen.store (r.unclear ? r.openNote : -1);
    meters.bkConf.store (static_cast<float> (r.confidence));
    meters.bkTune.store (static_cast<float> (r.tuneCents));
    meters.bkHeard.store (static_cast<float> (r.heardSeconds));
}

void VoxologyAudioProcessor::setUnmaskSourceByName (const juce::String& name)
{
    {
        const juce::ScopedLock sl (styleLock);
        unmaskSourceName = name;
        pendingSourceName = name;
    }
    if (name.isEmpty()) unmaskSource.store (-1);
    resolveUnmaskSource();
}

void VoxologyAudioProcessor::resolveUnmaskSource()
{
    const juce::ScopedLock sl (styleLock);
    if (pendingSourceName.isEmpty()) return;
    for (const auto& s : vox::UnmaskLink::instance().sources())
        if (s.slot != linkSlot && juce::String (s.name) == pendingSourceName)
        {
            unmaskSource.store (s.slot);
            pendingSourceName.clear();
            return;
        }
}

void VoxologyAudioProcessor::releaseResources()
{
    suitePresence.stop();   // off the suite link at the next tick
    rackPub.stop();         // ... and out of the Rack
}

void VoxologyAudioProcessor::leaveSuite()
{
    // Mixology stops seeing this vocal at once, and a style or DAW only this instance kept alive lapses (another
    // project, or the next one opened, doesn't take it).
    auto& link = suite::Link::process();
    link.releaseVocal (suiteSlot, suiteId);
    suiteSlot = -1;
    const juce::ScopedLock sl (styleLock);
    songStyle.leave (link, suiteId);
    daw.leave (link, suiteId);
    mixology = {};
    autoEdit.setLevelByMixology (false);
    vox::honeylink::Link::process().leaveVox (suiteId);
    honeyPublished = false;
    honey = {};   // (Pitch keeps resting until the next look: a host that stops and restarts plug-ins for an export
                  // mustn't let the first seconds of it through with Pitch on)
}

void VoxologyAudioProcessor::timerCallback()
{
    // Only while the host runs this Voxology: a project that is open but not active keeps its timer running, and
    // must neither take another song's style nor look present to Mixology. It joins again at the next prepareToPlay.
    if (suitePresence.update (suite::nowMs()) == suite::Presence::Step::leave)
        leaveSuite();
    publishSuite();      // four times a second (its heartbeat)
    updateHoneyLink();   // Honey Tune on this track: Pitch rests
    publishRack();       // the Sonicology Rack (more often while a Rack view shows this track: rackTimer)
    const bool shown = rackPub.shows (suite::nowMs(), rackTrackHash(), rack::Role::vocal);
    if (shown && ! rackTimer.isTimerRunning())
    {
        rackTimer.tick = [this] { publishRack(); };
        rackTimer.startTimerHz (25);
    }
    else if (! shown && rackTimer.isTimerRunning())
        rackTimer.stopTimer();
    if (++timerTicks % 4 != 0) return;

    resolveUnmaskSource();   // a saved choice: wait for that vocal's Voxology to appear (project loading)

    // Share the beat's key with Honey Tune in this host (it can't see Voxology's own link: another plug-in file): from a
    // Voxology on the beat (BEAT mode), else from the beat on this vocal Voxology's side-chain, once Pitch follows it.
    const auto bk = vox::UnmaskLink::instance().readBeatKey (-1);
    if (suitePresence.takingPart())
    {
        int key = 0, scale = 1;
        if (bk.present && bk.beat.ready && bk.beat.confidence >= kBeatKeySure)
        {
            vox::followBeatKey (bk.beat, 0, key, scale);
            vox::keyshare::offer (key, scale, bk.beat.confidence, sharedKey);
        }
        else if (! isBeatMode() && keySrcParam->load() < 0.5f && meters.bkState.load() == 1 && meters.bkSource.load() == 2)
        {
            vox::BeatKey::Result r;
            r.ready = true;
            r.setRoot = meters.bkSet.load();
            r.tonicOffset = meters.bkMode.load();
            vox::followBeatKey (r, 0, key, scale);   // the beat's own mode (as from BEAT mode)
            vox::keyshare::offer (key, scale, meters.bkConf.load(), sharedKey);
        }
    }
}

void VoxologyAudioProcessor::updateTrackProperties (const TrackProperties& properties)
{
    // The AU wrapper can call this from a property listener off the message thread: the name goes over there.
    if (! juce::MessageManager::existsAndIsCurrentThread())
    {
        juce::MessageManager::callAsync ([safe = juce::WeakReference<VoxologyAudioProcessor> (this), properties] {
            if (auto* p = safe.get()) p->updateTrackProperties (properties);
        });
        return;
    }
    if (properties.name.has_value() && properties.name->isNotEmpty())
    {
        vox::UnmaskLink::instance().setName (linkSlot, properties.name->toStdString());
        trackName = *properties.name;
        publishSuite();
    }
}

void VoxologyAudioProcessor::updateHoneyLink()
{
    // One tuner at a time: Honey Tune (on a clip of this track) tunes note by note; Pitch on top would tune it again
    // (pulling notes you placed by hand to its own key, and through a second shifter). Matched by the track's name;
    // an unnamed track, or a name two tracks share, is never acted on.
    auto& link = vox::honeylink::Link::process();
    const auto now = suite::nowMs();
    if (! suitePresence.takingPart())
    {
        if (honeyPublished) link.leaveVox (suiteId);
        honeyPublished = false;
        return;
    }
    const auto hash = trackName.isEmpty() || isBeatMode() ? 0u : suite::nameHash (trackName.toStdString());
    const auto match = link.honeyOn (hash, suiteId, now);
    // Pitch rests at once when Honey Tune shows up, and tunes again only once Honey Tune has been gone a few seconds
    // (a host restarting its plug-ins, e.g. for an export, can leave a short gap in what they publish).
    if (match.act()) honeyActMs = now;
    else if (match.ambiguous || hash == 0) honeyActMs = 0;
    const bool honeyThere = honeyActMs != 0 && now - std::min (now, honeyActMs) <= kHoneyHoldMs;
    const bool rest = honeyThere && ! honeyAnyway.load();
    pitchRests.store (rest);
    {
        const juce::ScopedLock sl (styleLock);
        honey = { match.honey || honeyThere, match.ambiguous, rest };
    }
    // What Pitch does here, and its key (Honey Tune's Auto can take it).
    vox::ChainParams p;
    reader.read (p, hostBpm.load());
    using H = vox::honeylink::Pitch;
    vox::honeylink::VoxInfo v;
    v.nameHash = hash;
    v.pitch = isBeatMode() || vox::PitchCorrector::isNeutral (p.pitch) ? H::off : rest ? H::resting : honeyThere ? H::tuningAnyway : H::tuning;
    v.key = juce::jlimit (0, 11, meters.keyUsed.load());
    v.scale = juce::jlimit (0, vox::kScales - 1, meters.scaleUsed.load());
    using K = vox::honeylink::KeyFrom;
    const int source = meters.bkSource.load();
    v.keyFrom = isBeatMode() ? K::none
              : keySrcParam->load() > 0.5f ? K::manual
              : meters.bkState.load() != 1 ? K::none
              : source == 1 || source == 2 ? K::beat
              : source == 3 ? K::voice : K::none;
    // The beat's tuning (Honey Tune's Auto tuning lines its notes up with it), in whole cents.
    v.tuneCents = v.keyFrom == K::beat ? static_cast<int> (std::lround (juce::jlimit (-50.0f, 50.0f, meters.bkTune.load()))) : 0;
    link.publishVox (suiteId, v, now);
    honeyPublished = true;
}

void VoxologyAudioProcessor::publishSuite()
{
    if (! suitePresence.takingPart()) return;
    auto& link = suite::Link::process();
    const auto now = suite::nowMs();
    suite::MixInfo mix;
    const bool mixologyHere = link.readMix (mix, now);
    // The song's style: the newest choice in Voxology, Mixology or Masterology wins (from a moment after joining, so
    // the plug-ins of a project just switched away from have left first).
    bool adopted = false;
    if (suitePresence.settled (now))
    {
        const juce::ScopedLock sl (styleLock);
        adopted = songStyle.sync (link, suiteId, now);
        if (daw.sync (link, suiteId, now)) ++styleVersion;
    }
    if (adopted)
    {
        ++styleVersion;
        suggestVocalStyle();
    }
    if (suiteSlot < 0) suiteSlot = link.claimVocal (suiteId, now);
    if (suiteSlot < 0) { autoEdit.setLevelByMixology (false); return; }   // 64 vocals already: try again later

    vox::ChainParams p;
    reader.read (p, hostBpm.load());
    if (pitchRests.load()) p.pitch.enabled = false;   // Honey Tune tunes this track
    using F = suite::VocalInfo;
    F v;
    v.trackName = trackName.toStdString();
    v.version = static_cast<std::uint32_t> (JucePlugin_VersionCode);
    if (! p.bypass && ! isHostBypassed()) v.flags |= F::processing;   // (the DAW's own bypass too)
    if (isBeatMode())
        v.flags |= F::beat;   // on the beat: only listening for the key (and Unmask)
    else
    {
        auto any = [] (const auto& gains) { return std::any_of (gains.begin(), gains.end(), [] (double g) { return std::abs (g) >= 0.5; }); };
        if (! vox::VocalCompressor::isNeutral (p.comp) || ! vox::Rider::isNeutral (p.rider)) v.flags |= F::compressor;
        if (! vox::DeEsser::isNeutral (p.deEsser)) v.flags |= F::deEsser;
        if (p.reverb.enabled && (p.reverb.mix >= 5.0 || p.throws.wash >= 5.0)) v.flags |= F::reverb;   // (percent)
        if (p.delay.enabled && (p.delay.mix >= 5.0 || p.throws.echo >= 5.0)) v.flags |= F::delay;
        if (! vox::Doubler::isNeutral (p.doubler) || (p.doubler.enabled && ! vox::HarmonyVoices::isNeutral (p.voices))) v.flags |= F::doubler;
        if (! vox::PitchCorrector::isNeutral (p.pitch)) v.flags |= F::pitch;
        if (p.eq.enabled && any (p.eq.gainDb)) v.flags |= F::eq;
        if (! vox::Saturation::isNeutral (p.saturation)) v.flags |= F::saturation;
        if (p.cleanup.enabled && p.cleanup.gateRangeDb >= 0.05) v.flags |= F::gate;
        const auto style = juce::roundToInt (parameters.getRawParameterValue ("aeStyle")->load());
        v.style = static_cast<F::Style> (static_cast<std::uint32_t> (juce::jlimit (0, static_cast<int> (F::kStyles) - 1, style)) + 1u);
        v.reverbMix = p.reverb.enabled ? static_cast<float> (p.reverb.mix / 100.0) : 0.0f;
        v.delayMix = p.delay.enabled ? static_cast<float> (p.delay.mix / 100.0) : 0.0f;
        // What the last Auto-Edit heard in the recording itself: Mixology's tools say fix it first. Once the vocal
        // has come in for 20 s with no overs and no clipped stretch since that report, it was fixed at the source
        // (clip gain lowered): no longer told.
        // (the recording's own peak, then Voxology's Input: TURN INPUT DOWN or Mixology's FIX IT clears it at once)
        v.recordedPeakDb = autoEdit.recordedPeakDb() <= -99.0f ? autoEdit.recordedPeakDb()
                                                               : autoEdit.recordedPeakDb() + parameters.getRawParameterValue ("inGain")->load();
        v.clippedSpots = static_cast<std::uint32_t> (std::max (0, autoEdit.recordedClippedSpots()));
        const int runs = meters.clipRuns.load(), overs = meters.overs.load();
        if (v.recordedPeakDb != seenRecordedPeak || static_cast<int> (v.clippedSpots) != seenRecordedSpots
            || runs != seenClipRuns || overs != seenOvers)
        {
            seenRecordedPeak = v.recordedPeakDb;
            seenRecordedSpots = static_cast<int> (v.clippedSpots);
            seenClipRuns = runs;
            seenOvers = overs;
            cleanVoiceSeconds = 0.0;
        }
        else if (meters.inShort.load() > -45.0f)
            cleanVoiceSeconds += 0.25;   // four times a second, while the vocal comes in
        const bool fixedSince = cleanVoiceSeconds >= 20.0;
        if (! fixedSince && v.recordedPeakDb > 0.0f) v.flags |= F::recordedHot;      // the same rules as Auto-Edit's
        if (! fixedSince && v.clippedSpots >= 3) v.flags |= F::recordedClipped;      // TOO HOT and CLIPPED RECORDING notes
    }
    // How much the compressor takes off lately (its loudest moments fall away over a few seconds).
    suiteCompDb = std::max (meters.suiteGr.exchange (0.0f), suiteCompDb * 0.9f);
    v.compressionDb = (v.flags & F::compressor) != 0 ? suiteCompDb : 0.0f;
    if (! link.publishVocal (suiteSlot, suiteId, v, now)) suiteSlot = -1;   // taken over while this one was silent: claim again

    // Mixology's answer for this vocal: the footer says "MIXOLOGY ✓" only when it found the track.
    MixologyView view;
    view.here = mixologyHere;
    if (suiteSlot >= 0)
        view.answered = link.vocalAck (suiteSlot, suiteId, v.trackName.empty() ? 0u : suite::nameHash (v.trackName), view.ack, now);
    // Mixology sets this vocal's level against the beat (rides its fader, or Analyze Mix judges it there): Voxology's
    // Auto Analyze and FIT LEVEL leave that level alone, so the two never answer each other's moves.
    autoEdit.setLevelByMixology (levelByMixology (view));
    const juce::ScopedLock sl (styleLock);
    mixology = view;
}

std::string VoxologyAudioProcessor::rackLock() const
{
    switch (autoEdit.getState())
    {
        case AutoEditController::listening: return "Auto-Edit is listening to the vocal.";
        case AutoEditController::analysing: return "Auto-Edit is working out the settings.";
        default: return {};
    }
}

std::string VoxologyAudioProcessor::fixInput()
{
    // v0.80 TURN INPUT DOWN / Mixology's FIX IT: a vocal coming in over the top of the meter goes through Input at a level
    // whose loudest peak is about kInputAimDb, and the level-bound settings move with it (vox::withInput): the same
    // sound, only at a normal level from the start. Message thread.
    if (isBeatMode()) return "This Voxology is in BEAT mode: Input is for the vocal chain.";
    const float heard = rawPeakSinceFix.load(), recorded = autoEdit.recordedPeakDb();
    const double rawPeak = heard > -99.0f ? heard : recorded;   // what came in lately (Pre-Gain may have changed since Auto-Edit)
    if (rawPeak <= -99.0) return "Voxology hasn't heard this vocal yet: play it, then try again.";
    vox::ChainParams now;
    reader.read (now, hostBpm.load());
    if (rawPeak + now.inputDb <= 0.0) return {};   // already under the top of the meter
    const double inputDb = std::clamp (std::round ((vox::kInputAimDb - rawPeak) * 2.0) / 2.0, vox::kMinInputDb, 0.0);
    const auto to = vox::withInput (now, inputDb);
    auto set = [this] (const char* id, double v)
    {
        if (auto* p = parameters.getParameter (id))
        {
            p->beginChangeGesture();
            p->setValueNotifyingHost (p->convertTo0to1 (static_cast<float> (v)));
            p->endChangeGesture();
        }
    };
    set ("clGateThr", to.cleanup.gateThrDb);
    set ("rdTarget", to.rider.targetDb);
    set ("cpPeak", to.comp.peakThrDb);
    set ("cpThr", to.comp.thrDb);
    set ("saDrive", to.saturation.driveDb);
    set ("inGain", to.inputDb);
    rawPeakSinceFix.store (-100.0f);
    return {};
}

std::string VoxologyAudioProcessor::boxCut (const std::string& args)
{
    // v0.81: Mixology's FIX IT for "Boxy mids" when most of the box is this vocal: a little more 500 - 800 Hz out on the
    // Tone EQ's Mud or Nasal band (vox::boxCut decides which, and how far). Message thread.
    if (isBeatMode()) return "This Voxology is in BEAT mode: the Tone EQ is for the vocal chain.";
    double hz = 630.0, db = 1.5;
    const auto a = args.find (':'), b = a == std::string::npos ? std::string::npos : args.find (':', a + 1);
    if (a != std::string::npos)
    {
        hz = std::atof (args.substr (a + 1, b == std::string::npos ? std::string::npos : b - a - 1).c_str());
        if (b != std::string::npos) db = std::atof (args.substr (b + 1).c_str());
    }
    vox::ChainParams now;
    reader.read (now, hostBpm.load());
    const auto cut = vox::boxCut (now.eq, hz, db);
    if (! cut.ok) return cut.why;
    const auto i = static_cast<size_t> (cut.band);
    boxUndoState = { true, cut.band, now.eq.enabled, now.eq.freqHz[i], now.eq.gainDb[i], cut.after.freqHz[i], cut.after.gainDb[i] };
    auto set = [this] (const juce::String& id, double v)
    {
        if (auto* p = parameters.getParameter (id))
        {
            p->beginChangeGesture();
            p->setValueNotifyingHost (p->convertTo0to1 (static_cast<float> (v)));
            p->endChangeGesture();
        }
    };
    if (cut.after.enabled != now.eq.enabled) set ("eqOn", 1.0);
    set ("eqFreq" + juce::String (cut.band + 1), cut.after.freqHz[i]);
    set ("eqGain" + juce::String (cut.band + 1), cut.after.gainDb[i]);
    return {};
}

std::string VoxologyAudioProcessor::boxUndo()
{
    // Mixology's Undo of that: the band back as it was, if it is still where the cut left it (a change of yours since
    // stays yours).
    const auto u = boxUndoState;
    if (! u.set) return "Voxology has no box cut from Mixology to undo.";
    vox::ChainParams now;
    reader.read (now, hostBpm.load());
    const auto i = static_cast<size_t> (u.band);
    if (std::abs (now.eq.freqHz[i] - u.freqAfter) > 1.0 || std::abs (now.eq.gainDb[i] - u.gainAfter) > 0.06)
        return "Voxology's Tone EQ has changed since Mixology's box cut, so it stays as you have it.";
    auto set = [this] (const juce::String& id, double v)
    {
        if (auto* p = parameters.getParameter (id))
        {
            p->beginChangeGesture();
            p->setValueNotifyingHost (p->convertTo0to1 (static_cast<float> (v)));
            p->endChangeGesture();
        }
    };
    set ("eqGain" + juce::String (u.band + 1), u.gainBefore);
    set ("eqFreq" + juce::String (u.band + 1), u.freqBefore);
    if (! u.onBefore) set ("eqOn", 0.0);
    boxUndoState = {};
    return {};
}

std::string VoxologyAudioProcessor::applyRack (const rack::Request& r)
{
    if (r.change == rack::Change::coach && r.control == "fixinput")
        return fixInput();   // v0.80: Mixology's FIX IT (FIX THIS FIRST: recorded too hot)
    if (r.change == rack::Change::coach && r.control.rfind ("boxcut", 0) == 0)
        return boxCut (r.control);   // v0.81: Mixology's FIX IT (Boxy mids, mostly this vocal)
    if (r.change == rack::Change::coach && r.control == "boxundo")
        return boxUndo();
    if (r.change == rack::Change::coach)
    {
        // The Coach (ANALYZE & BUILD): Auto-Edit's plan, kept until APPLY (AutoEditController::startPlan).
        if (isBeatMode()) return "This Voxology is in BEAT mode: the Coach works on vocals.";
        // The Coach's steps go through the Rack's lock (Beta 29), so Auto-Edit started in Voxology's own window keeps it.
        if (const auto lock = rackLock(); ! lock.empty() && ! autoEdit.isPlanMode()) return lock;
        if (r.control == "cancel") { if (autoEdit.isPlanMode()) autoEdit.discardPlan(); return {}; }   // STOP while it listens
        // Beta 32, PREVIEW: hear the plan before APPLY, flip with yours (same loudness), keep it or go back.
        if (r.control == "preview")
            return autoEdit.startPreview() ? std::string() : std::string ("There's no plan to hear yet: press ANALYZE & BUILD and play the song.");
        if (r.control == "flip")
            return autoEdit.flipPreview() ? std::string() : std::string ("PREVIEW isn't on: press PREVIEW first.");
        if (r.control == "keep")
            return autoEdit.keepPreview() ? std::string() : std::string ("PREVIEW isn't on: press PREVIEW first.");
        if (r.control == "back") { autoEdit.endPreview(); return {}; }
        if (r.control == "plan")
            return autoEdit.startPlan() ? std::string() : std::string ("Auto-Edit is busy: try again in a moment.");
        if (r.control == "apply")
            return autoEdit.applyPlan() ? std::string() : std::string ("There's no plan to apply yet: press ANALYZE & BUILD and play the song.");
        if (r.control == "undo")
            return autoEdit.undo() ? std::string() : std::string ("Nothing to undo.");
        if (r.control == "discard") { autoEdit.discardPlan(); return {}; }
        return rack::host::cannot ("Voxology", r);
    }
    if (r.change == rack::Change::save)
    {
        // The Rack's SAVE CHAIN: this setup in My Chains, named after the track and the time ("Lead Vox 17 Nov 22.41",
        // as the Rack's message says it).
        const auto t = juce::Time::getCurrentTime();
        const auto name = (trackName.isNotEmpty() ? trackName : juce::String ("Rack chain")) + " " + juce::String (t.getDayOfMonth()) + " "
                          + juce::Time::getMonthName (t.getMonth(), true) + " " + juce::String (t.getHours()).paddedLeft ('0', 2) + "."
                          + juce::String (t.getMinutes()).paddedLeft ('0', 2);
        if (! chains.save (name)) return "Voxology couldn't save the chain (Documents/Voxology/Chains).";
        return {};
    }
    if (r.change == rack::Change::order)
    {
        // Beta 33: a module moved in the Rack (control: its key; value: its place among the movable inserts), or RESET.
        if (isBeatMode()) return "This Voxology is in BEAT mode: it has no vocal chain to put in another order.";
        if (r.control == "reset") { setInsertOrder (vox::kDefaultOrder); return {}; }
        const auto key = r.control.rfind ("vox.", 0) == 0 ? r.control.substr (4) : std::string();
        int module = -1;
        for (const int m : vox::kDefaultOrder)
            if (! key.empty() && key == vox::insertKey (m)) module = m;
        if (module < 0) return "That module stays where it is: Noise / Room, Pitch and Cleanup come first, the space and the Output last.";
        setInsertOrder (vox::movedTo (vox::unpackOrder (insertOrder.load()), module, juce::roundToInt (r.value)));
        return {};
    }
    if (r.change == rack::Change::power)
    {
        // The Rack's BYPASS: Voxology's own (its delayed dry path: the timing never jumps).
        auto* p = rack::host::find (parameters, "bypass");
        if (p == nullptr) return rack::host::cannot ("Voxology", r);
        rack::host::setSwitch (*p, r.value < 0.5f);
        return {};
    }
    if (r.change == rack::Change::reset)
    {
        double unused = 0.0;
        auto* p = vox::rackunit::fromKnob (r.control, 0.0f, unused) ? rack::host::find (parameters, r.control) : nullptr;   // a knob the Rack shows
        if (p == nullptr) return rack::host::cannot ("Voxology", r);
        rack::host::setDefault (*p);
        return {};
    }
    if (r.change == rack::Change::state)
    {
        const char* id = vox::rackunit::switchOf (r.module);
        auto* p = id != nullptr ? rack::host::find (parameters, id) : nullptr;
        if (p == nullptr) return rack::host::cannot ("Voxology", r);
        rack::host::setSwitch (*p, r.value >= 0.5f);
        return {};
    }
    double value = 0.0;
    auto* p = vox::rackunit::fromKnob (r.control, r.value, value) ? rack::host::find (parameters, r.control) : nullptr;
    if (p == nullptr) return rack::host::cannot ("Voxology", r);
    rack::host::set (*p, r.gesture, static_cast<float> (value));
    return {};
}

void VoxologyAudioProcessor::setInsertOrder (const vox::InsertOrder& o)
{
    const auto valid = vox::validOrder (o) ? o : vox::kDefaultOrder;
    if (vox::packOrder (valid) == insertOrder.load()) return;
    insertOrder.store (vox::packOrder (valid));
    if (valid == vox::kDefaultOrder) parameters.state.removeProperty ("insertOrder", nullptr);
    else parameters.state.setProperty ("insertOrder", juce::String (vox::orderText (valid)), nullptr);
    updateHostDisplay (juce::AudioProcessorListener::ChangeDetails().withNonParameterStateChanged (true));   // (the project has changed)
}

void VoxologyAudioProcessor::publishRack()
{
    const auto now = suite::nowMs();
    // Stage 2: knobs turned and modules switched in a Rack view (in any Sonicology plug-in), on this Voxology.
    rackPub.serve (now, rackLock(), [this] (const rack::Request& r) { return applyRack (r); });
    // PREVIEW without a Rack showing this track for a while (closed, or another track picked): your settings back.
    if (autoEdit.isPreviewing())
    {
        if (rackPub.shows (now, rackTrackHash(), rack::Role::vocal)) previewSeenMs = now;
        else if (now - std::min (now, previewSeenMs) > 4000) autoEdit.endPreview();
    }
    else previewSeenMs = now;
    const auto due = rackPub.due (now, rackTrackHash(), rack::Role::vocal);
    if (due == rack::Publisher::Due::none) return;
    const bool full = due == rack::Publisher::Due::full;

    vox::rackunit::State st;
    reader.read (st.params, hostBpm.load());
    st.params.pitch.key = juce::jlimit (0, 11, meters.keyUsed.load());     // the key Pitch uses now (Auto: what it follows)
    st.params.pitch.scale = juce::jlimit (0, vox::kScales - 1, meters.scaleUsed.load());
    st.pitchRests = pitchRests.load();
    st.keyAuto = keySrcParam->load() < 0.5f;
    st.keyState = meters.bkState.load();
    st.beat = isBeatMode();
    st.beatState = meters.bkState.load();
    st.beatKey = meters.bkKey.load();
    st.beatMode = meters.bkMode.load();
    st.beatTuneCents = meters.bkTune.load();
    st.unmaskAmount = umAmountParam != nullptr ? umAmountParam->load() : 0.0f;
    const bool playing = now - std::min (now, lastAudioMs.load (std::memory_order_relaxed)) < 1000;
    auto take = [] (std::atomic<float>& a, float rest) { return a.exchange (rest, std::memory_order_relaxed); };
    const float gate = take (rackMeters.gate, 0.0f), deEss = take (rackMeters.deEss, 0.0f);
    const float peakGr = take (rackMeters.peakGr, 0.0f), levelGr = take (rackMeters.levelGr, 0.0f);
    const float inPeak = take (rackMeters.inPeak, -100.0f), outPeak = take (rackMeters.outPeak, -100.0f);
    std::array<float, vox::kDynBands> dyn {};
    for (size_t b = 0; b < dyn.size(); ++b) dyn[b] = take (rackMeters.dynEq[b], 0.0f);
    if (playing)
    {
        st.hasMeters = true;
        st.meters.gate = gate;
        st.meters.deEss = deEss;
        st.meters.rider = rackMeters.rider.load (std::memory_order_relaxed);
        st.meters.peakGr = peakGr;
        st.meters.levelGr = levelGr;
        st.meters.dynEq = dyn;
    }

    rack::Unit u;
    u.product = rack::Product::voxology;
    u.role = st.beat ? rack::Role::beat : rack::Role::vocal;
    u.track = trackName.toStdString();
    u.version = static_cast<std::uint32_t> (JucePlugin_VersionCode);
    u.on = ! st.params.bypass && ! isHostBypassed();
    u.lock = rackLock();   // the Rack can't change it while Auto-Edit works
    if (playing)
    {
        u.inDb = inPeak;
        u.outDb = outPeak;
    }
    const double rate = getSampleRate();
    u.latencyMs = rate > 0.0 ? static_cast<float> (getLatencySamples() * 1000.0 / rate) : 0.0f;
    u.modules = vox::rackunit::modules (st, full);
    if (full && playing && ! st.beat) u.spectrum = rackSpectrum();
    if (full) u.report = coachReport (st.beat);
    if (! st.beat && levelByMixology (mixologyNow())) u.lines.push_back ({ rack::Level::ok, "Mixology sets this vocal's level against the beat (Voxology leaves it alone)." });
    if (st.beat && st.unmaskAmount >= 0.05f)
        u.lines.push_back ({ rack::Level::ok, "Unmask dips the beat only where the vocal sits, while the vocal sings (Amount "
                                              + std::to_string (juce::roundToInt (st.unmaskAmount)) + " %)." });
    rackPub.publish (std::move (u), now);
}

std::string VoxologyAudioProcessor::coachReport (bool beat) const
{
    // The Rack's COACH page: where Auto-Edit's plan stands, the choices it uses, and the plan itself (vox::coach).
    auto choice = [this] (const char* id) { auto* p = parameters.getRawParameterValue (id); return p != nullptr ? juce::roundToInt (p->load()) : 0; };
    const auto plan = autoEdit.getPlanState();
    const auto st = autoEdit.getState();
    const char* state = plan == AutoEditController::planListening || (plan != AutoEditController::planNone && st == AutoEditController::listening) ? "listening"
                      : plan == AutoEditController::planWorking ? "working"
                      : plan == AutoEditController::planReady ? "ready"
                      : plan == AutoEditController::planApplied ? "applied"
                      : plan == AutoEditController::planFailed ? "failed"
                      : st == AutoEditController::listening || st == AutoEditController::analysing ? "busy"   // Auto-Edit from Voxology's own window
                      : "idle";
    auto* o = new juce::DynamicObject();
    o->setProperty ("state", juce::String (state));
    o->setProperty ("progress", juce::roundToInt (autoEdit.getProgress() * 100.0f));
    o->setProperty ("hearing", autoEdit.isHearingAudio());
    o->setProperty ("style", juce::jlimit (0, vox::kStyles - 1, choice ("aeStyle")));
    o->setProperty ("intensity", juce::jlimit (0, vox::kIntensities - 1, choice ("aeIntensity")));
    juce::Array<juce::var> styles, intensities;
    for (auto* n : vox::kStyleNames) styles.add (juce::String (n));
    for (auto* n : vox::kIntensityNames) intensities.add (juce::String (n));
    o->setProperty ("styles", styles);
    o->setProperty ("intensities", intensities);
    {
        const auto ref = juce::JSON::parse (autoEdit.getReferenceJson());
        o->setProperty ("reference", ref.getProperty ("name", juce::String()).toString().substring (0, 60));   // (room for the plan)
    }
    o->setProperty ("canUndo", autoEdit.canUndo());
    if (autoEdit.isPreviewing())
    {
        o->setProperty ("preview", autoEdit.previewHearsPlan() ? "plan" : "yours");
        o->setProperty ("previewGainDb", std::round (autoEdit.previewGainDb() * 10.0f) / 10.0f);
    }
    if (const double gap = autoEdit.planLoudnessGapDb(); std::isfinite (gap))
        o->setProperty ("planGapDb", std::round (gap * 10.0) / 10.0);   // the plan minus yours, loudness (+ = louder)
    o->setProperty ("beat", beat);
    o->setProperty ("honey", autoEdit.honeyTunesSource && autoEdit.honeyTunesSource());
    auto text = juce::JSON::toString (juce::var (o), true).trimEnd();
    const auto& json = autoEdit.getPlanJson();
    if (json.isNotEmpty() && text.endsWithChar ('}')
        && (plan == AutoEditController::planReady || plan == AutoEditController::planApplied || plan == AutoEditController::planFailed))
        text = text.dropLastCharacters (1) + ",\"plan\":" + json + "}";   // (the plan is JSON already)
    auto utf8 = text.toStdString();
    return utf8.size() < rack::kReportBytes ? utf8 : std::string ("{\"state\":\"failed\",\"plan\":{\"ok\":false,\"summary\":\"The plan is too long for the Rack: see Voxology's own report.\"}}");
}

std::vector<float> VoxologyAudioProcessor::rackSpectrum()
{
    // The same reading as Voxology's own display (a 4.5 dB / octave tilt: a balanced vocal reads about flat), in the
    // Rack's 128 bins from 20 Hz to 20 kHz, gently smoothed between looks.
    constexpr int size = 1 << kRackFftOrder;
    rackFftBuffer.assign (2 * size, 0.0f);
    outputTap.copyLatest (rackFftBuffer.data(), size);
    rackWindow.multiplyWithWindowingTable (rackFftBuffer.data(), static_cast<size_t> (size));
    rackFft.performFrequencyOnlyForwardTransform (rackFftBuffer.data(), true);
    const double binHz = juce::jmax (8000.0, getSampleRate()) / size;
    const float fullScale = size * 0.25f;
    constexpr int lastBin = size / 2 - 1;
    const bool primed = rackSmoothed.size() == static_cast<size_t> (rack::kSpectrumBins);
    rackSmoothed.resize (static_cast<size_t> (rack::kSpectrumBins), -120.0f);
    for (int i = 0; i < rack::kSpectrumBins; ++i)
    {
        const double f = 20.0 * std::pow (1000.0, static_cast<double> (i) / (rack::kSpectrumBins - 1));
        const int lo = juce::jlimit (1, lastBin, static_cast<int> (std::floor (f * std::pow (2.0, -1.0 / 12.0) / binHz)));
        const int hi = juce::jlimit (lo, lastBin, static_cast<int> (std::ceil (f * std::pow (2.0, 1.0 / 12.0) / binHz)));
        double power = 0.0;
        for (int b = lo; b <= hi; ++b)
            power += static_cast<double> (rackFftBuffer[static_cast<size_t> (b)]) * rackFftBuffer[static_cast<size_t> (b)];
        const double mag = std::sqrt (power / (hi - lo + 1)) / fullScale;
        const float db = juce::jlimit (-120.0f, 12.0f, static_cast<float> (20.0 * std::log10 (mag + 1.0e-9) + 4.5 * std::log2 (f / 1000.0)));
        auto& s = rackSmoothed[static_cast<size_t> (i)];
        s = ! primed ? db : db > s ? 0.6f * db + 0.4f * s : 0.7f * s + 0.3f * db;
    }
    return rackSmoothed;
}

void VoxologyAudioProcessor::pickStyle (const std::string& key, const std::string& name)
{
    {
        const juce::ScopedLock sl (styleLock);
        if (key == songStyle.style().key) return;
        songStyle.pick (key, name);
    }
    ++styleVersion;
    suggestVocalStyle();
    publishSuite();   // the others follow at once
}

void VoxologyAudioProcessor::pickDaw (const std::string& key)
{
    {
        const juce::ScopedLock sl (styleLock);
        // "Found: <your DAW>" ("") is a fresh pick of the DAW found from the host, so every plug-in follows it.
        // (Going back to "not picked" was undone at once: this instance itself kept the earlier pick alive.)
        const auto& wanted = key.empty() ? detectedDaw : key;
        if (wanted == daw.style().key && daw.style().pickedAt != 0) return;
        daw.pick (wanted, suite::dawName (wanted));
    }
    ++styleVersion;
    publishSuite();   // the others follow at once
}

void VoxologyAudioProcessor::suggestVocalStyle()
{
    // A song can have rap verses and a melodic hook: a vocal style you picked on this track stays.
    if (vocalStyleMine.load() || isBeatMode()) return;
    const int v = vox::songstyle::vocalStyleFor (songStyleNow().key);
    if (v < 0) return;
    auto* p = parameters.getParameter ("aeStyle");
    const float norm = p->convertTo0to1 (static_cast<float> (v));
    if (std::abs (p->getValue() - norm) > 1e-4f)
    {
        p->beginChangeGesture();   // a host writing automation records it as a change, not a stray value
        p->setValueNotifyingHost (norm);
        p->endChangeGesture();
    }
}

juce::AudioProcessorValueTreeState::ParameterLayout VoxologyAudioProcessor::createParameterLayout()
{
    juce::AudioProcessorValueTreeState::ParameterLayout layout;
    VoxParams::addTo (layout);
    return layout;
}

bool VoxologyAudioProcessor::isBusesLayoutSupported (const BusesLayout& layouts) const
{
    // Mono vocal in, stereo out (the usual), or mono -> mono, or stereo -> stereo.
    const auto in = layouts.getMainInputChannelSet(), out = layouts.getMainOutputChannelSet();
    if (out != juce::AudioChannelSet::mono() && out != juce::AudioChannelSet::stereo())
        return false;
    if (in != juce::AudioChannelSet::mono() && in != juce::AudioChannelSet::stereo())
        return false;
    // The side-chain (the beat, listened to for its key and for Vocal Fit): off, mono or stereo.
    if (layouts.inputBuses.size() > 1)
    {
        const auto sc = layouts.getChannelSet (true, 1);
        if (! sc.isDisabled() && sc != juce::AudioChannelSet::mono() && sc != juce::AudioChannelSet::stereo())
            return false;
    }
    return in.size() <= out.size();
}

void VoxologyAudioProcessor::prepareToPlay (double sampleRate, int)
{
    const int channels = juce::jmax (1, getTotalNumOutputChannels());
    // Both chains are made fresh here: let a clean on the message thread finish first, and keep the next one out.
    for (int s = standby.load(); s == standbyCleaning || ! standby.compare_exchange_weak (s, standbyCleaning);)
        if (s == standbyCleaning) { juce::Thread::yield(); s = standby.load(); }
    reader.read (chainParams, hostBpm.load());
    if (pitchRests.load()) chainParams.pitch.enabled = false;   // Honey Tune tunes this track
    chain.setParams (chainParams);
    chain.prepare (sampleRate, juce::jmin (channels, vox::kMaxChannels));
    recChain.setParams (chainParams);
    recChain.prepare (sampleRate, juce::jmin (channels, vox::kMaxChannels), true);
    usingRec = recParam->load() > 0.5f && ! isBeatMode();
    switchPos = -1;
    standby.store (standbyClean);
    inMeter.prepare (sampleRate, juce::jmax (1, getTotalNumInputChannels()));
    outMeter.prepare (sampleRate, channels);
    levelMatch.prepare (sampleRate);
    appliedMatchDb = 0.0;
    autoEdit.prepare (sampleRate);
    preparedRate = sampleRate;
    vocalBands.prepare (sampleRate);
    hopCount = 0;
    unmask.prepare (sampleRate, juce::jmin (channels, vox::kMaxChannels));
    beatKey.prepare (sampleRate);
    sideKey.prepare (sampleRate);
    voiceKey.reset();
    // The same in VOCAL and BEAT, so beat and vocal stay lined up (Record mode: much less, while recording).
    wantedLatency = active().latencySamples();
    setLatencySamples (wantedLatency.load());
    suitePresence.start();   // on the suite link from the next tick
    rackPub.start();
}

void VoxologyAudioProcessor::handleAsyncUpdate()
{
    setLatencySamples (wantedLatency.load());
    cleanStandby();   // the chain Record mode just left: ready for the next switch
}

void VoxologyAudioProcessor::cleanStandby() noexcept
{
    // Only from dirty: never while the audio thread may be using it (a switch starts only once it's clean).
    if (int s = standbyDirty; ! standby.compare_exchange_strong (s, standbyCleaning))
        return;
    standbyChain().reset();
    standby.store (standbyClean);
}

template <typename Sample>
void VoxologyAudioProcessor::switchChains (juce::AudioBuffer<Sample>& buffer, int nch, int n) noexcept
{
    // Both chains hear the vocal; the new one (fresh) plays once it's had its latency (+ 10 ms to settle), crossfaded
    // in over 20 ms (equal power: the two are a latency apart). Then the old one is left to the message thread.
    auto& from = active();
    auto& to = standbyChain();
    to.setParams (chainParams);
    const int warm = to.latencySamples() + juce::roundToInt (0.010 * preparedRate);
    const int fade = juce::jmax (1, juce::roundToInt (0.020 * preparedRate));
    constexpr int kPart = 256;
    std::array<std::array<Sample, kPart>, vox::kMaxChannels> copy;
    for (int start = 0; start < n; start += kPart)
    {
        const int len = juce::jmin (kPart, n - start);
        std::array<Sample*, vox::kMaxChannels> a {}, b {};
        for (int c = 0; c < nch; ++c)
        {
            a[static_cast<size_t> (c)] = buffer.getWritePointer (c, start);
            b[static_cast<size_t> (c)] = copy[static_cast<size_t> (c)].data();
            std::copy_n (a[static_cast<size_t> (c)], len, b[static_cast<size_t> (c)]);
        }
        from.process (a.data(), nch, len);
        to.process (b.data(), nch, len);
        for (int i = 0; i < len; ++i, ++switchPos)
        {
            if (switchPos < warm) continue;
            const double t = juce::jmin (1.0, (switchPos - warm + 1) / static_cast<double> (fade));
            const double in = std::sin (0.5 * juce::MathConstants<double>::pi * t), out = std::cos (0.5 * juce::MathConstants<double>::pi * t);
            for (int c = 0; c < nch; ++c)
            {
                auto& y = a[static_cast<size_t> (c)][i];
                y = static_cast<Sample> (out * static_cast<double> (y) + in * static_cast<double> (b[static_cast<size_t> (c)][i]));
            }
        }
    }
    if (switchPos < warm + fade)
        return;
    usingRec = ! usingRec.load();
    switchPos = -1;
    standby.store (standbyDirty);
    wantedLatency = active().latencySamples();
    triggerAsyncUpdate();   // the host hears of the new latency; the old chain is cleaned
}

template <typename Sample>
void VoxologyAudioProcessor::processAnyPrecision (juce::AudioBuffer<Sample>& buffer, const juce::MidiBuffer& midi, bool hostBypass)
{
    juce::ScopedNoDenormals noDenormals;
    hostBypassed.store (hostBypass, std::memory_order_relaxed);
    const int numIn = getMainBusNumInputChannels();
    const int numOut = getTotalNumOutputChannels();
    const int n = buffer.getNumSamples();
    const int nch = juce::jmin (buffer.getNumChannels(), numOut, vox::kMaxChannels);
    const bool beatMode = isBeatMode();

    // A bad sample from the host (NaN / inf) comes in as silence: in a filter, a meter or a key detector it would stay
    // until the next prepare.
    for (int c = 0; c < buffer.getNumChannels(); ++c)
    {
        auto* x = buffer.getWritePointer (c);
        for (int i = 0; i < n; ++i)
            if (! std::isfinite (x[i])) x[i] = Sample (0);
    }

    // The side-chain (VOCAL: the beat, for its key and Vocal Fit). Read it first: its channels share the buffer with
    // the outputs, which the lines below write.
    const bool sideOn = ! beatMode && sideChainOn();
    if (sideOn)
    {
        const auto sc = getBusBuffer (buffer, true, 1);
        const int scn = sc.getNumChannels();
        float scPeak = 0.0f;
        for (int c = 0; c < scn; ++c) scPeak = juce::jmax (scPeak, static_cast<float> (sc.getMagnitude (c, 0, n)));
        sideQuietSeconds = scPeak > 1.0e-4f ? 0.0 : sideQuietSeconds + n / juce::jmax (1.0, preparedRate);   // -80 dBFS
        std::array<double, kHop> mono {};
        for (int s = 0; s < n && scn > 0; s += kHop)
        {
            const int len = juce::jmin (kHop, n - s);
            for (int i = 0; i < len; ++i)
            {
                double m = 0.0;
                for (int c = 0; c < scn; ++c) m += static_cast<double> (sc.getReadPointer (c)[s + i]);
                mono[static_cast<size_t> (i)] = m / scn;
            }
            sideKey.process (mono.data(), len);
        }
    }

    // Auto-Edit records the vocal, and the beat for Vocal Fit, here: the side-chain's channels are still intact.
    if (! beatMode)
    {
        const auto side = sideOn ? getBusBuffer (buffer, true, 1) : juce::AudioBuffer<Sample>();
        autoEdit.setOffline (isNonRealtime());   // Auto Analyze doesn't listen to a bounce
        autoEdit.capture (buffer, numIn, sideOn ? &side : nullptr);
    }

    // A mono vocal feeds both sides; any other extra output channel starts silent.
    if (numIn == 1 && numOut >= 2 && buffer.getNumChannels() >= 2)
        buffer.copyFrom (1, 0, buffer, 0, 0, n);
    for (int c = juce::jmax (numIn, numIn == 1 ? 2 : numIn); c < buffer.getNumChannels(); ++c)
        buffer.clear (c, 0, n);
    if (nch <= 0)
        return;

    int64_t songPos = vox::UnmaskLink::kNoPosition;
    if (auto* hostPlayHead = getPlayHead())
        if (auto position = hostPlayHead->getPosition())
        {
            if (auto bpm = position->getBpm())
                hostBpm.store (*bpm);
            if (position->getIsPlaying())
                if (auto t = position->getTimeInSamples())
                    songPos = *t;
        }

    double inputPeak = 0.0;
    for (int c = 0; c < juce::jmin (numIn, buffer.getNumChannels()); ++c)
        inputPeak = juce::jmax (inputPeak, static_cast<double> (buffer.getMagnitude (c, 0, n)));
    inputTap.push (buffer.getArrayOfReadPointers(), juce::jmin (numIn, buffer.getNumChannels()), n);
    inMeter.process (buffer.getArrayOfReadPointers(), juce::jmin (numIn, buffer.getNumChannels()), n);

    // MATCH: level-matched A/B, learned while B (the processed vocal) plays; never in an offline export.
    reader.read (chainParams, hostBpm.load());
    if (pitchRests.load (std::memory_order_relaxed)) chainParams.pitch.enabled = false;   // Honey Tune tunes this track
    if (hostBypass) chainParams.bypass = true;   // the DAW's bypass: Voxology's own (delayed dry, glided)
    // LISTEN: never in a bounce. (MATCH doesn't learn B's loudness from it: it isn't the vocal.)
    chainParams.listenMode = isNonRealtime() ? 0 : juce::jlimit (0, vox::listen::count - 1, listenRequest.load (std::memory_order_relaxed));
    const bool listeningB = ! chainParams.bypass && ! chainParams.listenOriginal && meters.listenPlaying.load (std::memory_order_relaxed) == 0;
    const bool matching = levelMatchParam->load() > 0.5f && ! isNonRealtime();
    // The output meter reads after the MATCH gain; take that gain back out before comparing.
    levelMatch.update (inMeter.shortTermLufs(), outMeter.shortTermLufs() - (listeningB ? appliedMatchDb : 0.0), inputPeak, n, listeningB);
    chainParams.gainProcessedDb = matching ? levelMatch.gainForBDb() : 0.0;
    chainParams.gainOriginalDb = matching ? levelMatch.gainForADb() : 0.0;
    if (autoEdit.isPreviewing() && ! isNonRealtime())
    {
        // The Coach's PREVIEW: the plan and your settings at the same loudness (its own match, exact for this take).
        chainParams.gainProcessedDb = autoEdit.previewGainDb();
        chainParams.gainOriginalDb = 0.0;
    }
    appliedMatchDb = chainParams.gainProcessedDb;
    const bool wantUnmask = ! chainParams.bypass && ! chainParams.listenOriginal;   // A / B and bypass hear the beat untouched
    auto& link = vox::UnmaskLink::instance();
    // MIDI: the notes held, in both modes (a note let go while on the beat would otherwise stay held in VOCAL).
    handleMidi (midi);
    if (beatMode)
    {
        // BEAT: learn the beat's key and tuning from what comes in, and offer it to the vocals.
        if (! wasBeat) beatKey.reset();
        std::array<double, kHop> mono {};
        for (int s = 0; s < n; s += kHop)
        {
            const int len = juce::jmin (kHop, n - s);
            for (int i = 0; i < len; ++i)
            {
                double m = 0.0;
                for (int c = 0; c < nch; ++c) m += static_cast<double> (buffer.getReadPointer (c)[s + i]);
                mono[static_cast<size_t> (i)] = m / nch;
            }
            beatKey.process (mono.data(), len);
        }
        const auto r = beatKey.result();
        link.publishKey (linkSlot, { true, r });
        meters.bkState.store (r.ready ? 5 : 4);
        storeBeatMeters (r);
    }
    else
    {
        if (wasBeat) { link.clearKey (linkSlot); voiceKey.reset(); }
        // VOCAL, Key on Auto: Pitch follows the surest key it can hear: the beat on the side-chain, then a
        // Voxology on the beat, then the voice itself (Key / Scale stay as the fallback).
        int state = 0, source = 0;
        if (keySrcParam->load() < 0.5f)
        {
            const auto bk = link.readBeatKey (linkSlot);
            const auto side = sideKey.result();
            const auto voice = voiceKey.result();
            const bool sideHeard = sideOn && side.heardSeconds > 0.0;
            // Start following once sure; keep following unless it gets much less sure (no flip-flopping).
            auto sure = [this] (const vox::BeatKey::Result& r, int src) { return r.ready && r.confidence >= (followSource == src ? kBeatKeySure - 0.2 : kBeatKeySure); };
            const vox::BeatKey::Result* use = nullptr;
            if (sideHeard && sure (side, 2)) { use = &side; source = 2; }
            else if (bk.present && sure (bk.beat, 1)) { use = &bk.beat; source = 1; }
            else if (sure (voice, 3)) { use = &voice; source = 3; }
            if (use != nullptr)
            {
                state = 1;
                vox::followBeatKey (*use, chainParams.pitch.scale, chainParams.pitch.key, chainParams.pitch.scale, &chainParams.pitch.extraNotes);
                chainParams.pitch.tuneCents = use->tuneCents;
                storeBeatMeters (*use);
            }
            else
            {
                // Not sure yet: show what it's listening to (a beat before the voice).
                use = sideHeard ? &side : bk.present ? &bk.beat : voice.heardSeconds > 0.0 ? &voice : nullptr;
                source = sideHeard ? 2 : bk.present ? 1 : use != nullptr ? 3 : 0;
                state = use != nullptr ? 3 : 2;
                if (use != nullptr) storeBeatMeters (*use);
            }
        }
        followSource = state == 1 ? source : 0;
        meters.scState.store (! sideOn ? 0 : sideQuietSeconds > 2.0 ? 1 : 2);
        meters.bkState.store (state);
        meters.bkSource.store (source);
        // MIDI: Notes = only the notes held right now (none held: the key as usual); Learn = the last notes played.
        int held = 0;
        for (int k = 0; k < 128; ++k) if (midiHeld[static_cast<size_t> (k)] > 0) held |= 1 << (k % 12);
        const int midiMode = juce::roundToInt (midiParam->load());
        chainParams.pitch.onlyNotes = midiMode == 1 ? held : midiMode == 2 ? midiLearned.load() : 0;
        // Voices MIDI: the voices sing the notes held right now, lowest first (up to kMaxVoices).
        chainParams.voices.notes.fill (-1);
        int heldNow = 0;
        for (int k = 0; k < 128; ++k)
            if (midiHeld[static_cast<size_t> (k)] > 0)
            {
                if (chainParams.voices.midi && heldNow < vox::kMaxVoices) chainParams.voices.notes[static_cast<size_t> (heldNow)] = k;
                ++heldNow;
            }
        meters.heldNotes.store (heldNow);
        meters.midiNotes.store (midiMode == 2 ? midiLearned.load() : held);
        const auto& pp = chainParams.pitch;
        meters.notesUsed.store (vox::PitchCorrector::allowedMask (pp.key, pp.scale, pp.extraNotes, pp.onlyNotes, pp.removedNotes));
        meters.keyUsed.store (chainParams.pitch.key);
        meters.scaleUsed.store (chainParams.pitch.scale);
    }
    wasBeat = beatMode;
    if (beatMode)
    {
        // BEAT: the vocal chain stays out (its delayed dry path keeps the latency the same in both modes).
        chainParams.bypass = true;
        chainParams.listenOriginal = false;
        chainParams.listenMode = 0;
    }
    // Record mode: the low-latency chain. Switching starts the other chain fresh (cleaned on the message thread) and
    // crossfades to it once it hears the vocal; then the host hears of the new latency.
    if (const bool rec = recParam->load() > 0.5f && ! beatMode; switchPos < 0 && rec != usingRec.load())
    {
        if (isNonRealtime()) cleanStandby();   // (a bounce: no message thread to wait for)
        if (standby.load() == standbyClean) switchPos = 0;
        else triggerAsyncUpdate();             // (still to be cleaned: next block)
    }
    auto& live = active();
    live.setParams (chainParams);
    if (switchPos >= 0) switchChains (buffer, nch, n);
    else live.process (buffer.getArrayOfWritePointers(), nch, n);
    meters.recMode.store (usingRec.load() ? 1 : 0);
    meters.latencyMs10.store (juce::roundToInt (10000.0 * active().latencySamples() / juce::jmax (1.0, preparedRate)));

    // Positions of what comes out of this block (both modes have the same latency, so they line up).
    const int lat = live.latencySamples();
    if (! beatMode)
    {
        // VOCAL: publish the processed vocal's band levels every 128 samples.
        for (int i = 0; i < n; ++i)
        {
            double m = 0.0;
            for (int c = 0; c < nch; ++c) m += static_cast<double> (buffer.getReadPointer (c)[i]);
            vocalBands.process (m / nch);
            if (++hopCount >= kHop)
            {
                hopCount = 0;
                link.publish (linkSlot, songPos == vox::UnmaskLink::kNoPosition ? songPos : songPos + i - lat, vocalBands.levelsDb());
            }
        }
    }
    else
    {
        // BEAT: dip where the vocal sings, read for the same song position, a hop at a time.
        unmask.setParams ({ wantUnmask ? static_cast<double> (umAmountParam->load()) : 0.0, umFocusParam->load() < 0.5f });
        const int chosen = unmaskSource.load();
        const auto maxAge = static_cast<int64_t> (0.25 * preparedRate);   // (a quarter second of song: older is stale)
        int heard = 0;
        std::array<float, vox::kUnmaskBands> db {}, one {};
        std::array<std::array<double, kHop>, vox::kMaxChannels> tmp {};
        for (int s = 0; s < n; s += kHop)
        {
            const int len = juce::jmin (kHop, n - s);
            const int64_t pos = songPos == vox::UnmaskLink::kNoPosition ? songPos : songPos + s - lat;
            db.fill (static_cast<float> (vox::kUnmaskSilentDb));
            int found = 0;
            for (int slot = 0; slot < vox::UnmaskLink::kSlots; ++slot)
            {
                if (slot == linkSlot || (chosen >= 0 && slot != chosen)) continue;
                if (! link.read (slot, pos, maxAge, one)) continue;
                ++found;
                for (size_t b = 0; b < db.size(); ++b) db[b] = juce::jmax (db[b], one[b]);   // every vocal: the loudest
            }
            heard = juce::jmax (heard, found);
            std::array<double*, vox::kMaxChannels> ptr {};
            for (int c = 0; c < nch; ++c)
            {
                ptr[static_cast<size_t> (c)] = tmp[static_cast<size_t> (c)].data();
                for (int i = 0; i < len; ++i) tmp[static_cast<size_t> (c)][static_cast<size_t> (i)] = static_cast<double> (buffer.getReadPointer (c)[s + i]);
            }
            unmask.process (ptr.data(), nch, len, found > 0 ? db.data() : nullptr);
            for (int c = 0; c < nch; ++c)
                for (int i = 0; i < len; ++i) buffer.getWritePointer (c)[s + i] = static_cast<Sample> (tmp[static_cast<size_t> (c)][static_cast<size_t> (i)]);
        }
        meters.umLink.store (heard);
        for (size_t b = 0; b < db.size(); ++b) meters.umVocal[b].store (db[b]);
        const auto dips = unmask.takeDipDb();
        for (size_t b = 0; b < dips.size(); ++b) holdMin (meters.umDip[b], static_cast<float> (dips[b]));
    }

    outMeter.process (buffer.getArrayOfReadPointers(), nch, n);
    outputTap.push (buffer.getArrayOfReadPointers(), nch, n);

    auto clampDb = [] (double v) { return static_cast<float> (std::isfinite (v) ? juce::jmax (v, -100.0) : -100.0); };
    // v0.80: IN reads the vocal after Input (what Voxology works with); the raw level is kept for TURN INPUT DOWN.
    const double inTrimDb = isBeatMode() ? 0.0 : std::clamp (chainParams.inputDb, vox::kMinInputDb, vox::kMaxInputDb);
    const double rawPeakDb = inputPeak > 0.0 ? 20.0 * std::log10 (inputPeak) : -100.0;
    holdMax (rawPeakSinceFix, clampDb (rawPeakDb));
    meters.inShort.store (clampDb (inMeter.shortTermLufs() + inTrimDb));
    meters.outShort.store (clampDb (outMeter.shortTermLufs()));
    holdMax (meters.inPeak, clampDb (inputPeak > 0.0 ? rawPeakDb + inTrimDb : -100.0));
    double outPeak = 0.0;
    for (int c = 0; c < nch; ++c) outPeak = juce::jmax (outPeak, static_cast<double> (buffer.getMagnitude (c, 0, n)));
    holdMax (meters.outPeak, clampDb (outPeak > 0.0 ? 20.0 * std::log10 (outPeak) : -100.0));
    const auto m = live.takeMeters();
    if (! beatMode)
        voiceKey.add (m.pitch.voiced, m.pitch.sungMidi, m.pitch.clarity, n / juce::jmax (1.0, preparedRate));
    holdMin (meters.gate, static_cast<float> (m.gateDb));
    holdMin (meters.pops, static_cast<float> (m.popDb));
    holdMin (meters.breath, static_cast<float> (m.breathDb));
    holdMin (meters.noise, static_cast<float> (m.noiseDb));
    holdMin (meters.smooth, static_cast<float> (m.smoothDb));
    holdMin (meters.click, static_cast<float> (m.clickDb));
    meters.clicks.fetch_add (m.clicks);
    meters.clipRuns.fetch_add (m.input.runs);
    meters.overs.fetch_add (m.input.overs);
    holdMin (meters.deEss, static_cast<float> (m.deEssDb));
    for (size_t b = 0; b < meters.dynEq.size(); ++b) holdMin (meters.dynEq[b], static_cast<float> (m.dynEqDb[b]));
    meters.rider.store (static_cast<float> (m.riderDb));
    holdMin (meters.peakGr, static_cast<float> (m.peakGrDb));
    holdMin (meters.levelGr, static_cast<float> (m.levelGrDb));
    holdMax (meters.suiteGr, static_cast<float> (-(m.peakGrDb + m.levelGrDb)));
    // The Rack's own copies (deepest since it last read them).
    holdMin (rackMeters.gate, static_cast<float> (m.gateDb));
    holdMin (rackMeters.deEss, static_cast<float> (m.deEssDb));
    for (size_t b = 0; b < rackMeters.dynEq.size(); ++b) holdMin (rackMeters.dynEq[b], static_cast<float> (m.dynEqDb[b]));
    rackMeters.rider.store (static_cast<float> (m.riderDb));
    holdMin (rackMeters.peakGr, static_cast<float> (m.peakGrDb));
    holdMin (rackMeters.levelGr, static_cast<float> (m.levelGrDb));
    holdMax (rackMeters.inPeak, clampDb (inputPeak > 0.0 ? rawPeakDb + inTrimDb : -100.0));
    holdMax (rackMeters.outPeak, clampDb (outPeak > 0.0 ? 20.0 * std::log10 (outPeak) : -100.0));
    lastAudioMs.store (suite::nowMs(), std::memory_order_relaxed);
    addTo (meters.satResidual, static_cast<float> (m.satResidual));
    addTo (meters.satSignal, static_cast<float> (m.satSignal));
    if (m.throws > 0) meters.throws.fetch_add (m.throws, std::memory_order_relaxed);
    meters.matchDb.store (static_cast<float> (chainParams.listenOriginal ? levelMatch.gainForADb() : levelMatch.gainForBDb()));
    meters.listenPlaying.store (m.listenPlaying);
    meters.listenGainDb.store (static_cast<float> (m.listenGainDb));
    meters.listenUnderDb.store (static_cast<float> (m.listenUnderDb));
    meters.bpm.store (static_cast<float> (hostBpm.load()));
    meters.pitchSung.store (m.pitch.voiced ? static_cast<float> (m.pitch.sungMidi) : 0.0f);
    meters.pitchTarget.store (m.pitch.voiced ? m.pitch.targetMidi : -1);
    meters.pitchCorr.store (static_cast<float> (m.pitch.correction));
    for (size_t k = 0; k < meters.hvNotes.size(); ++k) meters.hvNotes[k].store (m.voiceNotes[k]);
}

void VoxologyAudioProcessor::processBlock (juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi)  { processAnyPrecision (buffer, midi, false); }
void VoxologyAudioProcessor::processBlock (juce::AudioBuffer<double>& buffer, juce::MidiBuffer& midi) { processAnyPrecision (buffer, midi, false); }
void VoxologyAudioProcessor::processBlockBypassed (juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi)  { processAnyPrecision (buffer, midi, true); }
void VoxologyAudioProcessor::processBlockBypassed (juce::AudioBuffer<double>& buffer, juce::MidiBuffer& midi) { processAnyPrecision (buffer, midi, true); }

void VoxologyAudioProcessor::handleMidi (const juce::MidiBuffer& midi) noexcept
{
    for (const auto meta : midi)
    {
        const auto m = meta.getMessage();
        if (m.isNoteOn())
        {
            // Learn: a new chord / phrase (played after letting go of everything) starts a new scale.
            const int prev = midiHeldCount == 0 ? 0 : midiLearned.load();
            midiLearned.store (prev | (1 << (m.getNoteNumber() % 12)));
            ++midiHeld[static_cast<size_t> (m.getNoteNumber())];
            ++midiHeldCount;
        }
        else if (m.isNoteOff() && midiHeld[static_cast<size_t> (m.getNoteNumber())] > 0)
        {
            --midiHeld[static_cast<size_t> (m.getNoteNumber())];
            --midiHeldCount;
        }
        else if (m.isAllNotesOff() || m.isAllSoundOff())
        {
            midiHeld.fill (0);
            midiHeldCount = 0;
        }
    }
}

void VoxologyAudioProcessor::getStateInformation (juce::MemoryBlock& destData)
{
    if (auto xml = parameters.copyState().createXml())
    {
        // The Coach's PREVIEW plays the plan for now: the project keeps your settings (nothing changes until APPLY).
        if (autoEdit.isPreviewing() && juce::MessageManager::existsAndIsCurrentThread())
            for (const auto& [id, value] : autoEdit.previewYoursPlain())
                if (auto* e = xml->getChildByAttribute ("id", id))
                    e->setAttribute ("value", value);
        xml->setAttribute ("aeReport", autoEdit.getReportForSaving());
        xml->setAttribute ("aeReference", autoEdit.getReferenceForSaving());
        xml->setAttribute ("umSource", getUnmaskSourceName());
        xml->setAttribute ("midiLearned", midiLearned.load());
        xml->setAttribute ("uiRed", uiRed.load() ? 1 : 0);
        xml->setAttribute ("chainName", getChainName());
        xml->setAttribute ("aeWatch", autoEdit.isWatchOn() ? 1 : 0);
        xml->setAttribute ("pitchAnyway", honeyAnyway.load() ? 1 : 0);   // Pitch tunes although Honey Tune does
        {
            // The song's style (shared with Mixology and Masterology) + when it was picked; and whether you picked
            // this track's vocal style yourself.
            const juce::ScopedLock sl (styleLock);
            xml->setAttribute ("songStyle", juce::String::fromUTF8 (songStyle.save().c_str()));
            xml->setAttribute ("vsMine", vocalStyleMine.load() ? 1 : 0);
            if (daw.style().pickedAt != 0)   // your DAW, when you picked one (else it is found from the host each time)
                xml->setAttribute ("daw", juce::String::fromUTF8 (daw.save().c_str()));
        }
        copyXmlToBinary (*xml, destData);
    }
}

void VoxologyAudioProcessor::setStateInformation (const void* data, int sizeInBytes)
{
    if (auto xml = getXmlFromBinary (data, sizeInBytes))
        if (xml->hasTagName (parameters.state.getType()))
        {
            const auto savedReport = xml->getStringAttribute ("aeReport");
            const auto savedReference = xml->getStringAttribute ("aeReference");
            const bool watch = xml->getIntAttribute ("aeWatch", 0) != 0;
            xml->removeAttribute ("aeReport");
            xml->removeAttribute ("aeReference");
            setUnmaskSourceByName (xml->getStringAttribute ("umSource"));
            midiLearned.store (xml->getIntAttribute ("midiLearned", 0) & 0xFFF);
            xml->removeAttribute ("umSource");
            uiRed.store (xml->getIntAttribute ("uiRed", 0) != 0);
            setChainName (xml->getStringAttribute ("chainName"));
            xml->removeAttribute ("chainName");
            xml->removeAttribute ("aeWatch");
            honeyAnyway.store (xml->getIntAttribute ("pitchAnyway", 0) != 0);
            xml->removeAttribute ("pitchAnyway");
            {
                // The song's style. A project from before it existed keeps its vocal style as it was (you chose it).
                const bool hasStyle = xml->hasAttribute ("songStyle");
                const juce::ScopedLock sl (styleLock);
                songStyle = suite::SongStyle { suite::StyleInfo::From::voxology };
                songStyle.restore (xml->getStringAttribute ("songStyle").toStdString());
                followLiveChoice (songStyle, suite::Choice::style);   // a preset doesn't change the song's style
                vocalStyleMine.store (hasStyle ? xml->getIntAttribute ("vsMine", 0) != 0 : true);
                ++styleVersion;
            }
            xml->removeAttribute ("songStyle");
            {
                const juce::ScopedLock sl (styleLock);
                daw = suite::SharedChoice { suite::StyleInfo::From::voxology, suite::Choice::daw };
                if (! daw.restore (xml->getStringAttribute ("daw").toStdString()))
                    daw.setUnpicked (detectedDaw, suite::dawName (detectedDaw));
                followLiveChoice (daw, suite::Choice::daw);
            }
            xml->removeAttribute ("daw");
            xml->removeAttribute ("vsMine");
            xml->removeAttribute ("midiLearned");
            xml->removeAttribute ("uiRed");
            // v0.78: Saturation's Drive bends 10 dB lower. A project saved before it keeps the older scale, so it sounds
            // as it was left (Saturation's Learn panel offers the new one).
            if (xml->getChildByAttribute ("id", "saScale") == nullptr)
                if (auto* e = xml->createNewChildElement ("PARAM"))
                {
                    e->setAttribute ("id", "saScale");
                    e->setAttribute ("value", 1.0);
                }
            parameters.replaceState (juce::ValueTree::fromXml (*xml));
            // Beta 33: the movable inserts' order (a project from before it: Voxology's own).
            insertOrder.store (vox::packOrder (vox::orderFromText (parameters.state.getProperty ("insertOrder").toString().toStdString())));
            // Auto-Edit's report, reference and Auto Analyze live on the message thread (its timer reads them):
            // a host loading the project on another thread hands them over.
            auto restoreAutoEdit = [this, savedReport, savedReference, watch] {
                autoEdit.restoreReference (savedReference);
                autoEdit.setWatchOn (watch);
                autoEdit.onStateRestored (savedReport);
            };
            if (juce::MessageManager::existsAndIsCurrentThread()) restoreAutoEdit();
            else juce::MessageManager::callAsync ([safe = juce::WeakReference<VoxologyAudioProcessor> (this), restoreAutoEdit] {
                if (safe.get() != nullptr) restoreAutoEdit();
            });
        }
}

juce::AudioProcessorEditor* VoxologyAudioProcessor::createEditor()
{
    // The web UI; a plain list of controls if no web view is available (Windows without WebView2).
    if (VoxWebEditor::isSupported())
        return new VoxWebEditor (*this);
    return new juce::GenericAudioProcessorEditor (*this);
}

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter()
{
    return new VoxologyAudioProcessor();
}
