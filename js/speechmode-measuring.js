import Letterizer from "./letterizer.js";
import VoiceCatalog from "./voice-catalog.js";

let letterizer = new Letterizer();

let startButton = document.querySelector('button');

let iterationsElem = document.querySelector('#iterations');
let durationTraditionellVerdrehtElem = document.querySelector('#durationTraditionellVerdreht');
let durationZehneinsElem = document.querySelector('#durationZehneins');

let measurementsCountInput = document.querySelector('#maxIterations');

let useAudioFilesInput = document.querySelector('#use-audio-files');

let useAudioFileEnabled;

let speechRateInput = document.querySelector('#speechrate');

let randomNumberPoolFloor = 10011;
let randomNumberPoolCeil = 99999;

let resultMillis;
let currentDurationOutput;

let maxMeasurementsCount;

let numbersForReading;

let versionDiv = document.createElement('div');
versionDiv.innerHTML = '<br><br>Version 2026-11-27 (Stimme Tarvi 4)';
document.body.appendChild(versionDiv);

let speechRate;

let audioContext;

let audioBuffersTV = {};
let audioBuffersZE = {};

startButton.onclick = () => {

	numbersForReading = [];

	iterationsElem.textContent = '';
	durationTraditionellVerdrehtElem.textContent = '';
	durationZehneinsElem.textContent = '';

	useAudioFileEnabled = useAudioFilesInput.checked;

	currentDurationOutput = durationTraditionellVerdrehtElem;

	let randomNumbersRadioInput = document.querySelector('#random-numbers');

	if (randomNumbersRadioInput.checked) {

		maxMeasurementsCount = parseInt(measurementsCountInput.value);

		for (let i = 0; i < maxMeasurementsCount; i++) {

			let number = randomIntFromInterval(randomNumberPoolFloor, randomNumberPoolCeil);
			numbersForReading.push(number);
		}
	}
	else {

		for (let i = 11; i <= 99; i++) {
			numbersForReading.push(i);
		}
	}

	let speechRateString = speechRateInput.value;
	speechRate = parseFloat(speechRateString);

	resultMillis = 0;

	if (useAudioFileEnabled) {

		audioContext = new AudioContext();

		let traditionellVerdrehtEnabled = true;
		let i = 0;

		let number = numbersForReading[0];

		let downloadFinishedHandler = () => {

			i++;

			if (i < numbersForReading.length) {

				number = numbersForReading[i];
				downloadAudioFileToBuffer(number, traditionellVerdrehtEnabled, downloadFinishedHandler);
			}
			else {
				if (traditionellVerdrehtEnabled) {

					traditionellVerdrehtEnabled = false;
					i = 0;
					number = numbersForReading[i];
					downloadAudioFileToBuffer(number, traditionellVerdrehtEnabled, downloadFinishedHandler);
				}
				else {
					takeMeasurement(0, true);
				}
			}
		}

		downloadAudioFileToBuffer(number, traditionellVerdrehtEnabled, downloadFinishedHandler);
	}
};

function takeMeasurement(iteration, traditionellVerdrehtEnabled) {

	if (iteration >= numbersForReading.length) {

		if (traditionellVerdrehtEnabled) {

			traditionellVerdrehtEnabled = false;
			iteration = 0;
			resultMillis = 0;
			currentDurationOutput = durationZehneinsElem;
		}
		else {
			return;
		}
	}

	let number = numbersForReading[iteration];

	let nowMillis = new Date().getTime();

	playSound(number, traditionellVerdrehtEnabled, () => {

		let finishedMillis = new Date().getTime();
		let ellapsedMillis = finishedMillis - nowMillis;
		resultMillis += ellapsedMillis;

		iterationsElem.textContent = iteration + 1;
		currentDurationOutput.textContent = millisToMinutesAndSeconds(resultMillis) + ' (' + resultMillis + 'ms)';

		takeMeasurement(iteration + 1, traditionellVerdrehtEnabled);
	});
}

function randomIntFromInterval(min, max) { // min and max included

	return Math.floor(Math.random() * (max - min + 1) + min)
}

function playSound(number, traditionellVerdrehtEnabled, finishedHandler) {

	if (useAudioFileEnabled) {
		playAudioFile(number, traditionellVerdrehtEnabled, finishedHandler);
	}
	else {

		let utteranceContent;

		if (traditionellVerdrehtEnabled) {
			utteranceContent = letterizer.letterizeTraditionellVerdrehtNumber(number);
		}
		else {
			utteranceContent = letterizer.letterizeZehnEinsNumber(number);
		}

		let utterance = new SpeechSynthesisUtterance(utteranceContent);

		utterance.rate = speechRate;

		utterance.onend = finishedHandler;

		utterance.lang = 'de-DE';
		window.speechSynthesis.speak(utterance);
	}
}

/**
 * Plays the recorded phrases of a number back to back.
 */
function playAudioFile(number, traditionellVerdrehtEnabled, finishedHandler) {

	let key = '_' + number;

	let audioBuffers = traditionellVerdrehtEnabled ? audioBuffersTV[key] : audioBuffersZE[key];

	let startTime = audioContext.currentTime + 0.02;

	audioBuffers.forEach((audioBuffer, i) => {

		let sourceNode = audioContext.createBufferSource();
		sourceNode.buffer = audioBuffer;
		sourceNode.connect(audioContext.destination);

		if (i == audioBuffers.length - 1) {
			sourceNode.onended = finishedHandler;
		}

		sourceNode.start(startTime);
		startTime += audioBuffer.duration + 0.04;
	});
}

let phrasesBySpeechMode = {};

/**
 * Loads the recorded phrases (voice/tarvi-4) a number is spoken with.
 */
function downloadAudioFileToBuffer(number, traditionellVerdrehtEnabled, finishedHandler) {

	let speechMode = traditionellVerdrehtEnabled ? 'traditionellVerdreht' : 'zehneins';

	if (!phrasesBySpeechMode[speechMode]) {
		phrasesBySpeechMode[speechMode] = VoiceCatalog.phrases(letterizer, speechMode);
	}

	let text = VoiceCatalog.letterize(letterizer, number, speechMode);
	let segments = VoiceCatalog.segment(text, phrasesBySpeechMode[speechMode]);

	let uris = segments.map(segment => VoiceCatalog.uri(segment));

	Promise.all(uris.map(uri => fetch(uri)
		.then(response => {

			if (!response.ok) {
				throw new Error(uri);
			}
			return response.arrayBuffer();
		})
		.then(arrayBuffer => audioContext.decodeAudioData(arrayBuffer))))
		.then(audioBuffers => {

			let key = "_" + number;

			if (traditionellVerdrehtEnabled) {
				audioBuffersTV[key] = audioBuffers;
			}
			else {
				audioBuffersZE[key] = audioBuffers;
			}

			finishedHandler();
		})
		.catch(error => {
			alert('Fehler beim Herunterladen von ' + error.message);
		})
		;
}


function millisToMinutesAndSeconds(millis) {

	var minutes = Math.floor(millis / 60000);
	var seconds = ((millis % 60000) / 1000).toFixed(0);
	return minutes + ":" + (seconds < 10 ? '0' : '') + seconds;
}