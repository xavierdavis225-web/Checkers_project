
// Hard heuristic CPU: score all legal moves and choose from the best-scoring options.
export function chooseHardHeuristicMove(legalMoves) {
 if (
    !Array.isArray(legalMoves) || legalMoves.length === 0
  ) {
    return null; 
  }
    const scoredMoves = legalMoves.map(
    function (move) {let score = 0;if (move.type === 'jump') {
        score += 100;
      }
if (
        move.piece && move.target
      ) {
        const player = move.piece.player;
        // If player information exists, use it.
        if (
          player === 1 && move.target.row === 7) {
          score += 50;
        }
        if (
          player === 2 && move.target.row === 0) {
          score += 50;
        }
        // Our CPU is Player 2.
        // The current frontend move payload may not
        // include piece.player, so explicitly reward
        // reaching row 0 for non-king CPU pieces.
        if (
          player === undefined && move.piece.king === false && move.target.row === 0) {
          score += 50;
        }
      }
      if (move.target) {
        const column = move.target.col;
        // Central columns are generally more flexible
        // than edge squares.
        if (
          column === 3 || column === 4
        ) { score += 5;
        } else if (column === 2 || column === 5) {
          score += 3;
        }
      }
      // Player 2 travels toward row 0.
      // Prefer moves that advance the CPU toward
      // its promotion row.
      if (
        move.piece && move.target && move.piece.king === false) {
        const progress = move.piece.row - move.target.row;
        if (progress > 0) {score += progress;}
      }
      return {move,score};
    }
  );
  const highestScore = Math.max(...scoredMoves.map(function (entry) {
          return entry.score;
        }
      )
    );
    const bestMoves = scoredMoves.filter(
      function (entry) {
        return (entry.score === highestScore);
      }
    );
     const selectedEntry = bestMoves[
      Math.floor(Math.random() * bestMoves.length)];
  if (!selectedEntry) {
    return null;
  }
  return {
    moveId:selectedEntry.move.moveId,
    provider:'hard-heuristic',fallback:true};
}
