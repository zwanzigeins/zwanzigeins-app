import Options from './options.js';
import Pages from './pages.js';
import Ui from './ui.js';
import VoiceCache from './voice-cache.js';

export default class GlobalSettings extends Options {

	constructor() {

		super('settings', {
			speechRate: '1',
			twistedSpeechMode: 'zehneins',
			theme: 'device',
			// 'heft' (squared exercise book), 'plakat' (poster) or 'knete' (soft clay)
			look: 'heft',
			profileEnabled: false,
			profileName: '',
			quickAccessZehneinsEnabled: true,
			quickAccessZwanzigeinsEnabled: false,
			quickAccessTraditionellVerdrehtEnabled: true,
			quickAccessZehneinsEndnullEnabled: false,
			quickAccessZwanzigeinsEndnullEnabled: false,
			// 'recorded': the recorded voice in voice/, 'device': the device's speech synthesis
			voice: 'recorded'
		});

		this.applyTheme();
		this.applyLook();

		let settingsPageElem = document.getElementById('settings');
		if (settingsPageElem) {

			this.pageElem = settingsPageElem;

			let themeRadioElems = settingsPageElem.querySelectorAll('input[name="theme"]');
			for (let radioElem of themeRadioElems) {
				radioElem.addEventListener('change', () => {

					this.applyTheme();
				});
			}

			for (let radioElem of settingsPageElem.querySelectorAll('input[name="look"]')) {
				radioElem.addEventListener('change', () => {

					this.applyLook();
				});
			}

			let deleteAllDataButton = document.getElementById('delete-all-data');
			deleteAllDataButton.addEventListener('click', () => {

				this.processDataClearRequest();
			});

			this.speechModeQuickAccessElem = document.getElementById('speechModeQuickAccess');
			this.speechModeQuickAccessCheckboxes = this.speechModeQuickAccessElem.querySelectorAll('[name]');

			for (let speechModeQuickAccessCheckbox of this.speechModeQuickAccessCheckboxes) {

				speechModeQuickAccessCheckbox.onchange = evt => {

					let value = evt.target.value;
					this.twistedSpeechMode = value;
					this.saveOptions();
				};
			}

			this.quickAccessCheckboxZehneins = this.speechModeQuickAccessElem.querySelector('[value="zehneins"]');
			this.quickAccessCheckboxZwanzigeins = this.speechModeQuickAccessElem.querySelector('[value="zwanzigeins"]');
			this.quickAccessCheckboxTraditonellVerdreht = this.speechModeQuickAccessElem.querySelector('[value="traditionellVerdreht"]');
			this.quickAccessCheckboxZehneinsEndnull = this.speechModeQuickAccessElem.querySelector('[value="zehneinsEndnull"]');
			this.quickAccessCheckboxZwanzigeinsEndnull = this.speechModeQuickAccessElem.querySelector('[value="zwanzigeinsEndnull"]');

			Pages.INSTANCE.addBeforeOpenedHandler(id => {

				if (id == 'settings') {

					// the speech mode may have been changed in a game menu meanwhile
					let speechModeRadio = settingsPageElem.querySelector('input[name="twistedSpeechMode"][value="' + this.twistedSpeechMode + '"]');
					if (speechModeRadio) {
						speechModeRadio.checked = true;
					}

					this.updateDownloadedIndication();
				}
			});
		}

		// else testmode
	}

	applyTheme() {

		if (this.theme) {

			switch (this.theme) {

				case 'device':
					this.useDeviceTheme();
					break;

				case 'light':
					document.documentElement.classList.remove('dark-theme');
					break;

				case 'dark':
					document.documentElement.classList.add('dark-theme');
					break;
			}
		}
		else {
			this.useDeviceTheme();
		}

		this.updateThemeColorMeta();
	}

	applyLook() {

		if (this.look == 'plakat' || this.look == 'knete') {
			document.documentElement.dataset.style = this.look;
		}
		else {
			delete document.documentElement.dataset.style;
		}

		this.updateThemeColorMeta();
	}

	/**
	 * Keeps the browser-chrome (address bar, status bar) in the page's background color.
	 */
	updateThemeColorMeta() {

		let meta = document.querySelector('meta[name="theme-color"]');
		if (meta) {
			let paper = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
			meta.content = paper || (this.isDarkThemeActive() ? '#0C1222' : '#F3F6FB');
		}
	}

	useDeviceTheme() {

		let darkThemeMatch = window.matchMedia('(prefers-color-scheme: dark)');
		if (darkThemeMatch.matches) {
			document.documentElement.classList.add('dark-theme');
		}
		else {
			document.documentElement.classList.remove('dark-theme');
		}
	}

	isDarkThemeActive() {

		return document.documentElement.classList.contains('dark-theme');
	}

	/**
	 * Stored with every game score and exported as "Experiment-Modus":
	 * true if the numbers were played from recordings instead of the device voice.
	 */
	isExperimentModeEnabled() {

		return this.voice == 'recorded';
	}

	processDataClearRequest() {

		Ui.confirm({
			title: 'Alle Daten löschen?',
			message: 'Einstellungen, eigene Level und Statistiken werden von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen.',
			confirmLabel: 'Alles löschen',
			danger: true
		})
			.then(confirmed => {

				if (confirmed) {
					this.clearAllData();
				}
			});
	}

	clearAllData() {

		localStorage.clear();

		if (!navigator.serviceWorker || !window.caches) {
			location.reload();
			return;
		}

		window.caches.delete('v1')
			.then(() => {

				return navigator.serviceWorker.getRegistrations();
			})
			.then(registrations => {

				for (let registration of registrations) {
					registration.unregister();
				}
			})
			.then(() => {
				location.reload();
			})
			;
	}

	getProfileName() {

		if (this.profileEnabled) {
			return this.profileName;
		}
		else {
			return '';
		}
	}

	getSpeechModeQuickAccessElement() {

		for (let speechModeQuickAccessCheckbox of this.speechModeQuickAccessCheckboxes) {

			if (speechModeQuickAccessCheckbox.value == this.twistedSpeechMode) {
				speechModeQuickAccessCheckbox.checked = true;
				break;
			}
		}

		this.showOrHideQuickAccessOption(this.quickAccessCheckboxZehneins, 'zehneins', this.quickAccessZehneinsEnabled);
		this.showOrHideQuickAccessOption(this.quickAccessCheckboxZwanzigeins, 'zwanzigeins', this.quickAccessZwanzigeinsEnabled);
		this.showOrHideQuickAccessOption(this.quickAccessCheckboxTraditonellVerdreht, 'traditionellVerdreht', this.quickAccessTraditionellVerdrehtEnabled);
		this.showOrHideQuickAccessOption(this.quickAccessCheckboxZehneinsEndnull, 'zehneinsEndnull', this.quickAccessZehneinsEndnullEnabled);
		this.showOrHideQuickAccessOption(this.quickAccessCheckboxZwanzigeinsEndnull, 'zwanzigeinsEndnull', this.quickAccessZwanzigeinsEndnullEnabled);

		return this.speechModeQuickAccessElem;
	}

	showOrHideQuickAccessOption(checkboxElem, speechModeName, quickAccessEnabled) {

		if (checkboxElem.value == speechModeName) {

			let fieldElem = checkboxElem.parentElement;

			if (quickAccessEnabled) {
				fieldElem.removeAttribute('hidden');
			}
			else {
				fieldElem.setAttribute('hidden', '');
			}
		}
	}

	/**
	 * Settings change: keep the recordings of the selected speech mode on the device.
	 */
	saveOptions() {

		super.saveOptions();
		this.preloadVoice();
	}

	preloadVoice() {

		if (this.voice == 'recorded') {
			VoiceCache.preloadSpeechMode(this.twistedSpeechMode);
		}
	}

	updateDownloadedIndication() {

		let infoElem = this.pageElem.querySelector('.audioFilesDownloadedInfo');

		if (this.voice != 'recorded' || !VoiceCache.isAvailable()) {
			infoElem.textContent = '';
			return;
		}

		VoiceCache.countCached(this.twistedSpeechMode).then(({ cached, total }) => {

			let downloaded = cached == total;

			infoElem.classList.toggle('downloaded', downloaded);

			if (downloaded) {
				infoElem.textContent = 'Die Aufnahmen für diese Sprechweise sind gespeichert und funktionieren auch offline.';
			}
			else if (VoiceCache.isDataSaverEnabled()) {
				infoElem.textContent = 'Datensparmodus: Aufnahmen werden erst beim Abspielen geladen.';
			}
			else {
				infoElem.textContent = 'Aufnahmen werden für die Offline-Nutzung gespeichert: ' + cached + ' von ' + total + '.';
			}
		});
	}

}
