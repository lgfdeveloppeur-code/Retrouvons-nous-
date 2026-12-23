export type CalendarCategory = 'dialogue' | 'rendez_vous' | 'tendresse' | 'defi';

export interface CoupleCalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  category: CalendarCategory;
  note: string;
  reminderMinutes: number; // 0 = at time, 15, 30, 60
  completed: boolean;
  createdAtMs: number;
}

export const CALENDAR_TEMPLATES: Omit<CoupleCalendarEvent, 'id' | 'date' | 'completed' | 'createdAtMs'>[] = [
  {
    title: 'Soirée cartes Retrouvons-nous',
    time: '20:30',
    category: 'dialogue',
    note: '30 minutes sans téléphone pour tirer 5 cartes ensemble.',
    reminderMinutes: 15,
  },
  {
    title: 'Dîner sans écran',
    time: '19:30',
    category: 'rendez_vous',
    note: 'Un repas calme à écouter chacun sa journée.',
    reminderMinutes: 30,
  },
  {
    title: 'Promenade à deux',
    time: '16:00',
    category: 'tendresse',
    note: 'Sortir marcher 30 minutes loin de la routine.',
    reminderMinutes: 30,
  },
  {
    title: 'Point d’équipe & gratitude',
    time: '21:00',
    category: 'defi',
    note: 'Trois mercis sincères et un petit objectif pour la semaine.',
    reminderMinutes: 15,
  },
];

export function normalizeDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function buildMonthGrid(year: number, monthIndex: number): (number | null)[] {
  const firstDay = new Date(year, monthIndex, 1);
  // Convert JS Sunday=0 to Monday=0
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function sortEvents(events: CoupleCalendarEvent[]): CoupleCalendarEvent[] {
  return [...events].sort((a, b) => {
    const ka = `${a.date}T${a.time || '00:00'}`;
    const kb = `${b.date}T${b.time || '00:00'}`;
    return ka.localeCompare(kb);
  });
}

function escapeIcsText(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

export function buildIcsContent(event: CoupleCalendarEvent): string {
  const cleanDate = event.date.replace(/-/g, '');
  const cleanTime = (event.time || '20:00').replace(/:/g, '') + '00';
  const start = `${cleanDate}T${cleanTime}`;
  // Default duration 1 hour
  const [hh, mm] = (event.time || '20:00').split(':').map(Number);
  const endHour = String((hh + 1) % 24).padStart(2, '0');
  const endMin = String(mm || 0).padStart(2, '0');
  const end = `${cleanDate}T${endHour}${endMin}00`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Retrouvons-nous//Couple Calendar//FR',
    'BEGIN:VEVENT',
    `UID:${event.id}@retrouvons-nous.app`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(event.note || 'Moment privilégié à deux avec Retrouvons-nous.')}`,
    'BEGIN:VALARM',
    `TRIGGER:-PT${Math.max(0, event.reminderMinutes)}M`,
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(event.title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function isValidWhatsAppPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

export function sanitizeWhatsAppDigits(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 15);
}

export function buildWhatsAppUrl(rawPhone: string, message?: string): string | null {
  const digits = sanitizeWhatsAppDigits(rawPhone);
  if (digits.length < 8) return null;
  const base = `https://wa.me/${digits}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}
