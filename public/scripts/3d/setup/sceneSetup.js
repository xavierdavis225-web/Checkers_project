import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Creates the 3D scene, camera, renderer, lights, board mesh, and resize wiring.
export function createSceneSystem(canvasHost, boardSize, squareSize) {
	const theme = localStorage.getItem('checkers-theme') === 'classic' ? 'classic' : 'nexus';
	const scene = new THREE.Scene();

	if (theme === 'classic') {
		scene.background = new THREE.Color(0x1f2330);
	} else {
		scene.background = new THREE.Color(0x050816);
		scene.fog = new THREE.Fog(0x050816, 18, 34);
	}

	const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
	camera.position.set(0, 9, 9);

	const renderer = new THREE.WebGLRenderer({ antialias: true });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	renderer.shadowMap.enabled = true;

	if (theme === 'nexus') {
		renderer.shadowMap.type = THREE.PCFSoftShadowMap;
		renderer.outputColorSpace = THREE.SRGBColorSpace;
		renderer.toneMapping = THREE.ACESFilmicToneMapping;
		renderer.toneMappingExposure = 1.05;
	}

	canvasHost.appendChild(renderer.domElement);

	const controls = new OrbitControls(camera, renderer.domElement);
	controls.enableDamping = true;
	controls.target.set(0, 0.2, 0);
	controls.minDistance = 8;
	controls.maxDistance = 22;
	controls.maxPolarAngle = Math.PI * 0.48;

	if (theme === 'classic') {
		scene.add(new THREE.HemisphereLight(
			0xf4f7ff, 0x252526, 0.9
		));

		const keyLight = new THREE.DirectionalLight(0xffffff, 1.05);
		keyLight.position.set(8, 14, 6);
		keyLight.castShadow = true;
		keyLight.shadow.mapSize.set(1024, 1024);
		scene.add(keyLight);

		const fillLight = new THREE.PointLight(0xb7c6ff, 0.4, 40);
		fillLight.position.set(-6, 6, -7);
		scene.add(fillLight);
	} else {
		scene.add(new THREE.HemisphereLight(
			0x58e6ff, 0x050816, 0.7
		));

		const keyLight = new THREE.DirectionalLight(0xf4f7ff, 1.05);
		keyLight.position.set(8, 14, 6);
		keyLight.castShadow = true;
		keyLight.shadow.mapSize.set(2048, 2048);
		scene.add(keyLight);

		const cyanLight = new THREE.PointLight(0x00d9ff, 1.15, 28);
		cyanLight.position.set(-6, 6, 5);
		scene.add(cyanLight);

		const violetLight = new THREE.PointLight(0x7c5cff, 0.85, 26);
		violetLight.position.set(6, 5, -6);
		scene.add(violetLight);

		const fillLight = new THREE.PointLight(0x58e6ff, 0.4, 20);
		fillLight.position.set(0, 2, -8);
		scene.add(fillLight);
	}

	const boardGroup = new THREE.Group();
	scene.add(boardGroup);

	const boardOffset = (boardSize * squareSize) / 2 - squareSize / 2;
	const darkSquares = [];

	const base = new THREE.Mesh(
		new THREE.BoxGeometry(9, 0.5, 9),
		theme === 'classic'
			? new THREE.MeshStandardMaterial({
				color: 0x2d2017,
				roughness: 0.9
			})
			: new THREE.MeshStandardMaterial({
				color: 0x070d1c,
				metalness: 0.72,
				roughness: 0.34,
				emissive: 0x071221,
				emissiveIntensity: 0.22
			})
	);
	base.position.y = -0.28;
	base.receiveShadow = true;
	boardGroup.add(base);

	const darkSquareMat = theme === 'classic'
		? new THREE.MeshStandardMaterial({
			color: 0x4d2a1b,
			roughness: 0.95
		})
		: new THREE.MeshStandardMaterial({
			color: 0x10192d,
			metalness: 0.42,
			roughness: 0.46,
			emissive: 0x001b28,
			emissiveIntensity: 0.22
		});

	const lightSquareMat = theme === 'classic'
		? new THREE.MeshStandardMaterial({
			color: 0xd8bfa4,
			roughness: 0.95
		})
		: new THREE.MeshStandardMaterial({
			color: 0x1a2848,
			metalness: 0.32,
			roughness: 0.5,
			emissive: 0x081228,
			emissiveIntensity: 0.12
		});

	const squareGeo = new THREE.BoxGeometry(
		squareSize,
		0.15,
		squareSize
	);

	for (let row = 0; row < boardSize; row += 1) {
		for (let col = 0; col < boardSize; col += 1) {
			const isDark = (row + col) % 2 === 1;
			const square = new THREE.Mesh(
				squareGeo, isDark ? darkSquareMat : lightSquareMat
			);
			square.position.set(
				col - boardOffset, 0, row - boardOffset
			);
			square.receiveShadow = true;
			square.userData = {
				isSquare: true,row,col,isDark
			};
			boardGroup.add(square);
			if (isDark) {
				darkSquares.push(square);
			}
		}
	}

	if (theme === 'nexus') {
		const borderMat = new THREE.MeshStandardMaterial({
			color: 0x00d9ff,
			metalness: 0.5,
			roughness: 0.28,
			emissive: 0x00d9ff,
			emissiveIntensity: 0.55
		});

		const topBorder = new THREE.Mesh(
			new THREE.BoxGeometry(9.1, 0.06, 0.05),
			borderMat
		);
		topBorder.position.set(
			0,0.16,-4.53
		);
		boardGroup.add(topBorder);

		const bottomBorder = new THREE.Mesh(
			new THREE.BoxGeometry(9.1, 0.06, 0.05),
			borderMat
		);
		bottomBorder.position.set(
			0,0.16,4.53
		);
		boardGroup.add(bottomBorder);

		const leftBorder = new THREE.Mesh(
			new THREE.BoxGeometry(0.05, 0.06, 9.1),
			borderMat
		);
		leftBorder.position.set(
			-4.53,0.16,0
		);
		boardGroup.add(leftBorder);

		const rightBorder = new THREE.Mesh(
			new THREE.BoxGeometry(0.05, 0.06, 9.1),
			borderMat
		);
		rightBorder.position.set(
			4.53,0.16,0
		);
		boardGroup.add(rightBorder);
	}

	// Keeps renderer and projection in sync with host element size changes.
	function resize() {
		const width = canvasHost.clientWidth;
		const height = canvasHost.clientHeight;
		renderer.setSize(
			width,height,false
		);
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
	}
	window.addEventListener(
		'resize',resize
	);
	resize();
	return {
		THREE,scene,camera,renderer,controls,boardGroup,darkSquares,boardOffset,theme
	};
}