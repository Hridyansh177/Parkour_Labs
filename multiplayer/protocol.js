// No timers, DOM access or connections on import. Bump BUILD when the
// simulation contract changes independently of the wire format.
export const VERSION = 1;
export const BUILD = 'race-2';
export const PATH = '/v1/play';
export const TICK_RATE = 20;

export const roomCommands = new Map([
  ['createRoom', ['name']], ['joinRoom', ['name', 'code']], ['resume', ['token']],
  ['ready', ['ready']], ['leave', []], ['setRules', ['revision', 'rules']],
  ['kick', ['revision', 'playerId']], ['startPreview', ['revision']], ['stopPreview', ['roundId']],
  ['loaded', ['roundId', 'digest', 'build']], ['rematchVote', ['roundId']]
]);
const queueCommands = new Map([['queue', 'account'], ['accept', 'offerId'], ['cancelQueue', null]]);

export function validate(message, ready) {
  if (!message || typeof message !== 'object' || Array.isArray(message) ||
      !Number.isSafeInteger(message.v) || typeof message.type !== 'string') return 'BAD_MESSAGE';
  if (message.v !== VERSION) return 'VERSION_MISMATCH';
  if (!ready && message.type !== 'hello') return 'HELLO_REQUIRED';
  if (message.type === 'hello') {
    if (ready) return 'ALREADY_CONNECTED';
    if (Object.keys(message).length !== 3 || typeof message.build !== 'string') return 'BAD_MESSAGE';
    if (message.build !== BUILD) return 'BUILD_MISMATCH';
    return null;
  }
  if (message.type === 'input' || roomCommands.has(message.type)) return null;
  if (queueCommands.has(message.type)) {
    const key = queueCommands.get(message.type);
    const outfit = message.type === 'queue' && Object.hasOwn(message, 'identity');
    if (Object.keys(message).length !== (key ? 3 : 2) + Number(outfit) ||
        key && typeof message[key] !== 'string') return 'BAD_MESSAGE';
    return null;
  }
  if (message.type !== 'ping') return 'UNKNOWN_TYPE';
  if (Object.keys(message).length !== 4 || !Number.isSafeInteger(message.id) || message.id < 0 ||
      !Number.isFinite(message.sentMs) || message.sentMs < 0) return 'BAD_MESSAGE';
  return null;
}
