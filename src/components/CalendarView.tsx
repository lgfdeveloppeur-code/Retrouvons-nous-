import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  buildIcsContent,
  buildMonthGrid,
  CALENDAR_TEMPLATES,
  normalizeDateKey,
  sortEvents,
  type CalendarCategory,
  type CoupleCalendarEvent,
} from '../game/calendar';
import { getTodayIsoDate } from '../game/loyalty';

interface CalendarViewProps {
  events: CoupleCalendarEvent[];
  onAddEvent: (event: Omit<CoupleCalendarEvent, 'id' | 'completed' | 'createdAtMs'>) => void;
  onToggleComplete: (id: string) => void;
  onDeleteEvent: (id: string) => void;
  onBackHome: () => void;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

const CATEGORY_LABELS: Record<CalendarCategory, string> = {
  dialogue: 'Dialogue',
  rendez_vous: 'Rendez-vous',
  tendresse: 'Tendresse',
  defi: 'Défi d’équipe',
};

const CATEGORY_COLORS: Record<CalendarCategory, string> = {
  dialogue: 'bg-[#7C223D]',
  rendez_vous: 'bg-[#B88A44]',
  tendresse: 'bg-[#2E5A46]',
  defi: 'bg-[#1E1821]',
};

export const CalendarView: React.FC<CalendarViewProps> = ({
  events,
  onAddEvent,
  onToggleComplete,
  onDeleteEvent,
  onBackHome,
}) => {
  const todayIso = getTodayIsoDate();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), monthIndex: now.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState(todayIso);

  // Form state
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('20:30');
  const [category, setCategory] = useState<CalendarCategory>('dialogue');
  const [note, setNote] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState(15);
  const [formError, setFormError] = useState<string | null>(null);

  // Notification permission status
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const grid = useMemo(() => buildMonthGrid(cursor.year, cursor.monthIndex), [cursor]);
  const monthLabel = new Date(cursor.year, cursor.monthIndex, 1).toLocaleDateString('fr-FR', {
    month: 'long',
    year: 'numeric',
  });

  const eventsByDate = useMemo(() => {
    const map: Record<string, CoupleCalendarEvent[]> = {};
    for (const ev of sortEvents(events)) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [events]);

  const selectedEvents = eventsByDate[selectedDate] || [];
  const upcomingEvents = useMemo(
    () => sortEvents(events).filter((ev) => !ev.completed && ev.date >= todayIso).slice(0, 6),
    [events, todayIso],
  );
  const completedCount = useMemo(() => events.filter((e) => e.completed).length, [events]);

  const shiftMonth = (delta: number) => {
    const d = new Date(cursor.year, cursor.monthIndex + delta, 1);
    setCursor({ year: d.getFullYear(), monthIndex: d.getMonth() });
  };

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        new Notification('Retrouvons-nous', {
          body: 'Vos rappels de moments à deux sont maintenant activés.',
          icon: '/pwa-192x192.png',
        });
      }
    } catch {
      // Ignore permission rejection
    }
  };

  const handleApplyTemplate = (tpl: (typeof CALENDAR_TEMPLATES)[number]) => {
    setTitle(tpl.title);
    setTime(tpl.time);
    setCategory(tpl.category);
    setNote(tpl.note);
    setReminderMinutes(tpl.reminderMinutes);
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) {
      setFormError('Ajoutez un titre pour votre moment à deux.');
      return;
    }
    setFormError(null);
    onAddEvent({
      title: clean,
      date: selectedDate,
      time,
      category,
      note: note.trim(),
      reminderMinutes,
    });
    setTitle('');
    setNote('');
  };

  const handleDownloadIcs = (ev: CoupleCalendarEvent) => {
    const content = buildIcsContent(ev);
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `retrouvons-nous-${ev.date}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 pb-24 space-y-10">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-[#B88A44] mb-2">
            Emploi du temps personnalisé · +20 pts par rituel accompli
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#1E1821]">
            Notre calendrier à deux
          </h1>
          <p className="text-sm text-[#6A5F69] mt-2 max-w-xl leading-relaxed">
            Planifiez vos soirées cartes, dîners sans écran et marches complices avec rappels et export vers l’agenda de votre téléphone.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {notifPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void handleRequestNotifications()}
              className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-medium border transition-colors ${
                notifPermission === 'granted'
                  ? 'bg-[#ECF3EF] border-[#B8D2C3] text-[#2E5A46]'
                  : 'bg-white border-[#E6DFD5] text-[#1E1821] hover:border-[#7C223D]/40'
              }`}
            >
              {notifPermission === 'granted' ? (
                <>
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  <span>Rappels activés</span>
                </>
              ) : (
                <>
                  <BellOff className="w-4 h-4" aria-hidden="true" />
                  <span>Activer les notifications</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onBackHome}
            className="px-4 py-2.5 min-h-[44px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#6A5F69] hover:text-[#1E1821]"
          >
            Accueil
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-3 gap-6 py-5 border-t border-b border-[#E6DFD5]">
        <div>
          <div className="font-serif text-3xl sm:text-4xl font-medium text-[#1E1821] lining-nums tabular-nums">
            {events.length}
          </div>
          <div className="text-xs text-[#6A5F69] mt-1">Moments planifiés</div>
        </div>
        <div>
          <div className="font-serif text-3xl sm:text-4xl font-medium text-[#2E5A46] lining-nums tabular-nums">
            {completedCount}
          </div>
          <div className="text-xs text-[#6A5F69] mt-1">Rituels accomplis</div>
        </div>
        <div>
          <div className="font-serif text-3xl sm:text-4xl font-medium text-[#B88A44] lining-nums tabular-nums">
            {upcomingEvents.length}
          </div>
          <div className="text-xs text-[#6A5F69] mt-1">À venir bientôt</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Monthly Grid */}
        <section className="lg:col-span-7 bg-white border border-[#E6DFD5] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#1E1821] capitalize">
              {monthLabel}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Mois précédent"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-[#1E1821] hover:border-[#7C223D]/40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Mois suivant"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-[#1E1821] hover:border-[#7C223D]/40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[#6A5F69]">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {grid.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} className="aspect-square" />;
              }
              const key = normalizeDateKey(cursor.year, cursor.monthIndex, day);
              const dayEvents = eventsByDate[key] || [];
              const isSelected = key === selectedDate;
              const isToday = key === todayIso;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedDate(key)}
                  className={`aspect-square rounded-xl flex flex-col items-center justify-center gap-1 text-sm tabular-nums transition-colors border ${
                    isSelected
                      ? 'bg-[#7C223D] text-white border-[#7C223D] font-medium'
                      : isToday
                        ? 'bg-[#F7F1E3] text-[#1E1821] border-[#B88A44]/60 font-medium'
                        : 'bg-[#FAF8F5] text-[#1E1821] border-transparent hover:border-[#E6DFD5]'
                  }`}
                >
                  <span>{day}</span>
                  {dayEvents.length > 0 && (
                    <span className="flex items-center gap-0.5">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <span
                          key={ev.id}
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-white' : CATEGORY_COLORS[ev.category]
                          }`}
                        />
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Day Events */}
          <div className="pt-4 border-t border-[#E6DFD5] space-y-3">
            <h3 className="font-serif text-xl font-medium text-[#1E1821]">
              Rendez-vous du{' '}
              {new Date(`${selectedDate}T12:00:00`).toLocaleDateString('fr-FR', {
                day: 'numeric',
                month: 'long',
              })}
            </h3>
            {selectedEvents.length === 0 ? (
              <p className="text-xs text-[#6A5F69]">
                Aucun moment prévu ce jour-là. Utilisez le formulaire à droite pour en créer un.
              </p>
            ) : (
              <div className="space-y-2.5">
                {selectedEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                      ev.completed
                        ? 'bg-[#ECF3EF]/60 border-[#C6DCCC]'
                        : 'bg-[#FAF8F5] border-[#E6DFD5]'
                    }`}
                  >
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#6A5F69]">
                        <span className="font-mono tabular-nums text-[#7C223D]">{ev.time}</span>
                        <span aria-hidden="true">·</span>
                        <span>{CATEGORY_LABELS[ev.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span>Rappel {ev.reminderMinutes} min</span>
                      </div>
                      <p
                        className={`text-sm font-medium ${
                          ev.completed ? 'line-through text-[#6A5F69]' : 'text-[#1E1821]'
                        }`}
                      >
                        {ev.title}
                      </p>
                      {ev.note && <p className="text-xs text-[#6A5F69] leading-relaxed">{ev.note}</p>}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleComplete(ev.id)}
                        aria-label={ev.completed ? 'Marquer à faire' : 'Marquer accompli'}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                          ev.completed
                            ? 'bg-[#2E5A46] text-white'
                            : 'bg-white border border-[#E6DFD5] text-[#2E5A46] hover:bg-[#ECF3EF]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{ev.completed ? 'Fait' : 'Valider'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadIcs(ev)}
                        aria-label="Exporter dans l’agenda (.ics)"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white border border-[#E6DFD5] text-[#6A5F69] hover:text-[#1E1821]"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEvent(ev.id)}
                        aria-label="Supprimer le rendez-vous"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white border border-[#E6DFD5] text-[#6A5F69] hover:text-[#8E1C2E]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Add Event Form & Quick Templates */}
        <section className="lg:col-span-5 bg-white border border-[#E6DFD5] rounded-2xl p-5 sm:p-6 space-y-6">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#1E1821] mb-1">
              Ajouter un rituel
            </h2>
            <p className="text-xs text-[#6A5F69]">
              Choisissez un modèle rapide ou personnalisez votre créneau pour le {selectedDate}.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CALENDAR_TEMPLATES.map((tpl) => (
              <button
                key={tpl.title}
                type="button"
                onClick={() => handleApplyTemplate(tpl)}
                className="text-left p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] hover:border-[#7C223D]/40 transition-colors"
              >
                <div className="text-xs font-medium text-[#1E1821] leading-snug">{tpl.title}</div>
                <div className="text-[11px] text-[#6A5F69] font-mono mt-0.5">{tpl.time}</div>
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <p className="text-xs text-[#8E1C2E] bg-[#FDF2F2] rounded-xl px-3 py-2">{formError}</p>
            )}

            <div>
              <label htmlFor="cal-title" className="block text-xs font-medium text-[#1E1821] mb-1.5">
                Titre du moment
              </label>
              <input
                id="cal-title"
                type="text"
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex. Soirée chapitre 2 au calme"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cal-time" className="block text-xs font-medium text-[#1E1821] mb-1.5">
                  Heure
                </label>
                <input
                  id="cal-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="cal-reminder" className="block text-xs font-medium text-[#1E1821] mb-1.5">
                  Rappel avant
                </label>
                <select
                  id="cal-reminder"
                  value={reminderMinutes}
                  onChange={(e) => setReminderMinutes(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
                >
                  <option value={0}>À l’heure pile</option>
                  <option value={15}>15 min avant</option>
                  <option value={30}>30 min avant</option>
                  <option value={60}>1 heure avant</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="cal-cat" className="block text-xs font-medium text-[#1E1821] mb-1.5">
                Type de moment
              </label>
              <select
                id="cal-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as CalendarCategory)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
              >
                <option value="dialogue">Dialogue &amp; cartes</option>
                <option value="rendez_vous">Rendez-vous</option>
                <option value="tendresse">Tendresse &amp; détente</option>
                <option value="defi">Défi d’équipe</option>
              </select>
            </div>

            <div>
              <label htmlFor="cal-note" className="block text-xs font-medium text-[#1E1821] mb-1.5">
                Intention ou note (optionnel)
              </label>
              <textarea
                id="cal-note"
                rows={2}
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ex. Préparer une tisane et couper les notifications."
                className="w-full p-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none resize-y"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31] transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Enregistrer ce rendez-vous</span>
            </button>
          </form>

          {upcomingEvents.length > 0 && (
            <div className="pt-4 border-t border-[#E6DFD5] space-y-2">
              <h3 className="text-xs font-medium text-[#6A5F69] flex items-center gap-1.5">
                <CalendarIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Prochains rappels</span>
              </h3>
              <ul className="space-y-1.5 text-xs text-[#1E1821]">
                {upcomingEvents.map((ev) => (
                  <li key={ev.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{ev.title}</span>
                    <span className="font-mono tabular-nums text-[#6A5F69] shrink-0">
                      {ev.date} · {ev.time}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
