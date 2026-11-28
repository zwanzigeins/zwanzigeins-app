import NumberGame from './number-game.js';
import Utils from './utils.js';
import Sound from './sound.js';
import Pages from './pages.js';
import GlobalSettings from './global-settings.js';
import Ui from './ui.js';

export default class NumberTypingGame extends NumberGame {
	
	constructor(gameName, menuPageId, gamePageId) {
		
		super(gameName, menuPageId, gamePageId);
		
		let answerElemSelector;

		if (this.gameElem.classList.contains('auditive')) {
			answerElemSelector = '.auditive > .answer';
		}
		else {
			answerElemSelector = ':not(.auditive) > .answer';
		}
		
		this.answerElem = this.gameElem.querySelector(answerElemSelector);
		this.currentAnswer = '';

		this.taskElem = this.gameElem.querySelector('.task');
		this.playAgainBtn = this.gameElem.querySelector('.playAgainBtn');

		// hint: the page-dom is 'reused' among levels, so use 'setPressHandler' to
		// overwrite potential previous listener-registrations

		Utils.setPressHandler(this.playAgainBtn, () => {

			Sound.INSTANCE.playAgain();
		});

		let numBtns = this.gameElem.getElementsByClassName('numBtn');
		for (let i = 0; i < numBtns.length; i++) {

			Utils.setPressHandler(numBtns[i], e => {
				
				Ui.haptic(6);

				let numberString = e.currentTarget.dataset.number;
				let number = parseInt(numberString);
				this.processNumberInput(number);
			});
		}

		let clearBtn = this.gameElem.querySelector('.clearBtn');

		Utils.setPressHandler(clearBtn, () => {

			if (!this.awaitingNextTask) {
				this.resetCurrentAnswer();
			}
		});
		
		Pages.INSTANCE.addBeforeOpenedHandler(pageId => {

			if (pageId == menuPageId) {

				let speechModeQuickAccessElem = GlobalSettings.INSTANCE.getSpeechModeQuickAccessElement();
				let center = this.menuElem.querySelector('.center');
				center.appendChild(speechModeQuickAccessElem);
			}
		});
	}
	
	/**
	 * Verarbeitet die Eingabe einer Zahl. 
	 */
	processNumberInput(number) {
		
		console.log('processing typed number: ' + number);
		
		if(isNaN(number)) {
			
			console.error('NaN as input not allowed: ' + number);
			return;
		} 

		// wenn die Antwort bereits korrekt ist, ignoriere sämtliche Eingaben
		// (es läuft gerade ein Timeout, welches die nächste Runde einleitet)
		if (this.awaitingNextTask || this.isCurrentAnswerCorrect()) {
			return;
		}

		if (this.wrongAnswerOccured) {
			//wenn die eingegebene Antwort bereits falsch war
			//und mehr als 500ms seitdem vergangen sind, lösche 
			//bisherige Eingabe um automatisch neue, richtige Antwort zu ermöglichen
			let now = new Date();
			let elapsedMs = now.getTime() - this.wrongAnswerTimeStamp.getTime();

			if (elapsedMs > 500) {

				this.resetCurrentAnswer();
				this.wrongAnswerOccured = false;
			}
		}

		// eingebene Ziffer hinzufügen
		this.currentAnswer = this.currentAnswer + number;

		if (this.isCurrentAnswerCorrect()) {
			
			super.processCorrectAnswer();
			return;
		}

		// das Ergebnis ist (noch) nicht korrekt -> eingebene Zahl 
		let rightResultStr = this.rightResult.toString();

		let rightResultBeginning = rightResultStr.substr(0, this.currentAnswer.length);
		if (rightResultBeginning != this.currentAnswer) {

			this.styleWrongAnswer();
			this.wrongAnswerOccured = true;
			this.wrongAnswerTimeStamp = new Date();

			this.registerError();
		}
	}

	/**
	 * Renders every digit into its own grid-cell. Newly typed digits are
	 * appended so that only they get the entrance-animation.
	 */
	renderAnswer(value, previousValue) {

		if (previousValue && value.startsWith(previousValue)) {

			for (let digit of value.substring(previousValue.length)) {
				this.answerElem.insertAdjacentHTML('beforeend', '<span class="digit">' + digit + '</span>');
			}
		}
		else {
			this.answerElem.innerHTML = '';
			for (let digit of value) {
				this.answerElem.insertAdjacentHTML('beforeend', '<span class="digit">' + digit + '</span>');
			}
		}

		this.answerElem.setAttribute('aria-label', value);
	}

	styleWrongAnswer() {

		super.styleWrongAnswer();

		// restart the shake-animation on consecutive errors
		this.answerElem.classList.remove('shake');
		void this.answerElem.offsetWidth;
		this.answerElem.classList.add('shake');
	}

	/**
	 * Highlights the on-screen key that corresponds to a typed key.
	 */
	flashKey(selector) {

		let keyElem = this.gameElem.querySelector(selector);

		if (keyElem) {

			keyElem.classList.add('touching');

			setTimeout(() => {
				keyElem.classList.remove('touching');
			}, 120);
		}
	}
		
	startGame() {
		
		super.startGame();
		
		window.onkeydown = e => {
			
			// process keydowns only if this game is showing
			if(location.hash == '#' + this.gamePageId) {

				if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) {
					return;
				}

				let digit = parseInt(e.key);
				if (!isNaN(digit)) {
					this.flashKey('.numBtn[data-number="' + digit + '"]');
					this.processNumberInput(digit);
				}
				else if (e.key == 'Backspace' || e.key == 'Delete' || e.key.toLowerCase() == 'c') {
					this.flashKey('.clearBtn');
					if (!this.awaitingNextTask) {
						this.resetCurrentAnswer();
					}
				}
				else if (e.key == ' ' && this.playAgainBtn) {
					e.preventDefault();
					this.flashKey('.playAgainBtn');
					Sound.INSTANCE.playAgain();
				}
			}
		}
	}
	
}
