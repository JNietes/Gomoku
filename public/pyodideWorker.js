// public/pyodideWorker.js
// Simple classic worker that loads Pyodide from CDN using importScripts

console.log('[Worker] Worker script loaded');

let pyodide = null;

self.onmessage = async (event) => {
  const { id, command, args } = event.data;
  console.log('[Worker] Received message with command:', command, 'id:', id);

  try {
    if (command === 'init') {
      console.log('[Worker] Starting Pyodide init...');
      try {
        // Load Pyodide via CDN
        console.log('[Worker] About to call importScripts');
        importScripts('https://cdn.jsdelivr.net/pyodide/v0.28.2/full/pyodide.js');
        console.log('[Worker] importScripts complete');
      } catch (importErr) {
        console.error('[Worker] importScripts failed:', importErr.message);
        throw new Error(`Failed to import Pyodide: ${importErr.message}`);
      }
      
      try {
        pyodide = await loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.28.2/full/' });
        console.log('[Worker] Pyodide loaded');
      } catch (loadErr) {
        console.error('[Worker] loadPyodide failed:', loadErr.message);
        throw new Error(`Failed to load Pyodide: ${loadErr.message}`);
      }
      
      try {
        await pyodide.loadPackage(['numpy']);
        console.log('[Worker] Numpy loaded');
      } catch (numpyErr) {
        console.error('[Worker] numpy load failed:', numpyErr.message);
        throw new Error(`Failed to load numpy: ${numpyErr.message}`);
      }

      // Fetch and load script.py - Note: this runs in worker context
      let scriptUrl = args.scriptUrl;
      if (!scriptUrl) {
        scriptUrl = './python/script.py';
      }
      console.log('[Worker] Fetching script from:', scriptUrl);
      const resp = await fetch(scriptUrl);
      if (!resp.ok) throw new Error(`Failed to fetch ${scriptUrl}: ${resp.status}`);
      const code = await resp.text();
      console.log('[Worker] Script fetched, length:', code.length);
      
      pyodide.FS.writeFile('/home/pyodide/script.py', code);
      console.log('[Worker] Script written to FS');
      await pyodide.runPythonAsync('import script; board = None');
      console.log('[Worker] Script imported, board initialized to None');

      self.postMessage({ id, result: 'init-complete' });
      console.log('[Worker] init message sent');
    }
    else if (command === 'createBoard') {
      const { size } = args;
      console.log('[Worker] Creating board with size:', size);
      await pyodide.runPythonAsync(`board = script.GomokuBoard(${size})`);
      console.log('[Worker] Board created');
      const boardState = await pyodide.runPythonAsync('board.get_board()');
      const boardJs = boardState.toJs();
      console.log('[Worker] Board state retrieved');
      self.postMessage({ id, result: boardJs });
    }
    else if (command === 'setBoard') {
      const { matrix } = args;
      await pyodide.globals.set('matrix', matrix);
      await pyodide.runPythonAsync('board.set_board(matrix)');
      self.postMessage({ id, result: 'board-set' });
    }
    else if (command === 'setGlobals') {
      const pairs = args;
      for (const k in pairs) {
        await pyodide.globals.set(k, pairs[k]);
      }
      self.postMessage({ id, result: 'globals-set' });
    }
    else if (command === 'placeStone') {
      const { color, row, col } = args;
      const result = await pyodide.runPythonAsync(`board.place_stone(${color}, ${row}, ${col}); board.get_board()`);
      self.postMessage({ id, result: result.toJs() });
    }
    else if (command === 'placeStoneRandom') {
      const { color } = args;
      const result = await pyodide.runPythonAsync(`board.place_stone_randomly(${color}); board.get_board()`);
      self.postMessage({ id, result: result.toJs() });
    }
    else if (command === 'getBestMove') {
      const { color, depth } = args;
      const result = await pyodide.runPythonAsync(`board.get_best_move(${color}, ${depth})`);
      self.postMessage({ id, result: result.toJs() });
    }
    else if (command === 'run') {
      const { code } = args;
      console.log('[Worker] Running code:', code);
      const result = await pyodide.runPythonAsync(code);
      console.log('[Worker] Code result type:', typeof result, 'has toJs:', !!result?.toJs);
      let jsResult;
      if (result !== null && result !== undefined) {
        if (typeof result.toJs === 'function') {
          jsResult = result.toJs();
        } else if (typeof result === 'object') {
          // Already a JS object
          jsResult = result;
        } else {
          jsResult = result;
        }
      } else {
        jsResult = result;
      }
      console.log('[Worker] Sending result');
      self.postMessage({ id, result: jsResult });
    }
    else {
      throw new Error(`Unknown command: ${command}`);
    }
  } catch (error) {
    console.error('[Worker] Error in command', command, ':', error);
    console.error('[Worker] Stack:', error.stack);
    self.postMessage({ id, error: error.message + (error.stack ? '\n' + error.stack : '') });
  }
};
