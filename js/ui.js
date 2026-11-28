/**
 * Small UI helpers that replace the browser's native alert()/confirm() dialogs
 * and provide tactile feedback.
 */
export default class Ui {

	static prefersReducedMotion() {

		return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	}

	/**
	 * Short vibration on devices that support it.
	 *
	 * @param {number|number[]} pattern - vibration pattern in milliseconds
	 */
	static haptic(pattern) {

		if (navigator.vibrate) {
			try {
				navigator.vibrate(pattern);
			}
			catch (e) {
				// some browsers throw if called without user activation
			}
		}
	}

	/**
	 * Shows a modal confirmation dialog.
	 *
	 * @returns {Promise<boolean>} resolves to true if the user confirmed
	 */
	static confirm({ title, message, confirmLabel = 'OK', danger = false }) {

		let dialog = document.getElementById('confirm');

		dialog.querySelector('#confirmTitle').textContent = title;
		dialog.querySelector('.confirmMessage').textContent = message || '';

		let okButton = dialog.querySelector('.confirmOk');
		okButton.textContent = confirmLabel;
		okButton.classList.toggle('danger', danger);
		okButton.classList.toggle('primary', !danger);

		return new Promise(resolve => {

			dialog.addEventListener('close', () => {

				resolve(dialog.returnValue == 'ok');
			}, { once: true });

			dialog.returnValue = '';
			dialog.showModal();
			dialog.querySelector('.confirmCancel').focus();
		});
	}

	/**
	 * Shows a short message at the bottom of the screen.
	 */
	static toast(message, durationMillis = 3200) {

		let toast = document.getElementById('toast');

		toast.textContent = message;
		toast.classList.add('showing');

		clearTimeout(Ui.toastTimeout);

		Ui.toastTimeout = setTimeout(() => {

			toast.classList.remove('showing');
		}, durationMillis);
	}

	/**
	 * Lets confetti burst from the top of the given canvas.
	 *
	 * @param {HTMLCanvasElement} canvas
	 * @param {number} amount - number of particles
	 */
	static confetti(canvas, amount) {

		if (Ui.prefersReducedMotion()) {
			return;
		}

		let ratio = window.devicePixelRatio || 1;
		let width = canvas.clientWidth;
		let height = canvas.clientHeight;

		canvas.width = width * ratio;
		canvas.height = height * ratio;

		let ctx = canvas.getContext('2d');
		ctx.scale(ratio, ratio);

		let styles = getComputedStyle(document.documentElement);
		let colors = ['--brand', '--violet', '--amber', '--red'].map(name => styles.getPropertyValue(name).trim());

		let particles = [];

		for (let i = 0; i < amount; i++) {

			let angle = (-Math.PI / 2) + (Math.random() - 0.5) * 1.6;
			let speed = 6 + Math.random() * 7;

			particles.push({
				x: width / 2,
				y: height * 0.32,
				vx: Math.cos(angle) * speed,
				vy: Math.sin(angle) * speed,
				size: 5 + Math.random() * 5,
				rotation: Math.random() * Math.PI,
				spin: (Math.random() - 0.5) * 0.3,
				color: colors[i % colors.length],
				life: 0
			});
		}

		let startMillis = performance.now();

		let frame = now => {

			let elapsed = now - startMillis;

			ctx.clearRect(0, 0, width, height);

			for (let p of particles) {

				p.vy += 0.28;
				p.vx *= 0.99;
				p.x += p.vx;
				p.y += p.vy;
				p.rotation += p.spin;

				ctx.save();
				ctx.globalAlpha = Math.max(0, 1 - elapsed / 2200);
				ctx.translate(p.x, p.y);
				ctx.rotate(p.rotation);
				ctx.fillStyle = p.color;
				ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
				ctx.restore();
			}

			if (elapsed < 2200) {
				requestAnimationFrame(frame);
			}
			else {
				ctx.clearRect(0, 0, width, height);
			}
		};

		requestAnimationFrame(frame);
	}

}
