import React, { useEffect, useState } from 'react';
import { Dices, Flame, Play, RotateCcw, Sparkles, Trophy, Users, X, Zap } from 'lucide-react';
import {
  getMovableTokenIndices,
  getTokenGridCoord,
  LUDO_COLOR_META,
  LUDO_HOME_PATH_COORDS,
  LUDO_RING_COORDS,
  LUDO_SAFE_SQUARES,
  type BoardGameKind,
  type BoardGameState,
  type LudoColor,
} from '../game/boardGames';
import { buildGroupTeams, DUO_SYNC_QUESTIONS, isDuoSyncMatch } from '../game/studio';
import { playSoftChime, triggerHaptic } from '../lib/sound';

interface BoardGamesModalProps {
  open: boolean;
  roomCode: string;
  myUid: string;
  participants: Array<{ uid: string; name: string }>;
  boardGame: BoardGameState | undefined;
  onAction: (
    payload:
      | { action: 'open'; kind: BoardGameKind }
      | { action: 'close' }
      | { action: 'ludo_reset' }
      | { action: 'ludo_roll' }
      | { action: 'ludo_move'; tokenIndex: number }
      | { action: 'tod_intensity'; intensity: 'doux' | 'complice' | 'intense_18' }
      | { action: 'tod_draw'; kind?: 'truth' | 'dare' }
      | { action: 'quiz_next' }
      | { action: 'quiz_vote'; option: string },
  ) => void;
  onResumeQuestions: () => void;
  onBonusPoints?: (label: string) => void;
  soundEnabled?: boolean;
}

const CELL = 24;
const BOARD_PX = CELL * 15;

export const BoardGamesModal: React.FC<BoardGamesModalProps> = ({
  open,
  roomCode,
  myUid,
  participants,
  boardGame,
  onAction,
  onResumeQuestions,
  onBonusPoints,
  soundEnabled = true,
}) => {
  const [localTab, setLocalTab] = useState<'synced' | 'duo_sync' | 'teams'>('synced');
  const [syncIndex, setSyncIndex] = useState(0);
  const [syncTimeLeft, setSyncTimeLeft] = useState(5);
  const [syncRunning, setSyncRunning] = useState(false);
  const [syncP1, setSyncP1] = useState<string | null>(null);
  const [syncP2, setSyncP2] = useState<string | null>(null);
  const [syncPhase, setSyncPhase] = useState<'pick_p1' | 'pick_p2' | 'revealed'>('pick_p1');
  const [teamScores, setTeamScores] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!open || !syncRunning) return;
    if (syncTimeLeft <= 0) {
      setSyncRunning(false);
      return;
    }
    const timer = window.setTimeout(() => setSyncTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [open, syncRunning, syncTimeLeft]);

  if (!open) return null;

  const activeKind: BoardGameKind = boardGame?.kind || 'ludo';
  const ludo = boardGame?.ludo || null;
  const currentLudoPlayer = ludo ? ludo.players[ludo.turnIndex] : null;
  const movableSet =
    ludo && ludo.phase === 'move' && ludo.dice !== null && currentLudoPlayer
      ? new Set(getMovableTokenIndices(currentLudoPlayer, ludo.dice))
      : new Set<number>();

  const tod = boardGame?.truthOrDare || null;
  const quiz = boardGame?.discoveryQuiz || null;

  const syncQuestion = DUO_SYNC_QUESTIONS[syncIndex % DUO_SYNC_QUESTIONS.length];
  const syncMatched = syncPhase === 'revealed' && isDuoSyncMatch(syncP1, syncP2);
  const teams = buildGroupTeams(participants, teamScores);

  const switchGame = (kind: BoardGameKind) => {
    setLocalTab('synced');
    onAction({ action: 'open', kind });
  };

  const handleStartDuoRound = () => {
    setSyncP1(null);
    setSyncP2(null);
    setSyncPhase('pick_p1');
    setSyncTimeLeft(5);
    setSyncRunning(true);
    triggerHaptic('tap');
  };

  const handleSyncPick = (choice: string) => {
    triggerHaptic('tap');
    if (syncPhase === 'pick_p1') {
      setSyncP1(choice);
      setSyncPhase('pick_p2');
      setSyncTimeLeft(5);
      setSyncRunning(true);
    } else if (syncPhase === 'pick_p2') {
      setSyncP2(choice);
      setSyncPhase('revealed');
      setSyncRunning(false);
      if (isDuoSyncMatch(syncP1, choice)) {
        if (soundEnabled) playSoftChime('match');
        triggerHaptic('success');
        onBonusPoints?.('Synchronisation parfaite (+10 pts)');
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pause jeux de société"
      className="fixed inset-0 z-50 bg-[#1E1821]/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-4xl bg-[#FAF8F5] border border-[#E6DFD5] rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Top Bar */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#E6DFD5] flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-[#B88A44]">
              Pause ludique · Salon {roomCode}
            </p>
            <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
              Jeux de société en temps réel
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onAction({ action: 'close' });
                onResumeQuestions();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-[#7C223D] text-white text-xs sm:text-sm font-medium hover:bg-[#641B31]"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reprendre les questions</span>
            </button>
            <button
              type="button"
              onClick={() => onAction({ action: 'close' })}
              aria-label="Fermer les jeux de société"
              className="w-10 h-10 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] flex items-center justify-center text-[#6A5F69] hover:text-[#1E1821]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Game Tabs */}
        <div className="px-5 pt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => switchGame('ludo')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-medium border transition-colors ${
              localTab === 'synced' && activeKind === 'ludo'
                ? 'bg-[#1E1821] text-white border-[#1E1821]'
                : 'bg-white text-[#6A5F69] border-[#E6DFD5] hover:text-[#1E1821]'
            }`}
          >
            <Dices className="w-4 h-4" aria-hidden="true" />
            <span>Ludo Royal</span>
          </button>
          <button
            type="button"
            onClick={() => switchGame('truth_or_dare')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-medium border transition-colors ${
              localTab === 'synced' && activeKind === 'truth_or_dare'
                ? 'bg-[#7C223D] text-white border-[#7C223D]'
                : 'bg-white text-[#6A5F69] border-[#E6DFD5] hover:text-[#1E1821]'
            }`}
          >
            <Flame className="w-4 h-4" aria-hidden="true" />
            <span>Action ou Vérité</span>
          </button>
          <button
            type="button"
            onClick={() => switchGame('discovery_quiz')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-medium border transition-colors ${
              localTab === 'synced' && activeKind === 'discovery_quiz'
                ? 'bg-[#2E5A46] text-white border-[#2E5A46]'
                : 'bg-white text-[#6A5F69] border-[#E6DFD5] hover:text-[#1E1821]'
            }`}
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Découverte Express</span>
          </button>
          <button
            type="button"
            onClick={() => setLocalTab('duo_sync')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-medium border transition-colors ${
              localTab === 'duo_sync'
                ? 'bg-[#7C223D] text-white border-[#7C223D]'
                : 'bg-white text-[#6A5F69] border-[#E6DFD5] hover:text-[#1E1821]'
            }`}
          >
            <Zap className="w-4 h-4" aria-hidden="true" />
            <span>Duo Synchronisé</span>
          </button>
          <button
            type="button"
            onClick={() => setLocalTab('teams')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-medium border transition-colors ${
              localTab === 'teams'
                ? 'bg-[#1E1821] text-white border-[#1E1821]'
                : 'bg-white text-[#6A5F69] border-[#E6DFD5] hover:text-[#1E1821]'
            }`}
          >
            <Users className="w-4 h-4" aria-hidden="true" />
            <span>Équipes ({teams.length})</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          {localTab === 'synced' && activeKind === 'ludo' && (
            <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-6 items-start">
              {/* Crisp SVG 15x15 Ludo Royal Board */}
              <div className="bg-white border border-[#E6DFD5] rounded-2xl p-2 sm:p-3 shadow-xs mx-auto">
                <svg
                  viewBox={`0 0 ${BOARD_PX} ${BOARD_PX}`}
                  className="w-[300px] h-[300px] sm:w-[360px] sm:h-[360px] block"
                  aria-label="Plateau de Ludo Royal"
                >
                  {/* Yards (bases) */}
                  <rect x={0} y={0} width={CELL * 6} height={CELL * 6} rx={8} fill="#F7E7EC" stroke="#7C223D" strokeWidth={2} />
                  <rect x={CELL * 9} y={0} width={CELL * 6} height={CELL * 6} rx={8} fill="#E6F1EC" stroke="#2E5A46" strokeWidth={2} />
                  <rect x={CELL * 9} y={CELL * 9} width={CELL * 6} height={CELL * 6} rx={8} fill="#F9F1E1" stroke="#B88A44" strokeWidth={2} />
                  <rect x={0} y={CELL * 9} width={CELL * 6} height={CELL * 6} rx={8} fill="#ECE9F2" stroke="#5B4E77" strokeWidth={2} />

                  {/* Inner yard circles */}
                  {(['burgundy', 'sage', 'gold', 'slate'] as LudoColor[]).map((c) => {
                    const bx = c === 'sage' || c === 'gold' ? CELL * 10 : CELL * 1;
                    const by = c === 'gold' || c === 'slate' ? CELL * 10 : CELL * 1;
                    return (
                      <rect
                        key={c}
                        x={bx}
                        y={by}
                        width={CELL * 4}
                        height={CELL * 4}
                        rx={12}
                        fill="#FFFFFF"
                        stroke={LUDO_COLOR_META[c].fill}
                        strokeWidth={1.5}
                      />
                    );
                  })}

                  {/* 52-square ring */}
                  {LUDO_RING_COORDS.map(([gx, gy], idx) => {
                    const isSafe = LUDO_SAFE_SQUARES.has(idx);
                    const startColor =
                      idx === 0 ? '#7C223D' : idx === 13 ? '#2E5A46' : idx === 26 ? '#B88A44' : idx === 39 ? '#5B4E77' : null;
                    return (
                      <g key={idx}>
                        <rect
                          x={gx * CELL}
                          y={gy * CELL}
                          width={CELL}
                          height={CELL}
                          fill={startColor ? `${startColor}26` : isSafe ? '#FAF5EC' : '#FFFFFF'}
                          stroke="#D8CFC4"
                          strokeWidth={0.8}
                        />
                        {isSafe && (
                          <text
                            x={gx * CELL + CELL / 2}
                            y={gy * CELL + CELL / 2 + 4}
                            textAnchor="middle"
                            fontSize={12}
                            fill={startColor || '#B88A44'}
                          >
                            ★
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Home columns */}
                  {(['burgundy', 'sage', 'gold', 'slate'] as LudoColor[]).map((color) =>
                    LUDO_HOME_PATH_COORDS[color].slice(0, 5).map(([gx, gy], i) => (
                      <rect
                        key={`${color}_${i}`}
                        x={gx * CELL}
                        y={gy * CELL}
                        width={CELL}
                        height={CELL}
                        fill={`${LUDO_COLOR_META[color].fill}33`}
                        stroke={LUDO_COLOR_META[color].fill}
                        strokeWidth={0.7}
                      />
                    )),
                  )}

                  {/* Center Trophy Home */}
                  <polygon points={`${CELL * 6},${CELL * 6} ${CELL * 9},${CELL * 6} ${CELL * 7.5},${CELL * 7.5}`} fill="#2E5A46" opacity={0.85} />
                  <polygon points={`${CELL * 9},${CELL * 6} ${CELL * 9},${CELL * 9} ${CELL * 7.5},${CELL * 7.5}`} fill="#B88A44" opacity={0.85} />
                  <polygon points={`${CELL * 9},${CELL * 9} ${CELL * 6},${CELL * 9} ${CELL * 7.5},${CELL * 7.5}`} fill="#5B4E77" opacity={0.85} />
                  <polygon points={`${CELL * 6},${CELL * 9} ${CELL * 6},${CELL * 6} ${CELL * 7.5},${CELL * 7.5}`} fill="#7C223D" opacity={0.85} />
                  <circle cx={CELL * 7.5} cy={CELL * 7.5} r={11} fill="#FAF8F5" stroke="#1E1821" strokeWidth={1.2} />
                  <text x={CELL * 7.5} y={CELL * 7.5 + 4} textAnchor="middle" fontSize={11} fill="#B88A44">♛</text>

                  {/* Tokens */}
                  {ludo?.players.map((p, pIdx) =>
                    p.tokens.map((pos, tIdx) => {
                      const [gx, gy] = getTokenGridCoord(p.color, pos, tIdx);
                      const offset = pIdx * 2 - 1;
                      const cx = gx * CELL + CELL / 2 + (pos >= 0 && pos < 57 ? offset * 1.4 : 0);
                      const cy = gy * CELL + CELL / 2 + (pos >= 0 && pos < 57 ? offset * 1.4 : 0);
                      const isMovable = ludo.turnIndex === pIdx && movableSet.has(tIdx);
                      return (
                        <g
                          key={`${p.uid}_${tIdx}`}
                          onClick={() => isMovable && onAction({ action: 'ludo_move', tokenIndex: tIdx })}
                          className={isMovable ? 'cursor-pointer' : ''}
                        >
                          {isMovable && (
                            <circle
                              cx={cx}
                              cy={cy}
                              r={12}
                              fill="none"
                              stroke="#1E1821"
                              strokeWidth={2}
                              strokeDasharray="3 2"
                            />
                          )}
                          <circle
                            cx={cx}
                            cy={cy}
                            r={isMovable ? 9 : 7.8}
                            fill={LUDO_COLOR_META[p.color].fill}
                            stroke="#FFFFFF"
                            strokeWidth={2}
                          />
                          <text
                            x={cx}
                            y={cy + 3}
                            textAnchor="middle"
                            fontSize={8}
                            fontWeight={700}
                            fill="#FFFFFF"
                          >
                            {tIdx + 1}
                          </text>
                        </g>
                      );
                    }),
                  )}
                </svg>
              </div>

              {/* Controls & Turn Status */}
              <div className="space-y-4">
                {!ludo ? (
                  <button
                    type="button"
                    onClick={() => onAction({ action: 'ludo_reset' })}
                    className="w-full py-3.5 rounded-xl bg-[#7C223D] text-white text-sm font-medium"
                  >
                    Démarrer Ludo Royal ({Math.max(2, participants.length)} joueurs)
                  </button>
                ) : (
                  <>
                    <div className="rounded-2xl bg-white border border-[#E6DFD5] p-5 space-y-3">
                      {ludo.phase === 'won' && (
                        <div className="rounded-xl bg-[#F7F1E3] border border-[#E1D2B4] px-4 py-3 flex items-center gap-2 text-sm font-medium text-[#8E6524]">
                          <Trophy className="w-4 h-4" aria-hidden="true" />
                          <span>{ludo.lastEvent}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-[11px] text-[#6A5F69]">Tour actif</div>
                          <div className="font-serif text-xl font-medium text-[#1E1821]">
                            {currentLudoPlayer?.name}
                          </div>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-[#FAF8F5] border-2 border-[#1E1821] flex items-center justify-center font-serif text-3xl font-bold text-[#1E1821] lining-nums">
                          {ludo.dice ?? '—'}
                        </div>
                      </div>
                      <p className="text-xs text-[#6A5F69] leading-relaxed">{ludo.lastEvent}</p>

                      {ludo.phase === 'roll' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (soundEnabled) playSoftChime('dice');
                            triggerHaptic('dice');
                            onAction({ action: 'ludo_roll' });
                          }}
                          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31]"
                        >
                          <Dices className="w-4 h-4" aria-hidden="true" />
                          <span>Lancer le dé</span>
                        </button>
                      )}

                      {ludo.phase === 'move' && currentLudoPlayer && (
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-[#1E1821]">
                            Sélectionnez un pion à déplacer (+{ludo.dice}) :
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {Array.from(movableSet).map((tIdx) => (
                              <button
                                key={tIdx}
                                type="button"
                                onClick={() => onAction({ action: 'ludo_move', tokenIndex: tIdx })}
                                className="px-4 py-2 min-h-[40px] rounded-xl text-white text-xs font-medium"
                                style={{ backgroundColor: LUDO_COLOR_META[currentLudoPlayer.color].fill }}
                              >
                                Pion {tIdx + 1} ({currentLudoPlayer.tokens[tIdx] === -1 ? 'Sortir' : `case ${currentLudoPlayer.tokens[tIdx]}`})
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      {ludo.players.map((p, idx) => {
                        const finished = p.tokens.filter((t) => t === 57).length;
                        return (
                          <div
                            key={p.uid}
                            className={`rounded-xl border p-3 text-xs ${
                              ludo.turnIndex === idx
                                ? 'bg-white border-[#1E1821]'
                                : 'bg-[#FAF8F5] border-[#E6DFD5]'
                            }`}
                          >
                            <div className="flex items-center gap-2 font-medium text-[#1E1821]">
                              <span
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{ backgroundColor: LUDO_COLOR_META[p.color].fill }}
                              />
                              <span className="truncate">{p.name}</span>
                            </div>
                            <div className="text-[11px] text-[#6A5F69] mt-1 lining-nums tabular-nums">
                              {finished}/4 pions arrivés
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => onAction({ action: 'ludo_reset' })}
                      className="inline-flex items-center gap-1.5 text-xs text-[#6A5F69] hover:text-[#1E1821]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Réinitialiser la partie de Ludo</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {localTab === 'synced' && activeKind === 'truth_or_dare' && (
            <div className="max-w-xl mx-auto space-y-6 text-center">
              <div className="flex flex-wrap justify-center gap-2">
                {(['doux', 'complice', 'intense_18'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onAction({ action: 'tod_intensity', intensity: lvl })}
                    className={`px-4 py-2 min-h-[38px] rounded-xl text-xs font-medium border ${
                      tod?.intensity === lvl
                        ? 'bg-[#7C223D] text-white border-[#7C223D]'
                        : 'bg-white text-[#6A5F69] border-[#E6DFD5]'
                    }`}
                  >
                    {lvl === 'doux' ? 'Doux' : lvl === 'complice' ? 'Complice' : 'Intense (18+)'}
                  </button>
                ))}
              </div>

              <div className="rounded-3xl bg-white border border-[#E6DFD5] p-8 sm:p-10 space-y-4">
                <span className="text-xs font-medium uppercase tracking-wider text-[#7C223D]">
                  {tod?.currentCard?.kind === 'dare' ? 'Action' : 'Vérité'}
                </span>
                <p className="font-serif text-2xl sm:text-3xl font-medium text-[#1E1821] leading-snug">
                  {tod?.currentCard?.text || 'Tirez une carte Action ou Vérité pour lancer la manche !'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onAction({ action: 'tod_draw', kind: 'truth' })}
                  className="px-5 py-3.5 min-h-[48px] rounded-xl bg-[#2E5A46] text-white text-sm font-medium"
                >
                  Tirer une Vérité
                </button>
                <button
                  type="button"
                  onClick={() => onAction({ action: 'tod_draw', kind: 'dare' })}
                  className="px-5 py-3.5 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium"
                >
                  Tirer une Action
                </button>
              </div>
            </div>
          )}

          {localTab === 'synced' && activeKind === 'discovery_quiz' && (
            <div className="max-w-xl mx-auto space-y-6 text-center">
              <div className="rounded-3xl bg-white border border-[#E6DFD5] p-8 space-y-4">
                <p className="text-xs font-medium text-[#2E5A46]">
                  Manche {quiz?.round || 1} · Découverte Express
                </p>
                <h3 className="font-serif text-2xl sm:text-3xl font-medium text-[#1E1821]">
                  {quiz?.currentCard?.question || 'Appuyez sur Question suivante.'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                  {(quiz?.currentCard?.options || []).map((opt) => {
                    const myVote = quiz?.votes?.[myUid] === opt;
                    const count = Object.values(quiz?.votes || {}).filter((v) => v === opt).length;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => onAction({ action: 'quiz_vote', option: opt })}
                        className={`px-4 py-3 min-h-[48px] rounded-xl border text-xs sm:text-sm font-medium transition-colors ${
                          myVote
                            ? 'bg-[#2E5A46] text-white border-[#2E5A46]'
                            : 'bg-[#FAF8F5] text-[#1E1821] border-[#E6DFD5] hover:border-[#2E5A46]'
                        }`}
                      >
                        <div>{opt}</div>
                        {count > 0 && <div className="text-[11px] opacity-80 mt-0.5">{count} vote{count > 1 ? 's' : ''}</div>}
                      </button>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAction({ action: 'quiz_next' })}
                className="px-6 py-3 min-h-[44px] rounded-xl bg-[#1E1821] text-white text-sm font-medium"
              >
                Question suivante
              </button>
            </div>
          )}

          {localTab === 'duo_sync' && (
            <div className="max-w-xl mx-auto space-y-6 text-center">
              <div className="rounded-3xl bg-white border border-[#E6DFD5] p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between text-xs text-[#6A5F69]">
                  <span>Rapidité · 5 secondes</span>
                  <span className="font-mono font-semibold text-[#7C223D] tabular-nums">
                    {syncPhase === 'revealed' ? 'Révélé' : `${syncTimeLeft}s`}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#ECE6DD] overflow-hidden">
                  <div
                    className="h-full bg-[#7C223D] transition-all duration-500"
                    style={{ width: `${(syncTimeLeft / 5) * 100}%` }}
                  />
                </div>
                <h3 className="font-serif text-2xl sm:text-3xl font-medium text-[#1E1821]">
                  {syncQuestion.prompt}
                </h3>

                {syncPhase !== 'revealed' ? (
                  <div className="space-y-3">
                    <p className="text-xs font-medium text-[#2E5A46]">
                      {syncPhase === 'pick_p1'
                        ? `Au tour de ${participants[0]?.name || 'Joueur 1'} (choix secret)`
                        : `Au tour de ${participants[1]?.name || 'Joueur 2'} (même question !)`}
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => handleSyncPick(syncQuestion.optionA)}
                        className="px-4 py-4 min-h-[54px] rounded-2xl bg-[#FAF8F5] border border-[#E6DFD5] text-sm font-medium text-[#1E1821] hover:border-[#7C223D]"
                      >
                        {syncQuestion.optionA}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSyncPick(syncQuestion.optionB)}
                        className="px-4 py-4 min-h-[54px] rounded-2xl bg-[#FAF8F5] border border-[#E6DFD5] text-sm font-medium text-[#1E1821] hover:border-[#2E5A46]"
                      >
                        {syncQuestion.optionB}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] p-3">
                        <div className="text-[#6A5F69]">{participants[0]?.name || 'Joueur 1'}</div>
                        <div className="font-serif text-lg text-[#1E1821] mt-0.5">{syncP1}</div>
                      </div>
                      <div className="rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] p-3">
                        <div className="text-[#6A5F69]">{participants[1]?.name || 'Joueur 2'}</div>
                        <div className="font-serif text-lg text-[#1E1821] mt-0.5">{syncP2}</div>
                      </div>
                    </div>
                    <div
                      className={`rounded-xl p-3 text-xs font-medium ${
                        syncMatched
                          ? 'bg-[#ECF3EF] border border-[#B8D2C3] text-[#2E5A46]'
                          : 'bg-[#F7F1E3] border border-[#E1D2B4] text-[#8E6524]'
                      }`}
                    >
                      {syncMatched
                        ? 'Synchronisation parfaite ! Vous êtes sur la même longueur d’onde.'
                        : 'Complémentaires ! Une bonne occasion d’en rire et d’en discuter.'}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleStartDuoRound}
                  className="px-5 py-2.5 min-h-[42px] rounded-xl border border-[#E6DFD5] bg-white text-xs sm:text-sm font-medium text-[#1E1821]"
                >
                  Relancer le chrono
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSyncIndex((i) => i + 1);
                    setSyncP1(null);
                    setSyncP2(null);
                    setSyncPhase('pick_p1');
                    setSyncTimeLeft(5);
                    setSyncRunning(true);
                  }}
                  className="px-5 py-2.5 min-h-[42px] rounded-xl bg-[#1E1821] text-white text-xs sm:text-sm font-medium"
                >
                  Question suivante
                </button>
              </div>
            </div>
          )}

          {localTab === 'teams' && (
            <div className="max-w-xl mx-auto space-y-5">
              <div className="text-center space-y-1">
                <p className="text-xs font-medium text-[#B88A44]">
                  Soirée en équipe · Mode tournoi amical (2 à 8 joueurs)
                </p>
                <p className="text-xs text-[#6A5F69]">
                  Les joueurs sont automatiquement regroupés en duos. Ajoutez des points à chaque manche gagnée !
                </p>
              </div>
              <div className="space-y-3">
                {teams.map((team, idx) => (
                  <div
                    key={team.id}
                    className={`rounded-2xl border p-4 flex items-center justify-between gap-4 ${
                      idx === 0 && team.score > 0
                        ? 'bg-[#F7F1E3] border-[#E1D2B4]'
                        : 'bg-white border-[#E6DFD5]'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 font-serif text-xl font-medium text-[#1E1821]">
                        {idx === 0 && team.score > 0 && (
                          <Trophy className="w-4 h-4 text-[#B88A44]" aria-hidden="true" />
                        )}
                        <span>{team.label}</span>
                      </div>
                      <p className="text-xs text-[#6A5F69]">{team.members.join(' & ')}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-lg font-semibold text-[#1E1821] tabular-nums w-10 text-right">
                        {team.score}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const leadUid = participants.find((p) => p.name === team.members[0])?.uid;
                          if (!leadUid) return;
                          triggerHaptic('success');
                          setTeamScores((prev) => ({
                            ...prev,
                            [leadUid]: (prev[leadUid] || 0) + 10,
                          }));
                        }}
                        className="px-3 py-1.5 min-h-[36px] rounded-xl bg-[#7C223D] text-white text-xs font-medium"
                      >
                        +10 pts
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setTeamScores({})}
                  className="text-xs text-[#6A5F69] hover:text-[#1E1821] underline underline-offset-4"
                >
                  Réinitialiser les scores du tournoi
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
