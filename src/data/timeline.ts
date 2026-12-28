import type { Course } from './courses';
import type { StudyParagraph } from './history6';

const duplicateEventIds: Record<string, string> = {
  'from-antiquity:476': 'fall-western-rome-476',
  'europe-9-11:476': 'fall-western-rome-476',
  'rise-of-islam:622': 'hijra-622',
  'europe-9-11:622': 'hijra-622',
  'clovis-to-charlemagne:732': 'poitiers-732',
  'europe-9-11:732': 'poitiers-732',
  'clovis-to-charlemagne:800': 'charlemagne-emperor-800',
  'europe-9-11:800': 'charlemagne-emperor-800',
  'clovis-to-charlemagne:843': 'verdun-843',
  'europe-9-11:843': 'verdun-843',
  'europe-9-11:962': 'otto-coronation-962',
};
const preferredEventText: Record<string, string> = {
  'fall-western-rome-476': 'Падение Западной Римской империи — условная граница Античности и Средневековья.',
  'hijra-622': 'Хиджра: переселение Мухаммеда из Мекки в Медину, начало мусульманского летоисчисления.',
  'poitiers-732': 'Битва при Пуатье: Карл Мартелл победил арабов, остановив их продвижение в Западную Европу.',
  'charlemagne-emperor-800': 'Карл Великий коронован императором.',
  'verdun-843': 'Верденский раздел империи Карла Великого.',
};

export function timelineYearStart(year: string) {
  // Первый год или первый римский номер века, включая диапазоны
  // «VI — середина IX в.» и «VIII—XI вв.». Не сортируем весь век как число 0.
  const numeric = year.match(/\d{1,4}/);
  const century = year.match(/\b([IVXLCDM]+)\b/i);
  if (numeric && (!century || numeric.index! < century.index!)) return Number(numeric[0]);
  if (!century) return Number.MAX_SAFE_INTEGER;
  const romanValues: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  const n = century[1].toUpperCase().split('').reduce((total, symbol, i, symbols) => total + (romanValues[symbol] < (romanValues[symbols[i + 1]] ?? 0) ? -romanValues[symbol] : romanValues[symbol]), 0);
  const offset = /^(сер\.|середина)/i.test(year) ? 50 : /^(кон\.|конец)/i.test(year) ? 75 : 1;
  return (n - 1) * 100 + offset;
}

type Event = StudyParagraph['timeline'][number];
export type TimelineEntry = { id: string; event: Event; sourceParagraph: StudyParagraph; paragraphs: StudyParagraph[] };

export function buildTimeline(course: Course): TimelineEntry[] {
  const grouped = new Map<string, TimelineEntry>();
  for (const paragraph of course.paragraphs) {
    for (const event of paragraph.timeline) {
      // Не объединяем события только по году: 1206 может означать разные события.
      const id = duplicateEventIds[`${paragraph.id}:${event.year}`] ?? `${event.year}:${event.text}`;
      const existing = grouped.get(id);
      if (existing) {
        if (!existing.paragraphs.some(item => item.id === paragraph.id)) existing.paragraphs.push(paragraph);
        if (existing.event.related && !event.related) {
          existing.event = { ...event, text: preferredEventText[id] ?? event.text };
          existing.sourceParagraph = paragraph;
        }
      } else {
        grouped.set(id, { id, event: { ...event, text: preferredEventText[id] ?? event.text }, sourceParagraph: paragraph, paragraphs: [paragraph] });
      }
    }
  }
  return [...grouped.values()].sort((a, b) => timelineYearStart(a.event.year) - timelineYearStart(b.event.year));
}
