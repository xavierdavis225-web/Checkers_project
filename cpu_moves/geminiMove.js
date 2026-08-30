import {GoogleGenAI} from '@google/genai';

// Convert the board state object into a readable 8x8 text board for the Gemini prompt.
function buildBoardString(state) {
  const board = Array.isArray(state?.board)
    ? state.board.map((row) => (Array.isArray(row) ? row.slice(0, 8) : [0, 0, 0, 0, 0, 0, 0, 0]))
    : [];

  const kings = new Set();
  if (Array.isArray(state?.pieces)) {
    for (const piece of state.pieces) {
      if (!piece || !piece.king || !Array.isArray(piece.position) || piece.position.length !== 2) continue;
      const [row, col] = piece.position;
      if (Number.isInteger(row) && Number.isInteger(col) && row >= 0 && row < 8 && col >= 0 && col < 8) {
        kings.add(`${row},${col}`);
      }
    }
  }

  return board
    .map((row, rowIndex) => row
      .map((cell, colIndex) => {
        const isKing = kings.has(`${rowIndex},${colIndex}`);
        if (cell === 1) return isKing ? 'WK' : 'W';
        if (cell === 2) return isKing ? 'BK' : 'B';
        return '.';
      })
      .join(' '))
    .join('\n');
}

// Build the plain-language prompt that asks Gemini for the next black move.
function buildPrompt(state,legalMoves) {
 const boardString =
    buildBoardString(state);
  // Convert legal moves into a compact format
  // that Gemini can choose from.
  const legalMoveString =legalMoves.map(function (move) {
        return (`moveId ${move.moveId}: ` +`[${move.piece.row},${move.piece.col}] -> ` +`[${move.target.row},${move.target.col}] ` +`(${move.type})`);
      })
      .join('\n');

  return `
  You are playing simplified Checkers as Black.

Black is Player 2 and moves toward row 0.
White is Player 1 and moves toward row 7.

Board coordinates are [row,column].
Rows and columns range from 0 through 7.

Board symbols:
W = White piece
WK = White king
B = Black piece
BK = Black king
. = empty square

Current board:
${boardString}

These are the ONLY legal moves available to you:
${legalMoveString}

Choose the strongest move from the legal move list.

Prefer, in this order:
1. Capturing an opponent piece.
2. Becoming a king.
3. Avoiding obvious immediate captures.
4. Improving board position.

Do not invent a move that is not in the supplied legal move list.

Return ONLY valid JSON in exactly this shape:

{"from":[row,column],"to":[row,column]}

Do not include Markdown.
Do not include a code block.
Do not include commentary.
Do not include any additional properties.
`.trim();
}
function cleanJsonResponse(text) {
  if (typeof text !== 'string') {
    return '';
  }

  let cleaned =text.trim();
  // Gemini may occasionally return:
  //
  // ```json
  // {...}
  // ```
  //
  // even when explicitly told not to.
  cleaned = cleaned.replace(/^```(?:json)?\s*/i,'');
  cleaned = cleaned.replace(/\s*```$/,'');
  return cleaned.trim();
}
function isValidCoordinatePair(
  coordinates
) {
  return (
    Array.isArray(coordinates) && coordinates.length === 2 && Number.isInteger(coordinates[0]) &&
Number.isInteger(coordinates[1]) &&
    coordinates[0] >= 0 &&
    coordinates[0] <= 7 &&
    coordinates[1] >= 0 &&
    coordinates[1] <= 7
  );
}
// Call Gemini with the current board state and return the move coordinates it suggests.
export async function chooseGeminiMove({ state, legalMoves, apiKey }) {
  if (
    typeof apiKey !== 'string' || apiKey.trim() === ''
  ) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  if (
    !state || typeof state !== 'object'
  ) {
    throw new Error('A valid game state is required for Gemini.');
  }
  if (
    !Array.isArray(legalMoves) || legalMoves.length === 0) {
    throw new Error('At least one legal move is required for Gemini.');
  }
  const prompt =
    buildPrompt(state,legalMoves);
  if (
    typeof responseText !== 'string' || responseText.trim() === ''
  ) {
    throw new Error('Gemini returned an empty response.');
  } 
   const cleanedResponse = cleanJsonResponse(responseText); 
   let parsedMove;
  try {
    parsedMove = JSON.parse(cleanedResponse);
  } catch (error) {
    throw new Error('Gemini returned invalid JSON.');}
    if (
    !parsedMove || typeof parsedMove !== 'object' ||
    !isValidCoordinatePair(
    parsedMove.from) ||
    !isValidCoordinatePair(
      parsedMove.to)
  ) {
    throw new Error('Gemini returned an invalid move format.');
  }  
const legalMove =
    legalMoves.find(function (move) {
        return (
          move.piece.row === parsedMove.from[0] &&
          move.piece.col === parsedMove.from[1] &&
          move.target.row === parsedMove.to[0] &&
          move.target.col === parsedMove.to[1]);
      }
    );
  if (!legalMove) {
    throw new Error('Gemini selected a move that is not in the legal move list.');
  }
  // Return only the shape expected by
  // cpu_moves/index.js.
  const ai =
  new GoogleGenAI({
    apiKey:
      process.env.GEMINI_API_KEY
  });

const response =
  await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt
  });

console.log(response.text);
  return {
    from: [parsedMove.from[0],parsedMove.from[1]],
    to: [parsedMove.to[0],parsedMove.to[1]]
  };
}


 async function listModels(client) {
     try {
       // Fetch the list of models
       const response = await client.models.list();
       console.log("Available Models:");
       const models = response.pageInternal;
       // The response contains a 'models' array
       models.forEach((model) => {
         console.log(`- Name: ${model.name}`);
         console.log('----------------------------');
       });

     } catch (error) {
         console.error("Error fetching models:", error);
     }
 }