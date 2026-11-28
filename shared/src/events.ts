import { ModifierType, ParticipantRole, RoomSettings, RoomStateSnapshot } from './types';

export interface AckResponse<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface ClientToServerEvents {
  'room:subscribe': (
    payload: { code: string; role: ParticipantRole; token?: string },
    cb: (res: AckResponse<RoomStateSnapshot>) => void
  ) => void;

  'host:updateSettings': (
    payload: { code: string; settings: RoomSettings },
    cb: (res: AckResponse) => void
  ) => void;

  'host:startGame': (
    payload: { code: string },
    cb: (res: AckResponse) => void
  ) => void;

  'host:nextRound': (
    payload: { code: string },
    cb: (res: AckResponse) => void
  ) => void;

  'host:kickPlayer': (
    payload: { code: string; playerId: string },
    cb: (res: AckResponse) => void
  ) => void;

  'game:selectCell': (
    payload: { code: string; cellId: string },
    cb: (res: AckResponse) => void
  ) => void;

  'game:buzz': (
    payload: { code: string },
    cb: (res: AckResponse<{ accepted: boolean; winnerName?: string }>) => void
  ) => void;

  'host:judgeAnswer': (
    payload: {
      code: string;
      verdict: 'CORRECT' | 'WRONG' | 'SKIP';
      customDelta?: number;
      reopenBuzzer?: boolean;
    },
    cb: (res: AckResponse) => void
  ) => void;

  'host:revealAnswer': (
    payload: { code: string },
    cb: (res: AckResponse) => void
  ) => void;

  'host:reopenBuzzer': (
    payload: { code: string },
    cb: (res: AckResponse) => void
  ) => void;

  'host:manualScore': (
    payload: {
      code: string;
      playerId: string;
      mode: 'ADD' | 'SUBTRACT' | 'SET';
      amount: number;
      reason?: string;
    },
    cb: (res: AckResponse) => void
  ) => void;

  'host:setTurn': (
    payload: { code: string; playerId: string },
    cb: (res: AckResponse) => void
  ) => void;

  'host:restoreCell': (
    payload: { code: string; cellId: string },
    cb: (res: AckResponse) => void
  ) => void;

  'host:placeModifier': (
    payload: { code: string; cellId: string; modifierType: ModifierType | null },
    cb: (res: AckResponse) => void
  ) => void;

  'game:selectModifierTarget': (
    payload: { code: string; targetPlayerId: string },
    cb: (res: AckResponse) => void
  ) => void;

  'host:closeModifier': (
    payload: { code: string },
    cb: (res: AckResponse) => void
  ) => void;

  'host:undo': (
    payload: { code: string },
    cb: (res: AckResponse) => void
  ) => void;

  'host:togglePause': (
    payload: { code: string },
    cb: (res: AckResponse) => void
  ) => void;

  'host:finishGame': (
    payload: { code: string },
    cb: (res: AckResponse) => void
  ) => void;

  'host:resetForNewGame': (
    payload: { code: string },
    cb: (res: AckResponse) => void
  ) => void;
}

export interface ServerToClientEvents {
  'room:state': (state: RoomStateSnapshot) => void;
  'room:kicked': (payload: { reason: string }) => void;
  'room:toast': (payload: { type: 'info' | 'success' | 'warning' | 'error'; message: string }) => void;
}
