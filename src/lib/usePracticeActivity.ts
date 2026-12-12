import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './auth';
import { getPracticeLogs } from '../services/practiceLogService';
import { loadLocalPracticeLogs } from './aiTeacherStorage';
import { buildPracticeActivity, type ActivityLog, type PracticeActivity } from './practiceActivity';

/** The practice records of whoever is using the app: the account's (when saving is on) plus this phone's. */
export function usePracticeActivity(): { activity: PracticeActivity; inAccount: boolean; reload: () => void } {
  const auth = useAuth();
  const inAccount = !!auth.user && !!auth.privacy?.save_practice_history;
  const [logs, setLogs] = useState<ActivityLog[]>(() => loadLocalPracticeLogs());
  const [tick, setTick] = useState(0);
  const userId = auth.user?.id;
  useEffect(() => {
    let alive = true;
    const local = loadLocalPracticeLogs();
    if (!inAccount || !userId) { setLogs(local); return; }
    setLogs(local);
    void getPracticeLogs(userId).then(({ data }) => { if (alive) setLogs([...(data ?? []), ...local]); });
    return () => { alive = false; };
  }, [userId, inAccount, tick]);
  return { activity: buildPracticeActivity(logs), inAccount, reload: useCallback(() => setTick((n) => n + 1), []) };
}
