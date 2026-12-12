#include "VoxWebEditor.h"
#include "vox/SongStyle.h"
#include "suite/RackLink.h"
#include "RackHost.h"

#include "VoxologyUIData.h"

#include <cstring>

namespace
{
    // The Sonicology Rack's light / dark view: one choice for all three plug-ins, kept in the user's own settings folder.
    juce::File rackThemeFile()
    {
        const auto base = juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory);
       #if JUCE_MAC
        return base.getChildFile ("Application Support/Sonicology/rack-theme.txt");
       #else
        return base.getChildFile ("Sonicology/rack-theme.txt");
       #endif
    }

    juce::String mimeTypeFor (const juce::String& file)
    {
        const auto ext = file.fromLastOccurrenceOf (".", false, false).toLowerCase();
        if (ext == "html") return "text/html";
        if (ext == "js")   return "text/javascript";
        if (ext == "css")  return "text/css";
        if (ext == "png")  return "image/png";
        if (ext == "webp") return "image/webp";
        if (ext == "jpg")  return "image/jpeg";
        if (ext == "svg")  return "image/svg+xml";
        if (ext == "ttf")  return "font/ttf";
        if (ext == "json") return "application/json";
        if (ext == "md")   return "text/markdown; charset=utf-8";
        return "text/plain";
    }

    juce::RangedAudioParameter& param (VoxologyAudioProcessor& p, const juce::String& id)
    {
        auto* rp = p.parameters.getParameter (id);
        jassert (rp != nullptr);
        return *rp;
    }

    float roundTo (float v, float step) { return std::round (v / step) * step; }
    constexpr juce::uint32 kBackground = 0xfff3ede0;
}

juce::WebBrowserComponent::Options VoxWebEditor::makeBaseOptions()
{
    using Options = juce::WebBrowserComponent::Options;
    return Options{}
       #if JUCE_WINDOWS
        .withBackend (Options::Backend::webview2)
       #endif
        .withWinWebView2Options (Options::WinWebView2{}
                                     .withUserDataFolder (juce::File::getSpecialLocation (juce::File::tempDirectory)
                                                              .getChildFile ("VoxologyWebView"))
                                     .withBackgroundColour (juce::Colour (kBackground))
                                     .withStatusBarDisabled())
        .withKeepPageLoadedWhenBrowserIsHidden()
        .withNativeIntegrationEnabled();
}

bool VoxWebEditor::isSupported()
{
    return juce::WebBrowserComponent::areOptionsSupported (makeBaseOptions());
}

juce::WebBrowserComponent::Options VoxWebEditor::makeEditorOptions()
{
    auto options = makeBaseOptions();
    for (auto& r : sliderRelays) options = options.withOptionsFrom (*r);
    for (auto& r : toggleRelays) options = options.withOptionsFrom (*r);
    for (auto& r : comboRelays)  options = options.withOptionsFrom (*r);

    return options
        .withNativeFunction ("startAutoEdit", [this] (const juce::Array<juce::var>&, auto complete) { complete (audioProcessor.autoEdit.start()); })
        .withNativeFunction ("cancelAutoEdit", [this] (const juce::Array<juce::var>&, auto complete) { audioProcessor.autoEdit.cancel(); complete (true); })
        .withNativeFunction ("undoAutoEdit", [this] (const juce::Array<juce::var>&, auto complete) { complete (audioProcessor.autoEdit.undo()); })
        .withNativeFunction ("getAutoAnalyze", [this] (const juce::Array<juce::var>&, auto complete) { complete (rack::host::jsonObject (audioProcessor.autoEdit.getWatchJson())); })
        .withNativeFunction ("setAutoAnalyze", [this] (const juce::Array<juce::var>& args, auto complete)
                             { if (args.size() >= 1) audioProcessor.autoEdit.setWatchOn (static_cast<bool> (args[0])); complete (true); })
        .withNativeFunction ("applyAutoAnalyze", [this] (const juce::Array<juce::var>& args, auto complete)
                             { complete (args.size() >= 1 && audioProcessor.autoEdit.applyNeed (args[0].toString())); })
        .withNativeFunction ("dismissAutoAnalyze", [this] (const juce::Array<juce::var>& args, auto complete)
                             { complete (args.size() >= 1 && audioProcessor.autoEdit.dismissNeed (args[0].toString())); })
        // The song's style (Mixology's list, the same in all three): pickStyle(key, name) (picked in Mixology or Masterology
        // since v0.49.2; kept for the suite); setVocalStyleMine(bool): true = you picked this track's vocal STYLE yourself,
        // so the song's style no longer suggests it; false = follow the song again.
        .withNativeFunction ("pickStyle", [this] (const juce::Array<juce::var>& args, auto complete)
                             {
                                 if (args.size() >= 2) audioProcessor.pickStyle (args[0].toString().toStdString(), args[1].toString().toStdString());
                                 complete (true);
                             })
        .withNativeFunction ("pickDaw", [this] (const juce::Array<juce::var>& args, auto complete)
                             { audioProcessor.pickDaw (args.size() >= 1 ? args[0].toString().toStdString() : std::string()); complete (true); })
        .withNativeFunction ("setVocalStyleMine", [this] (const juce::Array<juce::var>& args, auto complete)
                             { if (args.size() >= 1) audioProcessor.setVocalStyleMine (static_cast<bool> (args[0])); complete (true); })
        // Honey Tune tunes this track: setPitchAnyway(true) = Pitch tunes here anyway (saved with the project), false = it rests.
        .withNativeFunction ("fixInput", [this] (const juce::Array<juce::var>&, auto complete)
        {
            // v0.80 TURN INPUT DOWN: "" done; else why not. The TOO HOT card's peak starts over.
            const auto why = audioProcessor.fixInput();
            if (why.empty()) { hotPeakDb = -100.0f; hotHold = 0; }
            complete (juce::String (why));
        })
        .withNativeFunction ("setPitchAnyway", [this] (const juce::Array<juce::var>& args, auto complete)
                             { if (args.size() >= 1) audioProcessor.setPitchAnyway (static_cast<bool> (args[0])); complete (true); })
        .withNativeFunction ("getAutoEditReport", [this] (const juce::Array<juce::var>&, auto complete) { complete (rack::host::jsonObject (audioProcessor.autoEdit.getReportJson())); })
        .withNativeFunction ("chooseReference", [this] (const juce::Array<juce::var>&, auto complete)
        {
            // Start where downloads land (or the last folder used), not an empty default folder.
            static juce::File lastFolder = juce::File::getSpecialLocation (juce::File::userHomeDirectory).getChildFile ("Downloads");
            refChooser = std::make_unique<juce::FileChooser> ("Choose a reference vocal (an acapella you like)", lastFolder.isDirectory() ? lastFolder : juce::File(),
                                                              "*.wav;*.aif;*.aiff;*.flac;*.mp3;*.ogg");
            refChooser->launchAsync (juce::FileBrowserComponent::openMode | juce::FileBrowserComponent::canSelectFiles,
                                     [this] (const juce::FileChooser& fc)
                                     {
                                         const auto f = fc.getResult();
                                         if (f.existsAsFile()) { lastFolder = f.getParentDirectory(); audioProcessor.autoEdit.loadReference (f); }
                                     });
            complete (true);
        })
        .withNativeFunction ("listReferences", [this] (const juce::Array<juce::var>&, auto complete) { complete (rack::host::jsonObject (audioProcessor.autoEdit.listReferencesJson())); })
        .withNativeFunction ("selectReference", [this] (const juce::Array<juce::var>& args, auto complete)
        {
            if (args.size() >= 2) audioProcessor.autoEdit.selectReference (static_cast<bool> (args[0]), args[1].toString());
            complete (true);
        })
        .withNativeFunction ("setReferenceSplit", [this] (const juce::Array<juce::var>& args, auto complete)
        {
            if (args.size() >= 2) audioProcessor.autoEdit.setReferenceSplit (args[0].toString(), static_cast<bool> (args[1]));
            complete (true);
        })
        .withNativeFunction ("deleteReference", [this] (const juce::Array<juce::var>& args, auto complete)
        {
            if (args.size() >= 1) audioProcessor.autoEdit.deleteUserReference (args[0].toString());
            complete (true);
        })
        .withNativeFunction ("listChains", [this] (const juce::Array<juce::var>&, auto complete) { complete (rack::host::jsonObject (audioProcessor.chains.listJson())); })
        .withNativeFunction ("getChainName", [this] (const juce::Array<juce::var>&, auto complete) { complete (audioProcessor.getChainName()); })
        .withNativeFunction ("saveChain", [this] (const juce::Array<juce::var>& args, auto complete)
        {
            const bool ok = args.size() >= 1 && audioProcessor.chains.save (args[0].toString());
            if (ok) audioProcessor.setChainName (args[0].toString().trim().substring (0, 60));
            complete (ok);
        })
        .withNativeFunction ("loadChain", [this] (const juce::Array<juce::var>& args, auto complete)
        {
            // (kind: "yours", "look" or "fresh"; name; keep this song's key)
            const bool ok = args.size() >= 3 && audioProcessor.chains.load (args[0].toString(), args[1].toString(), static_cast<bool> (args[2]));
            if (ok) audioProcessor.setChainName (args[0].toString() == "yours" ? args[1].toString() : juce::String());
            complete (ok);
        })
        .withNativeFunction ("deleteChain", [this] (const juce::Array<juce::var>& args, auto complete)
        {
            if (args.size() >= 1)
            {
                audioProcessor.chains.remove (args[0].toString());
                if (audioProcessor.getChainName() == args[0].toString()) audioProcessor.setChainName ({});
            }
            complete (true);
        })
        .withNativeFunction ("getUiRed", [this] (const juce::Array<juce::var>&, auto complete) { complete (audioProcessor.uiRed.load()); })
        .withNativeFunction ("setUiRed", [this] (const juce::Array<juce::var>& args, auto complete)
        {
            if (args.size() >= 1) audioProcessor.uiRed.store (static_cast<bool> (args[0]));
            complete (true);
        })
        .withNativeFunction ("clearReference", [this] (const juce::Array<juce::var>&, auto complete) { audioProcessor.autoEdit.clearReference(); complete (true); })
        .withNativeFunction ("getUnmaskSources", [this] (const juce::Array<juce::var>&, auto complete)
        {
            juce::Array<juce::var> list;
            for (const auto& s : vox::UnmaskLink::instance().sources())
            {
                if (s.slot == audioProcessor.getLinkSlot() || ! s.live) continue;   // live = a Voxology in VOCAL mode, running
                auto* o = new juce::DynamicObject();
                o->setProperty ("name", juce::String (s.name));
                list.add (juce::var (o));
            }
            auto* r = new juce::DynamicObject();
            r->setProperty ("sources", list);
            r->setProperty ("selected", audioProcessor.getUnmaskSourceName());
            complete (juce::JSON::toString (juce::var (r), true));
        })
        .withNativeFunction ("setUnmaskSource", [this] (const juce::Array<juce::var>& args, auto complete)
        {
            audioProcessor.setUnmaskSourceByName (args.isEmpty() ? juce::String() : args[0].toString());
            complete (true);
        })
        .withNativeFunction ("getReference", [this] (const juce::Array<juce::var>&, auto complete) { complete (rack::host::jsonObject (audioProcessor.autoEdit.getReferenceJson())); })
        // LISTEN: hear what a module takes out (vox::listen; 0 = off). Monitoring only, forgotten when the window closes.
        .withNativeFunction ("setListen", [this] (const juce::Array<juce::var>& args, auto complete)
        {
            audioProcessor.listenRequest.store (args.size() > 0 ? juce::jlimit (0, vox::listen::count - 1, static_cast<int> (args[0])) : 0);
            complete (true);
        })
        // The Sonicology Rack (suite/RackLink.h): every Sonicology plug-in in the project, as rack.js shows it.
        .withNativeFunction ("rackWindow", [this] (const juce::Array<juce::var>& args, auto complete)
        {
            // the Rack opens (true) / goes BACK (false): a bigger window for it, then the one you had
            if (args.size() > 0 && static_cast<bool> (args[0])) rackWindow.open (*this); else rackWindow.close (*this);
            complete (juce::var());
        })
        .withNativeFunction ("getRack", [this] (const juce::Array<juce::var>& args, auto complete)
                             {
                                 complete (rack::host::viewBase64 ("voxology", audioProcessor.rackTrackHash(), args.size() > 0 ? args[0] : juce::var()));
                             })
        // Stage 2: a knob turned or a module switched in the Rack, for the plug-in that owns it; and what became of it.
        .withNativeFunction ("rackRequest", [] (const juce::Array<juce::var>& args, auto complete) { complete (rack::host::requestFrom (args)); })
        .withNativeFunction ("rackAnswer", [] (const juce::Array<juce::var>& args, auto complete) { complete (rack::host::answerFrom (args)); })
        .withNativeFunction ("getRackTheme", [] (const juce::Array<juce::var>&, auto complete)
                             { complete (rackThemeFile().loadFileAsString().trim()); })
        .withNativeFunction ("setRackTheme", [] (const juce::Array<juce::var>& args, auto complete)
                             {
                                 const auto f = rackThemeFile();
                                 f.getParentDirectory().createDirectory();
                                 complete (f.replaceWithText (args.size() > 0 && args[0].toString() == "light" ? "light" : "dark"));
                             })
        .withResourceProvider ([this] (const auto& url) {
            if (auto rack = rack::host::viewResource (url, "voxology", audioProcessor.rackTrackHash())) return rack;   // the Rack's data
            return getResource (url);
        });
}

VoxWebEditor::VoxWebEditor (VoxologyAudioProcessor& p)
    : AudioProcessorEditor (&p),
      audioProcessor (p),
      webView (makeEditorOptions())
{
    const auto sliders = VoxParams::sliderIds(), toggles = VoxParams::toggleIds(), combos = VoxParams::comboIds();
    for (int i = 0; i < sliders.size(); ++i)
        sliderAttachments.push_back (std::make_unique<juce::WebSliderParameterAttachment> (param (p, sliders[i]), *sliderRelays[static_cast<size_t> (i)], nullptr));
    for (int i = 0; i < toggles.size(); ++i)
        toggleAttachments.push_back (std::make_unique<juce::WebToggleButtonParameterAttachment> (param (p, toggles[i]), *toggleRelays[static_cast<size_t> (i)], nullptr));
    for (int i = 0; i < combos.size(); ++i)
        comboAttachments.push_back (std::make_unique<juce::WebComboBoxParameterAttachment> (param (p, combos[i]), *comboRelays[static_cast<size_t> (i)], nullptr));

    addAndMakeVisible (webView);
    webView.goToURL (juce::WebBrowserComponent::getResourceProviderRoot());

    setResizable (true, true);
    setResizeLimits (800, 450, 2400, 1350);
    if (auto* c = getConstrainer())
        c->setFixedAspectRatio (static_cast<double> (kDesignWidth) / kDesignHeight);
    setSize (1280, 720);

    audioProcessor.meters.satResidual.store (0.0f);
    audioProcessor.meters.satSignal.store (0.0f);
    audioProcessor.meters.throws.store (0);
    audioProcessor.autoEdit.setEditorOpen (true);   // Auto Analyze listens while the window is open
    startTimerHz (30);
}

VoxWebEditor::~VoxWebEditor()
{
    stopTimer();
    audioProcessor.autoEdit.setEditorOpen (false);
    audioProcessor.listenRequest.store (0);   // LISTEN too (it was never a parameter)
    // A/B and MATCH are listening aids: switch them off when the window closes so they can't end up in a bounce.
    for (const char* id : { "levelMatch", "listenA" })
        if (auto* prm = audioProcessor.parameters.getParameter (id))
            if (prm->getValue() > 0.5f)
            {
                prm->beginChangeGesture();
                prm->setValueNotifyingHost (0.0f);
                prm->endChangeGesture();
            }
}

void VoxWebEditor::paint (juce::Graphics& g) { g.fillAll (juce::Colour (kBackground)); }
void VoxWebEditor::resized() { webView.setBounds (getLocalBounds()); }

std::optional<juce::WebBrowserComponent::Resource> VoxWebEditor::getResource (const juce::String& url)
{
    auto path = url == "/" ? juce::String ("index.html") : url.fromFirstOccurrenceOf ("/", false, false);
    path = path.upToFirstOccurrenceOf ("?", false, false).upToFirstOccurrenceOf ("#", false, false);
    if (path.isEmpty())
        path = "index.html";
    const auto fileName = path.fromLastOccurrenceOf ("/", false, false);

    for (int i = 0; i < VoxologyUI::namedResourceListSize; ++i)
    {
        if (fileName == VoxologyUI::originalFilenames[i])
        {
            int size = 0;
            if (const auto* data = VoxologyUI::getNamedResource (VoxologyUI::namedResourceList[i], size))
            {
                std::vector<std::byte> bytes (static_cast<size_t> (size));
                std::memcpy (bytes.data(), data, bytes.size());
                // JUCE's index.js (the page's link to the plug-in, imported by app.js) has one private class method
                // (#getControlParameterIndex), which WebKit parses only from Safari 15 (macOS 12): on macOS 11 the
                // module, and with it the whole page, would fail to load. Served as an ordinary method it runs on
                // macOS 11's Safari 14 too. (If a JUCE update renames it, this does nothing: check the minimum then.)
                if (fileName == "index.js")
                {
                    const auto text = juce::String::fromUTF8 (data, size).replace ("#getControlParameterIndex", "_getControlParameterIndex");
                    bytes.resize (text.getNumBytesAsUTF8());
                    std::memcpy (bytes.data(), text.toRawUTF8(), bytes.size());
                }
                return juce::WebBrowserComponent::Resource { std::move (bytes), mimeTypeFor (fileName) };
            }
        }
    }
    return std::nullopt;
}

juce::var VoxWebEditor::makeSpectrum (const SpectrumTap& tap, Analyser& state)
{
    std::fill (fftBuffer.begin(), fftBuffer.end(), 0.0f);
    tap.copyLatest (fftBuffer.data(), kFftSize);
    window.multiplyWithWindowingTable (fftBuffer.data(), static_cast<size_t> (kFftSize));
    fft.performFrequencyOnlyForwardTransform (fftBuffer.data(), true);

    const double sampleRate = juce::jmax (8000.0, audioProcessor.getSampleRate());
    const double binHz = sampleRate / kFftSize;
    const float fullScale = kFftSize * 0.25f;
    constexpr int lastBin = kFftSize / 2 - 1;

    juce::Array<juce::var> out;
    out.ensureStorageAllocated (kSpectrumPoints);
    for (int i = 0; i < kSpectrumPoints; ++i)
    {
        const double f = 20.0 * std::pow (1000.0, static_cast<double> (i) / (kSpectrumPoints - 1));
        const int lo = juce::jlimit (1, lastBin, static_cast<int> (std::floor (f * std::pow (2.0, -1.0 / 12.0) / binHz)));
        const int hi = juce::jlimit (lo, lastBin, static_cast<int> (std::ceil (f * std::pow (2.0, 1.0 / 12.0) / binHz)));
        double power = 0.0;
        for (int b = lo; b <= hi; ++b)
            power += static_cast<double> (fftBuffer[static_cast<size_t> (b)]) * fftBuffer[static_cast<size_t> (b)];
        const double mag = std::sqrt (power / (hi - lo + 1)) / fullScale;
        // 4.5 dB/octave tilt around 1 kHz so a balanced vocal reads roughly flat.
        float db = static_cast<float> (20.0 * std::log10 (mag + 1.0e-9) + 4.5 * std::log2 (f / 1000.0));
        db = juce::jlimit (-120.0f, 12.0f, db);
        auto& s = state.smoothed[static_cast<size_t> (i)];
        if (! state.primed)  s = db;
        else if (db > s)     s = 0.55f * db + 0.45f * s;
        else                 s = 0.88f * s + 0.12f * db;
        out.add (roundTo (s, 0.1f));
    }
    state.primed = true;
    return out;
}

void VoxWebEditor::timerCallback()
{
    auto& m = audioProcessor.meters;
    auto holdDown = [] (float& hold, float now) { hold = now < hold ? now : hold * 0.8f + now * 0.2f; };   // deepest, then glide back
    holdDown (gateHold, m.gate.exchange (0.0f));
    holdDown (popHold, m.pops.exchange (0.0f));
    holdDown (breathHold, m.breath.exchange (0.0f));
    holdDown (noiseHold, m.noise.exchange (0.0f));
    holdDown (smoothHold, m.smooth.exchange (0.0f));
    holdDown (clickHold, m.click.exchange (0.0f));
    holdDown (essHold, m.deEss.exchange (0.0f));
    juce::Array<juce::var> dyn;
    for (size_t b = 0; b < dynHold.size(); ++b)
    {
        holdDown (dynHold[b], m.dynEq[b].exchange (0.0f));
        dyn.add (roundTo (dynHold[b], 0.1f));
    }
    holdDown (peakHold, m.peakGr.exchange (0.0f));
    holdDown (levelHold, m.levelGr.exchange (0.0f));
    const float inPk = m.inPeak.exchange (-100.0f), outPk = m.outPeak.exchange (-100.0f);
    inPkHold = inPk > inPkHold ? inPk : juce::jmax (-100.0f, inPkHold - 1.2f);
    outPkHold = outPk > outPkHold ? outPk : juce::jmax (-100.0f, outPkHold - 1.2f);
    satResHold = satResHold * 0.9 + m.satResidual.exchange (0.0f);
    satSigHold = satSigHold * 0.9 + m.satSignal.exchange (0.0f);
    const double ratio = satSigHold > 1.0e-12 ? satResHold / satSigHold : 0.0;
    // Throws: line ends heard since the window opened, and how long the vocal has played with a Throw on and none heard.
    {
        const int thrown = m.throws.exchange (0);
        throwsSeen += thrown;
        auto value = [this] (const char* id) { auto* v = audioProcessor.parameters.getRawParameterValue (id); return v != nullptr ? v->load() : 0.0f; };
        const bool throwing = (value ("dlOn") > 0.5f && value ("dlThrow") >= 0.05f) || (value ("rvOn") > 0.5f && value ("rvThrow") >= 0.05f);
        if (thrown > 0 || ! throwing) throwWait = 0.0;
        else if (m.inShort.load() > -45.0f) throwWait += 1.0 / 30.0;   // (the timer runs at 30 Hz)
    }

    auto* frame = new juce::DynamicObject();
    frame->setProperty ("inShort", roundTo (m.inShort.load(), 0.1f));
    frame->setProperty ("throws", throwsSeen);
    frame->setProperty ("throwWait", roundTo (static_cast<float> (throwWait), 0.1f));
    frame->setProperty ("outShort", roundTo (m.outShort.load(), 0.1f));
    frame->setProperty ("inPeak", roundTo (inPkHold, 0.1f));
    frame->setProperty ("outPeak", roundTo (outPkHold, 0.1f));
    frame->setProperty ("gate", roundTo (gateHold, 0.1f));
    frame->setProperty ("pops", roundTo (popHold, 0.1f));
    frame->setProperty ("breath", roundTo (breathHold, 0.1f));
    frame->setProperty ("noise", roundTo (noiseHold, 0.1f));
    frame->setProperty ("smooth", roundTo (smoothHold, 0.1f));
    frame->setProperty ("click", roundTo (clickHold, 0.1f));
    frame->setProperty ("clicks", m.clicks.load());
    {
        // The incoming vocal: clipped stretches and overs lately (~1 s), clipped stretches since the editor opened,
        // and its loudest peak lately (falls 1 dB / s after 10 s).
        const int runs = m.clipRuns.load(), ov = m.overs.load();
        if (clipSeen < 0) { clipSeen = runs; overSeen = ov; }
        clipRecent = clipRecent * 0.97f + static_cast<float> (runs - clipSeen);
        overRecent = overRecent * 0.97f + static_cast<float> (ov - overSeen);
        clipSinceOpen += runs - clipSeen;
        clipSeen = runs; overSeen = ov;
        if (inPk > hotPeakDb) { hotPeakDb = inPk; hotHold = 300; }
        else if (hotHold > 0) --hotHold;
        else hotPeakDb = juce::jmax (-100.0f, hotPeakDb - 1.0f / 30.0f);
        frame->setProperty ("clipNow", roundTo (clipRecent, 0.1f));
        frame->setProperty ("clipTotal", clipSinceOpen);
        frame->setProperty ("overNow", roundTo (overRecent, 0.1f));
        frame->setProperty ("hotPeak", roundTo (hotPeakDb, 0.1f));
    }
    frame->setProperty ("deEss", roundTo (essHold, 0.1f));
    frame->setProperty ("dyn", dyn);
    frame->setProperty ("rider", roundTo (m.rider.load(), 0.1f));
    frame->setProperty ("peakGr", roundTo (peakHold, 0.1f));
    frame->setProperty ("levelGr", roundTo (levelHold, 0.1f));
    frame->setProperty ("satHarm", roundTo (ratio > 1.0e-10 ? static_cast<float> (10.0 * std::log10 (ratio)) : -100.0f, 0.1f));
    frame->setProperty ("matchDb", roundTo (m.matchDb.load(), 0.1f));
    frame->setProperty ("listenNow", m.listenPlaying.load());
    frame->setProperty ("listenWanted", audioProcessor.listenRequest.load());
    frame->setProperty ("listenGain", roundTo (m.listenGainDb.load(), 0.1f));
    frame->setProperty ("listenUnder", roundTo (m.listenUnderDb.load(), 0.1f));
    frame->setProperty ("bpm", roundTo (m.bpm.load(), 0.1f));
    {
        // The suite link: a Mixology in this project, and what it answered for this vocal (the footer's MIXOLOGY).
        const auto mx = audioProcessor.mixologyNow();
        if (! mx.here) frame->setProperty ("mixology", juce::var());
        else
        {
            using S = suite::VocalAck::State;
            const char* state = "waiting";
            if (mx.answered)
                switch (mx.ack.state)
                {
                    case S::matched: state = "matched"; break;
                    case S::noLink: state = "noLink"; break;
                    case S::noName: state = "noName"; break;
                    case S::sharedName: state = "sharedName"; break;
                    case S::notVocal: state = "notVocal"; break;
                    case S::beatTrack: state = "beatTrack"; break;
                    case S::none: break;
                }
            auto* o = new juce::DynamicObject();
            o->setProperty ("here", true);
            o->setProperty ("state", state);
            o->setProperty ("balances", mx.answered && (mx.ack.bits & suite::VocalAck::balancesLevel) != 0);
            o->setProperty ("heard", mx.answered && (mx.ack.bits & suite::VocalAck::heard) != 0);
            o->setProperty ("ownsLevel", VoxologyAudioProcessor::levelByMixology (mx));   // FIT LEVEL steps aside
            o->setProperty ("vocalDb", std::round (mx.ack.vocalDb * 10.0f) / 10.0f);
            o->setProperty ("targetDb", std::round (mx.ack.targetDb * 10.0f) / 10.0f);
            frame->setProperty ("mixology", juce::var (o));
        }
    }
    {
        // Honey Tune on this track (null: none): Pitch rests, unless you told it to tune here anyway.
        const auto hv = audioProcessor.honeyNow();
        if (! hv.here) frame->setProperty ("honey", juce::var());
        else
        {
            auto* o = new juce::DynamicObject();
            o->setProperty ("here", true);
            o->setProperty ("ambiguous", hv.ambiguous);
            o->setProperty ("resting", hv.resting);
            o->setProperty ("anyway", audioProcessor.isPitchAnyway());
            frame->setProperty ("honey", juce::var (o));
        }
    }
    {
        // The song's style, shared with Mixology and Masterology ("" = none chosen yet).
        const auto st = audioProcessor.songStyleNow();
        auto* so = new juce::DynamicObject();
        so->setProperty ("key", juce::String::fromUTF8 (st.key.c_str()));
        so->setProperty ("name", juce::String::fromUTF8 (st.name.c_str()));
        so->setProperty ("from", static_cast<int> (st.from));   // 1 Voxology, 2 Mixology, 3 Masterology
        so->setProperty ("version", static_cast<int> (audioProcessor.songStyleVersion()));
        so->setProperty ("vocalMine", audioProcessor.isVocalStyleMine());
        so->setProperty ("suggest", vox::songstyle::vocalStyleFor (st.key));   // the vocal STYLE it suggests (-1 = none)
        frame->setProperty ("songStyle", juce::var (so));
        const auto d = audioProcessor.dawNow();
        auto* dw = new juce::DynamicObject();
        dw->setProperty ("key", juce::String::fromUTF8 (d.key.c_str()));
        dw->setProperty ("picked", d.pickedAt != 0 && d.key != audioProcessor.dawDetected());   // false: the one found from the host
        dw->setProperty ("from", static_cast<int> (d.from));
        dw->setProperty ("detected", juce::String::fromUTF8 (audioProcessor.dawDetected().c_str()));
        frame->setProperty ("daw", juce::var (dw));
    }
    frame->setProperty ("pitchSung", roundTo (m.pitchSung.load(), 0.01f));
    frame->setProperty ("pitchTarget", m.pitchTarget.load());
    frame->setProperty ("pitchCorr", roundTo (m.pitchCorr.load(), 0.01f));
    {
        juce::Array<juce::var> hv;
        for (const auto& note : m.hvNotes) hv.add (note.load());
        frame->setProperty ("hvNotes", hv);
    }
    frame->setProperty ("bkState", m.bkState.load());
    frame->setProperty ("bkSource", m.bkSource.load());
    frame->setProperty ("scState", m.scState.load());
    frame->setProperty ("bkKey", m.bkKey.load());
    frame->setProperty ("bkMode", m.bkMode.load());
    frame->setProperty ("bkSet", m.bkSet.load());
    frame->setProperty ("bkUnclear", m.bkUnclear.load());
    frame->setProperty ("bkOpen", m.bkOpen.load());
    frame->setProperty ("bkConf", roundTo (m.bkConf.load(), 0.01f));
    frame->setProperty ("bkTune", roundTo (m.bkTune.load(), 0.1f));
    frame->setProperty ("bkHeard", roundTo (m.bkHeard.load(), 0.1f));
    frame->setProperty ("keyUsed", m.keyUsed.load());
    frame->setProperty ("midiNotes", m.midiNotes.load());
    frame->setProperty ("heldNotes", m.heldNotes.load());
    frame->setProperty ("recMode", m.recMode.load());
    frame->setProperty ("latencyMs", m.latencyMs10.load() / 10.0);
    frame->setProperty ("notesUsed", m.notesUsed.load());
    frame->setProperty ("scaleUsed", m.scaleUsed.load());
    frame->setProperty ("sr", audioProcessor.getSampleRate());
    auto& ae = audioProcessor.autoEdit;
    frame->setProperty ("aeState", static_cast<int> (ae.getState()));
    frame->setProperty ("aeProgress", roundTo (ae.getProgress(), 0.01f));
    frame->setProperty ("aeHearing", ae.isHearingAudio());
    frame->setProperty ("aeUndo", ae.canUndo());
    frame->setProperty ("aeReport", ae.getReportVersion());
    frame->setProperty ("refVersion", ae.getReferenceVersion());
    frame->setProperty ("aaState", ae.getWatchState());
    frame->setProperty ("aaProgress", roundTo (ae.getWatchProgress(), 0.01f));
    frame->setProperty ("aaVersion", ae.getWatchVersion());
    if (audioProcessor.isBeatMode())
    {
        juce::Array<juce::var> dips, vocal;
        for (size_t b = 0; b < umHold.size(); ++b)
        {
            holdDown (umHold[b], m.umDip[b].exchange (0.0f));
            dips.add (roundTo (umHold[b], 0.1f));
            vocal.add (roundTo (m.umVocal[b].load(), 0.1f));
        }
        frame->setProperty ("umDip", dips);
        frame->setProperty ("umVocal", vocal);
        frame->setProperty ("umLink", m.umLink.load());
    }
    frame->setProperty ("in", makeSpectrum (audioProcessor.inputTap, inAnalyser));
    frame->setProperty ("out", makeSpectrum (audioProcessor.outputTap, outAnalyser));
    webView.emitEventIfBrowserIsVisible ("voxMeters", juce::var (frame));
}
