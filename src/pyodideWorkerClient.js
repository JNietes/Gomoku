// src/pyodideWorkerClient.js
// Minimal client wrapper for the worker at /pyodideWorker.js

export function createPyodideWorkerClient(workerPath = null) {
  // Use BASE_URL to correctly resolve worker path in subdirectories
  if (!workerPath) {
    const base = import.meta.env.BASE_URL || '/';
    workerPath = `${base}pyodideWorker.js`;
  }
  console.log('[Client] Creating worker at:', workerPath);
  const worker = new Worker(workerPath);
  let nextId = 1;
  const pendingRequests = {};

  worker.onmessage = (event) => {
    const { id, result, error } = event.data;
    console.log('[Client] Received message, id:', id, 'error:', error, 'result type:', typeof result);
    if (pendingRequests[id]) {
      if (error) {
        console.error('[Client] Promise rejected with error:', error);
        pendingRequests[id].reject(new Error(error));
      } else {
        console.log('[Client] Promise resolved with result');
        pendingRequests[id].resolve(result);
      }
      delete pendingRequests[id];
    } else {
      console.warn('[Client] Received message for unknown id:', id);
    }
  };

  worker.onerror = (event) => {
    console.error('[Client] Worker error:', event.message, event.filename, event.lineno);
  };

  function sendCommand(command, args = {}) {
    return new Promise((resolve, reject) => {
      const id = nextId++;
      console.log('[Client] Sending command:', command, 'with args:', args, 'id:', id);
      pendingRequests[id] = { resolve, reject };
      worker.postMessage({ id, command, args });
    });
  }

  return {
    init: () => sendCommand('init', {}),
    createBoard: (size) => sendCommand('createBoard', { size }),
    setBoard: (matrix) => sendCommand('setBoard', { matrix }),
    setGlobals: (pairs) => sendCommand('setGlobals', pairs),
    placeStone: (color, row, col) => sendCommand('placeStone', { color, row, col }),
    placeStoneRandom: (color) => sendCommand('placeStoneRandom', { color }),
    getBestMove: (color, depth) => sendCommand('getBestMove', { color, depth }),
    run: (code) => sendCommand('run', { code }),
    terminate: () => worker.terminate(),
  };
}

export default createPyodideWorkerClient;
