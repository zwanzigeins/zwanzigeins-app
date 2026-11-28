import Letterizer from '../js/letterizer.js';
import VoiceCatalog from '../js/voice-catalog.js';

describe('VoiceCatalog', () => {

	let letterizer = new Letterizer();

	it('creates readable file names', () => {

		expect(VoiceCatalog.slug('dreißig fünf')).toBe('dreissig-fuenf');
		expect(VoiceCatalog.slug(' ein tausend  null ')).toBe('ein-tausend-null');
		expect(VoiceCatalog.slug('zwölf')).toBe('zwoelf');
	});

	it('records every number up to 1000 as one phrase in each speech mode', () => {

		for (let speechMode of VoiceCatalog.SPEECH_MODES) {

			let phrases = VoiceCatalog.phrases(letterizer, speechMode);

			for (let number of [1, 11, 21, 99, 100, 101, 999, 1000]) {

				let text = VoiceCatalog.letterize(letterizer, number, speechMode);
				expect(VoiceCatalog.segment(text, phrases)).toEqual([VoiceCatalog.normalize(text)]);
			}
		}
	});

	it('splits larger numbers into recorded phrases', () => {

		let phrases = VoiceCatalog.phrases(letterizer, 'zehneins');
		let text = VoiceCatalog.letterize(letterizer, 42318, 'zehneins');

		expect(VoiceCatalog.segment(text, phrases)).toEqual(['vierzig zwei', 'tausend', 'dreihundert zehn acht']);
	});

	it('splits a task into numbers and the operator', () => {

		let phrases = VoiceCatalog.phrases(letterizer, 'traditionellVerdreht');

		expect(VoiceCatalog.segment('siebenundvierzig plus elf', phrases)).toEqual(['siebenundvierzig', 'plus', 'elf']);
	});

	it('can speak every number of the predefined levels', () => {

		for (let speechMode of VoiceCatalog.SPEECH_MODES) {

			let phrases = VoiceCatalog.phrases(letterizer, speechMode);

			for (let number = 1; number <= 99999; number += 7) {

				let text = VoiceCatalog.letterize(letterizer, number, speechMode);
				expect(VoiceCatalog.segment(text, phrases)).not.toBeNull();
			}
		}
	});

	it('returns null for words that are not recorded', () => {

		let phrases = VoiceCatalog.phrases(letterizer, 'zehneins');

		expect(VoiceCatalog.segment('eine million', phrases)).toBeNull();
	});

});
