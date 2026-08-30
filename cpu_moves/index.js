import { chooseEasyMove } from './easyMove.js';
import { chooseHardHeuristicMove } from './hardHeuristicMove.js';
import { chooseGeminiMove } from './geminiMove.js';

export async function resolveCpuMove({
  state,
  legalMoves,
  difficulty,
  apiKey
}) {
  if (!Array.isArray(legalMoves) || legalMoves.length === 0) {
    throw new Error('CPU resolver requires at least one legal move.');
  }

  const normalizedDifficulty =
    difficulty === 'hard'
      ? 'hard'
      : 'easy';

  // EASY MODE
  if (normalizedDifficulty === 'easy') {
    const easyMove = chooseEasyMove(legalMoves);

    if (!easyMove) {
      throw new Error('Easy CPU could not select a move.');
    }

    console.debug(
      '[CPU] difficulty=easy provider=%s moveId=%s',
      easyMove.provider || 'easy-random',
      easyMove.moveId
    );

    return easyMove;
  }

  // HARD MODE - TRY GEMINI FIRST
  try {
    const geminiMove = await chooseGeminiMove({
      state,
      legalMoves,
      apiKey
    });

    if (!geminiMove) {
      throw new Error('Gemini did not return a move.');
    }

    console.debug(
      '[CPU] difficulty=hard provider=gemini move=%o',
      geminiMove
    );

    return {
      move: {
        from: geminiMove.from,
        to: geminiMove.to
      },
      provider: 'gemini',
      fallback: false
    };

  } catch (error) {
    // HARD MODE FALLBACK
    console.warn(
      '[CPU] Gemini unavailable. Falling back to heuristic:',
      error.message
    );

    const fallbackMove =
      chooseHardHeuristicMove(legalMoves);

    if (!fallbackMove) {
      throw new Error('Hard CPU could not select a fallback move.');
    }

    console.debug(
      '[CPU] difficulty=hard provider=%s fallback=true moveId=%s',
      fallbackMove.provider || 'hard-heuristic',
      fallbackMove.moveId
    );

    return {
      moveId: fallbackMove.moveId,
      provider: fallbackMove.provider || 'hard-heuristic',
      fallback: true
    };
  }
}