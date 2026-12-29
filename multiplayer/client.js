import { BUILD, VERSION, TICK_RATE } from './protocol.js';

// Server time = local performance.now() + offsetMs. Prefer the sample with
// the least queueing. Do not adjust the OS clock or trust wall-clock dates.
export function clockSample(start, received, sent, end) {
  return {
    rttMs: Math.max(0, (end - start) - (sent - received)),
    offsetMs: ((received - start) + (sent - end)) / 2
  };
}

// Native browser / Node WebSocket. No connection until explicitly requested.
export function connect(url, { timeoutMs = 5000, onEvent, signal } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('CANCELLED'));
    const socket = new WebSocket(url);
    let welcome, nextId = 0, pending, timer;
    const closed = new Promise(done => socket.addEventListener('close', done, { once: true }));
    function fail(reason) {
      clearTimeout(timer);
      const error = new Error(reason);
      reject(error);
      pending?.reject(error);
      pending = null;
      if (socket.readyState < WebSocket.CLOSING) socket.close();
    }
    const arm = () => { timer = setTimeout(() => fail('TIMEOUT'), timeoutMs); };
    arm();
    socket.addEventListener('error', () => fail('CONNECTION_ERROR'));
    const cancel = () => fail('CANCELLED');
    signal?.addEventListener('abort', cancel, { once: true });
    socket.addEventListener('close', event => {
      signal?.removeEventListener('abort', cancel);
      fail(event.reason || 'DISCONNECTED');
    });
    socket.addEventListener('open', () => {
      if (signal?.aborted) return;
      socket.send(JSON.stringify({ v: VERSION, type: 'hello', build: BUILD }));
    });
    socket.addEventListener('message', event => {
      if (signal?.aborted) return;
      const end = performance.now();
      let msg;
      try { msg = JSON.parse(event.data); }
      catch { return fail('BAD_JSON'); }
      if (msg?.type === 'error') {
        onEvent?.(msg);
        return fail(msg.code);
      }
      if (msg?.v !== VERSION) return fail('VERSION_MISMATCH');
      if (!welcome) {
        if (msg.type !== 'welcome' || msg.build !== BUILD || msg.tickRate !== TICK_RATE ||
            !msg.connectionId) return fail('INVALID_WELCOME');
        clearTimeout(timer);
        welcome = msg;
        resolve({ welcome, ping, send, closed, close() { socket.close(1000); return closed; } });
        return;
      }
      if (['joined', 'roomState', 'roomError', 'left', 'simulation', 'snapshot', 'simulationEnd', 'manifest', 'result', 'rematchState', 'queueState'].includes(msg.type)) {
        onEvent?.(msg);
        return;
      }
      if (msg.type !== 'pong' || !pending || msg.id !== pending.id ||
          msg.clientSentMs !== pending.start || !Number.isFinite(msg.receivedMs) ||
          !Number.isFinite(msg.sentMs) || msg.sentMs < msg.receivedMs) return fail('INVALID_PONG');
      clearTimeout(timer);
      pending.resolve({ ...clockSample(pending.start, msg.receivedMs, msg.sentMs, end), serverTick: msg.serverTick });
      pending = null;
    });
    function send(type, fields = {}) {
      if (socket.readyState !== WebSocket.OPEN || signal?.aborted) return false;
      socket.send(JSON.stringify({ ...fields, v: VERSION, type }));
      return true;
    }
    function ping() {
      if (socket.readyState !== WebSocket.OPEN) return Promise.reject(new Error('DISCONNECTED'));
      if (pending) return Promise.reject(new Error('PING_PENDING'));
      return new Promise((resolve, reject) => {
        const start = performance.now(), id = ++nextId;
        pending = { id, start, resolve, reject };
        arm();
        socket.send(JSON.stringify({ v: VERSION, type: 'ping', id, sentMs: start }));
      });
    }
  });
}

export async function sampleClock(client, onFirst) {
  let best;
  for (let i = 0; i < 5; i++) {
    const sample = await client.ping();
    if (i === 0) onFirst?.(sample);
    if (!best || sample.rttMs < best.rttMs) best = sample;
  }
  return best;
}

// Only an explicit create/join can open a new seat. Never replay a command
// after reconnecting: the authoritative room snapshot replaces pending edits.
export function createLobbyClient(url, {
  healthURL = null,
  onEvent = () => {}, onStatus = () => {}, onPing = () => {}, syncClock = false, timeoutMs = 5000, graceMs = 15000
} = {}) {
  let attempt, link, token, retryTimer, responseTimer, deadlineTimer, delay;

  function stop(status) {
    clearTimeout(retryTimer);
    clearTimeout(responseTimer);
    clearTimeout(deadlineTimer);
    deadlineTimer = undefined;
    pingMs = null;
    token = null;
    attempt?.abort();
    link = attempt = null;
    onStatus(status);
  }

  function receive(message) {
    if (message.type === 'queueState') {
      clearTimeout(responseTimer);
      onStatus('connected');
    }
    if (message.type === 'joined') {
      clearTimeout(responseTimer);
      clearTimeout(deadlineTimer);
      deadlineTimer = undefined;
      token = message.token;
      onStatus('connected');
      onEvent({ v: VERSION, type: 'joined', playerId: message.playerId });
      return;
    }
    if (message.type === 'left') stop('closed');
    else if (message.type === 'error') stop('offline');
    else if (message.type === 'roomError') {
      if (deadlineTimer || message.code === 'RESUME_FAILED') stop('expired');
      else if (!token || message.code === 'NOT_IN_ROOM') stop('closed');
    }
    onEvent(message);
  }

  let offset = 0, pingMs = null;
  // Publish a usable estimate immediately for quick starts and resumed seats.
  // Keep the best initial measurement, then reject spikes and track slow drift.
  async function monitor(connection, signal) {
    let first = true;
    let baseline;
    function initial(sample) {
      if (signal.aborted) return;
      offset = sample.offsetMs;
      pingMs = Math.round(sample.rttMs);
      onPing(pingMs);
    }
    while (!signal.aborted) {
      let sample;
      try {
        sample = await (first ? sampleClock(connection, initial) : connection.ping());
      } catch {
        // A stalled network can keep the WebSocket close handshake pending
        // longer than the room's seat reservation. Begin recovery now.
        if (!signal.aborted) disconnected();
        return;
      }
      if (signal.aborted) return;
      if (first) {
        baseline = sample.rttMs;
        offset = sample.offsetMs;
      } else {
        baseline = Math.min(sample.rttMs, baseline + 1);
        if (sample.rttMs <= baseline + 12) {
          offset += Math.max(-1, Math.min(1, (sample.offsetMs - offset) * .2));
        }
      }
      first = false;
      pingMs = Math.round(sample.rttMs);
      onPing(pingMs);
      await new Promise(resolve => {
        const done = () => {
          clearTimeout(timer);
          signal.removeEventListener('abort', done);
          resolve();
        };
        const timer = setTimeout(done, 4000);
        signal.addEventListener('abort', done, { once: true });
      });
    }
  }
  function disconnected() {
    clearTimeout(responseTimer);
    pingMs = null;
    attempt?.abort();
    link = attempt = null;
    if (!token) return stop('offline');
    if (!deadlineTimer) {
      delay = 250;
      deadlineTimer = setTimeout(() => stop('expired'), graceMs);
      onStatus('reconnecting');
    }
    if (!token) return;
    retryTimer = setTimeout(() => open('resume', { token }), delay);
    delay = Math.min(2000, delay * 2);
  }

  async function open(type, fields) {
    attempt = new AbortController();
    const { signal } = attempt;
    if (type !== 'resume') onStatus('connecting');
    try {
      // A reserved seat has a short deadline. Reconnect directly to the live process.
      if (healthURL && type !== 'resume') {
        const slow = setTimeout(() => onStatus('waking'), 1500);
        try {
          await waitForServer(healthURL, signal);
        } finally {
          clearTimeout(slow);
        }
        if (signal.aborted) return;
        onStatus('connecting');
      }
      const connection = await connect(url, { signal, timeoutMs, onEvent: receive });
      if (signal.aborted) return;
      link = connection;
      offset = connection.welcome.serverMs - performance.now();
      pingMs = null;
      if (syncClock) monitor(connection, signal).catch(() => {});
      if (!link.send(type, fields)) return disconnected();
      responseTimer = setTimeout(disconnected, timeoutMs);
      await connection.closed;
    } catch {
      // A rejected handshake and an interrupted socket share the same path.
    }
    if (!signal.aborted) disconnected();
  }

  return {
    serverNow: () => performance.now() + offset,
    get pingMs() { return pingMs; },
    send(type, fields = {}) {
      if (link && !deadlineTimer && (token || ['accept','cancelQueue'].includes(type))) return link.send(type, fields);
      if (attempt || token || (type !== 'joinRoom' && type !== 'createRoom' && type !== 'queue')) return false;
      open(type, { ...fields });
      return true;
    },
    leave() {
      if (token) link?.send('leave');
      stop('closed');
    },
    close() { stop('closed'); }
  };
}

// Render can return a temporary loading page before the Node process is ready.
// Retry only the read-only health request, never a room command.
export async function waitForServer(url, signal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal.aborted) throw new Error('CANCELLED');
  signal.addEventListener('abort', cancel, { once: true });
  const deadline = setTimeout(cancel, 90000);
  const wake = controller.signal;
  try {
    for (let delay = 1500; !wake.aborted; delay = Math.min(6000, delay * 2)) {
      try {
        const response = await fetch(url, { signal: wake, cache: 'no-store', credentials: 'omit' });
        if (response.ok && (await response.json()).status === 'ok') return;
      } catch {
        // The proxy can respond without CORS headers during startup.
      }
      if (wake.aborted || navigator.onLine === false) break;
      await new Promise(resolve => {
        const done = () => {
          clearTimeout(timer);
          wake.removeEventListener('abort', done);
          resolve();
        };
        const timer = setTimeout(done, delay);
        wake.addEventListener('abort', done, { once: true });
      });
    }
    throw new Error('SERVER_UNAVAILABLE');
  } finally {
    clearTimeout(deadline);
    signal.removeEventListener('abort', cancel);
  }
}
