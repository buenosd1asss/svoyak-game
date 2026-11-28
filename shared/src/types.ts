export type RoomStatus = 'SETUP' | 'PLAYING' | 'PAUSED' | 'ROUND_END' | 'FINISHED';

export type ParticipantRole = 'HOST' | 'PLAYER' | 'TV';

export type ModifierType =
  | 'FLIP_SCORE'
  | 'PASS_TURN'
  | 'DOUBLE_POINTS'
  | 'SWAP_SCORES'
  | 'STEAL_POINTS'
  | 'BANKRUPT'
  | 'EXTRA_TURN'
  | 'SHIELD';

export interface ModifierDefinition {
  type: ModifierType;
  name: string;
  description: string;
  rules: string;
  icon: string;
  color: string;
  requiresTarget: boolean;
  isImmediate: boolean;
}

export interface ModifierConfig {
  enabledTypes: ModifierType[];
  spawnProbability: number; // 0 to 100 (%)
  stealAmount: number; // default 300
}

export interface RoundConfig {
  roundNumber: number; // 1, 2, 3
  categoryIds: string[];
  values: number[];
  maxCategories: number;
}

export interface RoomSettings {
  reopenBuzzerOnWrong: boolean;
  allowPlayerCellSelect: boolean;
  modifiers: ModifierConfig;
  rounds: RoundConfig[];
}

export interface PlayerBuffs {
  doubleNext: boolean;
  shieldActive: boolean;
  extraTurns: number;
}

export interface PlayerState {
  id: string;
  name: string;
  score: number;
  lastDelta: number | null;
  connected: boolean;
  turnOrder: number;
  buffs: PlayerBuffs;
}

export interface QuestionPublic {
  id: string;
  categoryId: string;
  categoryName: string;
  text: string;
  value: number;
  difficulty: number;
  imageUrl: string | null;
  roundHint: number;
}

export interface QuestionWithAnswer extends QuestionPublic {
  answer: string;
  explanation: string | null;
}

export interface BoardCell {
  id: string;
  row: number;
  col: number;
  categoryId: string;
  categoryName: string;
  value: number;
  used: boolean;
  isModifier: boolean;
  modifierType: ModifierType | null;
  questionId: string | null;
}

export interface ActiveQuestionState {
  cellId: string;
  question: QuestionPublic;
  answer?: string; // Only sent to HOST, or to TV/all when answerRevealed === true
  explanation?: string | null;
  answerRevealed: boolean;
  buzzerOpen: boolean;
  buzzWinnerId: string | null;
  buzzWinnerName: string | null;
  priorityPlayerId: string | null; // Set by PASS_TURN modifier
  priorityPlayerName: string | null;
  attemptedPlayerIds: string[]; // Players who already answered wrongly in reopen mode
  openedAt: number;
}

export interface ActiveModifierState {
  cellId: string;
  modifierType: ModifierType | null;
  buzzerOpen: boolean;
  winnerId: string | null;
  winnerName: string | null;
  awaitingTarget: boolean;
  resolved: boolean;
  summary: string | null;
}

export interface GameEventLog {
  id: string;
  type:
    | 'ROOM_CREATED'
    | 'PLAYER_JOINED'
    | 'PLAYER_KICKED'
    | 'GAME_STARTED'
    | 'CELL_OPENED'
    | 'BUZZ_WON'
    | 'ANSWER_CORRECT'
    | 'ANSWER_WRONG'
    | 'QUESTION_SKIPPED'
    | 'SCORE_MANUAL'
    | 'MODIFIER_WON'
    | 'MODIFIER_APPLIED'
    | 'CELL_RESTORED'
    | 'TURN_CHANGED'
    | 'ROUND_ENDED'
    | 'ROUND_STARTED'
    | 'GAME_PAUSED'
    | 'GAME_RESUMED'
    | 'GAME_FINISHED'
    | 'ACTION_UNDONE';
  message: string;
  playerId?: string | null;
  playerName?: string | null;
  delta?: number | null;
  roundNumber: number;
  createdAt: string;
}

export interface FinalStanding {
  rank: number;
  isTie: boolean;
  isWinner: boolean;
  playerId: string;
  name: string;
  score: number;
  gapFromLeader: number;
  gapFromPrevious: number;
}

export interface RoomStateSnapshot {
  roomId: string;
  code: string;
  status: RoomStatus;
  currentRound: number;
  settings: RoomSettings;
  players: PlayerState[];
  currentTurnPlayerId: string | null;
  nextPriorityPlayerId: string | null; // From PASS_TURN modifier
  board: BoardCell[];
  boardCategories: { id: string; name: string; description?: string | null }[];
  boardValues: number[];
  activeQuestion: ActiveQuestionState | null;
  activeModifier: ActiveModifierState | null;
  history: GameEventLog[];
  canUndo: boolean;
  standings: FinalStanding[];
  soundCue?: {
    id: string;
    effect: SoundEffectType;
  } | null;
}

export type SoundEffectType =
  | 'buzzPress'
  | 'buzzWin'
  | 'correct'
  | 'wrong'
  | 'questionOpen'
  | 'modifierReveal'
  | 'roundTransition'
  | 'gameFinish';

export interface CategoryDTO {
  id: string;
  name: string;
  description: string | null;
  questionCount?: number;
  questions?: QuestionWithAnswer[];
}
