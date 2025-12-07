import {useState, useEffect} from "react";
import {Board, TurnIndicator, ResetButton, ToggleRandMovesButton, ToggleBestMoveButton} from "./components";
import createPyodideWorkerClient from './pyodideWorkerClient';
import "./App.css";

function App() {
  const [gameRunning, setGameRunning] = useState(false);
  const [currentTurn, setCurrentTurn] = useState(0);
  const [size, setSize] = useState(15);
  const [pyodideReady, setPyodideReady] = useState(false);
  const [initError, setInitError] = useState(null);

  const [generatingRandMoves, setGeneratingRandMoves] = useState(false);
  const [generatingSuccMoves, setGeneratingSuccMoves] = useState(false);

  // Stores the stones placed on the board.
  // 0: none; -1: black; 1: white;
  const [matrix, setMatrix] = useState(
    Array(size)
      .fill(0)
      .map(() => Array(size).fill(0))
  );

  useEffect(() => {
    async function initializePyodide() {
      // Initialize Pyodide inside a worker to avoid blocking the UI thread.
      try {
        console.log('[App] Creating worker client...');
        const client = createPyodideWorkerClient();
        
        console.log('[App] window.pyWorkerClient set for early error detection');
        window.pyWorkerClient = client;  // Set early so we can access it if things fail
        
        console.log('[App] Calling init...');
        const initResult = await Promise.race([
          client.init(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Init timeout after 60s')), 60000))
        ]);
        console.log('[App] Init complete:', initResult);
        
        console.log('[App] Creating board with size:', size);
        const boardResult = await client.createBoard(size);
        console.log('[App] Board created:', boardResult);
        
        console.log('[App] Setting board state, matrix:', matrix.length, 'x', matrix[0].length);
        await client.setBoard(matrix);
        console.log('[App] Board set');
        
        setPyodideReady(true);
        setGameRunning(true);
        setCurrentTurn(-1); // Enable tile CSS tile animations after loading pyodide
        console.log("✓ pyodide worker ready");
      } catch (err) {
        const errorMsg = err.message || String(err);
        console.error('✗ Failed to initialize Pyodide worker:', errorMsg);
        console.error('✗ Stack:', err.stack);
        setInitError(errorMsg);
      }
    }
    
    initializePyodide();
  }, []); // Remove dependencies to prevent infinite reloads

  return (
    <>
      <h1 className="title">Gomoku Board {pyodideReady ? '✓' : '⏳'}</h1>
      {initError && <div style={{color: 'red', padding: '10px', margin: '10px', border: '1px solid red'}}>Error: {initError}</div>}
      <div className="boardContainer"> 
        <TurnIndicator 
          currentTurn={currentTurn} 
          pyodideReady={pyodideReady} 
          gameRunning={gameRunning}/>
          <div className="menu">
            <ResetButton 
              size={size} 
              setMatrix={setMatrix} 
              pyodideReady={pyodideReady} 
              gameRunning={gameRunning} 
              setGameRunning={setGameRunning} 
              setCurrentTurn={setCurrentTurn}/>
            <ToggleRandMovesButton
              generatingRandMoves={generatingRandMoves}
              generatingSuccMoves={generatingSuccMoves}
              setGeneratingRandMoves={setGeneratingRandMoves}
            />
            <ToggleBestMoveButton
              generatingRandMoves={generatingRandMoves}
              generatingSuccMoves={generatingSuccMoves}
              setGeneratingSuccMoves={setGeneratingSuccMoves}
            />
          </div>  
        <Board 
          currentTurn={currentTurn} 
          setCurrentTurn={setCurrentTurn}
          size={size}
          matrix={matrix}
          setMatrix={setMatrix}
          pyodideReady={pyodideReady}
          gameRunning={gameRunning}
          setGameRunning={setGameRunning}
          generatingRandMoves={generatingRandMoves}
          generatingSuccMoves={generatingSuccMoves}
          />
      </div>
      
    </>
  );
}

export default App;
