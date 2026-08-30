export const SAVE_STORAGE_KEY = 'checkers2d.savedGame.v1';

export function createInitialBoard() {
  return [
    // Row 0
    [0, 1, 0, 1, 0, 1, 0, 1],
    // Row 1
    [1, 0, 1, 0, 1, 0, 1, 0],
    // Row 2
    [0, 1, 0, 1, 0, 1, 0, 1],
    // Row 3
    [0, 0, 0, 0, 0, 0, 0, 0],
    // Row 4
    [0, 0, 0, 0, 0, 0, 0, 0],
    // Row 5
    [2, 0, 2, 0, 2, 0, 2, 0],
    // Row 6
    [0, 2, 0, 2, 0, 2, 0, 2],
    // Row 7
    [2, 0, 2, 0, 2, 0, 2, 0]
  ];
}
