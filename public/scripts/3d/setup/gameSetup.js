import { cellKey } from '../models/gameState.js';

// Builds reusable geometry and material assets for checker pieces.
function createPieceAssets(THREE) {
	const theme = localStorage.getItem('checkers-theme') === 'classic' ? 'classic' : 'nexus';
	const pieceGeo = new THREE.CylinderGeometry(0.36, 0.42, 0.2, 40);
	const pieceTopGeo = new THREE.TorusGeometry(0.2, 0.06, 16, 48);

	if (theme === 'classic') {
		return {
			theme,
			pieceGeo,
			pieceTopGeo,
			p1Mat: new THREE.MeshStandardMaterial({
				color: 0xd94b4b,metalness: 0.2,roughness: 0.45}),
			p2Mat: new THREE.MeshStandardMaterial({
				color: 0xf0f0f0,metalness: 0.2,roughness: 0.35}),
			p1Selected: new THREE.MeshStandardMaterial({
				color: 0xffa45e,metalness: 0.2,roughness: 0.35}),
			p2Selected: new THREE.MeshStandardMaterial({
				color: 0x9fd3ff,metalness: 0.2,roughness: 0.3}),
			p1RingMat: new THREE.MeshStandardMaterial({
				color: 0x1d1d1d,roughness: 0.4}),
			p2RingMat: new THREE.MeshStandardMaterial({
				color: 0x1d1d1d,roughness: 0.4})
		};
	}

	return {
		theme,
		pieceGeo,
		pieceTopGeo,
		p1Mat: new THREE.MeshStandardMaterial({
			color: 0xff4655,metalness: 0.68,roughness: 0.28,emissive: 0x5a0712,emissiveIntensity: 0.22}),
		p2Mat: new THREE.MeshStandardMaterial({
			color: 0x58e6ff,metalness: 0.62,roughness: 0.24,emissive: 0x003d4d,emissiveIntensity: 0.24}),
		p1Selected: new THREE.MeshStandardMaterial({
			color: 0xff7580,metalness: 0.58,roughness: 0.2,emissive: 0xff4655,emissiveIntensity: 0.7}),
		p2Selected: new THREE.MeshStandardMaterial({
			color: 0x9ff4ff,metalness: 0.55,roughness: 0.18,emissive: 0x00d9ff,emissiveIntensity: 0.75}),
		p1RingMat: new THREE.MeshStandardMaterial({
			color: 0x8e1826,metalness: 0.8,roughness: 0.22,emissive: 0xff4655,emissiveIntensity: 0.18}),
		p2RingMat: new THREE.MeshStandardMaterial({
			color: 0x08778e,metalness: 0.8,roughness: 0.2,emissive: 0x00d9ff,emissiveIntensity: 0.2})
	};
}

// Creates and places a single checker piece in the scene and board state.
function placePiece(state, sceneCtx, assets, row, col, player) {
	const mat = player === 1 ? assets.p1Mat : assets.p2Mat;
	const piece = new sceneCtx.THREE.Mesh(assets.pieceGeo, mat);
	piece.position.set(
		col - sceneCtx.boardOffset, 0.2, row - sceneCtx.boardOffset
	);

	piece.castShadow = true;
	piece.userData = { isPiece: true, row, col, player, king: false
	};

	const ringMat = player === 1 ? assets.p1RingMat : assets.p2RingMat;

	const ring = new sceneCtx.THREE.Mesh(
		assets.pieceTopGeo,
		ringMat
	);

	ring.rotation.x = Math.PI / 2;
	ring.position.y = 0.11;
	piece.add(ring);
	sceneCtx.boardGroup.add(piece);
	state.boardState[row][col] = player;
	state.piecesByCell.set(
		cellKey(row, col), piece
	);
}

// Populates all starting checker positions.
function populateInitialPieces(state, sceneCtx, assets) {
	for (let row = 0; row < 3; row += 1) {
		for (let col = 0; col < state.boardSize; col += 1) {
			if ((row + col) % 2 === 1) {
				placePiece(state,sceneCtx,assets,row,col,1);
			}
		}
	}

	for (let row = 5; row < state.boardSize; row += 1) {
		for (let col = 0; col < state.boardSize; col += 1) {
			if ((row + col) % 2 === 1) {
				placePiece(state,sceneCtx,assets,row,col,2);
			}
		}
	}
}

// Populates the initial board positions and returns shared piece assets.
export function initializeGameWorld(state, sceneCtx) {
	const assets = createPieceAssets(sceneCtx.THREE);

	function resetWorld() {
		for (const piece of state.piecesByCell.values()) {
			sceneCtx.boardGroup.remove(piece);
		}
		for (const row of state.boardState) {
			row.fill(0);
		}
		state.piecesByCell.clear();
		state.currentPlayer = 1;
		state.selectedPiece = null;
		state.activeMultiJumpPiece = null;
		state.stats.p1Captured = 0;
		state.stats.p2Captured = 0;
		state.stats.p1Moves = 0;
		state.stats.p2Moves = 0;
		state.winner = null;

		populateInitialPieces(state,sceneCtx,assets);
	}

	resetWorld();
	return {
		assets,resetWorld
	};
}