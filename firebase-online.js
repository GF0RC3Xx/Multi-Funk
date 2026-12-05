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

function makePlayer(username, skin) {
  const cleanUsername = String(username).trim();
  const allowedSkins = ['boyfriend', 'bf26', 'bf-christmas', 'bf-car', 'bf-pixel', 'bfmii', 'boxing_bf'];
  if (!cleanUsername || cleanUsername.length > 20) {
    throw new Error('Choose a username between 1 and 20 characters.');
  }
  if (!allowedSkins.includes(skin)) {
    throw new Error('Choose one of the available BF skins.');
  }
  return {
    username: cleanUsername,
    skin,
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
  const allowedDiffs = ['easy', 'normal', 'hard', 'erect', 'nightmare'];
  if (!allowedDiffs.includes(diffName)) {
    throw new Error('Choose a difficulty from Freeplay.');
  }
  return diffName;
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

export async function createLobby(username, skin, songId, diffName = 'hard') {
  const player = makePlayer(username, skin);
  const selectedSongId = validateSongId(songId);
  const selectedDiffName = validateDiffName(diffName);
  const uid = await getUid();
  const hostSide = flipSide();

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
      songId: selectedSongId,
      diffName: selectedDiffName,
    };
  }

  throw new Error('Could not find an unused lobby code. Please try again.');
}

export async function joinLobby(lobbyCode, username, skin) {
  const player = makePlayer(username, skin);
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
  const players = lobby.players || {};
  if (Object.keys(players).length >= 2 && !players[uid]) {
    throw new Error('That lobby already has two players.');
  }
  const hostSide = lobby.hostSide === 'opponent' ? 'opponent' : 'player';
  const side = hostSide === 'player' ? 'opponent' : 'player';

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
    side: lobby.hostUid === uid ? hostSide : side,
    songId: lobby.songId || SONG_CATALOG[0].id,
    diffName: lobby.diffName || 'hard',
  };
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
    .map(([lobbyId, lobby]) => ({
      lobbyId,
      playerCount: Object.keys(lobby.players).length,
      hostUid: lobby.hostUid,
      songId: lobby.songId || SONG_CATALOG[0].id,
      diffName: lobby.diffName || 'hard',
    }))
    .sort((a, b) => a.lobbyId.localeCompare(b.lobbyId));
}

export async function requestLobbyStart(session) {
  if (!session.isHost) throw new Error('Only the host can start the song.');
  const lobbyRef = ref(database, `lobbies/${session.lobbyId}`);
  const snapshot = await get(lobbyRef);
  if (!snapshot.exists()) throw new Error('This lobby has closed.');
  const players = Object.values(snapshot.val().players || {});
  if (players.length < 2) throw new Error('Wait for another player to join first.');
  if (players.some((player) => player.lobbyReady !== true)) throw new Error('Both players must ready up first.');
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
  const players = Object.values(lobby.players || {});
  if (players.length < 2 || players.some((player) => player.ready !== true)) return false;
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

  if (session.isHost) {
    const lobbyRef = ref(database, `lobbies/${session.lobbyId}`);
    await set(lobbyRef, null);
    return;
  }

  await remove(eventsRef);
  await set(playerRef, null);
  await runTransaction(ref(database, `lobbies/${session.lobbyId}`), (current) => {
    if (!current) return;
    const players = current.players || {};
    if (Object.keys(players).length === 0) return null;
    return;
  });
}
