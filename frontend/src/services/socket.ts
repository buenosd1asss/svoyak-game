import { io, Socket } from 'socket.io-client';
import { ClientToServerEvents, ServerToClientEvents } from '@svoyak/shared';

export type TypedClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined;

export function createRoomSocket(): TypedClientSocket {
  return io(SOCKET_URL, {
    transports: ['websocket', 'polling'],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 800,
    reconnectionDelayMax: 4000,
  });
}

export function getHostToken(code: string): string | null {
  return localStorage.getItem(`svoyak_host_${code.toUpperCase()}`);
}

export function saveHostToken(code: string, token: string): void {
  localStorage.setItem(`svoyak_host_${code.toUpperCase()}`, token);
}

export function getPlayerSession(code: string): { playerId: string; playerToken: string; playerName: string } | null {
  const raw = localStorage.getItem(`svoyak_player_${code.toUpperCase()}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function savePlayerSession(
  code: string,
  session: { playerId: string; playerToken: string; playerName: string }
): void {
  localStorage.setItem(`svoyak_player_${code.toUpperCase()}`, JSON.stringify(session));
}

export function clearPlayerSession(code: string): void {
  localStorage.removeItem(`svoyak_player_${code.toUpperCase()}`);
}
