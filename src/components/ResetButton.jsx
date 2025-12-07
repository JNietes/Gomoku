function ResetButton({
  size,
  setMatrix,
  pyodideReady,
  setGameRunning,
  setCurrentTurn
  }){

  async function handleClick() {
    const newMatrix = Array(size).fill(0).map(() => Array(size).fill(0));
    setMatrix(newMatrix);
    if (window.pyWorkerClient && pyodideReady) {
      try {
        await window.pyWorkerClient.run('board.reset_board()');
      } catch (err) {
        console.error('Failed to reset board in worker', err);
      }
    }
    setGameRunning(true);
    setCurrentTurn(-1);
  }

  return (
    <>
      <button className="resetButton"onClick={handleClick}>Reset Board</button>
    </>
  )
}

export default ResetButton;