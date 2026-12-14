import { useMemo } from 'react';

import { parseInstant } from '@site/src/utils/dateTime';
import Countdown, { useCountdownClock } from './index';

interface Exam {
  name: string;
  startsAt: string;
  approximate?: boolean;
}

export function ExamCountdowns({ exams }: { exams: Exam[] }) {
  const now = useCountdownClock();
  const schedule = useMemo(
    () =>
      exams.map((exam) => ({
        ...exam,
        target: parseInstant(exam.startsAt).getTime(),
      })),
    [exams]
  );

  return (
    <ul>
      {schedule.map(({ name, target, approximate }) => (
        <li key={name}>
          <Countdown
            event={name}
            remaining={now === null ? 0 : target - now}
            locale="zh-Hans"
            approximate={approximate}
          />
        </li>
      ))}
    </ul>
  );
}
