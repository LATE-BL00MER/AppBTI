import { createContext, useContext, useState, type ReactNode } from 'react';
import { useData } from './api/client';
import type { Meta, SurveyAnswer } from './api/types';

/**
 * 설문 응답과 선택한 연령대는 메모리에만 둔다. 서버에도, 브라우저 저장소에도 남기지 않는다.
 * 그래서 새로고침하면 설문을 처음부터 다시 할 수 있다(시연·여러 사람 체험용).
 * 데이터 조건(dataset)만 이 탭(sessionStorage)에 기억한다.
 */
interface Draft { answers: Record<string, SurveyAnswer>; ageGroup: string | null; dataset: string }
const DATASET_KEY = 'appbti:dataset:v1';
const empty = (dataset = 'basic'): Draft => ({ answers: {}, ageGroup: null, dataset });

function restoreDataset(): string {
  try {
    // 예전 버전이 남긴 응답 저장분은 지운다.
    sessionStorage.removeItem('appbti:draft:v2');
    return sessionStorage.getItem(DATASET_KEY) || 'basic';
  } catch { return 'basic'; /* 브라우저 저장소가 막혀 있어도 체험은 계속한다. */ }
}
const initial = empty(restoreDataset());

interface State {
  meta: Meta | null; error: string | null; reload: () => void; draft: Draft;
  setAnswer: (questionId: string, answer: SurveyAnswer | null) => void;
  setAgeGroup: (ageGroup: string | null) => void;
  resetSurvey: () => void;
  changeDataset: (dataset: string) => void;
}
const AppContext = createContext<State | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>(initial);
  const { data: meta, error, reload } = useData<Meta>('/meta', draft.dataset);
  const update = (next: (previous: Draft) => Draft) => setDraft(previous => {
    const value = next(previous);
    try { sessionStorage.setItem(DATASET_KEY, value.dataset); } catch { /* 메모리 상태로 계속한다. */ }
    return value;
  });
  return <AppContext.Provider value={{ meta, error, reload, draft,
    setAnswer: (questionId, answer) => update(previous => {
      const answers = { ...previous.answers };
      if (answer) answers[questionId] = answer; else delete answers[questionId];
      return { ...previous, answers };
    }),
    setAgeGroup: ageGroup => update(previous => ({ ...previous, ageGroup })),
    resetSurvey: () => update(previous => empty(previous.dataset)),
    // 데이터 조건이 바뀌면 문항이 달라지므로 응답을 초기화한다.
    changeDataset: dataset => update(() => empty(dataset)),
  }}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('앱 상태가 준비되지 않았습니다.');
  return value;
}
