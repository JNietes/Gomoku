function Tile({
  index,
  element,
  matrix,
  setMatrix,
  currentTurn,
  setCurrentTurn,
  pyodideReady,
  gameRunning,
  setGameRunning,
  generatingRandMoves,
  generatingSuccMoves
  }){
    
  // These are the coordinates of a node that is clicked
  const row = index.split(",")[0];
  const col = index.split(",")[1];

  let colorClass = "";
  let currentColor = "";

  if (currentTurn == -1) {
    colorClass = "blackTurn";
    currentColor = "Black";
  }

  if (currentTurn == 1) {
    colorClass = "whiteTurn";
    currentColor = "White";
  }

  if (!gameRunning) {
    colorClass = "deadTile"; // Dead, as in not animated
  }

  if (element == -1) {
    colorClass = "blackStone";
  }

  if (element == 1) {
    colorClass = "whiteStone";
  }

  async function printBoard() {
    if (!pyodideReady || !window.pyWorkerClient) return;
    await window.pyWorkerClient.run('board.print_board()');
  }

  async function printMoves() {
    if (!pyodideReady || !window.pyWorkerClient) return;
    await window.pyWorkerClient.run('board.print_moves()');
  }

  async function detectWin() {
    if (!pyodideReady || !window.pyWorkerClient) return false;
    const someoneWon = await window.pyWorkerClient.run('board.detect_winner()');
    return !!someoneWon;
  }

  async function placeStone(colorInt) {
    if (!pyodideReady || !window.pyWorkerClient) return;
    const newMatrix = await window.pyWorkerClient.placeStone(parseInt(colorInt), parseInt(row), parseInt(col));
    if (newMatrix) setMatrix(newMatrix);
  }

  async function randomlyPlaceStone(colorInt) {
    if (!pyodideReady || !window.pyWorkerClient) return;
    const newMatrix = await window.pyWorkerClient.placeStoneRandom(parseInt(colorInt));
    if (newMatrix) setMatrix(newMatrix);
  }

  async function placeSuccMove(colorInt) {
    if (!pyodideReady || !window.pyWorkerClient) return;
    const code = `board.place_best_move(${parseInt(colorInt)}); board.get_board()`;
    const newMatrix = await window.pyWorkerClient.run(code);
    if (newMatrix) setMatrix(newMatrix);
  }

  async function handleClick() {
    const client = window.pyWorkerClient;
    if (!gameRunning || !pyodideReady || !client) return;
    if (matrix[row][col] !== 0) return;

    const playerColor = currentTurn;

    // place player's stone
    await placeStone(playerColor);
    const playerWon = await detectWin();
    if (playerWon) {
      setGameRunning(false);
      return;
    }

    const opponentColor = -playerColor;

    if (generatingRandMoves) {
      await randomlyPlaceStone(opponentColor);
      const opponentWon = await detectWin();
      if (opponentWon) {
        setCurrentTurn(opponentColor);
        setGameRunning(false);
        return;
      }
      setCurrentTurn(opponentColor);
    } else if (generatingSuccMoves) {
      await placeSuccMove(opponentColor);
      const opponentWon = await detectWin();
      if (opponentWon) {
        setCurrentTurn(opponentColor);
        setGameRunning(false);
        return;
      }
      setCurrentTurn(opponentColor);
    } else {
      // swap turns
      setCurrentTurn(opponentColor);
    }

    await printMoves();
  }

  return <button className={colorClass} onClick={handleClick}></button>;
}

export default Tile;
