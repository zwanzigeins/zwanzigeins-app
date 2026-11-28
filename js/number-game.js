import Utils from './utils.js';
import Options from './options.js';
import GameScoreStorage from './game-score-storage.js';
import Ui from './ui.js';

export default class NumberGame {

	constructor(gameName, menuPageId, gamePageId) {

		this.gameName = gameName;

		this.gamePageId = gamePageId;

		this.menuElem = document.getElementById(menuPageId);
		this.gameElem = document.getElementById(gamePageId);

		this.gameScoreStorage = new GameScoreStorage(this);

		// declare for documentation
		this.wrongAnswerOccured = false;

		this.gameStartTimeMillis;

		this.tasksPut = 0;
		this.numErrors = 0;

		this.gameProgressDetails = [];
		this.currentTaskNumErrors = 0;
		this.currentTaskStartMillis;

		// remember previous task to prevent consecutive putting of same task
		this.prevTask;

		// true while the short pause between a correct answer and the next task is running
		this.awaitingNextTask = false;

		this.answerValue = '';

		this.progressBar = this.gameElem.querySelector('.progress > i');
		this.counterElem = this.gameElem.querySelector('.counter');
	}

	putNewTask() {

		this.currentTaskStartMillis = Date.now();

		let newTask = this.generateNewTask();

		if (this.prevTask != null) {

			// limit generation of new different task in case
			// level is setup too narrow
			let generationLimit = 10;

			while (this.prevTask.problem == newTask.problem && generationLimit > 0) {

				newTask = this.generateNewTask();
				generationLimit--;
			}
		}

		this.currentTaskNumErrors = 0;

		this.rightResult = newTask.rightResult;
		this.resetCurrentAnswer();

		this.presentNewTask(newTask);

		this.tasksPut++;
		this.prevTask = newTask;

		this.updateProgress(this.tasksPut - 1);
	}

	/**
	 * Shows the number of solved tasks in the game-bar.
	 */
	updateProgress(solvedTasks) {

		if (!this.progressBar) {
			return;
		}

		let numTasks = this.options.numTasks;
		let fraction = Math.min(1, solvedTasks / numTasks);

		this.progressBar.style.transform = 'scaleX(' + fraction + ')';
		this.counterElem.textContent = Math.min(this.tasksPut, numTasks) + ' / ' + numTasks;
	}

	/**
	 * Aktuelle Antwort (Wert im Eingabefeld)
	 */
	get currentAnswer() {

		return this.answerValue;
	}

	/**
	 * Setze aktuelle Antwort (Wert im Eingabefeld)
	 */
	set currentAnswer(value) {

		let previousValue = this.answerValue;
		this.answerValue = value;
		this.renderAnswer(value, previousValue);
	}

	/**
	 * Displays the answer. Subclasses may render it more elaborately.
	 */
	renderAnswer(value) {

		this.answerElem.textContent = value;
	}

	/**
	 * Counts a wrong answer for the game and for the current task.
	 */
	registerError() {

		this.numErrors++;
		this.currentTaskNumErrors++;

		Ui.haptic([18, 50, 18]);
	}

	/**
	 * Ist die aktuelle Antwort korrekt?
	 */
	isCurrentAnswerCorrect() {

		return (this.currentAnswer == this.rightResult.toString());
	}

	/**
	 * Leere das Feld der aktuellen Antwort und setze etwaige Styles zurück
	 */
	resetCurrentAnswer() {

		this.currentAnswer = "";
		this.styleReset();
	}

	getRandomNumber(from, to) {

		let min = parseInt(from);
		let max = parseInt(to);
		return Math.floor(Math.random() * (max - min + 1) + min);
	}

	startGame() {

		this.wrongAnswerOccured = false;

		this.tasksPut = 0;
		this.numErrors = 0;
		this.prevTask = null;

		this.gameProgressDetails = [];

		this.awaitingNextTask = false;

		window.location.hash = this.gamePageId;

		this.gameStartTimeMillis = Date.now();

		this.putNewTask();
	}

	finishGame() {

		let elapsed = Date.now() - this.gameStartTimeMillis;

		let elapsedTimeString = Utils.formatMillisAsMinutesWithSeconds(elapsed);

		let optionsPayload;

		if (this.options['getPayloadObject']) {
			optionsPayload = this.options.getPayloadObject();
		}
		else {
			optionsPayload = this.options;
		}

		let previousScores = this.gameScoreStorage.getGameScores(optionsPayload);

		this.gameScoreStorage.saveGameScore(elapsedTimeString, this.numErrors, optionsPayload, this.gameProgressDetails);

		// show the results on top of the menu page, after leaving the game page
		window.addEventListener('hashchange', () => {

			this.showResults(elapsed, elapsedTimeString, optionsPayload, previousScores);
		}, { once: true });

		window.history.back();
	}

	/**
	 * Shows the result-sheet with time, errors and stars.
	 */
	showResults(elapsedMillis, elapsedTimeString, optionsPayload, previousScores) {

		let dialog = document.getElementById('results');

		let numTasks = optionsPayload.numTasks;
		let numErrors = this.numErrors;

		let numStars;
		let title;

		if (numErrors == 0) {
			numStars = 3;
			title = 'Fehlerfrei!';
		}
		else if (numErrors <= Math.ceil(numTasks / 5)) {
			numStars = 2;
			title = 'Stark gemacht!';
		}
		else {
			numStars = 1;
			title = 'Geschafft!';
		}

		let elapsedSeconds = Utils.parseTimeToSeconds(elapsedTimeString);

		let newBestTime = previousScores.length > 0 &&
			previousScores.every(score => elapsedSeconds < Utils.parseTimeToSeconds(score.elapsedTime));

		dialog.querySelector('#resultsTitle').textContent = title;
		dialog.querySelector('.resultsLevel').innerHTML =
			this.getGameNameTranslation() + ' · ' + this.provideCustomLevelLabelText(optionsPayload);
		dialog.querySelector('.resultsBadge').hidden = !newBestTime;
		dialog.querySelector('#lastGameTime').textContent = elapsedTimeString;
		dialog.querySelector('#numErrors').textContent = numErrors;

		let secondsPerTask = elapsedMillis / 1000 / numTasks;
		dialog.querySelector('.perTask').textContent =
			secondsPerTask.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' s';

		dialog.querySelectorAll('.star').forEach((star, i) => {

			star.classList.toggle('earned', i < numStars);
		});

		dialog.querySelector('.again').onclick = () => {

			dialog.close();
			this.startGame();
		};

		dialog.querySelector('.done').onclick = () => {

			dialog.close();
		};

		dialog.classList.remove('animate');
		dialog.showModal();

		// restart the entrance animation
		void dialog.offsetWidth;
		dialog.classList.add('animate');

		Ui.haptic(numStars == 3 ? [20, 60, 20, 60, 40] : 30);

		Ui.confetti(dialog.querySelector('.confetti'), numStars == 3 ? 90 : 40);
	}

	styleWrongAnswer() {

		this.answerElem.classList.add('error');
	}

	styleCorrectAnswer() {

		this.answerElem.classList.add('correct');
	}

	styleReset() {

		this.answerElem.classList.remove('error', 'correct');
	}

	processCorrectAnswer() {

		// Ergebnis wurde durch die letzte Eingabe korrekt -> Styles setzen,
		// 500ms lang anzeigen & anschließend nächste Runde aufrufen / Spiel
		// beenden
		if (this.awaitingNextTask) {
			return;
		}

		this.awaitingNextTask = true;

		this.styleCorrectAnswer();

		this.updateProgress(this.tasksPut);

		Ui.haptic(12);

		setTimeout(() => {

			this.awaitingNextTask = false;

			let now = Date.now();
			let elapsedForTask = now - this.currentTaskStartMillis;

			let gameProgressDetail = [this.rightResult, this.currentTaskNumErrors, elapsedForTask];
			this.gameProgressDetails.push(gameProgressDetail);

			if (this.tasksPut < this.options.numTasks) {
				this.putNewTask();
			}
			else {
				// keine Tasks mehr übrig -> Spiel beenden
				this.finishGame();
			}
		}, 500);
	}

	// ##### custom level handling #####

	initCustomLevelHandling(defaultOptions) {

		this.loadCustomLevels();
		this.appendCustomLevelButtons();
		this.initCustomLevelCreationDialog(defaultOptions);
	}

	initCustomLevelCreationDialog(defaultOptions) {

		let pageId = this.gameName + '-level-creation';

		let pageElem = document.querySelector('#' + pageId);

		let createLevelButton = pageElem.querySelector('.finishLevelCreation');

		let errorElem = pageElem.querySelector('.formError');

		let options = new Options(pageId, defaultOptions, false);

		pageElem.addEventListener('input', () => {

			errorElem.textContent = '';
		});

		createLevelButton.onclick = evt => {

			let levelDefinitionData = options.getPayloadObject();

			let errorMsg = this.validateCustomLevel(levelDefinitionData);

			if (errorMsg) {
				errorElem.textContent = errorMsg;
				Ui.haptic([18, 50, 18]);
			}
			else {
				errorElem.textContent = '';

				this.customLevels.push(levelDefinitionData);
				this.saveCustomLevels();
				this.refreshCustomLevelButtons();
				history.back();
			}
		};
	}

	loadCustomLevels() {

		let storageKey = 'custom-levels: ' + this.gameName;

		let json = localStorage.getItem(storageKey);

		let customLevels;

		if (json) {
			customLevels = JSON.parse(json);
		}
		else {
			customLevels = [];
		}

		this.customLevels = customLevels;
	}

	saveCustomLevels() {

		let storageKey = 'custom-levels: ' + this.gameName;

		let json = JSON.stringify(this.customLevels);

		localStorage.setItem(storageKey, json);
	}

	appendCustomLevelButtons() {

		let customLevelsContainer = this.menuElem.querySelector('.customLevels');

		for (let customLevel of this.customLevels) {

			let labelText;

			if (this.provideCustomLevelLabelText) {
				labelText = this.provideCustomLevelLabelText(customLevel);
			}
			else {
				labelText = JSON.stringify(customLevel);
			}

			let levelButtonContainer = document.createElement('div');
			levelButtonContainer.classList.add('splitButton');

			levelButtonContainer.innerHTML =
				'<button class="levelStart"><svg class="i"><use href="#i-play"/></svg><span>' + labelText + '</span></button>' +
				'<button class="delete" aria-label="Level löschen"><svg class="i"><use href="#i-trash"/></svg></button>'
				;

			let levelButton = levelButtonContainer.firstElementChild;

			levelButton.customLevel = customLevel;

			levelButton.onclick = evt => {

				let level = evt.currentTarget.customLevel;

				if (!this.options) {
					this.options = level;
				}
				else {
					Utils.copyObjectProperties(level, this.options);
				}

				this.startGame();
			};

			let deleteButton = levelButtonContainer.lastElementChild;

			deleteButton.customLevel = customLevel;

			deleteButton.onclick = evt => {

				evt.stopPropagation();

				let levelLabel = evt.currentTarget.closest('.splitButton').firstElementChild.textContent;

				let customLevel = evt.currentTarget.customLevel;

				Ui.confirm({
					title: 'Level löschen?',
					message: levelLabel,
					confirmLabel: 'Löschen',
					danger: true
				})
					.then(confirmed => {

						if (confirmed) {

							Utils.removeObjectFromArray(this.customLevels, customLevel);
							this.saveCustomLevels();
							this.refreshCustomLevelButtons();
						}
					});
			};

			customLevelsContainer.append(levelButtonContainer);
		}
	}

	refreshCustomLevelButtons() {

		let customLevelsContainer = this.menuElem.querySelector('.customLevels');

		customLevelsContainer.innerHTML = '';
		this.appendCustomLevelButtons();
	}

	/** abstract */
	generateNewTask() { };

	/** abstract */
	presentNewTask(task) { };

	/** abstract */
	provideCustomLevelLabelText(customLevel) { };

	/** abstract */
	validateCustomLevel(customLevel) { };

	/** abstract */
	getGameNameTranslation() { };

	/** abstract */
	getGameNameTranslationForFileName() { };

	/** abstract */
	initPredefinedLevelsIfNeeded() { };

}
