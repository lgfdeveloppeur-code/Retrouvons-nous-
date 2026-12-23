import React from 'react';
import { ArrowRight, Trash2 } from 'lucide-react';
import { type LocalSession } from '../lib/localStore';
import { type CloudRoom } from '../lib/roomsService';

interface HistoryViewProps {
  isSignedIn: boolean;
  cloudRooms: CloudRoom[];
  localSessions: LocalSession[];
  loadingCloud: boolean;
  onOpenCloudRoom: (room: CloudRoom) => void;
  onDeleteCloudRoom: (roomCode: string) => void;
  onOpenLocalSession: (session: LocalSession) => void;
  onDeleteLocalSession: (id: string) => void;
  onBackHome: () => void;
}

const statusLabel = (status: string): string => {
  switch (status) {
    case 'waiting':
      return 'En attente';
    case 'playing':
      return 'En cours';
    case 'paused':
      return 'En pause';
    case 'finished':
      return 'Terminée';
    default:
      return status;
  }
};

export const HistoryView: React.FC<HistoryViewProps> = ({
  isSignedIn,
  cloudRooms,
  localSessions,
  loadingCloud,
  onOpenCloudRoom,
  onDeleteCloudRoom,
  onOpenLocalSession,
  onDeleteLocalSession,
  onBackHome,
}) => {
  const formatDate = (ms: number) =>
    new Date(ms).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16 pb-24 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E6DFD5]">
        <div>
          <h1 className="font-serif text-4xl font-medium text-[#1E1821] mb-2">
            Vos parties sauvegardées
          </h1>
          <p className="text-sm text-[#6A5F69]">
            Reprenez un dialogue en cours ou relisez vos bilans et missions passés.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackHome}
          className="text-sm font-medium text-[#7C223D] hover:text-[#641B31] underline underline-offset-4 self-start sm:self-end min-h-[40px]"
        >
          Nouvelle partie
        </button>
      </div>

      {/* Cloud Rooms */}
      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
          Parties à deux téléphones
        </h2>

        {!isSignedIn ? (
          <p className="text-sm text-[#6A5F69] py-4">
            Connectez-vous avec Google depuis l’accueil pour retrouver vos salons privés synchronisés.
          </p>
        ) : loadingCloud ? (
          <p className="text-sm text-[#6A5F69] py-4">Chargement de vos salons…</p>
        ) : cloudRooms.length === 0 ? (
          <p className="text-sm text-[#6A5F69] py-4">
            Aucune partie à deux téléphones pour l’instant.
          </p>
        ) : (
          <div className="divide-y divide-[#E6DFD5] border-t border-b border-[#E6DFD5]">
            {cloudRooms.map((room) => (
              <div
                key={room.code}
                className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span className="font-serif text-2xl font-medium text-[#1E1821]">
                      {room.hostName} &amp; {room.guestName || 'En attente'}
                    </span>
                    <span className="font-mono text-xs text-[#7C223D] tabular-nums">
                      {room.code}
                    </span>
                  </div>
                  <div className="text-xs text-[#6A5F69] tabular-nums">
                    {statusLabel(room.status)}
                    <span className="mx-2" aria-hidden="true">·</span>
                    {room.revealedCardIds.length} / {room.totalCards} cartes révélées
                    <span className="mx-2" aria-hidden="true">·</span>
                    {formatDate(room.updatedAtMs)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenCloudRoom(room)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl bg-[#F5ECEF] text-sm font-medium text-[#7C223D] hover:bg-[#ECDCE2] transition-colors whitespace-nowrap"
                  >
                    <span>{room.status === 'finished' ? 'Relire le bilan' : 'Ouvrir'}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCloudRoom(room.code)}
                    aria-label={`Supprimer la partie ${room.code}`}
                    className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-[#6A5F69] hover:text-[#8E1C2E] hover:bg-[#FDF2F2] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Local Duo Sessions */}
      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
          Parties sur un seul téléphone (Mode duo)
        </h2>

        {localSessions.length === 0 ? (
          <p className="text-sm text-[#6A5F69] py-4">
            Aucune partie locale sauvegardée sur cet appareil.
          </p>
        ) : (
          <div className="divide-y divide-[#E6DFD5] border-t border-b border-[#E6DFD5]">
            {localSessions.map((session) => {
              const revealedCount = Object.keys(session.submissions).filter((k) => {
                if (!k.endsWith('_host')) return false;
                const cid = k.replace('_host', '');
                return Boolean(session.submissions[`${cid}_guest`]);
              }).length;
              const totalCards = session.selectedChapterIds.length * 10;

              return (
                <div
                  key={session.id}
                  className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <span className="font-serif text-2xl font-medium text-[#1E1821]">
                        {session.hostName} &amp; {session.guestName}
                      </span>
                      <span className="font-mono text-xs text-[#6A5F69] tabular-nums">
                        {session.code}
                      </span>
                    </div>
                    <div className="text-xs text-[#6A5F69] tabular-nums">
                      {statusLabel(session.status)}
                      <span className="mx-2" aria-hidden="true">·</span>
                      {revealedCount} / {totalCards} cartes révélées
                      <span className="mx-2" aria-hidden="true">·</span>
                      {formatDate(session.updatedAtMs)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenLocalSession(session)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl bg-[#F5ECEF] text-sm font-medium text-[#7C223D] hover:bg-[#ECDCE2] transition-colors whitespace-nowrap"
                    >
                      <span>{session.status === 'finished' ? 'Relire le bilan' : 'Reprendre'}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLocalSession(session.id)}
                      aria-label={`Supprimer la session locale ${session.code}`}
                      className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-[#6A5F69] hover:text-[#8E1C2E] hover:bg-[#FDF2F2] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
