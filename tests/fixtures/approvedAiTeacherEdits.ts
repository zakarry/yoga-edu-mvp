// User-approved edits to the protected src/components/MyAITeacherPage.tsx.
// Each entry maps the approved text back to the original baseline text, so the
// practice-core hash still guards every other line of the file.
// - 2026-11: additive official video entrance (Surya Namaskar).
// - 2026-12-09 (approved by the owner in chat): open the chat step directly from the
//   home "AI先生と話す" button, and plain-Japanese status labels ("未受診" read as a
//   medical term).
// - 2026-12-09 (owner bug report from a phone): the 今日のヨガ / 話しかける / AI先生をつくる
//   buttons changed the step far below the screen, so nothing seemed to happen.
//   Any step change now scrolls the opened step panel into view. 今日のヨガ also kept a stale
//   "memory still loading" value and returned silently; its callback now tracks memoryLoaded/memoryConcerns.
//   The same full check added the other values that practice callbacks/effects read but did not track
//   (pose timer, browser back, 完了して記録する name/duration).
const APPROVED_EDITS: ReadonlyArray<readonly [approved: string, original: string]> = [
  ['                  <p><a className="primary-button" href="/?entry=surya-namaskar" target="_blank" rel="noopener noreferrer">練習前に公式動画を見る（別タブ）</a></p>\n', ''],
  ['  entryTarget?: string | null;\n  /** Open directly on the chat step (home "AI先生と話す"). */\n  openChat?: boolean;\n}', '  entryTarget?: string | null;\n}'],
  ['initialKnowledgeContext, entryTarget, openChat }: MyAITeacherPageProps) {', 'initialKnowledgeContext, entryTarget }: MyAITeacherPageProps) {'],
  ["  const [step, setStep] = useState<StepId>(openChat ? 'step5' : 'home');\n  // Every step change (and the direct-chat entry) brings the opened step into view;\n  // on a phone the step panel is far below the buttons that open it.\n  const stepScrollArmed = useRef(Boolean(openChat));\n  useEffect(() => {\n    if (!stepScrollArmed.current) { stepScrollArmed.current = true; return; }\n    if (step === 'home') return;\n    // Right after the commit (no timer), so the page never moves while someone is already using the step.\n    document.querySelector('.ai-teacher-step-panel')?.scrollIntoView({ block: 'start' });\n  }, [step]);\n", "  const [step, setStep] = useState<StepId>('home');\n"],
  ["            <strong>AI診断</strong>\n            <span>{latestDiagnosis ? '済み' : 'まだ'}</span>", "            <strong>DIAGNOSIS</strong>\n            <span>{latestDiagnosis ? '済み' : '未受診'}</span>"],
  ['            <strong>実践</strong>\n            <span>{practiceCount}回</span>', '            <strong>PRACTICE</strong>\n            <span>{practiceCount}回</span>'],
  ['            <strong>覚えたこと</strong>\n            <span>{growth.facts.length}件</span>', '            <strong>MEMORY</strong>\n            <span>{growth.facts.length}件</span>'],
  ['  }, [safetyBlocked, memoryLoaded, memoryConcerns, auth.user, growth, conversationContext, testPlanMode, testPlanCompositeMode, todayContext, todayCheckResult]);', '  }, [safetyBlocked, auth.user, growth, conversationContext, testPlanMode, testPlanCompositeMode, todayContext, todayCheckResult]);'],
  ["    return () => window.clearInterval(tick);\n  }, [timerRunning, practicePaused, concretePoses, currentPoseIdx]);\n", "    return () => window.clearInterval(tick);\n  }, [timerRunning, practicePaused]);\n"],
  ["  }, [step, practiceActive, practicePhase, confirmPracticeExit, getPracticeReturnStep]);\n", "  }, [step, practiceActive, practicePhase, confirmPracticeExit]);\n"],
  ["  }, [practiceType, program, practiceDuration, moodBefore, moodAfter, practiceNote, auth, growth, formSpecialty, teacherContext, conversationContext, selectedGuide, practicePhase, practiceAborted, sessionStartedAt, isSavingPractice, practiceSessionId, activePracticeName, concretePoses.length, poseElapsedTotal, practiceMode, voiceEngine]);\n", "  }, [practiceType, program, practiceDuration, moodBefore, moodAfter, practiceNote, auth, growth, formSpecialty, teacherContext, conversationContext, selectedGuide, practicePhase, practiceAborted, sessionStartedAt, isSavingPractice, practiceSessionId]);\n"],
];

export function revertApprovedAiTeacherEdits(source: string): string {
  return APPROVED_EDITS.reduce((text, [approved, original]) => text.replace(approved, original), source);
}
