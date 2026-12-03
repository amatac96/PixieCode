// Pixie Code website: a quiet neural network drifting behind the page (a nod to
// Pixie AI). Nodes float slowly, link up when they come close, and now and then a
// signal travels along a link. Still when the visitor prefers reduced motion, and
// paused while the tab is hidden.

(function () {
	'use strict';

	const canvas = document.createElement('canvas');
	canvas.className = 'neurons';
	canvas.setAttribute('aria-hidden', 'true');
	document.body.prepend(canvas);
	const ctx = canvas.getContext('2d');
	if (!ctx) { return; }

	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const LINK_DISTANCE = 150;
	const NODE_COLOR = '244, 114, 182';   // Pixie pink
	const LINK_COLOR = '167, 139, 250';   // soft purple
	const SIGNAL_COLOR = '251, 247, 240'; // cream

	let width = 0;
	let height = 0;
	let nodes = [];
	const signals = [];

	function resize() {
		const ratio = Math.min(window.devicePixelRatio || 1, 2);
		width = window.innerWidth;
		height = window.innerHeight;
		canvas.width = Math.round(width * ratio);
		canvas.height = Math.round(height * ratio);
		ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

		// fewer nodes on small screens
		const count = Math.max(18, Math.min(70, Math.round(width * height / 24000)));
		while (nodes.length < count) {
			nodes.push({
				x: Math.random() * width,
				y: Math.random() * height,
				vx: (Math.random() - 0.5) * 0.25,
				vy: (Math.random() - 0.5) * 0.25,
				r: 1.1 + Math.random() * 1.3,
				glow: 0
			});
		}
		nodes.length = count;
		for (const node of nodes) {
			node.x = Math.min(node.x, width);
			node.y = Math.min(node.y, height);
		}
	}

	function step() {
		for (const node of nodes) {
			node.x += node.vx;
			node.y += node.vy;
			if (node.x < -20) { node.x = width + 20; }
			if (node.x > width + 20) { node.x = -20; }
			if (node.y < -20) { node.y = height + 20; }
			if (node.y > height + 20) { node.y = -20; }
			node.glow *= 0.96;
		}

		// now and then a neuron fires: a signal runs to a close neighbour
		if (signals.length < 4 && Math.random() < 0.025) {
			const from = nodes[Math.floor(Math.random() * nodes.length)];
			const near = nodes.filter(n => n !== from && Math.hypot(n.x - from.x, n.y - from.y) < LINK_DISTANCE);
			if (near.length) {
				from.glow = 1;
				signals.push({ from, to: near[Math.floor(Math.random() * near.length)], t: 0 });
			}
		}
		for (let i = signals.length - 1; i >= 0; i--) {
			const signal = signals[i];
			signal.t += 0.018;
			if (signal.t >= 1) {
				signal.to.glow = 1;
				signals.splice(i, 1);
			}
		}
	}

	function draw() {
		ctx.clearRect(0, 0, width, height);

		// links: fainter the longer they are
		ctx.lineWidth = 1;
		for (let i = 0; i < nodes.length; i++) {
			const a = nodes[i];
			for (let j = i + 1; j < nodes.length; j++) {
				const b = nodes[j];
				const distance = Math.hypot(a.x - b.x, a.y - b.y);
				if (distance < LINK_DISTANCE) {
					ctx.strokeStyle = `rgba(${LINK_COLOR}, ${(1 - distance / LINK_DISTANCE) * 0.14})`;
					ctx.beginPath();
					ctx.moveTo(a.x, a.y);
					ctx.lineTo(b.x, b.y);
					ctx.stroke();
				}
			}
		}

		// nodes, brighter for a moment after they fire
		for (const node of nodes) {
			ctx.fillStyle = `rgba(${NODE_COLOR}, ${0.22 + node.glow * 0.45})`;
			ctx.beginPath();
			ctx.arc(node.x, node.y, node.r + node.glow * 1.5, 0, Math.PI * 2);
			ctx.fill();
		}

		// signals travelling along their link
		for (const signal of signals) {
			const x = signal.from.x + (signal.to.x - signal.from.x) * signal.t;
			const y = signal.from.y + (signal.to.y - signal.from.y) * signal.t;
			ctx.fillStyle = `rgba(${SIGNAL_COLOR}, 0.55)`;
			ctx.beginPath();
			ctx.arc(x, y, 1.6, 0, Math.PI * 2);
			ctx.fill();
		}
	}

	let frame = 0;
	function loop() {
		step();
		draw();
		frame = requestAnimationFrame(loop);
	}

	resize();
	window.addEventListener('resize', () => { resize(); if (reducedMotion) { draw(); } });

	if (reducedMotion) {
		draw();
		return;
	}

	document.addEventListener('visibilitychange', () => {
		cancelAnimationFrame(frame);
		if (!document.hidden) { frame = requestAnimationFrame(loop); }
	});
	frame = requestAnimationFrame(loop);
}());
