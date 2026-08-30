// Calculates straight-line distance between two board
// coordinates. This is used to distinguish:
// 1 diagonal square = regular move
// 2 diagonal squares = jump
function dist(x1, y1, x2, y2) {
  return Math.sqrt(Math.pow((x1 - x2), 2) + Math.pow((y1 - y2), 2));
}

export function Piece(element, position, deps) {
    this.allowedtomove = true;
    this.element = element;
    this.position = position;
    this.player = Number(this.element.id) < 12 ? 1 : 2;
    this.king = false;

    this.makeKing = function () {
      this.king = true;

      // Give each player's king the appropriate image.
      if (this.player == 1) {
        this.element.style.backgroundImage = "url('/images/king1.png')";
      } else {
        this.element.style.backgroundImage = "url('/images/king2.png')";
      }

      this.element.classList.add('king');
    };

    this.move = function (tile) {
      if (!tile) return false;

      if (
        !Array.isArray(this.position) ||
        this.position.length != 2
      ) {
        return false;
      }

      this.element.classList.remove('selected', 'cpu-thinking');

      // Destination must exist and be empty.
      if (!deps.board.isValidPlacetoMove(tile.position[0], tile.position[1])) return false;

      // Normal pieces can only move forward.
      // Kings may move in either direction.
      if (this.player == 1 && this.king == false && tile.position[0] < this.position[0]) return false;
      if (this.player == 2 && this.king == false && tile.position[0] > this.position[0]) return false;

      // Clear previous board location.
      deps.board.board[this.position[0]][this.position[1]] = 0;

      // Occupy destination.
      deps.board.board[tile.position[0]][tile.position[1]] = this.player;

      // Update Piece model position.
      this.position = [tile.position[0], tile.position[1]];

      // Update visual DOM position.
      this.element.style.top = deps.board.dictionary[this.position[0]];
      this.element.style.left = deps.board.dictionary[this.position[1]];

      // KING ONLY ON OPPONENT'S BACK ROW
      if (!this.king && this.player == 1 && this.position[0] == 7) {
        this.makeKing();
      }

      if (!this.king && this.player == 2 && this.position[0] == 0) {
        this.makeKing();
      }

      return true;
    };

    // CHECK WHETHER THIS PIECE CAN JUMP ANYWHERE
    this.canJumpAny = function () {
      if (
        !Array.isArray(this.position) ||
        this.position.length != 2
      ) {
        return false;
      }

      return (
        this.canOpponentJump([this.position[0] + 2, this.position[1] + 2]) ||
        this.canOpponentJump([this.position[0] + 2, this.position[1] - 2]) ||
        this.canOpponentJump([this.position[0] - 2, this.position[1] + 2]) ||
        this.canOpponentJump([this.position[0] - 2, this.position[1] - 2])
      );
    };

    // CHECK WHETHER AN OPPONENT CAN BE JUMPED
    this.canOpponentJump = function (newPosition) {
      if (
        !Array.isArray(this.position) ||
        this.position.length != 2
      ) {
        return false;
      }

      if (
        !Array.isArray(newPosition) ||
        newPosition.length != 2
      ) {
        return false;
      }

      const dx = newPosition[1] - this.position[1];
      const dy = newPosition[0] - this.position[0];

      // Prevent normal pieces from jumping backward.
      // Kings may jump either direction.
      if (this.player == 1 && this.king == false && newPosition[0] < this.position[0]) return false;
      if (this.player == 2 && this.king == false && newPosition[0] > this.position[0]) return false;

      // Landing position must remain on board.
      if (newPosition[0] > 7 || newPosition[1] > 7 || newPosition[0] < 0 || newPosition[1] < 0) return false;

      // Jump must move exactly two rows and two columns.
      if (Math.abs(dx) != 2 || Math.abs(dy) != 2) return false;

      // Midpoint between start and destination.
      const tileToCheckx = this.position[1] + dx / 2;
      const tileToChecky = this.position[0] + dy / 2;

      // Landing square must be empty.
      if (!deps.board.isValidPlacetoMove(newPosition[0], newPosition[1])) return false;

      // Find the opponent piece being jumped.
      for (let pieceIndex in deps.pieces) {
        const otherPiece = deps.pieces[pieceIndex];

        if (!otherPiece) continue;

        if (
          !Array.isArray(otherPiece.position) ||
          otherPiece.position.length != 2
        ) {
          continue;
        }

        if (
          otherPiece.position[0] == tileToChecky &&
          otherPiece.position[1] == tileToCheckx &&
          this.player != otherPiece.player
        ) {
          return otherPiece;
        }
      }

      return false;
    };

    // EXECUTE CAPTURE
    this.opponentJump = function (tile) {
      if (!tile) return false;

      const pieceToRemove = this.canOpponentJump(tile.position);

      if (pieceToRemove) {
        pieceToRemove.remove();
        return true;
      }

      return false;
    };

    // REMOVE / CAPTURE PIECE
    this.remove = function () {
      if (
        !Array.isArray(this.position) ||
        this.position.length != 2
      ) {
        return false;
      }

      // Hide captured piece.
      this.element.style.display = 'none';
      this.element.classList.remove('selected', 'cpu-thinking', 'king');

      // Player 1 piece captured.
      // Player 2 receives the point.
      if (this.player == 1) {
        if (deps.dom.player2Element) {
          deps.dom.player2Element.insertAdjacentHTML('beforeend', "<div class='capturedPiece'></div>");
        }

        deps.board.score.player2 += 1;
      }

      // Player 2 piece captured.
      // Player 1 receives the point.
      if (this.player == 2) {
        if (deps.dom.player1Element) {
          deps.dom.player1Element.insertAdjacentHTML('beforeend', "<div class='capturedPiece'></div>");
        }

        deps.board.score.player1 += 1;
      }

      // Remove piece from board matrix.
      deps.board.board[this.position[0]][this.position[1]] = 0;

      // Empty position means captured.
      this.position = [];

      // CENTRALIZED WINNER DISPLAY
      if (typeof deps.board.updateWinnerDisplay === 'function') {
        deps.board.updateWinnerDisplay();
      } else {
        // Fallback for compatibility.
        const playerWon = deps.board.checkifAnybodyWon();

        if (playerWon && deps.dom.winnerElement) {
          deps.dom.winnerElement.textContent = 'Player ' + playerWon + ' wins!';
        }
      }

      return true;
    };
}

export function Tile(element, position, deps) {
    this.element = element;
    this.position = position;

    this.inRange = function (piece) {
      if (!piece) return 'wrong';

      if (
        !Array.isArray(piece.position) ||
        piece.position.length != 2
      ) {
        return 'wrong';
      }
    for (let k of deps.pieces) {
        if (!k) continue;
        if (
          !Array.isArray(k.position) || k.position.length != 2) {
          continue;
        }
        if (
          k.position[0] == this.position[0] && k.position[1] == this.position[1]) {
          return 'wrong';
        }
      }
      if (!piece.king && piece.player == 1 && this.position[0] < piece.position[0]) return 'wrong';
      if (!piece.king && piece.player == 2 && this.position[0] > piece.position[0]) return 'wrong';
      if (dist(this.position[0], this.position[1], piece.position[0], piece.position[1]) == Math.sqrt(2)) {
        return 'regular';
      }
      if (dist(this.position[0], this.position[1], piece.position[0], piece.position[1]) == 2 * Math.sqrt(2)) {
        return 'jump';
      }
      return 'wrong';
    };
}