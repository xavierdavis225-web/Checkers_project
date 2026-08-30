const THEME_KEY = 'checkers-theme';

function getCurrentTheme() {
	const savedTheme = localStorage.getItem(THEME_KEY);
	return savedTheme === 'classic' ? 'classic' : 'nexus';
}

function getThemeStylesheet(theme) {
	const is3d = window.location.pathname.includes('/checkers/3d');
	if (is3d) {
		return theme === 'classic' ? '/stylesheets/3d-classic.css' : '/stylesheets/3d.css';
	}
	return theme === 'classic' ? '/stylesheets/style-classic.css' : '/stylesheets/style.css';
}

function updateThemeText(theme) {
	const is3d = window.location.pathname.includes('/checkers/3d');
	const systemLabel = document.getElementById('system-label');
	const gameTitle = document.getElementById('game-title');
	const gameSubtitle = document.getElementById('game-subtitle');
	const systemVersion = document.getElementById('system-version');
	const themeButton = document.getElementById('theme-toggle');
	const player1Title = document.querySelector('#player1 h3');
	const player2Title = document.querySelector('#player2 h3');
	const playerNumbers = document.querySelectorAll('.player-number');
	const sectionLabels = document.querySelectorAll('.section-label');

	if (theme === 'classic') {
		if (is3d) {
			if (systemLabel) {systemLabel.textContent = 'CHECKERS';}
			if (gameTitle) {gameTitle.textContent = '3D Checkers';}
			if (gameSubtitle) {gameSubtitle.textContent ='Interactive Three.js Checkers with animated movement and CPU gameplay.';}
		} else {
			if (systemLabel) {systemLabel.textContent = 'CHECKERS';}
			if (gameTitle) {gameTitle.textContent = 'Checkers';}
			if (gameSubtitle) {gameSubtitle.textContent ='Classic JavaScript Checkers';}
		}

		if (systemVersion) {systemVersion.textContent = '';}
		if (themeButton) {themeButton.textContent ='MODE // CLASSIC';}

		if (player1Title) {player1Title.textContent = 'Player 1';}
		if (player2Title) {player2Title.textContent = 'Player 2';}

		playerNumbers.forEach(function (element) {
			element.style.display = 'none';
		});

		sectionLabels.forEach(function (element) {
			element.style.display = 'none';
		});

		return;
	}

	if (systemLabel) {systemLabel.textContent ='DIGITAL STRATEGY SYSTEM';}
	if (gameTitle) {gameTitle.innerHTML ='CHECKERS <span class="nexus-title">// NEXUS</span>';}
	if (gameSubtitle) {gameSubtitle.textContent = is3d ? 'HOLOGRAPHIC TACTICAL BOARD // THREE.JS' : 'TACTICAL BOARD SIMULATION // GRID 08 × 08';}
	if (systemVersion) {systemVersion.textContent ='SYSTEM STATUS // ONLINE';}
	if (themeButton) {themeButton.textContent ='MODE // NEXUS';}

	if (player1Title) {player1Title.textContent = 'CRIMSON';}
	if (player2Title) {player2Title.textContent = is3d ? 'CYAN // CPU' : 'CYAN';}

	playerNumbers.forEach(function (element) {
		element.style.display = '';
	});

	sectionLabels.forEach(function (element) {
		element.style.display = '';
	});
}

function applyTheme(theme) {
	const themeStylesheet = document.getElementById('theme-stylesheet');
	if (!themeStylesheet) return;

	localStorage.setItem(THEME_KEY,theme);
	document.documentElement.dataset.theme = theme;
	themeStylesheet.href = getThemeStylesheet(theme);
	updateThemeText(theme);
}

function toggleTheme() {
	const currentTheme = getCurrentTheme();
	const nextTheme = currentTheme === 'nexus' ? 'classic' : 'nexus';

	localStorage.setItem(THEME_KEY,nextTheme);

	if (window.location.pathname.includes('/checkers/3d')) {
		window.location.reload();
		return;
	}

	applyTheme(nextTheme);
}

document.addEventListener(
	'DOMContentLoaded',function () {
		applyTheme(getCurrentTheme());

		const themeButton = document.getElementById('theme-toggle');
		if (themeButton) {
			themeButton.addEventListener('click',toggleTheme);
		}
	}
);