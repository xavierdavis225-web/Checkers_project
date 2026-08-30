import { cellKey } from '../models/gameState.js';

// Creates the main 3D game controller and wires state, UI, scene, and rules.
export function createGameController(state, dom, sceneCtx, gameWorld) {
	const { assets, resetWorld } = gameWorld;
	const raycaster = new sceneCtx.THREE.Raycaster();
	const pointer = new sceneCtx.THREE.Vector2();
	let hoveredPiece = null;
	let isAnimatingMove = false;
	let renderLoopId = null;
	let isRenderActive = false;
	let lastFrameTimeMs = 0;
		let cpuMovePending = false;
	let gameOver = false;
	let gameGeneration = 0;
	let moveIndicators = [];

// Restores a piece to its normal material when hover ends.
	function clearHoveredPiece() {
		if (!hoveredPiece) return;
		if (hoveredPiece === state.selectedPiece) {hoveredPiece = null;
			return;
		}
		hoveredPiece.material = hoveredPiece.userData.player === 1 ? assets.p1Mat : assets.p2Mat;
		hoveredPiece = null;
	}

	// Applies a subtle hover state to selectable Player 1 pieces.
	function setHoveredPiece(piece) {
		if (!piece) 
			return;
		if (piece === state.selectedPiece) 
			return;
		if (piece.userData.player !== state.currentPlayer) 
			return;
		if (state.currentPlayer === 2) 
			return;
		clearHoveredPiece();
		hoveredPiece = piece;
		hoveredPiece.material = hoveredPiece.userData.player === 1 ? assets.p1Selected : assets.p2Selected;
	}

	// Syncs stats values from game state to the sidebar UI.
	function updateStatsUI() {
		dom.p1CapturedEl.textContent = String(state.stats.p1Captured);
		dom.p2CapturedEl.textContent = String(state.stats.p2Captured);
		dom.p1MovesEl.textContent = String(state.stats.p1Moves);
		dom.p2MovesEl.textContent = String(state.stats.p2Moves);
	}

	// Updates the top status line with contextual game messages.
	function setStatus(text) {
		dom.statusEl.textContent = text;
	}

	// Flips the turn bar to indicate which player is active.
function updateTurnIndicator() {
		if (state.currentPlayer === 1) {
			dom.turnEl.style.background ='linear-gradient(to right, #ff4655 50%, rgba(255, 70, 85, 0.08) 50%)';
		} else {
			dom.turnEl.style.background ='linear-gradient(to right, rgba(0, 217, 255, 0.08) 50%, #00d9ff 50%)';
		}
	}

	// Sets the winner label once end-game is reached.
	function setWinner(winnerText) {
		dom.winnerEl.textContent = winnerText;
	}

	function syncHudAfterReset() {
		setStatus(`Turn: Player ${state.currentPlayer}`);
		setWinner('None');
		updateStatsUI();
		updateTurnIndicator();
	}

// Returns true when a player still has at least one piece.
	function playerHasPieces(player) {
		for (const piece of state.piecesByCell.values()) {
			if (piece.userData.player === player) return true;
		}
		return false;
	}

	// Clears visual selection state from the currently selected piece.
	function clearSelection() {
		if (!state.selectedPiece) 
			return;
		state.selectedPiece.material =
			state.selectedPiece.userData.player === 1 ? assets.p1Mat : assets.p2Mat;
		state.selectedPiece = null;
		clearMoveIndicators();
	}

// Clears any legal-move indicators from the board.
	function clearMoveIndicators() {
		for (const indicator of moveIndicators) {
			sceneCtx.boardGroup.remove(indicator);
		}
		moveIndicators = [];
	}

	// Draws legal destination markers for the selected piece.
	function showMoveIndicators(piece) {
		clearMoveIndicators();
		if (!piece) return;
		let legalMoves = getLegalMovesForPiece(piece);
		if (playerHasCapture(state.currentPlayer)) {
			legalMoves = legalMoves.filter((move) => move.type === 'capture');
		}
		for (const move of legalMoves) {
			const isCapture = move.type === 'capture';
			const indicator = new sceneCtx.THREE.Mesh(
				new sceneCtx.THREE.RingGeometry(0.16, 0.28, 32),
				new sceneCtx.THREE.MeshBasicMaterial({
					color: isCapture ? 0xffd166 : 0x00d9ff,transparent: true,opacity: 0.9,side: sceneCtx.THREE.DoubleSide})
			);
			indicator.rotation.x = -Math.PI / 2;
			indicator.position.set(
				move.targetCol - sceneCtx.boardOffset,0.11,move.targetRow - sceneCtx.boardOffset);
			indicator.userData = {
				isMoveIndicator: true,targetRow: move.targetRow,targetCol: move.targetCol,type: move.type};
			sceneCtx.boardGroup.add(indicator);
			moveIndicators.push(indicator);
		}
	}

// Adds or removes a CPU-thinking glow from Player 2 pieces.
	function setCpuThinkingVisual(isThinking) {
		for (const piece of state.piecesByCell.values()) {
			if (piece.userData.player !== 2) continue;
			if (isThinking) {
				piece.material.emissiveIntensity = 0.75;
			} else {
				piece.material.emissiveIntensity = piece.userData.king ? 0.35 : 0.24;
			}
		}
	}

	// Validates board coordinates are inside playable bounds.
	function inBounds(row, col) {
		return row >= 0 && row < state.boardSize && col >= 0 && col < state.boardSize;
	}

	// Returns legal movement directions for a piece (king vs non-king).
	function getPieceMoveDirections(piece) {
		const { player, king } = piece.userData;

		if (king) {
			return [
				[1, -1],[1, 1],[-1, -1],[-1, 1]
			];
		}

		const forwardStep = player === 1 ? 1 : -1;

		return [
			[forwardStep, -1],
			[forwardStep, 1]
		];
	}

	// Computes all valid capture jumps currently available to a piece.
	function getAvailableCapturePlans(piece) {
		const { row, col, player } = piece.userData;
		const directions = getPieceMoveDirections(piece);
		const plans = [];

		for (const [dRow, dCol] of directions) {
			const targetRow = row + dRow * 2;
			const targetCol = col + dCol * 2;
			const midRow = row + dRow;
			const midCol = col + dCol;

			if (!inBounds(targetRow, targetCol) || !inBounds(midRow, midCol)) continue;
			if (state.boardState[targetRow][targetCol] !== 0) continue;

			const midOccupant = state.boardState[midRow][midCol];

			if (midOccupant !== 0 && midOccupant !== player) {
				plans.push({
					type: 'capture',targetRow,targetCol,midRow,midCol});
			}
		}

		return plans;
	}

	// Indicates whether a given piece can perform at least one capture.
	function pieceHasCapture(piece) {
		return getAvailableCapturePlans(piece).length > 0;
	}

	// Indicates whether the active player has any mandatory captures.
	function playerHasCapture(player) {
		for (const piece of state.piecesByCell.values()) {
			if (piece.userData.player !== player) continue;
			if (pieceHasCapture(piece)) return true;
		}
		return false;
	}

	// Builds a move descriptor for simple moves or captures, or null if illegal.
	function getMovePlan(piece, targetRow, targetCol) {
		const { row, col, player } = piece.userData;
		const rowDelta = targetRow - row;
		const colDelta = targetCol - col;
		const absColDelta = Math.abs(colDelta);
		const directions = getPieceMoveDirections(piece);

		if (!inBounds(targetRow, targetCol)) return null;
		if (state.boardState[targetRow][targetCol] !== 0) return null;

		const isLegalSimpleDirection = directions.some(
			([dRow, dCol]) =>
				rowDelta === dRow && colDelta === dCol);

		if (isLegalSimpleDirection) {
			return { type: 'simple' };}

		const isLegalCaptureVector = directions.some(
			([dRow, dCol]) =>
				rowDelta === dRow * 2 && colDelta === dCol * 2
		);

		if (isLegalCaptureVector && absColDelta === 2) {
			const midRow = row + rowDelta / 2;
			const midCol = col + colDelta / 2;
			const midOccupant = state.boardState[midRow][midCol];
			
			if (midOccupant !== 0 && midOccupant !== player) {
				return {type: 'capture',midRow,midCol};
			}
		}
		return null;
	}

	// Returns every legal move for one piece.
	function getLegalMovesForPiece(piece) {
		const moves = [];
		const { row, col } = piece.userData;
		const directions = getPieceMoveDirections(piece);

		for (const [dRow, dCol] of directions) {
			const simpleRow = row + dRow;
			const simpleCol = col + dCol;
			if (
				inBounds(simpleRow, simpleCol) && state.boardState[simpleRow][simpleCol] === 0
			) {
				moves.push({ piece,targetRow: simpleRow,targetCol: simpleCol,type: 'simple'});
			}
			const captureRow = row + dRow * 2;
			const captureCol = col + dCol * 2;
			if (!inBounds(captureRow, captureCol)) continue;
			if (state.boardState[captureRow][captureCol] !== 0) continue;
			const midRow = row + dRow;
			const midCol = col + dCol;
			const midOccupant = state.boardState[midRow][midCol];
			if (
				midOccupant !== 0 && midOccupant !== piece.userData.player) {
					moves.push({piece,targetRow: captureRow,targetCol: captureCol,type: 'capture',midRow,midCol});
			}
		}
		return moves;
	}

// Returns all legal moves for a player and enforces mandatory captures.
	function getLegalMovesForPlayer(player) {
		const allMoves = [];
		for (const piece of state.piecesByCell.values()) {
			if (piece.userData.player !== player) continue; allMoves.push(...getLegalMovesForPiece(piece));
		}
		const captures = allMoves.filter(
			(move) => move.type === 'capture'
		);
		return captures.length > 0
			? captures : allMoves;
	}

	function playerHasLegalMove(player) {
		return getLegalMovesForPlayer(player).length > 0;
	}

// Checks remaining pieces and legal moves to determine game end.
	function maybeDeclareWinner() {
		if (!playerHasPieces(1)) {gameOver = true;state.winner = 2;setWinner('Player 2');setStatus('Player 2 wins!');clearSelection();clearMoveIndicators();
			return 2;
		}
		if (!playerHasPieces(2)) {
			gameOver = true; state.winner = 1; setWinner('Player 1'); setStatus('Player 1 wins!'); clearSelection(); clearMoveIndicators();
			return 1;
		}
		if (!playerHasLegalMove(state.currentPlayer)) {
			gameOver = true; state.winner = 'draw'; setWinner('DRAW'); setStatus(`Match draw // Player ${state.currentPlayer} has no viable moves`); clearSelection(); clearMoveIndicators();
			return 'draw';
		}
		return null;
	}

	// Selects a piece while enforcing turn ownership and force-capture constraints.
	function trySelectPiece(piece) {
		if (gameOver) return;

		// Player 2 is CPU controlled.
		if (state.currentPlayer === 2) return;
		if (state.activeMultiJumpPiece && piece !== state.activeMultiJumpPiece) return;
		if (piece.userData.player !== state.currentPlayer) return;
		if (
			!state.activeMultiJumpPiece && playerHasCapture(state.currentPlayer) && !pieceHasCapture(piece)
		) {
			setStatus(`Turn: Player ${state.currentPlayer} | Capture is required`);
			return;
		}

		clearSelection();
		state.selectedPiece = piece;
		state.selectedPiece.material = state.currentPlayer === 1 ? assets.p1Selected : assets.p2Selected;
			showMoveIndicators(state.selectedPiece);
	}

// Adds a visual marker when a piece becomes king.
function promotePieceIfNeeded(piece) {
		if (piece.userData.king) return;
		const { player, row } = piece.userData;
		const shouldPromote =
			(player === 1 && row === state.boardSize - 1) || (player === 2 && row === 0);
		if (!shouldPromote) return;piece.userData.king = true;
		const crown = new sceneCtx.THREE.Mesh(
			new sceneCtx.THREE.TorusGeometry(0.22, 0.045, 12, 32),
			new sceneCtx.THREE.MeshStandardMaterial({
				color: 0xffd166,metalness: 0.78,roughness: 0.18,
				emissive: 0xffb000,emissiveIntensity: 0.65
			})
		);
		crown.rotation.x = Math.PI / 2;
		crown.position.y = 0.2;
		crown.userData.isKingMarker = true;
		piece.add(crown);
		const crownGlow = new sceneCtx.THREE.PointLight(
			0xffd166,0.7,2.5
		);
		crownGlow.position.set(0,0.35,0);
		crownGlow.userData.isKingMarker = true;
		piece.add(crownGlow);
		animateKingPromotion(piece);
	}

// Animates a short gold pulse when a piece is promoted to king.
	function animateKingPromotion(piece) {
		const startScale = piece.scale.x;
		const durationMs = 420;
		const start = performance.now();
		function tick(now) {
			const raw = Math.min((now - start) / durationMs, 1);
			const pulse = 1 + Math.sin(Math.PI * raw) * 0.22;
			piece.scale.set(
				startScale * pulse,startScale * pulse,startScale * pulse);
			if (raw < 1) {
				requestAnimationFrame(tick);
				return;
			}
			piece.scale.set(
				startScale,startScale,startScale);
		}
		requestAnimationFrame(tick);
	}

	// Finalizes a turn when no additional capture is required.
	function finishTurn() {
		state.activeMultiJumpPiece = null;
		clearSelection();
		state.currentPlayer = state.currentPlayer === 1 ? 2 : 1;
		if (maybeDeclareWinner()) {
			updateTurnIndicator();
			return;
		}
		setStatus(`Turn: Player ${state.currentPlayer}`); updateTurnIndicator();

		if (state.currentPlayer === 2) {
			scheduleCpuMove();
		}
	}
	function resetGame() {
		if (isAnimatingMove) 
			return;

gameGeneration += 1;
		cpuMovePending = false; gameOver = false;
		clearHoveredPiece(); clearMoveIndicators(); resetWorld(); syncHudAfterReset(); setCpuThinkingVisual(false);
	}

	// Animates a piece from source to target with a small jump arc.
	function animatePieceMove(piece, targetX, targetZ, isCapture) {
		const startX = piece.position.x;
		const startY = piece.position.y;
		const startZ = piece.position.z;
		const durationMs = isCapture ? 320 : 230;
		const jumpHeight = isCapture ? 0.5 : 0.22;
		function easeInOutQuad(t) {
			return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
		}
		return new Promise((resolve) => {
			const start = performance.now();
			function tick(now) {
				const raw = Math.min((now - start) / durationMs, 1);
				const eased = easeInOutQuad(raw);
				const arc = Math.sin(Math.PI * raw) * jumpHeight;
				piece.position.x = startX + (targetX - startX) * eased;
				piece.position.z = startZ + (targetZ - startZ) * eased;
				piece.position.y = startY + arc;
				if (raw < 1) {
					requestAnimationFrame(tick);
					return;
				}
				piece.position.set(
					targetX,startY,targetZ
				);
				resolve();
			}
			requestAnimationFrame(tick);
		});
	}

// Animates a captured piece before removing it from the scene.
	function animateCapturedPiece(piece) {
		return new Promise((resolve) => {
			const startScale = piece.scale.x;
			const startY = piece.position.y;
			const durationMs = 220;
			const start = performance.now();
			function tick(now) {
				const raw = Math.min((now - start) / durationMs, 1);
				const scale = startScale * (1 - raw);
				piece.scale.set(scale,scale,scale);
				piece.position.y = startY + raw * 0.35;
				if (raw < 1) {requestAnimationFrame(tick);
					return;
				}
				resolve();
			}
			requestAnimationFrame(tick);
		});
	}

	// Executes a validated move, including captures, stats, and turn transitions.
	async function movePiece(piece, targetRow, targetCol, movePlan) {
		if (isAnimatingMove || gameOver) 
			return;
		isAnimatingMove = true;
		const { row, col, player } = piece.userData;
		const wasCapture = movePlan.type === 'capture';
		const targetX = targetCol - sceneCtx.boardOffset;
		const targetZ = targetRow - sceneCtx.boardOffset;
		let capturedPiece = null;
		if (wasCapture) {
			capturedPiece = state.piecesByCell.get(
					cellKey(
						movePlan.midRow,movePlan.midCol
					)
				) ?? null;
		}

		await animatePieceMove(
			piece, targetX, targetZ, wasCapture
		);
		if (capturedPiece) {
			const capturedKey =
				cellKey(movePlan.midRow, movePlan.midCol);
			await animateCapturedPiece(capturedPiece);
			sceneCtx.boardGroup.remove(capturedPiece);
			state.piecesByCell.delete(capturedKey);
			state.boardState[movePlan.midRow][movePlan.midCol] = 0;
			if (player === 1) {
				state.stats.p1Captured += 1;
			}
			if (player === 2) {
				state.stats.p2Captured += 1;
			}
		}

		state.boardState[row][col] = 0;
		state.piecesByCell.delete(cellKey(row, col));

		piece.userData.row = targetRow;
		piece.userData.col = targetCol;

		piece.position.set(
			targetX,0.2,targetZ
		);
		state.boardState[targetRow][targetCol] = player;
		state.piecesByCell.set(
			cellKey(targetRow, targetCol),piece
		);

promotePieceIfNeeded(piece);
		if (player === 1) {
			state.stats.p1Moves += 1;
		}
		if (player === 2) {
			state.stats.p2Moves += 1;
		}
		updateStatsUI();

		// Check piece-elimination victory before looking for another jump.
		if (!playerHasPieces(player === 1 ? 2 : 1)) {
			isAnimatingMove = false; maybeDeclareWinner();
			return;
		}
		if (wasCapture) {
			const furtherCaptures = getAvailableCapturePlans(piece);
			if (furtherCaptures.length > 0) {
				state.activeMultiJumpPiece = piece;
				clearSelection();
				state.selectedPiece = piece;
				state.selectedPiece.material =
					state.currentPlayer === 1 ? assets.p1Selected : assets.p2Selected;
					showMoveIndicators(state.selectedPiece);
				setStatus(
					`Turn: Player ${state.currentPlayer} | Continue capture`
				);
				updateTurnIndicator();
				isAnimatingMove = false;
				if (state.currentPlayer === 2) {
					scheduleCpuMove();
				}
				return;
			}
		}
		isAnimatingMove = false;
		finishTurn();
	}

		// Converts the current board into a serializable API state.
// shape used by the shared CPU backend.
	function buildCpuState() {
		const serializedPieces = [];
		for (const piece of state.piecesByCell.values()) {
			serializedPieces.push({
				id: serializedPieces.length,position: [
					piece.userData.row,
					piece.userData.col],
				king: Boolean(piece.userData.king)
			});
		}

		// The shared CPU validator expects all 24 original
		// checker slots. Captured pieces use an empty position.
		while (serializedPieces.length < 24) {
			serializedPieces.push({
				id: serializedPieces.length,position: [],king: false});
		}
		return {
			board: state.boardState.map(
				(row) => [...row]
			),
			score: {
				player1: state.stats.p1Captured,player2: state.stats.p2Captured
			},
			playerTurn: state.currentPlayer, cpuEnabled: true, cpuDifficulty: state.cpuDifficulty,
			showCpuAnimation: true, winnerText: '', pieces: serializedPieces, savedAt: new Date().toISOString(),
			version: 1
		};
	}

	// Converts legal 3D moves into API-safe descriptors.
	// by the shared CPU backend.
	function serializeLegalMoves(moves) {
		return moves.map((move, index) => ({
			moveId: index, type:
				move.type === 'capture' ? 'jump' : 'regular',
			pieceId: Number(index),
			piece: {
				row: move.piece.userData.row,
				col: move.piece.userData.col,
				king: Boolean(move.piece.userData.king)
			},
			target: {
				row: move.targetRow,
				col: move.targetCol
			}
		}));
	}

	async function requestCpuMove(legalMoves) {
		const response = await fetch(
			'/api/checkers/2d/cpu-move', {
				method: 'POST', headers: {
				'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					state: buildCpuState(),
					legalMoves: serializeLegalMoves(legalMoves),
					difficulty: state.cpuDifficulty})
			}
		);
		if (!response.ok) {
			throw new Error(
			`CPU move API request failed with status ${response.status}`);
		}
		return response.json();
	}

	async function playCpuMove(generation) {
		if (
			gameOver || isAnimatingMove || cpuMovePending || state.currentPlayer !== 2) {
			return;
		}

		cpuMovePending = true;
		setCpuThinkingVisual(true);
		try {
			let legalMoves;
			if (state.activeMultiJumpPiece) {
				legalMoves = getLegalMovesForPiece(
						state.activeMultiJumpPiece
					).filter((move) => move.type === 'capture');
			} else {
				legalMoves = getLegalMovesForPlayer(2);
			}
			if (legalMoves.length === 0) {
				maybeDeclareWinner();
				return;
			}
			setStatus(
				`Turn: Player 2 | CPU thinking (${state.cpuDifficulty})`);
			const payload =
				await requestCpuMove(legalMoves);
			if (
				generation !== gameGeneration || state.currentPlayer !== 2 || gameOver) {
				return;
			}
			let selectedMove = null;
			if (payload.moveId !== undefined) {
				selectedMove = legalMoves[
						Number(payload.moveId)];
			}
			if (
				!selectedMove && payload.move &&
				Array.isArray(payload.move.from) &&
				Array.isArray(payload.move.to)
			) {
				selectedMove = legalMoves.find((move) =>
							move.piece.userData.row === payload.move.from[0] &&
							move.piece.userData.col === payload.move.from[1] &&
							move.targetRow === payload.move.to[0] &&
							move.targetCol === payload.move.to[1]);
			}
			if (!selectedMove) {
				throw new Error('CPU API returned an invalid move.');
			}
			const movePlan = getMovePlan(
					selectedMove.piece,
					selectedMove.targetRow,
					selectedMove.targetCol);
			if (!movePlan) {
				throw new Error('CPU selected an illegal move.');
			}
			cpuMovePending = false;
			await movePiece(
				selectedMove.piece,
				selectedMove.targetRow,
				selectedMove.targetCol,
				movePlan);
		} catch (error) {
			console.error('3D CPU move failed:',
				error);
			setStatus('CPU move failed. Try again or reset the game.');
		} finally {
			setCpuThinkingVisual(false)
			cpuMovePending = false;
		}
	}
	function scheduleCpuMove() {
		if (
			gameOver || state.currentPlayer !== 2 || cpuMovePending) {
			return;
		}
		const generation = gameGeneration;
		window.setTimeout(
			function () {playCpuMove(generation);},
			450
		);
	}

	// Handles pointer interaction: piece selection and destination clicks.
	async function onBoardClick(event) {
		if (isAnimatingMove || cpuMovePending || gameOver) 
		{
			return;
	}
		if (state.currentPlayer === 2) return;
		const rect = sceneCtx.renderer.domElement.getBoundingClientRect();
		pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
		pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
		raycaster.setFromCamera(pointer, sceneCtx.camera);
		const hitPieces = raycaster
			.intersectObjects(sceneCtx.boardGroup.children, true)
			.map((entry) => entry.object)
			.find((obj) => obj.userData && obj.userData.isPiece);
		if (hitPieces) {
			trySelectPiece(hitPieces);
			return;
		}
		if (!state.selectedPiece) 
			return;
		const hitSquares = raycaster.intersectObjects(sceneCtx.darkSquares, false);
		if (hitSquares.length === 0) 
			return;
		const square = hitSquares[0].object;
		const { row, col } = square.userData;
		if (state.boardState[row][col] !== 0) 
			return;
		const movePlan = getMovePlan(state.selectedPiece, row, col);
		if (!movePlan) 
			return;
		if (state.activeMultiJumpPiece && movePlan.type !== 'capture') 
			return;
		if (!state.activeMultiJumpPiece && playerHasCapture(state.currentPlayer) && movePlan.type !== 'capture') {
			setStatus(`Turn: Player ${state.currentPlayer} | Capture is required`);
			return;
		}
		await movePiece(state.selectedPiece, row, col, movePlan);
	}

// Highlights selectable pieces while the pointer moves across the board.
	function onBoardPointerMove(event) {
		if (isAnimatingMove || cpuMovePending || gameOver) {
			clearHoveredPiece();
			return;
		}
		if (state.currentPlayer === 2) {
			clearHoveredPiece();
			return;
		}
		const rect = sceneCtx.renderer.domElement.getBoundingClientRect();
		pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
		pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
		raycaster.setFromCamera(pointer, sceneCtx.camera);
		const hitPiece = raycaster
			.intersectObjects(sceneCtx.boardGroup.children, true)
			.map((entry) => entry.object)
			.find((obj) => obj.userData && obj.userData.isPiece);
		if (!hitPiece) {
			clearHoveredPiece();
			return;
		}
		if (
			hitPiece.userData.player !== state.currentPlayer ||
			(state.activeMultiJumpPiece && hitPiece !== state.activeMultiJumpPiece) ||
			(!state.activeMultiJumpPiece && playerHasCapture(state.currentPlayer) && !pieceHasCapture(hitPiece))
		) {
			clearHoveredPiece();
			return;
		}
		setHoveredPiece(hitPiece);
	}

	// Renders a single frame and advances camera controls with frame delta.
	function renderFrame(nowMs) {
		if (!isRenderActive) return;

		if (lastFrameTimeMs === 0) lastFrameTimeMs = nowMs;
		const deltaSeconds = Math.min((nowMs - lastFrameTimeMs) / 1000, 0.05);
		lastFrameTimeMs = nowMs;

		sceneCtx.controls.update(deltaSeconds);
		sceneCtx.renderer.render(sceneCtx.scene, sceneCtx.camera);
		renderLoopId = requestAnimationFrame(renderFrame);
	}

	// Starts the animation frame loop if it is not already running.
	function startRenderLoop() {
		if (isRenderActive) return;
		isRenderActive = true;
		lastFrameTimeMs = 0;
		renderLoopId = requestAnimationFrame(renderFrame);
	}

	// Stops the animation frame loop to save resources.
	function stopRenderLoop() {
		isRenderActive = false;
		if (renderLoopId !== null) {
			cancelAnimationFrame(renderLoopId);
			renderLoopId = null;
		}
	}

	// Toggles rendering based on tab visibility and window focus.
	function handleVisibilityOrFocusChange() {
		const shouldRender = !document.hidden && document.hasFocus();
		if (shouldRender) {
			startRenderLoop();
		} else {
			stopRenderLoop();
		}
	}

	// Registers game interaction and lifecycle event listeners.
	function bindEvents() {
		sceneCtx.renderer.domElement.addEventListener('click', onBoardClick);
		sceneCtx.renderer.domElement.addEventListener('pointermove', onBoardPointerMove);
		dom.difficultySelectEl.addEventListener('change', () => {
			state.cpuDifficulty = dom.difficultySelectEl.value;
			setStatus(`Turn: Player ${state.currentPlayer} | CPU: ${state.cpuDifficulty}`);
			updateTurnIndicator();
		});
		dom.resetButtonEl.addEventListener('click', resetGame);

		document.addEventListener('visibilitychange', handleVisibilityOrFocusChange);
		window.addEventListener('blur', handleVisibilityOrFocusChange);
		window.addEventListener('focus', handleVisibilityOrFocusChange);
	}

	// Initializes UI state and starts the controller lifecycle.
	function start() {
		gameOver = false;
		state.cpuDifficulty =
			dom.difficultySelectEl ? dom.difficultySelectEl.value : 'easy';
		syncHudAfterReset();
		bindEvents();
		handleVisibilityOrFocusChange();
	}

	return { start };
}
