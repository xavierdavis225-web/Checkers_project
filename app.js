import 'dotenv/config';

import path from 'node:path';
import { promises as fs } from 'node:fs';
import { fileURLToPath } from 'node:url';

import express from 'express';
import { resolveCpuMove } from './cpu_moves/index.js';

const app = express();
const PORT = process.env.PORT || 3001;

const __filename = fileURLToPath(import.meta.url);
const rootDir = path.dirname(__filename);
const savesDir = path.join(rootDir, 'data');
const twoDGameSavePath = path.join(savesDir, '2d-game-save.json');

// Simple throttle: one CPU move request at a time to avoid rate-limit hammering
let cpuMoveInProgress = false;
const cpuMoveQueue = [];

async function processCpuMoveQueue() {
// A CPU request is already running.
  if (cpuMoveInProgress) {
    return;
  }
  // Nothing is waiting.
  if (cpuMoveQueue.length === 0) {
    return;
  }
  // Pull the oldest queued request.
  const queuedRequest =
    cpuMoveQueue.shift();
  cpuMoveInProgress = true;
  try {
    await queuedRequest.handler(queuedRequest.req,queuedRequest.res);
  } catch (error) {

    console.error('[CPU_QUEUE] Request failed:', error);
    // Avoid attempting a second response if
    // the route already sent something.
    if (
      !queuedRequest.res.headersSent
    ) {
      queuedRequest.res
        .status(500)
        .json({
    error:'CPU move request failed.'
        });
    }
  } finally {
    cpuMoveInProgress = false;
    // Continue processing any requests
    // waiting behind this one.
    processCpuMoveQueue();
  }
}

function withThrottle(handler) {
	return (req, res) => {
	 cpuMoveQueue.push({handler, req, res});
    processCpuMoveQueue();
  };
}

async function ensureSavesDirectory() {
 await fs.mkdir(
    savesDir, {recursive: true}
  );
}

function isValid2dGameState(state) {
if ( !state || typeof state !== 'object' || Array.isArray(state)) {
    return false;
  }
  if (!Array.isArray(state.board) ||state.board.length !== 8) {
    return false;
  }
    for (const row of state.board) {
    if (!Array.isArray(row) || row.length !== 8) {
      return false;
    }
    for (const cell of row) {
      if (
        cell !== 0 &&
        cell !== 1 &&
        cell !== 2
      ) {
        return false;
      }
    }
  }
if (!Array.isArray(state.pieces)) {
    return false;
  }
  // Standard game contains 24 pieces.
  if (state.pieces.length !== 24) {
    return false;
  }
 for (const piece of state.pieces) {
    if (
      !piece ||
      typeof piece !== 'object'
    ) {
      return false;
    }
    if (
      !Array.isArray(piece.position)
    ) {
      return false;
    }
    // Captured piece.
    if (piece.position.length === 0) {
      continue;
    }
    // Active piece must have [row, column].
    if (piece.position.length !== 2) {
      return false;
    }
    const row =
      Number(piece.position[0]);
    const column =
      Number(piece.position[1]);
    if (
      !Number.isInteger(row) ||!Number.isInteger(column) ||
      row < 0 ||
      row > 7 ||
      column < 0 ||
      column > 7
    ) {
      return false;
    }
  }
if (state.score !== undefined &&(!state.score ||typeof state.score !== 'object' ||Array.isArray(state.score))) {
    return false;
  }
  // Validate score values if present.
  if (state.score) {
    if (!Number.isFinite(state.score.player1) ||!Number.isFinite(state.score.player2)) {
      return false;
    }
  } 
  if (
    state.playerTurn !== undefined &&
    state.playerTurn !== 1 &&
    state.playerTurn !== 2
  ){
    return false;
  }
  return true;
}

// Parse JSON bodies up to 1 MB.
app.use(express.json({ limit: '1mb' }));

// Serve all project static files under /checkers (script, styles, images, favicons).
app.use(express.static(path.join(rootDir, "public")));

app.get('/checkers', (req, res) => {
	res.redirect('/checkers/2d');
});

app.get('/checkers/2d', (req, res) => {
	res.sendFile(path.join(rootDir, "views", "index.html"));
});

app.get('/checkers/3d', (req, res) => {
	// Send the 3D game HTML file.
	return res.sendFile(path.join(rootDir, "views", "3d.html"));
});

app.get('/api/checkers/2d/save', async (req, res) => {
try {
const fileContents =
        await fs.readFile(twoDGameSavePath,'utf8');
      const payload =JSON.parse(fileContents);
      if (
        !payload ||!isValid2dGameState(payload.state)
      ) {
        console.error('[SAVE_LOAD] Invalid save data found on disk.');
        return res.status(500).json({error:'Saved game data is invalid.'});
      }
      return res.json(payload);} 
	catch (error) {
      // No save file has been created yet.
      if (error && error.code === 'ENOENT') {
        return res.status(404).json({
        error:'No saved game was found.'
	});
      }
      console.error('[SAVE_LOAD] Failed reading save:',
        error
      );
      return res.status(500).json({
          error:
            'Unable to load saved game.'
        });
    }
  }
);
app.post('/api/checkers/2d/save', async (req, res) => {
    const state =req.body ? req.body.state : null;
	// Validate before touching filesystem.
    if (
      !isValid2dGameState(state)
    ) {
      return res.status(400).json({
          error:
            'Invalid game state.'
});
	}
	const stateToSave = {...state,savedAt:new Date().toISOString()};
    const payload = {state: stateToSave};
    try {
	  await ensureSavesDirectory();
      await fs.writeFile(twoDGameSavePath,JSON.stringify(payload,null,2),
        'utf8'
      );
      console.log(
        '[SAVE] 2D game saved at %s',stateToSave.savedAt
      );
      return res.status(201).json(payload);
    } catch (error) {
      console.error(
        '[SAVE] Failed writing game state:',error
      );
      return res.status(500).json({
          error:'Unable to save game.'
        });
    }
  }
);

app.post('/api/checkers/2d/cpu-move', withThrottle(async (req, res) => {
const {state,legalMoves,difficulty} = req.body || {};
if (
    !isValid2dGameState(state)
      ) {
        return res.status(400).json({
        error:'Invalid game state.'
          });
      }
if (
        !Array.isArray(legalMoves) ||legalMoves.length === 0) {
        return res.status(400).json({
            error:'legalMoves must contain at least one move.'
          });
      }
	  const moveIds =new Set();
      for (const move of legalMoves) {
        if (!move ||typeof move !== 'object') {
          return res.status(400).json({
              error:'Invalid legal move.'
            });
        }
        if (
          !Number.isInteger(move.moveId)
        ) {
          return res.status(400).json({
              error:'Every legal move must have an integer moveId.'
            });
        }
        // Duplicate move IDs would make CPU responses
        // ambiguous.
        if (
          moveIds.has(move.moveId)
        ) {
          return res.status(400).json({
              error:'Legal move IDs must be unique.'
            });
        }
        moveIds.add(move.moveId);
        if (!move.piece ||!move.target
        ) {
          return res.status(400).json({
              error:'Each legal move must contain piece and target coordinates.'
            });
        }
        const coordinates = [
          move.piece.row,move.piece.col,move.target.row,move.target.col
        ];
        if (
          !coordinates.every(function (value) {
              return (
                Number.isInteger(value) && value >= 0 && value <= 7);
            }
          )
        ) {
          return res.status(400).json({
              error:'Legal move coordinates must be board positions from 0 through 7.'
            });
        }
        if (move.type !== 'regular' && move.type !== 'jump'
        ) {
          return res.status(400).json({
              error:'Legal move type must be regular or jump.'
            });
        }
      }
const normalizedDifficulty = difficulty === 'hard' ? 'hard' : 'easy';
      try {
		const result =
          await resolveCpuMove({state,legalMoves,difficulty:
              normalizedDifficulty,apiKey:process.env.GEMINI_API_KEY
          });
        if (!result) {
throw new Error('CPU resolver returned no move.');
        }
if (
          Number.isInteger(result.moveId)
        ) {
          if (!moveIds.has(result.moveId)
          ) {
            throw new Error('CPU resolver returned an unknown moveId.');
          }
          return res.json({moveId:result.moveId,provider:
              result.provider ||'unknown',fallback:
              Boolean(result.fallback)
          });
        }
		const selectedMove = result.move;
        if (
          selectedMove && Array.isArray(selectedMove.from) &&
          Array.isArray(selectedMove.to) && selectedMove.from.length === 2 && selectedMove.to.length === 2) {
          // Gemini must choose one of the moves
          // the server was told is legal.
          const matchingMove = legalMoves.find(function (legalMove) {
			return (
                  legalMove.piece.row === selectedMove.from[0] &&
                  legalMove.piece.col === selectedMove.from[1] &&
				  legalMove.target.row === selectedMove.to[0] &&
                  legalMove.target.col === selectedMove.to[1]
                );
              }
            );
          if (!matchingMove) { throw new Error('CPU resolver selected a move that is not legal.');
          }
          return res.json({
			 move: {
              from:selectedMove.from,to:selectedMove.to
            },
            provider:result.provider || 'unknown',
            fallback:
              Boolean(result.fallback)
          });
        }
        throw new Error('CPU resolver returned an invalid move.');
      } catch (error) {console.error('[CPU_API] Failed:',error);
        return res.status(502).json({
            error:error && error.message ? error.message : 'Unable to generate CPU move.'
          });
      }
}));

app.get('/', (req, res) => {
	return res.redirect('/checkers/2d');
});

app.listen(PORT, () => {
	console.log(`Server is running on http://localhost:${PORT}`);
	console.log(`2D game: http://localhost:${PORT}/checkers/2d`);
    console.log(`3D game: http://localhost:${PORT}/checkers/3d`);
    console.log('Gemini API key:',process.env.GEMINI_API_KEY?'configured': 'not configured');
});