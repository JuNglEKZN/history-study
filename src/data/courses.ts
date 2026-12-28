import { paragraphs as worldParagraphs, type StudyParagraph } from './history6';
import { knowledgeBase, type ChapterRecord } from './knowledgeBase';
import { worldExamPreparation, type ExamPreparation } from './examPreparation';
import { russiaParagraphs, russiaChapterTitles } from './russia6';

export type CourseId = 'world' | 'russia';
export type Course = {
  id: CourseId;
  title: string;
  shortTitle: string;
  textbook: string;
  chapters: readonly ChapterRecord[];
  paragraphs: readonly StudyParagraph[];
  preparation: Record<string, ExamPreparation>;
  chapterOverview: readonly string[];
};

// Порядок и страницы действующего курса берём из канонического каталога.
// В исходном массиве §2 и §3 были переставлены, а главы II–III не выделялись.
const orderedWorldParagraphs = knowledgeBase.chapters.flatMap(chapter =>
  chapter.lessons.filter(lesson => lesson.state === 'ready').map(lesson => {
    const paragraph = worldParagraphs.find(item => item.id === lesson.id);
    if (!paragraph) throw new Error('В каталоге отсутствует содержание: ' + lesson.id);
    return { ...paragraph, pages: Array.from({ length: lesson.textbookPages[1] - lesson.textbookPages[0] + 1 }, (_, i) => lesson.textbookPages[0] + i) };
  }),
);
export const courses: Record<CourseId, Course> = {
  world: {
    id: 'world', title: 'Всеобщая история · 6 класс', shortTitle: 'Всеобщая история',
    textbook: 'Всеобщая история. История Средних веков. 6 класс, 2-е издание',
    chapters: knowledgeBase.chapters, paragraphs: orderedWorldParagraphs, preparation: worldExamPreparation,
    chapterOverview: [
      'Падение Западной Римской империи, Византия, франки и формирование средневековой Европы.',
      'Возникновение ислама, создание халифата, развитие науки и культуры мусульманского мира.',
      'Устройство феодального общества, роль Церкви, жизнь крестьян и горожан.',
      'Крестовые походы, становление монархий, Священная Римская империя и культура Запада.',
      'Кочевые империи и цивилизации Китая, Японии, Индии, Африки и Америки.',
      'Кризисы XIV века, гибель Византии, укрепление государств и начало Возрождения.',
    ],
  },
  russia: {
    id: 'russia', title: 'История России · 6 класс', shortTitle: 'История России',
    textbook: 'В. Р. Мединский, А. В. Торкунов. История России, IX — начало XVI в. 6 класс, 3-е обновл. изд., 2025',
    chapters: russiaChapterTitles.map((title, i) => ({
      id: 'ru-chapter-' + (i + 1), number: i + 1, title,
      lessons: russiaParagraphs.filter(paragraph => paragraph.chapter === i + 1).map(paragraph => ({
        id: paragraph.id, number: paragraph.number, title: paragraph.title,
        textbookPages: [paragraph.pages[0], paragraph.pages.at(-1)!] as const, state: 'ready' as const,
      })),
    })),
    paragraphs: russiaParagraphs,
    preparation: Object.fromEntries(russiaParagraphs.map(paragraph => [paragraph.id, paragraph.exam])),
    chapterOverview: [
      'Расселение славян, создание Руси, Крещение, расцвет при Ярославе и последние годы единства.',
      'Раздробленность, развитие Владимиро-Суздальской, Новгородской и Юго-Западной земель, культура и быт.',
      'Монгольское нашествие, защита от западных противников, зависимость от Орды и возвышение Москвы.',
      'Усиление Москвы, завершение объединения земель, независимость, органы управления и культура.',
    ],
  },
};

export const allParagraphs = Object.values(courses).flatMap(course => course.paragraphs);
export function paragraphPages(paragraph: StudyParagraph) {
  return `${paragraph.pages[0]}–${paragraph.pages.at(-1)}`;
}

// Старые записи шкалы могли содержать номер страницы из другого раздела
// или ноль. В таком случае не показываем недостоверную точную страницу.
export function sourcePageLabel(paragraph: StudyParagraph, page?: number) {
  return page !== undefined && paragraph.pages.includes(page) ? String(page) : paragraphPages(paragraph);
}
