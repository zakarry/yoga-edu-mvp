// User-approved edits to the protected src/components/MyAITeacherPage.tsx.
// Each entry maps the approved text back to the original baseline text, so the
// practice-core hash still guards every other line of the file.
// - 2026-11: additive official video entrance (Surya Namaskar).
// - 2026-12-09 (approved by the owner in chat): open the chat step directly from the
//   home "AI先生と話す" button, and plain-Japanese status labels ("未受診" read as a
//   medical term).
const APPROVED_EDITS: ReadonlyArray<readonly [approved: string, original: string]> = [
  ['                  <p><a className="primary-button" href="/?entry=surya-namaskar" target="_blank" rel="noopener noreferrer">練習前に公式動画を見る（別タブ）</a></p>\n', ''],
  ['  entryTarget?: string | null;\n  /** Open directly on the chat step (home "AI先生と話す"). */\n  openChat?: boolean;\n}', '  entryTarget?: string | null;\n}'],
  ['initialKnowledgeContext, entryTarget, openChat }: MyAITeacherPageProps) {', 'initialKnowledgeContext, entryTarget }: MyAITeacherPageProps) {'],
  ["  const [step, setStep] = useState<StepId>(openChat ? 'step5' : 'home');\n  const chatPanelRef = useRef<HTMLElement | null>(null);\n  useEffect(() => {\n    if (!openChat) return;\n    const t = setTimeout(() => chatPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);\n    return () => clearTimeout(t);\n  }, [openChat]);\n", "  const [step, setStep] = useState<StepId>('home');\n"],
  ["            <strong>AI診断</strong>\n            <span>{latestDiagnosis ? '済み' : 'まだ'}</span>", "            <strong>DIAGNOSIS</strong>\n            <span>{latestDiagnosis ? '済み' : '未受診'}</span>"],
  ['            <strong>実践</strong>\n            <span>{practiceCount}回</span>', '            <strong>PRACTICE</strong>\n            <span>{practiceCount}回</span>'],
  ['            <strong>覚えたこと</strong>\n            <span>{growth.facts.length}件</span>', '            <strong>MEMORY</strong>\n            <span>{growth.facts.length}件</span>'],
  ['        <section className="panel ai-teacher-step-panel" ref={chatPanelRef}>\n          <h3>STEP 5 — 先生と対話</h3>', '        <section className="panel ai-teacher-step-panel">\n          <h3>STEP 5 — 先生と対話</h3>'],
];

export function revertApprovedAiTeacherEdits(source: string): string {
  return APPROVED_EDITS.reduce((text, [approved, original]) => text.replace(approved, original), source);
}
