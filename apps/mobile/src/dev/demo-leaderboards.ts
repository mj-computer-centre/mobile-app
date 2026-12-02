import type { Leaderboard, LeaderboardEntry } from '@mcc/shared';

const NAMES = [
  'Ankit Kumar',
  'Sneha Kumari',
  'Rahul Raj',
  'Priya Kumari',
  'Aman Singh',
  'Pooja Bharti',
  'Vikash Yadav',
  'Nisha Kumari',
  'Ravi Ranjan',
  'Khushi Sinha',
  'Deepak Kumar',
  'Anjali Kumari',
  'Sonu Paswan',
];

/**
 * A made-up leaderboard for the demo: 13 students with falling scores, two of them sharing a
 * place, and the demo student ("Priya Kumari") at `myPlace`, in the top 10 or below it.
 */
export function demoLeaderboard({
  totalMarks,
  isFinal,
  myPlace,
  testsDone,
}: {
  totalMarks: number;
  isFinal: boolean;
  myPlace: number;
  /** Series only: how many tests each student has done. */
  testsDone?: number;
}): Leaderboard {
  const names = NAMES.filter((name) => name !== 'Priya Kumari');
  names.splice(myPlace - 1, 0, 'Priya Kumari');
  const scoreAt = (index: number) =>
    Math.max(0, totalMarks - Math.floor((index * totalMarks) / names.length));
  const entries: LeaderboardEntry[] = names.map((name, index) => {
    // The 5th and 6th have the same score and time, so they share 5th place.
    const same = index === 5 ? 4 : index;
    return {
      place: same + 1,
      name,
      score: scoreAt(same),
      timeTakenSeconds: 9 * 60 + same * 47,
      isMe: name === 'Priya Kumari',
      testsDone: testsDone ?? null,
    };
  });
  const me = entries.find((entry) => entry.isMe) ?? null;
  return {
    top: entries.slice(0, 10),
    me: me && me.place > 10 ? me : null,
    rankedCount: entries.length,
    totalMarks,
    isFinal,
  };
}
