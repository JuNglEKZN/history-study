import { courses, type CourseId } from './courses';
import { controlWork1 } from './controlWork1';
import type { Question } from './history6';

export const COURSE_REWARD = 5000;

// Keep the original question IDs and weights. Both variants of the existing
// world-history control work are separate, earnable assignments in that course.
export const courseQuestions: Record<CourseId, Question[]> = {
  world: [...courses.world.paragraphs.flatMap(p => p.questions), ...controlWork1.variants.flatMap(v => v.questions)],
  russia: courses.russia.paragraphs.flatMap(p => p.questions),
};

export const allRewardQuestions = Object.values(courseQuestions).flat();

// Allocate whole rubles proportionally while keeping each course's total
// exactly 5000. Rounding cumulative weights also keeps the subtotal of each
// consecutive lesson within a ruble of its exact proportional value.
const rewardsById = new Map<string, number>();
for (const questions of Object.values(courseQuestions)) {
  const weight = questions.reduce((sum, q) => sum + q.points, 0);
  let cumulativeWeight = 0;
  let allocated = 0;
  for (const q of questions) {
    cumulativeWeight += q.points;
    const next = Math.round(COURSE_REWARD * cumulativeWeight / weight);
    rewardsById.set(q.id, next - allocated);
    allocated = next;
  }
}

export function questionReward(id: string): number {
  const reward = rewardsById.get(id);
  if (reward === undefined) throw new Error('Нет награды для задания: ' + id);
  return reward;
}

export function scoreQuestions(questions: readonly Question[], earnedIds: readonly string[] = []) {
  const completed = new Set(earnedIds);
  return questions.reduce((score, q) => {
    const reward = questionReward(q.id);
    return {
      earned: score.earned + (completed.has(q.id) ? reward : 0),
      possible: score.possible + reward,
    };
  }, { earned: 0, possible: 0 });
}
