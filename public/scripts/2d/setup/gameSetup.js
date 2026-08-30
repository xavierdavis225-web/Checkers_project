
import { getGameDomRefs } from './domRefs.js';
import { createBoardController } from '../logic/boardLogic.js';

export function initializeGame() {
    const dom = getGameDomRefs();
    const game = createBoardController(dom);
    const Board = game.board;
    const pieces = game.pieces;
    const tiles = game.tiles;
  

    function clearSelectedPieces() {
      document.querySelectorAll('.piece').forEach(function (pieceEl) {
        pieceEl.classList.remove('selected');
      });
    }

    game.setClearSelectedPiecesHandler(clearSelectedPieces);

    function setGameMessage(message) {
    if (!dom.gameMessage) return;

    dom.gameMessage.textContent = message;
  }

   function setSaveStatus(message, isError = false) {
    if (!dom.saveStatus) return;

    dom.saveStatus.textContent = message;

    // Error messages appear red.
    // Normal messages inherit the page's normal text color.
    dom.saveStatus.style.color = isError
      ? '#b00020'
      : 'inherit';
  }

    async function persistState(state) {
   const response = await fetch(
      '/api/checkers/2d/save',
      {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json'
        },

        body: JSON.stringify({
          state: state
        })
      }
    );

    if (!response.ok) {
      let message = 'Unable to save game.';

      try {
        const errorPayload = await response.json();

        if (errorPayload && errorPayload.error) {
          message = errorPayload.error;
        }
      } catch (error) {
        // Keep default message if response is not JSON.
      }

      throw new Error(message);
    }

    return response.json();
    }

    async function fetchSavedState() {
     const response = await fetch(
      '/api/checkers/2d/save'
    );

    // No saved game exists.
    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      let message = 'Unable to load saved game.';

      try {
        const errorPayload = await response.json();

        if (errorPayload && errorPayload.error) {
          message = errorPayload.error;
        }
      } catch (error) {
        // Keep default message.
      }

      throw new Error(message);
    }

    const payload = await response.json();

    if (!payload || !payload.state) {
      return null;
    }

    return payload.state;
  }

    function syncPlayModeControls() {
     if (dom.cpuToggle) {
 // Checkbox means:
    // checked = two human players
    // unchecked = CPU opponent enabled
    const twoPlayerMode = dom.cpuToggle
      ? dom.cpuToggle.checked
      : true;

    Board.cpuEnabled = !twoPlayerMode;

    if (dom.cpuDifficultySelect) {
      // Difficulty only matters when playing CPU.
      dom.cpuDifficultySelect.disabled =
        !Board.cpuEnabled;
      }
    }
  }
    function syncControlsFromBoardState() {
      if (dom.cpuToggle) {
         // Checked means CPU is disabled.
      dom.cpuToggle.checked =
        !Board.cpuEnabled;
    }

    if (dom.cpuDifficultySelect) {
      dom.cpuDifficultySelect.value =
        Board.cpuDifficulty;

      dom.cpuDifficultySelect.disabled =
        !Board.cpuEnabled;
    }

    if (dom.animationToggle) {
      dom.animationToggle.checked =
        Board.showCpuAnimation;
      }
    }

    Board.initalize();
    Board.check_if_jump_exist();
    Board.updateTurnIndicator();

    if (dom.cpuToggle) {
         // Initialize Board settings from current checkbox.
    syncPlayModeControls();

    dom.cpuToggle.addEventListener(
      'change',
      function () {
        syncPlayModeControls();

        if (Board.cpuEnabled) {
          setGameMessage(
            `CPU mode enabled (${Board.cpuDifficulty}).`
          );
        } else {
          setGameMessage(
            'Two-player mode enabled.'
          );
        }

        // If mode changes while Player 2 is active,
        // allow the CPU to take its turn.
        if (
          Board.cpuEnabled &&
          Board.playerTurn == 2 &&
          !Board.checkifAnybodyWon()
        ) {
          Board.scheduleCpuMove();
        }
      });
    }

    if (dom.cpuDifficultySelect) {
       dom.cpuDifficultySelect.value =
      Board.cpuDifficulty;

    dom.cpuDifficultySelect.addEventListener(
      'change',
      function (event) {
        const requestedDifficulty =
          event.target.value;

        Board.cpuDifficulty =
          requestedDifficulty === 'hard'
            ? 'hard'
            : 'easy';

        setGameMessage(
          `CPU difficulty set to ${Board.cpuDifficulty}.`
        );

        if (
          Board.cpuEnabled &&
          Board.playerTurn == 2 &&
          !Board.checkifAnybodyWon()
        ) {
          Board.scheduleCpuMove();
        }
      });
    }

    if (dom.animationToggle) {
     Board.showCpuAnimation =
      dom.animationToggle.checked;

    dom.animationToggle.addEventListener(
      'change',
      function (event) {
        Board.showCpuAnimation =
          event.target.checked;
      }
      );
    }

      if (dom.saveButton) {
    dom.saveButton.addEventListener(
      'click',
      async function () {
        try {
          setSaveStatus('Saving game...');

          const state =
            Board.buildSerializableState();

          const payload =
            await persistState(state);

          // Backend may return the saved state,
          // including its server-generated timestamp.
          const savedAt =
            payload &&
            payload.state &&
            payload.state.savedAt
              ? payload.state.savedAt
              : state.savedAt;

          const readableTime =
            savedAt
              ? new Date(savedAt).toLocaleString()
              : '';

          setSaveStatus(
            readableTime
              ? `Game saved: ${readableTime}`
              : 'Game saved successfully.'
          );
        } catch (error) {
          console.error(
            'Save game failed:',
            error
          );

          setSaveStatus(
            error.message ||
              'Unable to save game.',
            true
          );
        }
      });
    }

    if (dom.resumeButton) {
       dom.resumeButton.addEventListener(
      'click',
      async function () {
        try {
          setSaveStatus(
            'Loading saved game...'
          );

          const savedState =
            await fetchSavedState();

          if (!savedState) {
            setSaveStatus(
              'No saved game was found.',
              true
            );

            return;
          }

          const restored =
            Board.applySerializableState(
              savedState
            );

          if (!restored) {
            throw new Error(
              'Saved game data is invalid.'
            );
          }

          clearSelectedPieces();

          syncControlsFromBoardState();

          setGameMessage(
            `Player ${Board.playerTurn}'s turn.`
          );

          const savedAt =
            savedState.savedAt;

          if (savedAt) {
            const readableTime =
              new Date(
                savedAt
              ).toLocaleString();

            setSaveStatus(
              `Game resumed from ${readableTime}.`
            );
          } else {
            setSaveStatus(
              'Saved game resumed.'
            );
          }
        } catch (error) {
          console.error(
            'Resume game failed:',
            error
          );

          setSaveStatus(
            error.message ||
              'Unable to resume game.',
            true
          );
        }
      });
    }

    if (dom.clearButton) {
      dom.clearButton.addEventListener('click', function () {
        clearSelectedPieces();

        setGameMessage(
          'Starting a new game...'
        );

        // Board.clear() currently performs
        // a clean page reload.
        Board.clear();
      });
    }

    document.addEventListener('click', (event) => {
        const pieceEl = event.target.closest('.piece');
          // Ignore clicks that are not pieces.
      if (!pieceEl) return;


      // Stop interaction after game ends.
      if (Board.checkifAnybodyWon()) {
        setGameMessage(
          'The game is over.'
        );

        return;
      }

      // Human cannot interact while CPU
      // controls Player 2.
      if (
        Board.cpuEnabled &&
        Board.playerTurn == 2
      ) {
        return;
      }

      const piece =
        pieces[Number(pieceEl.id)];

      if (!piece) return;


      // Verify ownership using Piece model.
      const isPlayersTurn =
        piece.player ==
        Board.playerTurn;


      // CHANGE: Prevent selecting opponent.
      if (!isPlayersTurn) {
        setGameMessage(
          `It is Player ${Board.playerTurn}'s turn.`
        );

        return;
      }

      // A chained jump must continue
      // with the already-selected piece.
      if (Board.continuousjump) {
        if (
          !pieceEl.classList.contains(
            'selected'
          )
        ) {
          setGameMessage(
            'You must continue jumping with the same piece.'
          );
        }

        return;
      }

      // If another piece has a forced jump,
      // this piece cannot be selected.
      if (!piece.allowedtomove) {
        setGameMessage(
          'Another piece has an available jump.'
        );

        return;
      }

      const wasSelected =
        pieceEl.classList.contains(
          'selected'
        );

      clearSelectedPieces();

      // Clicking selected piece again
      // deselects it.
      if (wasSelected) {
        setGameMessage('');

        return;
      }

      pieceEl.classList.add(
        'selected'
      );

      setGameMessage(
        `Player ${Board.playerTurn} selected a piece.`
      );
      });

    document.addEventListener('click', (event) => {
        const tileEl = event.target.closest('.tile');

        // Ignore non-tile clicks.
        if (!tileEl) return;

        // Stop Interaction if Game is already over
         if (Board.checkifAnybodyWon()) {
        setGameMessage(
          'The game is over.'
        );
        return;
      }

        // Ignore input when CPU controls current turn.
        if (Board.cpuEnabled && Board.playerTurn == 2) return;

        // Read currently selected piece.
        const selectedPieceEl = document.querySelector('.piece.selected');

        if (!selectedPieceEl) {
          if (dom.gameMessage) {
            dom.gameMessage.textContent = 'Select a piece first.';
          }
          return;
        }

        // Resolve tile + piece objects.
        const piece = pieces[Number(selectedPieceEl.id)];
         if (Board.checkifAnybodyWon()) {
        setGameMessage(
          'The game is over.'
        );

        return;
      }
        const tileIndex = Number(tileEl.id.replace('tile', ''));
        const tile = tiles[tileIndex];
         if (!piece || !tile)  {
        setGameMessage(
          'Invalid board square.'
        );

        return;
      }

        const moveType = tile.inRange(piece);

        // Invalid destination.
        if (moveType === 'wrong') {
          if (dom.gameMessage) {
            dom.gameMessage.textContent = 'Invalid move.';
          }
          return;
        }

        // Jumps exist, so regular moves are not allowed.
        if (Board.jumpexist && moveType !== 'jump') {
          if (dom.gameMessage) {
            dom.gameMessage.textContent = 'A jump is available. You must make a jump.';
          }
          return;
        }

        // Handle jump move.
        if (moveType === 'jump') {
          const captured = piece.opponentJump(tile);

          if (!captured) {
            if (dom.gameMessage) {
              dom.gameMessage.textContent = 'Invalid jump.';
            }
            return;
          }

          piece.move(tile);

          if (piece.canJumpAny()) {
            Board.continuousjump = true;

            clearSelectedPieces();
            piece.element.classList.add('selected');

            if (dom.gameMessage) {
              dom.gameMessage.textContent = 'Continue jumping with the same piece.';
            }

            return;
          }

          Board.changePlayerTurn();

          if (dom.gameMessage) {
            dom.gameMessage.textContent = '';
          }

          return;
        }

                // Handle regular move.
        if (moveType === 'regular' && !Board.jumpexist) {
          const moved = piece.move(tile);

          if (!moved) {
            if (dom.gameMessage) {
              dom.gameMessage.textContent = 'Invalid move.';
            }
            return;
          }

          clearSelectedPieces();

          // Switch turns.
          Board.changePlayerTurn();

          setGameMessage(
            `Player ${Board.playerTurn}'s turn.`
          );

          return;
        }

        // Anything that reaches this point
        // is not a supported legal move.
        setGameMessage(
          'Invalid move.'
        );
      }
    );

    syncControlsFromBoardState();

    setGameMessage(
      `Player ${Board.playerTurn}'s turn.`
    );
}