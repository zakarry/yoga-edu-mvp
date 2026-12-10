import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { isSupabaseConfigured } from '../lib/supabase';
import { diagnosisResultLabel } from '../lib/diagnosisLabels';
import { getDiagnosisHistory, deleteDiagnosis, deleteAllDiagnoses, type DiagnosisRecord } from '../services/diagnosisService';

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** ⑦ The member can see every saved diagnosis and delete one or all of them. */
/** onDeleted receives the created_at of deleted rows; an empty list means everything was deleted. */
export function SavedRecordsManager({ onDeleted }: { onDeleted?: (deletedAt: string[]) => void }) {
  const auth = useAuth();
  const [records, setRecords] = useState<DiagnosisRecord[] | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    if (!auth.user) return;
    const { data } = await getDiagnosisHistory(auth.user.id);
    setRecords(data ?? []);
  };
  useEffect(() => { void load(); }, [auth.user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isSupabaseConfigured || !auth.user) return null;

  const removeOne = async (id: string) => {
    const target = records?.find((r) => r.id === id);
    const { error } = await deleteDiagnosis(auth.user!.id, id);
    setMessage(error ? '削除できませんでした。時間をおいてもう一度お試しください。' : '1件削除しました。');
    if (!error && target) onDeleted?.([target.created_at]);
    await load();
  };
  const removeAll = async () => {
    const { error } = await deleteAllDiagnoses(auth.user!.id);
    setConfirmAll(false);
    setMessage(error ? '削除できませんでした。時間をおいてもう一度お試しください。' : '保存されていた診断結果をすべて削除しました。');
    if (!error) onDeleted?.([]);
    await load();
  };

  return (
    <section className="panel mypage-section saved-records-manager" data-testid="saved-records-manager">
      <h3>保存されている診断結果</h3>
      <p>アカウントに保存されている診断結果です。削除すると元に戻せません。この端末の表示からも消えます。</p>
      {records === null && <p>読み込み中…</p>}
      {records && records.length === 0 && <p>保存されている診断結果はありません。</p>}
      {records && records.length > 0 && (
        <ul className="saved-records-list">
          {records.map((r) => (
            <li key={r.id}>
              <span>{formatDateTime(r.created_at)}・{diagnosisResultLabel(r.result_type)}{r.contains_health_data ? '・健康情報を含む' : ''}</span>
              <button type="button" className="text-link-button" onClick={() => removeOne(r.id)}>削除</button>
            </li>
          ))}
        </ul>
      )}
      {records && records.length > 0 && (confirmAll ? (
        <div className="hero-actions">
          <button type="button" className="secondary-button" onClick={removeAll}>{records.length}件をすべて削除する</button>
          <button type="button" className="ghost-button" onClick={() => setConfirmAll(false)}>やめる</button>
        </div>
      ) : (
        <button type="button" className="ghost-button" onClick={() => setConfirmAll(true)}>すべて削除する</button>
      ))}
      {message && <p className="saved-records-message" role="status">{message}</p>}
    </section>
  );
}
