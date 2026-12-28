import { FormEvent, useEffect, useRef, useState } from 'react';
import { type StudyParagraph, type Question } from './data/history6';
import { controlWork1 } from './data/controlWork1';
import { type ChapterRecord } from './data/knowledgeBase';
import { courses, allParagraphs, paragraphPages, sourcePageLabel, type Course, type CourseId } from './data/courses';
import { type ExamPreparation } from './data/examPreparation';
import { buildTimeline, timelineYearStart } from './data/timeline';
import { AtlasIcon, MapBanner } from './AtlasVisuals';

type Tab = 'today' | 'topics' | 'timeline';
type View = 'tabs' | 'paragraph' | 'control' | 'settings';

type Profile = {
  goalName: string;
  goalAmount: number;
  externalSavings: number;
  earnedQuestionIds: string[];
};

const initialProfile: Profile = {
  goalName: 'Моя цель',
  goalAmount: 80000,
  externalSavings: 11000,
  earnedQuestionIds: [],
};

function loadProfile(): Profile {
  try {
    const saved = localStorage.getItem('history-study-profile');
    return saved ? { ...initialProfile, ...JSON.parse(saved) } : initialProfile;
  } catch {
    return initialProfile;
  }
}

function ProgressBar({ value, label = 'Накопления', valueText }: { value: number; label?: string; valueText?: string }) {
  return <div className="progress-track" role="progressbar" aria-label={label} aria-valuetext={valueText} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100, Math.max(0, value)))}><div className="progress-fill" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>;
}

function scoreQuestions(questions: Question[], earnedIds: string[]) {
  return questions.reduce((score, question) => ({
    earned: score.earned + (earnedIds.includes(question.id) ? question.points : 0),
    possible: score.possible + question.points,
  }), { earned: 0, possible: 0 });
}

function formatPoints(value: number) {
  return new Intl.NumberFormat('ru-RU').format(value);
}

function formatMoney(value: number) {
  return new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
}

function App() {
  const [tab, setTab] = useState<Tab>('today');
  const [view, setView] = useState<View>('tabs');
  const [profile, setProfile] = useState<Profile>(loadProfile);
  const [courseId, setCourseId] = useState<CourseId>(() => {
    try { return localStorage.getItem('history-study-course') === 'russia' ? 'russia' : 'world'; } catch { return 'world'; }
  });
  const [selectedIds, setSelectedIds] = useState<Record<CourseId, string>>({
    world: courses.world.paragraphs[0].id, russia: courses.russia.paragraphs[0].id,
  });
  const course = courses[courseId];
  const setSelectedParagraphId = (id: string) => setSelectedIds(previous => ({ ...previous, [courseId]: id }));
  const titleTapTimes = useRef<number[]>([]);
  const selectedParagraph = course.paragraphs.find((paragraph) => paragraph.id === selectedIds[courseId]) ?? course.paragraphs[0];
  const selectedChapter = course.chapters.find((chapter) => chapter.lessons.some((lesson) => lesson.id === selectedParagraph.id)) ?? course.chapters[0];

  useEffect(() => {
    try { localStorage.setItem('history-study-profile', JSON.stringify(profile)); } catch { /* local storage can be disabled */ }
  }, [profile]);

  useEffect(() => {
    try { localStorage.setItem('history-study-course', courseId); } catch { /* local storage can be disabled */ }
  }, [courseId]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view, tab, courseId, selectedParagraph.id]);

  const allQuestions = [...allParagraphs.flatMap((paragraph) => paragraph.questions), ...controlWork1.variants.flatMap((variant) => variant.questions)];
  const earnedPoints = allQuestions
    .filter((question) => profile.earnedQuestionIds.includes(question.id))
    .reduce((total, question) => total + question.points, 0);
  const courseQuestions = [...course.paragraphs.flatMap(paragraph => paragraph.questions),
    ...(courseId === 'world' ? controlWork1.variants.flatMap(variant => variant.questions) : [])];
  const courseScore = scoreQuestions(courseQuestions, profile.earnedQuestionIds);
  const completedQuestions = selectedParagraph.questions.filter((question) => profile.earnedQuestionIds.includes(question.id)).length;
  const remainingPoints = selectedParagraph.questions
    .filter((question) => !profile.earnedQuestionIds.includes(question.id))
    .reduce((sum, question) => sum + question.points, 0);

  const award = (question: Question) => {
    setProfile((current) => current.earnedQuestionIds.includes(question.id)
      ? current
      : { ...current, earnedQuestionIds: [...current.earnedQuestionIds, question.id] });
  };

  // Временный тестовый вход: семь быстрых нажатий на название курса.
  // После появления профилей в Telegram этот сброс будет выполняться сервером
  // только для тестового администратора.
  const handleTestReset = () => {
    const now = Date.now();
    titleTapTimes.current = [...titleTapTimes.current, now].filter((time) => now - time < 2200);
    if (titleTapTimes.current.length < 7) return;
    titleTapTimes.current = [];
    if (window.confirm('Сбросить только очки за задания? Цель и накопления останутся без изменений.')) {
      setProfile((current) => ({ ...current, earnedQuestionIds: [] }));
    }
  };

  if (view === 'paragraph') {
    const position = course.paragraphs.findIndex(paragraph => paragraph.id === selectedParagraph.id);
    return <ParagraphScreen key={selectedParagraph.id} course={course} paragraph={selectedParagraph} chapter={selectedChapter} onBack={() => setView('tabs')} profile={profile} award={award}
      previous={course.paragraphs[position - 1]} next={course.paragraphs[position + 1]} onNavigate={setSelectedParagraphId} />;
  }
  if (view === 'control') {
    return <ControlWorkScreen onBack={() => setView('tabs')} profile={profile} award={award} />;
  }
  if (view === 'settings') {
    return <SettingsScreen profile={profile} onSave={setProfile} onBack={() => setView('tabs')} />;
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="app-heading">
          <h1>{tab === 'today' ? 'Сегодня' : tab === 'topics' ? 'Темы' : 'Шкала времени'}</h1>
          <button className="course-title-trigger" onClick={handleTestReset} aria-label="Название курса">{course.title}</button>
        </div>
        <button className="goal-pill" onClick={() => setView('settings')} aria-label="Открыть цель и накопления">
          <AtlasIcon name="settings" /> <span title="Баллы по всем курсам">Всего {earnedPoints} очков</span>
        </button>
      </header>

      <div className="variant-switch course-switch" aria-label="Учебный курс">
        {(Object.values(courses)).map(item => <button key={item.id} className={courseId === item.id ? 'active' : ''} aria-pressed={courseId === item.id} onClick={() => setCourseId(item.id)}>{item.shortTitle}</button>)}
      </div>

      {tab === 'today' && (
        <TodayScreen
          courseScore={courseScore}
          completedQuestions={completedQuestions}
          remainingPoints={remainingPoints}
          paragraph={selectedParagraph}
          chapter={selectedChapter}
          onContinue={() => setView('paragraph')}
          onControl={courseId === 'world' ? () => setView('control') : undefined}
        />
      )}
      {tab === 'topics' && <TopicsScreen course={course} selectedId={selectedParagraph.id} earnedIds={profile.earnedQuestionIds} onOpen={(paragraphId) => { setSelectedParagraphId(paragraphId); setView('paragraph'); }} />}
      {tab === 'timeline' && <TimelineScreen course={course} onOpenParagraph={(paragraphId) => { setSelectedParagraphId(paragraphId); setView('paragraph'); }} />}

      <nav className="tab-bar" aria-label="Основная навигация">
        <button className={tab === 'today' ? 'active' : ''} aria-current={tab === 'today' ? 'page' : undefined} onClick={() => setTab('today')}><AtlasIcon name="calendar" />Сегодня</button>
        <button className={tab === 'topics' ? 'active' : ''} aria-current={tab === 'topics' ? 'page' : undefined} onClick={() => setTab('topics')}><AtlasIcon name="books" />Темы</button>
        <button className={tab === 'timeline' ? 'active' : ''} aria-current={tab === 'timeline' ? 'page' : undefined} onClick={() => setTab('timeline')}><AtlasIcon name="timeline" />Шкала времени</button>
      </nav>
    </main>
  );
}

function TodayScreen({ courseScore, completedQuestions, remainingPoints, paragraph, chapter, onContinue, onControl }: {
  courseScore: { earned: number; possible: number }; completedQuestions: number; remainingPoints: number; paragraph: StudyParagraph; chapter: ChapterRecord; onContinue: () => void; onControl?: () => void;
}) {
  const remaining = paragraph.questions.length - completedQuestions;
  const progress = courseScore.possible > 0 ? courseScore.earned / courseScore.possible * 100 : 0;
  return <section className="screen-content">
    <section className="course-progress" aria-label="Прогресс обучения">
      <div className="course-progress-head"><span>Баллы за курс</span><strong>{Math.round(progress)}%</strong></div>
      <div className="course-progress-values">
        <strong className="course-points-earned">{formatPoints(courseScore.earned)}</strong>
        <ProgressBar value={progress} label="Прогресс по баллам" valueText={`${courseScore.earned} из ${courseScore.possible} баллов`} />
        <span className="course-points-possible">{formatPoints(courseScore.possible)}</span>
      </div>
    </section>

    <section className="hero-card">
      <MapBanner><span className="map-label" title={chapter.title}>Глава {chapter.number} / § {paragraph.number}</span></MapBanner>
      <div className="hero-text"><h2>{paragraph.title}</h2>
      <p className="hero-question">{paragraph.introQuestion}</p>
      <button className="primary-button" onClick={onContinue}>
        {completedQuestions ? 'Продолжить тему' : 'Начать тему'} <AtlasIcon name="arrow" />
      </button>
      <span className="hint">{remaining ? `${remaining} заданий · до +${remainingPoints} очков` : 'Все задания выполнены'}</span></div>
    </section>

    <section className="small-card">
      <span className="icon-bubble"><AtlasIcon name="repeat" /></span>
      <div><strong>Вернись к пройденному</strong><p>Повторение появится здесь после нескольких тем.</p></div>
    </section>
    {onControl && <button className="small-card control-card" onClick={onControl}>
      <span className="icon-bubble"><AtlasIcon name="clipboard" /></span>
      <div><strong>Проверочная работа №1</strong><p>Два варианта · 10 заданий</p></div>
      <AtlasIcon name="chevron" className="chevron" />
    </button>}
    <p className="footer-note">Очки начисляются за верно выполненное задание один раз.</p>
  </section>;
}

function TopicsScreen({ course, selectedId, earnedIds, onOpen }: { course: Course; selectedId: string; earnedIds: string[]; onOpen: (paragraphId: string) => void }) {
  return <section className="screen-content topics-screen">
    <MapBanner compact />
    <p className="lead textbook-overview">{course.textbook}<br />{course.chapters.length} глав · {course.paragraphs.length} учебных тем</p>
    {course.chapters.map((chapter, i) => <section className="chapter-card" key={chapter.id}>
      <div className="chapter-heading"><span>Глава {chapter.number}</span><strong>{chapter.title}</strong></div>
      <details className="chapter-overview"><summary>Главное из главы</summary><p>{course.chapterOverview[i]}</p></details>
      {chapter.lessons.map((paragraph) => {
        const lesson = course.paragraphs.find((item) => item.id === paragraph.id);
        const score = lesson ? scoreQuestions(lesson.questions, earnedIds) : undefined;
        const completed = Boolean(score && score.possible > 0 && score.earned === score.possible);
        const current = paragraph.id === selectedId;
        return <button className={`topic-row${paragraph.state === 'indexed' ? ' is-coming' : ''}${current ? ' is-current' : ''}`} key={paragraph.id} onClick={() => onOpen(paragraph.id)} disabled={paragraph.state === 'indexed'} aria-current={current ? 'true' : undefined}>
        <span className="topic-index">§ {paragraph.number}</span>
        <div><strong>{paragraph.title}</strong><small>С. {paragraph.textbookPages[0]}–{paragraph.textbookPages[1]}{score && <> · <span className="topic-points">{formatPoints(score.earned)} из {formatPoints(score.possible)} баллов</span></>}</small>{completed && <span className="topic-completed"><AtlasIcon name="check" /> Пройдено</span>}</div>
        <AtlasIcon name="chevron" className="chevron" />
      </button>;
      })}
    </section>) }
  </section>;
}

function TimelineScreen({ course, onOpenParagraph }: { course: Course; onOpenParagraph: (paragraphId: string) => void }) {
  const timelineEvents = buildTimeline(course);
  return <section className="screen-content timeline-screen">
    <p className="lead">Ключевые даты курса «{course.shortTitle}».</p>
    <div className="timeline-line">
      {timelineEvents.map(({ id, event, sourceParagraph, paragraphs: linkedParagraphs }, index) => <article className="event-card" key={id}>
        <div className="event-dot" /><span className="event-year">{event.year}</span><p>{event.text}</p>
        <small className="muted source-citation">Учебник · с. {sourcePageLabel(sourceParagraph, event.source.page)}</small>
        <div className="event-actions">
          {linkedParagraphs.map((paragraph) => <button key={paragraph.id} onClick={() => onOpenParagraph(paragraph.id)}>Открыть § {paragraph.number}</button>)}
        </div>
        {index < timelineEvents.length - 1 && <div className="event-connector" />}
      </article>)}
    </div>
  </section>;
}

function PreparationSection({ preparation, paragraph }: { preparation: ExamPreparation; paragraph: StudyParagraph }) {
  const groups = [
    { title: 'В первую очередь', items: preparation.essential },
    { title: 'Развёрнутый устный ответ', items: preparation.oral },
  ];
  return <section className="section-block preparation-section" id="exam-preparation">
    <h2>Что могут спросить на контрольной или следующем уроке</h2>
    <p className="muted">Сначала ответь самостоятельно, затем раскрой образец. Это подсказки для повторения, не тест и не начисление очков.</p>
    {groups.map(group => <div key={group.title} className="preparation-group">
      <h3>{group.title}</h3>
      <div className="term-grid">
        {group.items.map(([question, answer]) => <details className="term-card preparation-card" key={question}>
          <summary>{question}</summary>
          <div className="preparation-answer"><strong>Краткий ответ</strong><p>{answer}</p><small className="muted source-citation">Учебник · с. {paragraphPages(paragraph)}</small></div>
        </details>)}
      </div>
    </div>)}
  </section>;
}

function ParagraphScreen({ course, paragraph, chapter, onBack, profile, award, previous, next, onNavigate }: {
  course: Course; paragraph: StudyParagraph; chapter: ChapterRecord; onBack: () => void;
  profile: Profile; award: (question: Question) => void; previous?: StudyParagraph; next?: StudyParagraph; onNavigate: (id: string) => void;
}) {
  const tests = paragraph.questions.filter(question => question.kind !== 'self-check');
  const controls = paragraph.questions.filter(question => question.kind === 'self-check');
  const dates = paragraph.timeline.filter(event => !event.related).slice().sort((a, b) => timelineYearStart(a.year) - timelineYearStart(b.year));
  const preparation = course.preparation[paragraph.id];
  const renderQuestions = (questions: Question[]) => questions.map(question => <QuestionCard key={question.id} question={question} solved={profile.earnedQuestionIds.includes(question.id)} onCorrect={() => award(question)} />);
  return <main className="detail-shell">
    <header className="detail-header"><button onClick={onBack} className="back-button" aria-label="Назад"><AtlasIcon name="back" /> Назад</button><span className="detail-page-number">§ {paragraph.number}</span></header>
    <section className="detail-content">
      <p className="chapter-label">{chapter.title}</p>
      <h1>{paragraph.title}</h1>
      <p className="question-banner">{paragraph.introQuestion}</p>
      <p className="muted textbook-citation">{course.textbook} · с. {paragraphPages(paragraph)}</p>
      {preparation && <button type="button" className="preparation-jump" onClick={() => document.getElementById('exam-preparation')?.scrollIntoView({ block: 'start' })}>К подготовке к контрольной ↓</button>}

      <section className="section-block"><h2>Главное</h2>{paragraph.keyIdeas.map((idea) => <article className="idea" key={idea.text}><p>{idea.text}</p><small className="muted source-citation">Учебник · с. {sourcePageLabel(paragraph, idea.source.page)}</small></article>)}</section>

      {paragraph.visualScheme && <section className="section-block"><h2>{paragraph.visualScheme.title}</h2><ol className="visual-scheme">{paragraph.visualScheme.steps.map((step) => <li key={step}>{step}</li>)}</ol></section>}

      <section className="section-block"><h2>Запомни</h2><div className="term-grid">{paragraph.terms.map((term) => <article className="term-card" key={term.name}><strong>{term.name}</strong><p>{term.text}</p><small className="muted source-citation">Учебник · с. {sourcePageLabel(paragraph, term.source.page)}</small></article>)}</div></section>

      {dates.length > 0 && <section className="section-block"><h2>Ключевые даты параграфа</h2><div className="term-grid">{dates.map(event => <article className="term-card paragraph-date" key={event.year + ':' + event.text}><strong>{event.year}</strong><p>{event.text}</p><small className="muted source-citation">Учебник · с. {sourcePageLabel(paragraph, event.source.page)}</small></article>)}</div></section>}

      {preparation && <PreparationSection preparation={preparation} paragraph={paragraph} />}

      {tests.length > 0 && <section className="section-block"><div className="section-title-row"><h2>Проверь себя</h2><span className="points-badge">+{tests.reduce((sum, question) => sum + question.points, 0)} очков</span></div><p className="muted">Закрепи главное после изучения темы.</p>{renderQuestions(tests)}</section>}
      {controls.length > 0 && <section className="section-block"><div className="section-title-row"><h2>Контрольные вопросы</h2><span className="points-badge">+{controls.reduce((sum, question) => sum + question.points, 0)} очков</span></div><p className="muted">Ответь по учебнику и сверь себя с опорными пунктами.</p>{renderQuestions(controls)}</section>}

      <nav className="paragraph-navigation" aria-label="Соседние параграфы">
        {previous && <button className="small-card" onClick={() => onNavigate(previous.id)}><AtlasIcon name="back" /><div><strong>§ {previous.number}</strong><p>{previous.title}</p></div></button>}
        {next && <button className="small-card" onClick={() => onNavigate(next.id)}><div><strong>§ {next.number}</strong><p>{next.title}</p></div><AtlasIcon name="arrow" /></button>}
      </nav>
    </section>
  </main>;
}

function ControlWorkScreen({ onBack, profile, award }: { onBack: () => void; profile: Profile; award: (question: Question) => void }) {
  const [variantId, setVariantId] = useState<'v1' | 'v2'>('v1');
  const variant = controlWork1.variants.find((item) => item.id === variantId)!;
  const totalPoints = variant.questions.reduce((sum, question) => sum + question.points, 0);
  return <main className="detail-shell">
    <header className="detail-header"><button onClick={onBack} className="back-button" aria-label="Назад"><AtlasIcon name="back" /></button><span>Проверочная работа</span></header>
    <section className="detail-content">
      <p className="chapter-label">{controlWork1.subtitle}</p>
      <h1>{controlWork1.title}</h1>
      <p className="question-banner">Выбери вариант. У заданий с развёрнутым ответом после текста появится чек-лист для самопроверки.</p>
      <div className="variant-switch" role="tablist" aria-label="Вариант проверочной работы">
        {controlWork1.variants.map((item) => <button role="tab" aria-selected={variantId === item.id} className={variantId === item.id ? 'active' : ''} key={item.id} onClick={() => setVariantId(item.id)}>{item.label}</button>)}
      </div>
      <section className="section-block"><div className="section-title-row"><h2>{variant.label}</h2><span className="points-badge">+{totalPoints} очков</span></div><p className="muted">Очки за выполненное задание начисляются один раз.</p>{variant.questions.map((question) => <QuestionCard key={question.id} question={question} solved={profile.earnedQuestionIds.includes(question.id)} onCorrect={() => award(question)} />)}</section>
    </section>
  </main>;
}

function QuestionCard({ question, solved, onCorrect }: { question: Question; solved: boolean; onCorrect: () => void }) {
  const [selection, setSelection] = useState<number[]>([]);
  const [order, setOrder] = useState<string[]>([]);
  const [answerText, setAnswerText] = useState('');
  const [selfCheckVisible, setSelfCheckVisible] = useState(solved);
  const [result, setResult] = useState<'correct' | 'wrong' | null>(solved ? 'correct' : null);
  const isCorrect = question.kind === 'order'
    ? order.join('|') === question.correct.join('|')
    : question.kind === 'number'
      ? Number(answerText) === question.correct
      : question.kind === 'self-check'
        ? false
        : selection.length === question.correct.length && selection.every((item) => question.correct.includes(item));

  const toggleChoice = (index: number) => {
    if (result === 'correct') return;
    if (question.kind === 'single') setSelection([index]);
    if (question.kind === 'multiple') setSelection((current) => current.includes(index) ? current.filter((item) => item !== index) : [...current, index]);
  };
  const addToOrder = (id: string) => {
    if (result === 'correct') return;
    setOrder((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };
  const check = () => {
    if (question.kind === 'self-check') { setSelfCheckVisible(true); return; }
    if (question.kind === 'number' && !answerText.trim()) return;
    if ((question.kind === 'single' || question.kind === 'multiple') && !selection.length) return;
    if (question.kind === 'order' && !order.length) return;
    if (isCorrect) { setResult('correct'); onCorrect(); } else setResult('wrong');
  };
  const canCheck = question.kind === 'order' ? order.length === question.options.length : question.kind === 'number' ? answerText.trim().length > 0 : question.kind === 'self-check' ? answerText.trim().length > 0 : selection.length > 0;

  return <article className={`question-card ${result ?? ''}`}>
    <div className="question-top"><span>{question.title}</span><b>+{question.points}</b></div>
    <h3>{question.prompt}</h3>{question.source && <small className="muted source-citation">Учебник · с. {question.source.page}</small>}
    {question.kind === 'order' && <p className="order-hint">Нажимай на события в нужной последовательности. Нажми повторно, чтобы убрать.</p>}
    {(question.kind === 'single' || question.kind === 'multiple' || question.kind === 'order') && <div className="answer-list">
      {question.kind === 'order'
        ? question.options.map((option) => {
          const selected = order.includes(option.id);
          const position = order.indexOf(option.id) + 1;
          return <button className={`answer-option ${selected ? 'selected' : ''}`} aria-pressed={selected} onClick={() => addToOrder(option.id)} key={option.id}>
            <span className="answer-marker">{position || ''}</span>{option.label}
          </button>;
        })
        : question.options.map((option, index) => {
          const selected = selection.includes(index);
          return <button className={`answer-option ${selected ? 'selected' : ''}`} aria-pressed={selected} onClick={() => toggleChoice(index)} key={option}>
            <span className="answer-marker">{question.kind === 'multiple' && selected ? '✓' : ''}</span>{option}
          </button>;
        })}
    </div>}
    {question.kind === 'number' && <input className="number-answer" inputMode="numeric" value={answerText} onChange={(event) => setAnswerText(event.target.value)} placeholder="Введи число" />}
    {question.kind === 'self-check' && <><textarea className="free-answer" value={answerText} onChange={(event) => setAnswerText(event.target.value)} placeholder="Напиши свой ответ" rows={5} />{selfCheckVisible && <div className="self-check"><strong>Проверь, есть ли в ответе:</strong><ul>{question.checklist.map((item) => <li key={item}>{item}</li>)}</ul></div>}</>}
    {result && question.kind !== 'self-check' && <div className={`feedback ${result}`} role="status"><strong>{result === 'correct' ? (solved ? 'Уже выполнено' : `Верно · +${question.points} очков`) : 'Пока не так'}</strong><p>{result === 'correct' ? question.explanation : 'Проверь ответ и попробуй ещё раз — очки не списываются.'}</p></div>}
    {!solved && question.kind !== 'self-check' && <button className="check-button" disabled={!canCheck} onClick={check}>{result === 'wrong' ? 'Попробовать ещё раз' : 'Проверить'}</button>}
    {!solved && question.kind === 'self-check' && (selfCheckVisible ? <button className="check-button" onClick={() => { setResult('correct'); onCorrect(); }}>Я сверил(а) ответ · +{question.points}</button> : <button className="check-button" disabled={!canCheck} onClick={check}>Показать чек-лист</button>)}
    {solved && question.kind === 'self-check' && <div className="feedback correct" role="status"><strong>Уже выполнено</strong><p>Самопроверка отмечена.</p></div>}
  </article>;
}

function SettingsScreen({ profile, onSave, onBack }: { profile: Profile; onSave: (profile: Profile) => void; onBack: () => void }) {
  const [draft, setDraft] = useState(profile);
  const earnedPoints = [...allParagraphs.flatMap((paragraph) => paragraph.questions), ...controlWork1.variants.flatMap((variant) => variant.questions)].filter((q) => profile.earnedQuestionIds.includes(q.id)).reduce((sum, q) => sum + q.points, 0);
  const studySavings = Math.floor(earnedPoints / 500) * 500;
  const total = Math.max(0, draft.externalSavings) + studySavings;
  const progress = draft.goalAmount > 0 ? total / draft.goalAmount * 100 : 0;
  const submit = (event: FormEvent) => { event.preventDefault(); onSave({ ...profile, ...draft, goalAmount: Math.max(0, draft.goalAmount), externalSavings: Math.max(0, draft.externalSavings) }); onBack(); };
  return <main className="settings-shell"><header className="detail-header"><button className="back-button" aria-label="Назад" onClick={onBack}><AtlasIcon name="back" /></button><span>Цель и накопления</span></header><form className="settings-form" onSubmit={submit}><section className="goal-summary"><p>{draft.goalName || 'Моя цель'}</p><strong>{formatMoney(total)}</strong><div><span>из {formatMoney(Math.max(0, draft.goalAmount))}</span><b>{Math.round(progress)}%</b></div><ProgressBar value={progress} /></section><p className="lead">Настройки хранятся только на этом устройстве.</p><label>Название цели<input value={draft.goalName} onChange={(e) => setDraft({ ...draft, goalName: e.target.value })} /></label><label>Сумма цели, ₽<input inputMode="numeric" type="number" min="0" value={draft.goalAmount} onChange={(e) => setDraft({ ...draft, goalAmount: Number(e.target.value) })} /></label><label>Уже накоплено из других источников, ₽<input inputMode="numeric" type="number" min="0" value={draft.externalSavings} onChange={(e) => setDraft({ ...draft, externalSavings: Number(e.target.value) })} /></label><section className="study-savings"><span>Заработано учёбой</span><strong>{formatMoney(studySavings)}</strong><small>500 очков = 500 ₽. Повторное выполнение не приносит новых очков.</small></section><button className="primary-button" type="submit">Сохранить</button></form></main>;
}

export default App;
