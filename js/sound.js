import GlobalSettings from './global-settings.js';
import Letterizer from './letterizer.js';
import VoiceCatalog from './voice-catalog.js';
import VoiceCache from './voice-cache.js';

/**
 * Speaks numbers and tasks, either with the recorded voice (voice/tarvi-4)
 * or with the speech synthesis of the device.
 *
 * The recorded voice plays one file per number up to 1000; longer numbers and
 * tasks are played as a sequence of files. If a file cannot be loaded (e.g.
 * offline and not downloaded), the device voice takes over.
 */
export default class Sound {

	constructor() {

		this.lastPlayed = null;
		this.letterizer = new Letterizer();

		// recorded phrases per speech mode, built on first use
		this.phrasesBySpeechMode = {};

		// increases with every utterance, so an older sequence stops playing
		this.sequenceId = 0;
	}

	playInteger(integer, finishedHandler) {

		this.speak(this.getLetterizedNumber(integer), finishedHandler);
	}

	playWord(word, finishedHandler) {

		this.lastPlayed = word;
		this.speakWithDevice(word, finishedHandler);
	}

	playTask(num1, operator, num2) {

		let num1Word = this.getLetterizedNumber(num1);
		let num2Word = this.getLetterizedNumber(num2);

		this.speak(num1Word + ' ' + operator + ' ' + num2Word);
	}

	playAgain() {

		if (this.lastPlayed) {
			this.speak(this.lastPlayed);
		}
	}

	getLetterizedNumber(number) {

		let speechMode = GlobalSettings.INSTANCE.twistedSpeechMode;
		let text = VoiceCatalog.letterize(this.letterizer, number, speechMode);

		// the letterizer returns nothing for 0 in modes without "endnull"
		return VoiceCatalog.normalize(text) || 'null';
	}

	isRecordedVoiceEnabled() {

		return GlobalSettings.INSTANCE.voice == 'recorded';
	}

	getSpeechRate() {

		return parseFloat(GlobalSettings.INSTANCE.speechRate) || 1;
	}

	speak(text, finishedHandler) {

		this.lastPlayed = text;

		let segments = this.isRecordedVoiceEnabled() ? this.segment(text) : null;

		if (segments) {
			this.playRecordedSegments(segments, text, finishedHandler);
		}
		else {
			this.speakWithDevice(text, finishedHandler);
		}
	}

	segment(text) {

		let speechMode = GlobalSettings.INSTANCE.twistedSpeechMode;

		if (!this.phrasesBySpeechMode[speechMode]) {
			this.phrasesBySpeechMode[speechMode] = VoiceCatalog.phrases(this.letterizer, speechMode);
		}

		return VoiceCatalog.segment(text, this.phrasesBySpeechMode[speechMode]);
	}

	speakWithDevice(text, finishedHandler) {

		if (typeof speechSynthesis === 'undefined') {
			return;
		}

		this.stopRecording();

		let utterance = new SpeechSynthesisUtterance(text);
		utterance.rate = this.getSpeechRate();
		utterance.onend = finishedHandler;
		utterance.lang = 'de-DE';

		window.speechSynthesis.speak(utterance);
	}

	/**
	 * One persistent audio element: once it played inside a user gesture,
	 * iOS allows it to play later without one (e.g. the next task).
	 */
	getAudioElement() {

		if (!this.audioElement) {

			this.audioElement = new Audio();
			this.audioElement.preload = 'auto';
			this.audioElement.preservesPitch = true;
		}

		return this.audioElement;
	}

	stopRecording() {

		this.sequenceId++;

		if (this.audioElement) {
			this.audioElement.pause();
		}
	}

	/**
	 * A single phrase plays its file directly. Several phrases (a task, a number
	 * above 1000) are joined into one recording first: switching the source
	 * between the parts leaves uneven gaps and can click, so the voice sounded
	 * choppy.
	 */
	playRecordedSegments(segments, text, finishedHandler) {

		this.stopRecording();

		if (typeof speechSynthesis !== 'undefined') {
			speechSynthesis.cancel();
		}

		let sequenceId = this.sequenceId;
		let uris = segments.map(segment => VoiceCatalog.uri(segment));

		// keep the files on the device, so the voice also works offline
		VoiceCache.store(uris);

		let fallBackToDevice = () => {

			// file missing or offline: the device voice speaks the whole text
			if (sequenceId == this.sequenceId) {
				this.speakWithDevice(text, finishedHandler);
			}
		};

		if (uris.length == 1 || !this.getAudioContext()) {
			this.playUri(uris[0], uris.slice(1), sequenceId, finishedHandler, fallBackToDevice);
			return;
		}

		Promise.all(uris.map(uri => this.loadBuffer(uri)))
			.then(buffers => {

				if (sequenceId == this.sequenceId) {
					this.playUri(this.createJoinedUri(buffers), [], sequenceId, finishedHandler, fallBackToDevice);
				}
			})
			.catch(fallBackToDevice);
	}

	/**
	 * Plays a file, then the following ones (only used where joining is not possible).
	 */
	playUri(uri, followingUris, sequenceId, finishedHandler, fallBackToDevice) {

		let audio = this.getAudioElement();
		let speechRate = this.getSpeechRate();

		audio.onended = () => {

			if (sequenceId != this.sequenceId) {
				return;
			}

			if (followingUris.length) {
				this.playUri(followingUris[0], followingUris.slice(1), sequenceId, finishedHandler, () => {});
			}
			else if (finishedHandler) {
				finishedHandler();
			}
		};

		audio.onerror = fallBackToDevice;

		audio.src = uri;
		audio.defaultPlaybackRate = speechRate;
		audio.playbackRate = speechRate;

		let playPromise = audio.play();

		if (playPromise) {
			playPromise.catch(error => {

				// autoplay blocked or decoding failed
				if (error.name != 'AbortError') {
					fallBackToDevice();
				}
			});
		}
	}

	/**
	 * Only used to decode the recordings, it never plays anything itself: the
	 * audio element keeps the pitch when the speech rate changes.
	 */
	getAudioContext() {

		if (this.audioContext === undefined) {

			let AudioContextClass = window.AudioContext || window.webkitAudioContext;

			this.audioContext = AudioContextClass ? new AudioContextClass() : null;
		}

		return this.audioContext;
	}

	loadBuffer(uri) {

		if (!this.decodedBuffers) {
			this.decodedBuffers = new Map();
		}

		let buffer = this.decodedBuffers.get(uri);

		if (!buffer) {

			buffer = fetch(uri)
				.then(response => {

					if (!response.ok) {
						throw new Error('cannot load ' + uri);
					}
					return response.arrayBuffer();
				})
				// the callback form, older Safari versions do not return a promise
				.then(data => new Promise((resolve, reject) => this.getAudioContext().decodeAudioData(data, resolve, reject)));

			buffer.catch(() => this.decodedBuffers.delete(uri));

			// a game uses a few dozen phrases, keep the most recent ones
			if (this.decodedBuffers.size >= 100) {
				this.decodedBuffers.delete(this.decodedBuffers.keys().next().value);
			}

			this.decodedBuffers.set(uri, buffer);
		}

		return buffer;
	}

	/**
	 * Joins decoded recordings into one WAV file. The recordings fade in and
	 * out themselves, a short pause separates the words.
	 */
	createJoinedUri(buffers) {

		const PAUSE_SECONDS = 0.03;

		let sampleRate = buffers[0].sampleRate;
		let pauseLength = Math.round(PAUSE_SECONDS * sampleRate);
		let length = buffers.reduce((sum, buffer) => sum + buffer.length, 0) + pauseLength * (buffers.length - 1);

		let wav = new DataView(new ArrayBuffer(44 + length * 2));

		let writeText = (offset, text) => {
			for (let i = 0; i < text.length; i++) {
				wav.setUint8(offset + i, text.charCodeAt(i));
			}
		};

		// header of a 16 bit mono PCM file
		writeText(0, 'RIFF');
		wav.setUint32(4, 36 + length * 2, true);
		writeText(8, 'WAVE');
		writeText(12, 'fmt ');
		wav.setUint32(16, 16, true);
		wav.setUint16(20, 1, true);
		wav.setUint16(22, 1, true);
		wav.setUint32(24, sampleRate, true);
		wav.setUint32(28, sampleRate * 2, true);
		wav.setUint16(32, 2, true);
		wav.setUint16(34, 16, true);
		writeText(36, 'data');
		wav.setUint32(40, length * 2, true);

		let offset = 44;

		buffers.forEach((buffer, index) => {

			if (index > 0) {
				offset += pauseLength * 2;
			}

			// all recordings are mono; decoding may resample, but every buffer of one context has the same rate
			let samples = buffer.getChannelData(0);

			for (let i = 0; i < samples.length; i++) {
				let sample = Math.max(-1, Math.min(1, samples[i]));
				wav.setInt16(offset, sample * 0x7fff, true);
				offset += 2;
			}
		});

		if (this.joinedUri) {
			URL.revokeObjectURL(this.joinedUri);
		}

		this.joinedUri = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));

		return this.joinedUri;
	}

}
