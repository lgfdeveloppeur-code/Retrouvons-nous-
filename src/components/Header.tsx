import React, { useState } from 'react';
import { Bell, Check, CheckCheck, EyeOff, Palette } from 'lucide-react';
import { type AppNotificationItem } from '../lib/notificationsService';
import { APP_THEMES, type AppThemeId } from '../lib/themeService';

export type AppScreen =
  | 'home'
  | 'player'
  | 'discovery'
  | 'map'
  | 'history'
  | 'calendar'
  | 'rewards'
  | 'admin'
  | 'lobby'
  | 'game'
  | 'paused'
  | 'summary';

interface HeaderProps {
  screen: AppScreen;
  onNavigateHome: () => void;
  onNavigatePlayer: () => void;
  onNavigateDiscovery: () => void;
  onNavigateMap: () => void;
  onNavigateCalendar: () => void;
  onNavigateRewards: () => void;
  onNavigateHistory: () => void;
  onPrimaryAction: () => void;
  primaryLabel: string;
  historyCount: number;
  loyaltyPoints: number;
  activePlayerPseudo: string | null;
  notifications?: AppNotificationItem[];
  unreadNotifications?: number;
  onMarkNotificationsRead?: () => void;
  onOpenNotificationRoom?: (roomCode: string) => void;
  themeId?: AppThemeId;
  onChangeTheme?: (next: AppThemeId) => void;
  onEnablePrivacy?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  screen,
  onNavigateHome,
  onNavigatePlayer,
  onNavigateDiscovery,
  onNavigateMap,
  onNavigateCalendar,
  onNavigateRewards,
  onNavigateHistory,
  onPrimaryAction,
  primaryLabel,
  historyCount,
  loyaltyPoints,
  activePlayerPseudo,
  notifications = [],
  unreadNotifications = 0,
  onMarkNotificationsRead,
  onOpenNotificationRoom,
  themeId = 'bordeaux',
  onChangeTheme,
  onEnablePrivacy,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-sm border-b border-[#E6DFD5]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-5">
        <a
          href="#accueil"
          onClick={(e) => {
            e.preventDefault();
            onNavigateHome();
          }}
          className="inline-flex items-center gap-2 font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#1E1821] whitespace-nowrap shrink-0"
        >
          <img
            src="/icon.svg"
            alt=""
            className="w-7 h-7 rounded-lg shrink-0 shadow-xs"
            aria-hidden="true"
          />
          <span>Retrouvons-nous</span>
        </a>

        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-3.5 lg:gap-5 text-sm font-medium text-[#6A5F69]"
        >
          <button
            type="button"
            onClick={onNavigateHome}
            className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
              screen === 'home' ? 'border-[#7C223D] text-[#1E1821]' : 'border-transparent hover:text-[#1E1821]'
            }`}
          >
            Accueil
          </button>
          <button
            type="button"
            onClick={onNavigatePlayer}
            className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
              screen === 'player' ? 'border-[#7C223D] text-[#1E1821]' : 'border-transparent hover:text-[#1E1821]'
            }`}
          >
            {activePlayerPseudo ? activePlayerPseudo : 'Joueur'}
          </button>
          <button
            type="button"
            onClick={onNavigateDiscovery}
            className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
              screen === 'discovery' ? 'border-[#2E5A46] text-[#1E1821]' : 'border-transparent hover:text-[#1E1821]'
            }`}
          >
            Rencontres
          </button>
          <button
            type="button"
            onClick={onNavigateMap}
            className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
              screen === 'map' ? 'border-[#2E5A46] text-[#1E1821]' : 'border-transparent hover:text-[#1E1821]'
            }`}
          >
            Carte
          </button>
          <button
            type="button"
            onClick={onNavigateCalendar}
            className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
              screen === 'calendar' ? 'border-[#7C223D] text-[#1E1821]' : 'border-transparent hover:text-[#1E1821]'
            }`}
          >
            Agenda
          </button>
          <button
            type="button"
            onClick={onNavigateRewards}
            className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors tabular-nums ${
              screen === 'rewards' ? 'border-[#B88A44] text-[#1E1821]' : 'border-transparent hover:text-[#1E1821]'
            }`}
          >
            {loyaltyPoints > 0 ? `Fidélité (${loyaltyPoints})` : 'Fidélité'}
          </button>
          <button
            type="button"
            onClick={onNavigateHistory}
            className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors tabular-nums ${
              screen === 'history' ? 'border-[#7C223D] text-[#1E1821]' : 'border-transparent hover:text-[#1E1821]'
            }`}
          >
            {historyCount > 0 ? `Parties (${historyCount})` : 'Parties'}
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0 relative">
          {onEnablePrivacy && (
            <button
              type="button"
              aria-label="Mode discret"
              title="Mode discret (flouter l’écran)"
              onClick={() => {
                setThemeOpen(false);
                setNotifOpen(false);
                onEnablePrivacy();
              }}
              className="hidden sm:flex w-10 h-10 rounded-xl border border-[#E6DFD5] bg-white items-center justify-center text-[#1E1821] hover:border-[#7C223D] shrink-0"
            >
              <EyeOff className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          {onChangeTheme && (
            <button
              type="button"
              aria-label="Changer de thème"
              title="Changer de thème"
              onClick={() => {
                setThemeOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              className="w-10 h-10 rounded-xl border border-[#E6DFD5] bg-white flex items-center justify-center text-[#1E1821] hover:border-[#7C223D] shrink-0"
            >
              <Palette className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          {themeOpen && onChangeTheme && (
            <div className="absolute right-12 top-12 w-64 max-w-[85vw] rounded-2xl bg-white border border-[#E6DFD5] shadow-xl p-3 space-y-1.5 z-50">
              <div className="px-2 py-1 text-xs font-semibold text-[#1E1821]">
                Ambiance &amp; thème
              </div>
              {APP_THEMES.map((t) => {
                const selected = t.id === themeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onChangeTheme(t.id);
                      setThemeOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'bg-[#F5ECEF] border-[#7C223D]'
                        : 'bg-[#FAF8F5] border-transparent hover:border-[#E6DFD5]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="flex -space-x-1 shrink-0"
                        aria-hidden="true"
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-black/15"
                          style={{ backgroundColor: t.bg }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-black/15"
                          style={{ backgroundColor: t.accent }}
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-medium text-[#1E1821] truncate">
                          {t.label}
                        </span>
                        <span className="block text-[10px] text-[#6A5F69] truncate">
                          {t.subtitle}
                        </span>
                      </span>
                    </span>
                    {selected && (
                      <Check className="w-3.5 h-3.5 text-[#7C223D] shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
              {onEnablePrivacy && (
                <button
                  type="button"
                  onClick={() => {
                    setThemeOpen(false);
                    onEnablePrivacy();
                  }}
                  className="w-full mt-1 pt-2 border-t border-[#E6DFD5] flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-[#6A5F69] hover:text-[#1E1821]"
                >
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Activer le mode discret</span>
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            aria-label="Notifications"
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              setThemeOpen(false);
              if (next && unreadNotifications > 0 && onMarkNotificationsRead) {
                onMarkNotificationsRead();
              }
            }}
            className="relative w-10 h-10 rounded-xl border border-[#E6DFD5] bg-white flex items-center justify-center text-[#1E1821] hover:border-[#7C223D] shrink-0"
          >
            <Bell className="w-4 h-4" aria-hidden="true" />
            {unreadNotifications > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#7C223D] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-12 w-80 max-w-[90vw] rounded-2xl bg-white border border-[#E6DFD5] shadow-xl p-4 space-y-3 z-50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1E1821]">Notifications</span>
                {notifications.length > 0 && onMarkNotificationsRead && (
                  <button
                    type="button"
                    onClick={() => onMarkNotificationsRead()}
                    className="inline-flex items-center gap-1 text-[11px] text-[#2E5A46] hover:underline"
                  >
                    <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tout lire</span>
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-[#6A5F69] py-3 text-center">
                  Aucune notification pour le moment. Les réponses scellées, pauses et invitations s’afficheront ici.
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto space-y-2">
                  {notifications.slice(0, 10).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        if (n.roomCode && onOpenNotificationRoom) {
                          onOpenNotificationRoom(n.roomCode);
                        }
                      }}
                      className={`w-full text-left rounded-xl p-3 border text-xs transition-colors ${
                        n.read
                          ? 'bg-[#FAF8F5] border-[#E6DFD5]'
                          : 'bg-[#F7F1E3] border-[#E1D2B4]'
                      }`}
                    >
                      <div className="font-medium text-[#1E1821]">{n.title}</div>
                      <div className="text-[11px] text-[#6A5F69] mt-0.5 leading-snug">{n.body}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2 min-h-[40px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31] transition-colors whitespace-nowrap shrink-0"
          >
            {primaryLabel}
          </button>
        </div>
      </div>
    </header>
  );
};
