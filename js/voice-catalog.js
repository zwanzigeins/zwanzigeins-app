/**
 * The recorded voice: which phrases exist as audio files and how a spoken
 * text is split into them.
 *
 * Every number from 0 to 1000 is recorded as one phrase in each speech mode,
 * plus a few single words. Longer numbers and arithmetic tasks are played as
 * a sequence of these phrases. Used by the app and by tools/voice to record
 * the files, so both always agree.
 */
// plain constants instead of static class fields: the rollup/uglify build does not parse those
const VOICE_NAME = 'tarvi-4';

const MAX_RECORDED_NUMBER = 1000;

const EXTRA_WORDS = ['null', 'ein', 'tausend', 'plus', 'minus', 'mal', 'durch'];

const SPEECH_MODES = [
	'zehneins',
	'zwanzigeins',
	'traditionellVerdreht',
	'zehneinsEndnull',
	'zwanzigeinsEndnull'
];

export default class VoiceCatalog {

	static get VOICE_NAME() {
		return VOICE_NAME;
	}

	static get SPEECH_MODES() {
		return SPEECH_MODES;
	}

	/**
	 * Trims and collapses whitespace, the letterizer sometimes emits double spaces.
	 */
	static normalize(text) {

		return text.trim().replace(/\s+/g, ' ').toLowerCase();
	}

	/**
	 * File name of a phrase, e.g. "dreißig fünf" -> "dreissig-fuenf".
	 */
	static slug(phrase) {

		return VoiceCatalog.normalize(phrase)
			.replaceAll('ä', 'ae')
			.replaceAll('ö', 'oe')
			.replaceAll('ü', 'ue')
			.replaceAll('ß', 'ss')
			.replaceAll(' ', '-');
	}

	/**
	 * URL of a phrase's audio file, relative to the app page.
	 */
	static uri(phrase) {

		// on zwanzigeins.jetzt the page may be served from other directories than /app/
		let baseUri = location.host == 'zwanzigeins.jetzt' ? '../app/voice/' : 'voice/';

		return baseUri + VOICE_NAME + '/' + VoiceCatalog.slug(phrase) + '.mp3';
	}

	static letterize(letterizer, number, speechMode) {

		switch (speechMode) {

			case 'zwanzigeins':
				return letterizer.letterizeZwanzigEinsNumber(number);

			case 'traditionellVerdreht':
				return letterizer.letterizeTraditionellVerdrehtNumber(number);

			case 'zehneinsEndnull':
				return letterizer.letterizeZehnEinsNumberEndnull(number);

			case 'zwanzigeinsEndnull':
				return letterizer.letterizeZwanzigEinsNumberEndnull(number);

			default:
				return letterizer.letterizeZehnEinsNumber(number);
		}
	}

	/**
	 * All recorded phrases of one speech mode, or of all modes if none is given.
	 *
	 * @returns {Set<string>} normalized phrases
	 */
	static phrases(letterizer, speechMode) {

		let speechModes = speechMode ? [speechMode] : SPEECH_MODES;

		let phrases = new Set(EXTRA_WORDS);

		// bare tens ("zehn", "zwanzig" …) build larger numbers like "zehn tausend eins",
		// also in the "endnull" modes, where 10 alone is spoken "zehn null"
		for (let tens = 10; tens <= 90; tens += 10) {
			phrases.add(VoiceCatalog.normalize(letterizer.letterizeZehnEinsNumber(tens)));
		}

		for (let mode of speechModes) {

			for (let number = 0; number <= MAX_RECORDED_NUMBER; number++) {

				let phrase = VoiceCatalog.normalize(VoiceCatalog.letterize(letterizer, number, mode));

				if (phrase) {
					phrases.add(phrase);
				}
			}
		}

		return phrases;
	}

	/**
	 * Splits a text into recorded phrases, preferring the longest match.
	 *
	 * @returns {string[]|null} the phrases, or null if a word is not recorded
	 */
	static segment(text, phrases) {

		let words = VoiceCatalog.normalize(text).split(' ').filter(word => word);
		let segments = [];

		let start = 0;

		while (start < words.length) {

			let end = Math.min(words.length, start + 6);

			while (end > start && !phrases.has(words.slice(start, end).join(' '))) {
				end--;
			}

			if (end == start) {
				return null;
			}

			segments.push(words.slice(start, end).join(' '));
			start = end;
		}

		return segments;
	}

}
