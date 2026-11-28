import Letterizer from './letterizer.js';
import Sound from './sound.js';
import Pages from './pages.js';
import GlobalSettings from './global-settings.js';
import Ui from './ui.js';

/**
 * The example on the main menu: shows a number together with its spoken form
 * in the selected speech mode and the traditional, twisted form for comparison.
 */
export default class HeroDemo {

	constructor(heroElem) {

		this.letterizer = new Letterizer();

		this.buttonElem = heroElem.querySelector('.heroNumber');
		this.digitsElem = heroElem.querySelector('.heroDigits');
		this.spokenElem = heroElem.querySelector('.heroSpoken');
		this.twistedElem = heroElem.querySelector('.heroTwisted');

		this.number = 47;

		this.buttonElem.addEventListener('click', () => {

			Sound.INSTANCE.playInteger(this.number);
			this.restartCycle();
		});

		Pages.INSTANCE.addPageChangedHandler((oldPageId, newPageId) => {

			if (newPageId == 'main-menu' || newPageId == '') {
				this.render(false);
				this.restartCycle();
			}
			else {
				this.stopCycle();
			}
		});

		document.addEventListener('visibilitychange', () => {

			if (document.hidden) {
				this.stopCycle();
			}
			else {
				this.restartCycle();
			}
		});

		this.render(false);
		this.restartCycle();
	}

	restartCycle() {

		this.stopCycle();

		if (Ui.prefersReducedMotion()) {
			return;
		}

		this.intervalId = setInterval(() => {

			if (Pages.INSTANCE.getCurrentPageElement().id == 'main-menu' || !location.hash) {
				this.number = this.pickNumber();
				this.render(true);
			}
		}, 3800);
	}

	stopCycle() {

		clearInterval(this.intervalId);
	}

	/**
	 * Two-digit numbers without trailing zero show the difference best,
	 * sometimes a three-digit one for variety.
	 */
	pickNumber() {

		let next;

		do {
			if (Math.random() < 0.75) {
				next = 13 + Math.floor(Math.random() * 87);
			}
			else {
				next = 112 + Math.floor(Math.random() * 888);
			}
		}
		while (next % 10 == 0 || next == this.number);

		return next;
	}

	render(animate) {

		let speechMode = GlobalSettings.INSTANCE.twistedSpeechMode;

		let spoken = Sound.INSTANCE.getLetterizedNumber(this.number);

		let comparison;

		if (speechMode == 'traditionellVerdreht') {
			comparison = 'in zehneins: <b>' + this.letterizer.letterizeZehnEinsNumber(this.number) + '</b>';
		}
		else {
			comparison = 'statt <s>' + this.letterizer.letterizeTraditionellVerdrehtNumber(this.number) + '</s>';
		}

		this.digitsElem.innerHTML = [...String(this.number)]
			.map((digit, i) => '<span style="--i:' + i + '">' + digit + '</span>')
			.join('');

		this.spokenElem.textContent = spoken;
		this.twistedElem.innerHTML = comparison;
		this.buttonElem.setAttribute('aria-label', this.number + ', gesprochen: ' + spoken + '. Antippen zum Vorlesen.');

		this.buttonElem.classList.remove('swap');

		if (animate) {
			void this.buttonElem.offsetWidth;
			this.buttonElem.classList.add('swap');
		}
	}

}
