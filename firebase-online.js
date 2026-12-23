import { SONG_CATALOG } from './game-data.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, signInAnonymously } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  get,
  getDatabase,
  onChildAdded,
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  runTransaction,
  serverTimestamp,
  set,
  update,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';

const firebaseConfig = {
  apiKey: 'AIzaSyDr8b7XVEDfJFqtQHEfDFWO0ecqQ1ny1iE',
  authDomain: 'multifnf-18bbc.firebaseapp.com',
  databaseURL: 'https://multifnf-18bbc-default-rtdb.firebaseio.com',
  projectId: 'multifnf-18bbc',
  storageBucket: 'multifnf-18bbc.firebasestorage.app',
  messagingSenderId: '1081867969808',
  appId: '1:1081867969808:web:62fd333085ccdd462db195',
  measurementId: 'G-TJDXW9SYZJ',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);

let uidPromise = null;
const eventCleanupRegistered = new Set();

export const MODE_CAPACITIES = {
  '1v1': { opponent: 1, player: 1, total: 2 },
  '1v2': { opponent: 1, player: 2, total: 3 },
  '2v1': { opponent: 2, player: 1, total: 3 },
  '2v2': { opponent: 2, player: 2, total: 4 },
};

export function getModeCapacities(mode) {
  return MODE_CAPACITIES[mode] || MODE_CAPACITIES['1v1'];
}

export function normalizeLobbyPlayers(lobby) {
  const hostSide = lobby?.hostSide === 'opponent' ? 'opponent' : 'player';
  const entries = Object.entries(lobby?.players || {}).sort(
    ([, a], [, b]) => (Number(a?.joinedAt) || 0) - (Number(b?.joinedAt) || 0),
  );
  const byUid = {};
  const sideCounts = { opponent: 0, player: 0 };

  for (const [uid, raw] of entries) {
    let side = raw?.side === 'opponent' || raw?.side === 'player'
      ? raw.side
      : (uid === lobby?.hostUid ? hostSide : (hostSide === 'player' ? 'opponent' : 'player'));
    let slot = Number.isInteger(raw?.slot) ? raw.slot : sideCounts[side];
    if (slot > 1) slot = 1;
    sideCounts[side] = Math.max(sideCounts[side], slot + 1);
    byUid[uid] = { ...raw, uid, side, slot };
  }
  return byUid;
}

async function getUid() {
  if (!uidPromise) {
    uidPromise = signInAnonymously(auth)
      .then(({ user }) => user.uid)
      .catch((error) => {
        uidPromise = null;
        throw error;
      });
  }
  return uidPromise;
}

function makePlayer(username, skin, side = 'player', slot = 0) {
  const cleanUsername = String(username).trim();
  const allowedSkins = ['boyfriend', 'bf26', 'bf-christmas', 'bf-car', 'bf-pixel', 'bfmii', 'boxing_bf', 'sky_classic', 'sky_redux', 'sky_manifest'];
  if (!cleanUsername || cleanUsername.length > 20) {
    throw new Error('Choose a username between 1 and 20 characters.');
  }
  if (!allowedSkins.includes(skin)) {
    throw new Error('Choose one of the available BF skins.');
  }
  return {
    username: cleanUsername,
    skin,
    side,
    slot,
    joinedAt: Date.now(),
  };
}

function validateSongId(songId) {
  if (!SONG_CATALOG.some((song) => song.id === songId)) {
    throw new Error('Choose a song from the game list.');
  }
  return songId;
}

function validateDiffName(diffName) {
  const allowedDiffs = ['easy', 'normal', 'hard', 'erect', 'nightmare', 'hell'];
  if (!allowedDiffs.includes(diffName)) {
    throw new Error('Choose a difficulty from Freeplay.');
  }
  return diffName;
}

function validateMode(mode) {
  return Object.prototype.hasOwnProperty.call(MODE_CAPACITIES, mode) ? mode : '1v1';
}

function flipSide() {
  const byte = new Uint8Array(1);
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(byte);
    return byte[0] & 1 ? 'opponent' : 'player';
  }
  return Math.random() < 0.5 ? 'opponent' : 'player';
}

function makeLobbyCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const values = new Uint32Array(6);
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(values);
  } else {
    for (let index = 0; index < values.length; index += 1) {
      values[index] = Math.floor(Math.random() * 0xFFFFFFFF);
    }
  }
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join('');
}

function findNextOpenSlot(lobby, preferredSide = null) {
  const mode = validateMode(lobby?.mode);
  const caps = getModeCapacities(mode);
  const normalized = Object.values(normalizeLobbyPlayers(lobby));
  const used = new Set(normalized.map((p) => `${p.side}:${p.slot}`));
  const sideOrder = preferredSide === 'opponent'
    ? ['opponent', 'player']
    : preferredSide === 'player'
      ? ['player', 'opponent']
      : ['opponent', 'player'];

  for (const side of sideOrder) {
    for (let slot = 0; slot < caps[side]; slot += 1) {
      if (!used.has(`${side}:${slot}`)) return { side, slot };
    }
  }
  return null;
}

export async function createLobby(username, skin, songId, diffName = 'hard', mode = '1v1') {
  const selectedSongId = validateSongId(songId);
  const selectedDiffName = validateDiffName(diffName);
  const selectedMode = validateMode(mode);
  const uid = await getUid();
  const hostSide = selectedMode === '1v2' ? 'opponent' : selectedMode === '2v1' ? 'player' : flipSide();
  const player = makePlayer(username, skin, hostSide, 0);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const lobbyId = makeLobbyCode();
    const lobbyRef = ref(database, `lobbies/${lobbyId}`);
    const result = await runTransaction(lobbyRef, (current) => {
      if (current !== null) return;
      return {
        hostUid: uid,
        createdAt: Date.now(),
        songId: selectedSongId,
        diffName: selectedDiffName,
        mode: selectedMode,
        hostSide,
        players: { [uid]: player },
      };
    });
    if (!result.committed) continue;

    try {
      await onDisconnect(lobbyRef).remove();
      eventCleanupRegistered.add(uid);
    } catch (error) {
      try {
        await set(lobbyRef, null);
      } catch (cleanupError) {
        throw new Error(
          `Could not register disconnect cleanup (${error.message}) or remove the new lobby (${cleanupError.message}).`,
        );
      }
      throw new Error(`Lobby creation was rolled back because disconnect cleanup failed: ${error.message}`);
    }

    return {
      lobbyId,
      uid,
      hostUid: uid,
      isHost: true,
      side: hostSide,
      slot: 0,
      mode: selectedMode,
      songId: selectedSongId,
      diffName: selectedDiffName,
    };
  }

  throw new Error('Could not find an unused lobby code. Please try again.');
}

export async function joinLobby(lobbyCode, username, skin) {
  const lobbyId = String(lobbyCode).trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(lobbyId)) {
    throw new Error('Enter a 6-character lobby code.');
  }
  const uid = await getUid();

  const lobbyRef = ref(database, `lobbies/${lobbyId}`);
  const snapshot = await get(lobbyRef);
  if (!snapshot.exists()) throw new Error('That lobby does not exist anymore.');

  const lobby = snapshot.val();
  if (!lobby.hostUid) throw new Error('That lobby is not available.');
  const mode = validateMode(lobby.mode);
  const caps = getModeCapacities(mode);
  const normalized = normalizeLobbyPlayers(lobby);

  let openSlot = normalized[uid]
    ? { side: normalized[uid].side, slot: normalized[uid].slot }
    : findNextOpenSlot(lobby);
  if (!openSlot || Object.keys(normalized).length >= caps.total && !normalized[uid]) {
    throw new Error(`That ${mode} lobby is already full (${caps.total}/${caps.total}).`);
  }

  const player = makePlayer(username, skin, openSlot.side, openSlot.slot);
  const playerRef = ref(database, `lobbies/${lobbyId}/players/${uid}`);
  try {
    await set(playerRef, player);
  } catch (error) {
    throw new Error(`Firebase refused to add your player entry: ${error.message}`);
  }

  try {
    await onDisconnect(playerRef).remove();
    await onDisconnect(ref(database, `lobbies/${lobbyId}/events/${uid}`)).remove();
    eventCleanupRegistered.add(uid);
  } catch (error) {
    try {
      await set(playerRef, null);
    } catch (cleanupError) {
      throw new Error(
        `Could not set up disconnect cleanup (${error.message}) or remove your player entry (${cleanupError.message}).`,
      );
    }
    throw new Error(`Your player entry was rolled back because disconnect cleanup failed: ${error.message}`);
  }

  return {
    lobbyId,
    uid,
    hostUid: lobby.hostUid,
    isHost: lobby.hostUid === uid,
    side: openSlot.side,
    slot: openSlot.slot,
    mode,
    songId: lobby.songId || SONG_CATALOG[0].id,
    diffName: lobby.diffName || 'hard',
  };
}

export async function switchLobbyTeamSlot(session) {
  const lobbyRef = ref(database, `lobbies/${session.lobbyId}`);
  const snapshot = await get(lobbyRef);
  if (!snapshot.exists()) throw new Error('Lobby closed.');
  const lobby = snapshot.val();
  const mode = validateMode(lobby.mode);
  const caps = getModeCapacities(mode);
  const normalized = normalizeLobbyPlayers(lobby);
  const me = normalized[session.uid];
  if (!me) throw new Error('You are not in this lobby.');

  const used = new Set(
    Object.values(normalized)
      .filter((p) => p.uid !== session.uid)
      .map((p) => `${p.side}:${p.slot}`),
  );

  const candidates = [];
  const otherSide = me.side === 'player' ? 'opponent' : 'player';
  for (let s = 0; s < caps[otherSide]; s += 1) candidates.push({ side: otherSide, slot: s });
  for (let s = 0; s < caps[me.side]; s += 1) {
    if (s !== me.slot) candidates.push({ side: me.side, slot: s });
  }

  const next = candidates.find((c) => !used.has(`${c.side}:${c.slot}`));
  if (!next) throw new Error('No other open slot available.');

  await update(ref(database, `lobbies/${session.lobbyId}/players/${session.uid}`), {
    side: next.side,
    slot: next.slot,
    lobbyReady: false,
  });
  session.side = next.side;
  session.slot = next.slot;
  return next;
}

export function watchLobby(lobbyId, callback, onError) {
  return onValue(ref(database, `lobbies/${lobbyId}`), (snapshot) => {
    callback(snapshot.exists() ? snapshot.val() : null);
  }, onError);
}

export async function listLobbies() {
  await getUid();
  const lobbiesRef = ref(database, 'lobbies');
  const snapshot = await get(lobbiesRef);
  if (!snapshot.exists()) return [];

  const lobbies = snapshot.val();
  const entries = Object.entries(lobbies);
  await Promise.all(entries.map(async ([lobbyId, lobby]) => {
    if (!lobby.players || Object.keys(lobby.players).length === 0) {
      const result = await runTransaction(ref(database, `lobbies/${lobbyId}`), (current) => {
        if (!current) return;
        const players = current.players || {};
        if (Object.keys(players).length === 0) return null;
        return;
      });
      if (!result.committed) return;
    }
  }));

  return entries
    .filter(([, lobby]) => lobby.players && Object.keys(lobby.players).length > 0)
    .map(([lobbyId, lobby]) => {
      const mode = validateMode(lobby.mode);
      const caps = getModeCapacities(mode);
      return {
        lobbyId,
        mode,
        maxPlayers: caps.total,
        playerCount: Object.keys(lobby.players).length,
        hostUid: lobby.hostUid,
        songId: lobby.songId || SONG_CATALOG[0].id,
        diffName: lobby.diffName || 'hard',
      };
    })
    .sort((a, b) => a.lobbyId.localeCompare(b.lobbyId));
}

export async function requestLobbyStart(session) {
  if (!session.isHost) throw new Error('Only the host can start the song.');
  const lobbyRef = ref(database, `lobbies/${session.lobbyId}`);
  const snapshot = await get(lobbyRef);
  if (!snapshot.exists()) throw new Error('This lobby has closed.');
  const lobby = snapshot.val();
  const mode = validateMode(lobby.mode);
  const caps = getModeCapacities(mode);
  const players = Object.values(normalizeLobbyPlayers(lobby));
  const oppCount = players.filter((p) => p.side === 'opponent').length;
  const playerCount = players.filter((p) => p.side === 'player').length;

  if (players.length < caps.total || oppCount < caps.opponent || playerCount < caps.player) {
    throw new Error(`Need ${caps.opponent} Left and ${caps.player} Right for ${mode}.`);
  }
  if (players.some((player) => player.lobbyReady !== true)) {
    throw new Error('All players must ready up first.');
  }
  await set(ref(database, `lobbies/${session.lobbyId}/startRequested`), true);
}

export async function setLobbyPlayerReady(session, ready) {
  await set(ref(database, `lobbies/${session.lobbyId}/players/${session.uid}/lobbyReady`), Boolean(ready));
}

export async function markLobbyPlayerReady(session) {
  await set(ref(database, `lobbies/${session.lobbyId}/players/${session.uid}/ready`), true);
}

export async function scheduleLobbyStart(session) {
  if (!session.isHost) throw new Error('Only the host can schedule the song.');
  const lobbyRef = ref(database, `lobbies/${session.lobbyId}`);
  const snapshot = await get(lobbyRef);
  if (!snapshot.exists()) throw new Error('This lobby has closed.');

  const lobby = snapshot.val();
  const mode = validateMode(lobby.mode);
  const caps = getModeCapacities(mode);
  const players = Object.values(lobby.players || {});
  if (players.length < caps.total || players.some((player) => player.ready !== true)) return false;
  if (lobby.startAt) return true;

  await set(ref(database, `lobbies/${session.lobbyId}/startAt`), serverTimestamp());
  return true;
}

export async function publishLobbyNote(session, noteIndex, dir) {
  const eventsRef = ref(database, `lobbies/${session.lobbyId}/events/${session.uid}`);
  const eventRef = push(eventsRef);
  await set(eventRef, {
    noteIndex,
    dir,
    sentAt: Date.now(),
  });

  if (!eventCleanupRegistered.has(session.uid)) {
    await onDisconnect(eventsRef).remove();
    eventCleanupRegistered.add(session.uid);
  }

  window.setTimeout(() => {
    remove(eventRef).catch((error) => {
      console.error('Could not remove expired lobby note event:', error);
    });
  }, 15000);
}

export function watchLobbyNotes(lobbyId, playerUid, callback, onError) {
  return onChildAdded(
    ref(database, `lobbies/${lobbyId}/events/${playerUid}`),
    (snapshot) => callback(snapshot.val()),
    onError,
  );
}

const EMOTE_CODE_RE = /^_[a-z0-9_]{1,22}_$/;
const emoteCleanupRegistered = new Set();
const emoteClearTimers = new Map();

export async function publishLobbyEmote(session, code) {
  if (!session?.lobbyId || !session?.uid) throw new Error('Not in an online lobby.');
  const cleanCode = String(code || '').trim();
  if (!EMOTE_CODE_RE.test(cleanCode)) throw new Error('Invalid emote code.');

  const emoteRef = ref(database, `lobbies/${session.lobbyId}/emotes/${session.uid}`);
  await set(emoteRef, {
    code: cleanCode,
    sentAt: serverTimestamp(),
  });

  if (!emoteCleanupRegistered.has(session.uid)) {
    await onDisconnect(emoteRef).remove();
    emoteCleanupRegistered.add(session.uid);
  }

  const prevTimer = emoteClearTimers.get(session.uid);
  if (prevTimer) window.clearTimeout(prevTimer);
  const timer = window.setTimeout(() => {
    emoteClearTimers.delete(session.uid);
    remove(emoteRef).catch((error) => {
      console.error('Could not remove expired lobby emote:', error);
    });
  }, 3500);
  emoteClearTimers.set(session.uid, timer);
}

export function watchLobbyEmote(lobbyId, playerUid, callback, onError) {
  let initialized = false;
  let lastSentAt = 0;
  return onValue(
    ref(database, `lobbies/${lobbyId}/emotes/${playerUid}`),
    (snapshot) => {
      const val = snapshot.val();
      if (!initialized) {
        initialized = true;
        if (!val) return;
        lastSentAt = Number(val.sentAt) || 0;
        return;
      }
      if (!val || typeof val.code !== 'string') return;
      const sentAt = Number(val.sentAt) || 0;
      if (sentAt && sentAt === lastSentAt) return;
      lastSentAt = sentAt;
      callback(val);
    },
    onError,
  );
}

export async function leaveLobby(session) {
  const playerRef = ref(database, `lobbies/${session.lobbyId}/players/${session.uid}`);
  const disconnectRef = ref(
    database,
    session.isHost
      ? `lobbies/${session.lobbyId}`
      : `lobbies/${session.lobbyId}/players/${session.uid}`,
  );
  await onDisconnect(disconnectRef).cancel();
  const eventsRef = ref(database, `lobbies/${session.lobbyId}/events/${session.uid}`);
  await onDisconnect(eventsRef).cancel();
  eventCleanupRegistered.delete(session.uid);

  const emoteRef = ref(database, `lobbies/${session.lobbyId}/emotes/${session.uid}`);
  const prevEmoteTimer = emoteClearTimers.get(session.uid);
  if (prevEmoteTimer) {
    window.clearTimeout(prevEmoteTimer);
    emoteClearTimers.delete(session.uid);
  }
  await onDisconnect(emoteRef).cancel();
  emoteCleanupRegistered.delete(session.uid);

  if (session.isHost) {
    const lobbyRef = ref(database, `lobbies/${session.lobbyId}`);
    await set(lobbyRef, null);
    return;
  }

  await remove(eventsRef);
  await remove(emoteRef);
  await set(playerRef, null);
  await runTransaction(ref(database, `lobbies/${session.lobbyId}`), (current) => {
    if (!current) return;
    const players = current.players || {};
    if (Object.keys(players).length === 0) return null;
    return;
  });
}
export async function updateLobbySong(session, songId, diffName) {
  if (!session?.isHost) throw new Error('Only the host can change the song.');
  const validSong = validateSongId(songId);
  const validDiff = validateDiffName(diffName);
  await update(ref(database, `lobbies/${session.lobbyId}`), {
    songId: validSong,
    diffName: validDiff,
  });
}

export async function adminDeleteLobby(lobbyId) {
  await getUid();
  const cleanId = String(lobbyId || '').trim().toUpperCase();
  if (!cleanId) throw new Error('Invalid lobby ID.');
  await remove(ref(database, `lobbies/${cleanId}`));
}
