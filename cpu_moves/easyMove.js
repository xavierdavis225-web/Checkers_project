export function chooseEasyMove(legalMoves) {
  if (
    !Array.isArray(legalMoves) ||legalMoves.length === 0) {
    return null;
  }
  const randomIndex = Math.floor(Math.random() * legalMoves.length);
  const selectedMove =legalMoves[randomIndex];
  return {
    moveId: selectedMove.moveId,provider: 'easy-random',fallback: false};
}
