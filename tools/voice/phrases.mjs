// Prints every phrase of the recorded voice as JSON: [{"slug": ..., "text": ...}, ...]
// usage: node tools/voice/phrases.mjs > phrases.json
import Letterizer from '../../js/letterizer.js';
import VoiceCatalog from '../../js/voice-catalog.js';

let phrases = [...VoiceCatalog.phrases(new Letterizer())].sort();

console.log(JSON.stringify(phrases.map(text => ({ slug: VoiceCatalog.slug(text), text })), null, 1));
