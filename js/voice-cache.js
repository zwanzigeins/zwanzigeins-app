import Letterizer from './letterizer.js';
import VoiceCatalog from './voice-catalog.js';

// the cache the service worker serves from (also cleared by "Alle Daten löschen")
const CACHE_NAME = 'v1';

const PARALLEL_DOWNLOADS = 4;

/**
 * Keeps the recordings on the device, so the voice also works offline:
 * every played file is stored, and the files of the selected speech mode
 * are fetched quietly in the background.
 */
export default class VoiceCache {

	static isAvailable() {

		return typeof window !== 'undefined' && !!window.caches;
	}

	/**
	 * Data saver on: download only what is actually played.
	 */
	static isDataSaverEnabled() {

		return !!(navigator.connection && navigator.connection.saveData);
	}

	static getSpeechModeUris(speechMode) {

		return [...VoiceCatalog.phrases(new Letterizer(), speechMode)].map(phrase => VoiceCatalog.uri(phrase));
	}

	/**
	 * Stores the given files if they are not cached yet.
	 *
	 * @param {string[]} uris
	 * @param {function} [shouldContinue] - stops the download when it returns false
	 * @returns {Promise<number>} number of files that could not be loaded
	 */
	static store(uris, shouldContinue = () => true) {

		if (!VoiceCache.isAvailable()) {
			return Promise.resolve(0);
		}

		let nextIndex = 0;
		let failedCount = 0;

		return caches.open(CACHE_NAME).then(cache => {

			let storeNext = () => {

				if (nextIndex >= uris.length || !shouldContinue()) {
					return Promise.resolve();
				}

				let uri = uris[nextIndex++];

				return cache.match(uri)
					.then(cached => cached || cache.add(uri))
					.catch(() => {
						failedCount++;
					})
					.then(storeNext);
			};

			let workers = [];
			for (let i = 0; i < PARALLEL_DOWNLOADS; i++) {
				workers.push(storeNext());
			}

			return Promise.all(workers).then(() => failedCount);
		});
	}

	/**
	 * Fetches all recordings of a speech mode in the background. A newer call
	 * (e.g. after switching the speech mode) replaces a running one.
	 */
	static preloadSpeechMode(speechMode) {

		if (!VoiceCache.isAvailable() || VoiceCache.isDataSaverEnabled() || !navigator.onLine) {
			return;
		}

		clearTimeout(VoiceCache.preloadTimeout);

		// wait a moment, so the download does not compete with starting the app or a game
		VoiceCache.preloadTimeout = setTimeout(() => {

			let preloadId = (VoiceCache.preloadId || 0) + 1;
			VoiceCache.preloadId = preloadId;

			let uris = VoiceCache.getSpeechModeUris(speechMode);

			VoiceCache.store(uris, () => VoiceCache.preloadId == preloadId);
		}, 4000);
	}

	/**
	 * How many recordings of a speech mode are stored on the device.
	 *
	 * @returns {Promise<{cached: number, total: number}>}
	 */
	static countCached(speechMode) {

		let uris = VoiceCache.getSpeechModeUris(speechMode);

		if (!VoiceCache.isAvailable()) {
			return Promise.resolve({ cached: 0, total: uris.length });
		}

		return caches.open(CACHE_NAME)
			.then(cache => cache.keys())
			.then(requests => {

				let cachedPaths = new Set(requests.map(request => new URL(request.url).pathname));

				let cached = uris.filter(uri => cachedPaths.has(new URL(uri, location.href).pathname)).length;

				return { cached, total: uris.length };
			});
	}

}
