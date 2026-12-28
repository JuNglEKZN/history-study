import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Проверяем те же модули данных, которые идут в сборку. Не нужен сервер или ИИ.
const dir = mkdtempSync(join(tmpdir(), 'history-study-audit-'));
try {
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  for (const file of readdirSync(new URL('../src/data/', import.meta.url)).filter(file => file.endsWith('.ts'))) {
    const source = readFileSync(new URL('../src/data/' + file, import.meta.url), 'utf8');
    // Node требует расширение .ts для относительных импортов. Vite — нет.
    const code = source.replace(/(from ['"]\.\/[^'"]+)(['"])/g, '$1.ts$2');
    writeFileSync(join(dir, file), code);
  }
  const { courses, allParagraphs, sourcePageLabel } = await import(pathToFileURL(join(dir, 'courses.ts')).href);
  const { buildTimeline, timelineYearStart } = await import(pathToFileURL(join(dir, 'timeline.ts')).href);
  const { controlWork1 } = await import(pathToFileURL(join(dir, 'controlWork1.ts')).href);
  assert.equal(courses.world.chapters.length, 6);
  assert.equal(courses.world.paragraphs.length, 21);
  assert.equal(courses.russia.chapters.length, 4);
  assert.equal(courses.russia.paragraphs.length, 26);
  assert.equal(new Set(allParagraphs.map(p => p.id)).size, allParagraphs.length);

  const warnings = [];
  let reviewCount = 0, dateCount = 0;
  for (const course of Object.values(courses)) {
    const indexed = course.chapters.flatMap(chapter => chapter.lessons);
    assert.deepEqual(indexed.map(l => l.id), course.paragraphs.map(p => p.id), 'Порядок каталога');
    assert.deepEqual(Object.keys(course.preparation).sort(), course.paragraphs.map(p => p.id).sort(), 'Все темы имеют подготовку');
    const numbers = [];
    for (const paragraph of course.paragraphs) {
      const lesson = indexed.find(lesson => lesson.id === paragraph.id);
      const range = String(paragraph.number).split(/[–—-]/).map(Number);
      for (let n = range[0]; n <= (range[1] ?? range[0]); n++) numbers.push(n);
      assert.equal(lesson.state, 'ready');
      assert.deepEqual([paragraph.pages[0], paragraph.pages.at(-1)], lesson.textbookPages);
      assert(paragraph.keyIdeas.length >= 3 && paragraph.terms.length >= 2 && paragraph.timeline.length >= 1);
      const preparation = course.preparation[paragraph.id];
      assert(preparation.essential.length >= 4 && preparation.oral.length >= 2, paragraph.id);
      const prepQuestions = [...preparation.essential, ...preparation.oral];
      assert.equal(new Set(prepQuestions.map(([q]) => q)).size, prepQuestions.length, paragraph.id);
      for (const [question, answer] of prepQuestions) {
        assert(question.trim().length > 8 && answer.trim().length > 12);
        assert(!paragraph.questions.some(q => q.prompt === question), 'Блок не копирует тест: ' + paragraph.id);
      }
      reviewCount += prepQuestions.length;
      for (const item of [...paragraph.keyIdeas, ...paragraph.terms, ...paragraph.questions, ...paragraph.timeline]) {
        if (item.source) {
          const page = item.source.page;
          assert(Number.isInteger(page) && page > 0, paragraph.id + ' — недопустимая страница');
          if (!paragraph.pages.includes(page) && !item.related) {
            // До загрузки исходного PDF всеобщей истории старый указатель на
            // Сен-Дени показываем диапазоном темы, а не чужой страницей.
            if (paragraph.id === 'western-culture' && item.year === '1122' && page === 126) {
              warnings.push('§14 всеобщей истории: точная страница даты 1122 требует сверки с PDF.');
              assert.equal(sourcePageLabel(paragraph, page), '127–134');
            } else assert.fail(paragraph.id + ': ' + page);
          }
        }
      }
      for (const event of paragraph.timeline) {
        assert(timelineYearStart(event.year) !== Number.MAX_SAFE_INTEGER, paragraph.id + ': ' + event.year);
        if (!event.related) dateCount++;
      }
      assert(paragraph.questions.some(q => q.kind === 'self-check'), paragraph.id + ': контроль');
      if (course.id === 'russia') {
        assert(paragraph.questions.some(q => q.kind === 'order' || q.kind === 'number'), paragraph.id + ': хронология');
      }
    }
    assert.deepEqual(numbers, Array.from({ length: course.id === 'world' ? 24 : 43 }, (_, i) => i + 1));
    const timeline = buildTimeline(course);
    assert.equal(new Set(timeline.map(e => e.id)).size, timeline.length);
    assert(timeline.every((entry, i) => i === 0 || timelineYearStart(entry.event.year) >= timelineYearStart(timeline[i - 1].event.year)));
    for (const entry of timeline) {
      assert(entry.paragraphs.length > 0 && entry.paragraphs.every(p => course.paragraphs.some(item => item.id === p.id)));
      assert(!entry.event.related, entry.id + ': для общего события нужен первичный источник');
    }
    console.log(course.title + ': ' + course.paragraphs.length + ' тем, ' + timeline.length + ' событий шкалы');
  }
  const worldTimeline = buildTimeline(courses.world);
  assert.equal(worldTimeline.filter(e => e.event.year === '476').length, 1);
  assert.equal(worldTimeline.filter(e => e.event.year === '622').length, 1);
  assert.equal(worldTimeline.filter(e => e.event.year === '1206').length, 2, 'Разные события одного года');
  assert(timelineYearStart('VIII—XI вв.') < timelineYearStart('1054'));
  assert(timelineYearStart('Сер. IV в.') === 350);
  assert(timelineYearStart('VI — середина IX в.') === 501);

  const questions = [...allParagraphs.flatMap(p => p.questions), ...controlWork1.variants.flatMap(v => v.questions)];
  assert.equal(new Set(questions.map(q => q.id)).size, questions.length, 'Уникальные IDs, в т.ч. старые очки');
  for (const q of questions) {
    assert(q.id && q.prompt && q.points > 0);
    if (q.kind === 'self-check') assert(q.checklist.length >= 2);
    else if (q.kind === 'order') {
      assert.equal(new Set(q.options.map(o => o.id)).size, q.options.length);
      assert.deepEqual([...q.correct].sort(), q.options.map(o => o.id).sort());
    } else if (q.kind === 'number') assert(Number.isFinite(q.correct));
    else {
      assert.equal(new Set(q.options).size, q.options.length, q.id);
      assert(q.correct.length > 0 && new Set(q.correct).size === q.correct.length);
      assert(q.correct.every(i => Number.isInteger(i) && i >= 0 && i < q.options.length));
      if (q.kind === 'single') assert.equal(q.correct.length, 1);
    }
  }
  const { COURSE_REWARD, courseQuestions, allRewardQuestions, questionReward, scoreQuestions } = await import(pathToFileURL(join(dir, 'rewards.ts')).href);
  assert.equal(COURSE_REWARD, 5000);
  assert.deepEqual(new Set(allRewardQuestions.map(q => q.id)), new Set(questions.map(q => q.id)));
  for (const [id, course] of Object.entries(courses)) {
    const group = courseQuestions[id];
    const weight = group.reduce((sum, q) => sum + q.points, 0);
    const ids = group.map(q => q.id);
    assert.deepEqual(scoreQuestions(group), { earned: 0, possible: 5000 });
    assert.deepEqual(scoreQuestions(group, ids), { earned: 5000, possible: 5000 });
    assert.deepEqual(scoreQuestions(group, [...ids, ...ids, 'unknown-old-id']), { earned: 5000, possible: 5000 });
    for (const q of group) {
      const reward = questionReward(q.id);
      assert(Number.isInteger(reward) && reward > 0);
      assert(Math.abs(reward - 5000 * q.points / weight) < 1, q.id + ': пропорция');
    }
    for (const paragraph of course.paragraphs) {
      const score = scoreQuestions(paragraph.questions);
      const lessonWeight = paragraph.questions.reduce((sum, q) => sum + q.points, 0);
      assert(Math.abs(score.possible - 5000 * lessonWeight / weight) < 1, paragraph.id + ': итог параграфа');
    }
    console.log(`${course.title}: ${weight} прежних баллов → 5000 ₽`);
  }
  assert.deepEqual(scoreQuestions(allRewardQuestions, questions.map(q => q.id)), { earned: 10000, possible: 10000 });
  assert.equal(scoreQuestions(allRewardQuestions, [questions[0].id]).earned, questionReward(questions[0].id), 'Награда без порога 500');
  console.log(`Всего: ${allParagraphs.length} тем, ${reviewCount} вопросов подготовки, ${dateCount} дат в темах, ${questions.length} заданий с очками.`);
  warnings.forEach(warning => console.warn('Примечание: ' + warning));
  console.log('Аудит данных пройден.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
