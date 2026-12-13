import { readSetting } from "../shared/storage-migration.js";
// Device-local, opt-in speech. Only local system voices are eligible.
const KEY = 'hannes-voice-v1';
export function normalizeVoice(value = {}) {
    const number = (v, fallback, min, max) => typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
    return { enabled: value?.enabled === true, voice: typeof value?.voice === 'string' ? value.voice : '', volume: number(value?.volume, .7, 0, 1), rate: number(value?.rate, 1, .5, 2), pitch: number(value?.pitch, 1.15, .5, 2) };
}
export function createVoice({ synth, Utterance, storage } = {}) {
    let settings = normalizeVoice();
    try {
        settings = normalizeVoice(JSON.parse(readSetting(storage, KEY)));
    }
    catch { }
    let active = null;
    const voices = () => (synth?.getVoices?.() || []).filter(v => v.localService === true);
    function stop() {
        if (!active)
            return;
        const old = active;
        active = null;
        clearTimeout(old.timer);
        old.end();
        try {
            synth.cancel();
        }
        catch { }
    }
    function speak(text, { start = () => { }, end = () => { } } = {}) {
        if (!settings.enabled || !synth || !Utterance || !text?.trim())
            return false;
        const list = voices();
        const voice = list.find(v => v.voiceURI === settings.voice) || list.find(v => /^en\b/i.test(v.lang)) || list[0];
        if (!voice)
            return false;
        stop();
        try {
            const u = new Utterance(text);
            Object.assign(u, { voice, lang: voice.lang, volume: settings.volume, rate: settings.rate, pitch: settings.pitch });
            const item = { end, timer: 0 };
            active = item;
            const finish = () => { if (active !== item)
                return; active = null; clearTimeout(item.timer); end(); };
            u.onstart = () => { if (active === item)
                start(); };
            u.onend = u.onerror = finish;
            item.timer = setTimeout(() => { if (active === item)
                stop(); }, 60000);
            synth.speak(u);
            return true;
        }
        catch {
            stop();
            return false;
        }
    }
    return { voices, speak, stop, get speaking() { return !!active; }, get settings() { return { ...settings }; }, update(value) { stop(); settings = normalizeVoice({ ...settings, ...value }); try {
            storage.setItem(KEY, JSON.stringify(settings));
        }
        catch { } } };
}
export const hannesVoice = createVoice({ synth: globalThis.speechSynthesis, Utterance: globalThis.SpeechSynthesisUtterance, storage: (() => { try {
        return globalThis.localStorage;
    }
    catch { } })() });
export function bindVoiceSettings(doc = document) {
    const get = id => doc.getElementById('hannes-voice-' + id);
    const enabled = get('enabled'), select = get('select'), status = get('status'), test = get('test');
    if (!enabled)
        return;
    function refresh() {
        const s = hannesVoice.settings, list = hannesVoice.voices();
        enabled.checked = s.enabled;
        select.replaceChildren(new Option('Automatic (local)', ''), ...list.map(v => new Option(`${v.name} (${v.lang})`, v.voiceURI)));
        select.value = list.some(v => v.voiceURI === s.voice) ? s.voice : '';
        for (const key of ['volume', 'rate', 'pitch']) {
            get(key).value = s[key];
            get(key).disabled = !s.enabled;
        }
        select.disabled = !s.enabled;
        test.disabled = !s.enabled || !list.length;
        status.textContent = list.length ? 'Only local system voices are used.' : 'No local speech voices available in this browser.';
    }
    enabled.onchange = () => { hannesVoice.update({ enabled: enabled.checked }); refresh(); };
    select.onchange = () => hannesVoice.update({ voice: select.value });
    for (const key of ['volume', 'rate', 'pitch'])
        get(key).onchange = () => hannesVoice.update({ [key]: Number(get(key).value) });
    test.onclick = () => { hannesVoice.speak('Hello! Hannes here. Ready to build some terrain.', { end: () => { status.textContent = 'Voice test finished or unavailable.'; } }); };
    globalThis.speechSynthesis?.addEventListener?.('voiceschanged', refresh);
    refresh();
}
