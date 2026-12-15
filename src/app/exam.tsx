import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Alert,
  AppState,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { OptionRow } from '@/components/OptionRow';
import { Pill } from '@/components/Pill';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { TopBar } from '@/components/TopBar';
import { colors, radius, space } from '@/design/tokens';
import {
  finishAttempt,
  getAnswerMap,
  getAttempt,
  getQuestionsByIds,
  saveAnswer,
  updateAttemptProgress,
  type Attempt,
} from '@/db/repo';
import type { Question } from '@/packs/types';
import { formatTime, optionLetter } from '@/exam/engine';
import { subjectShort } from '@/packs/packs';
import { useAppStore } from '@/state/store';

function secondsUntil(iso: string) {
  return Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 1000));
}

export default function ExamScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const profile = useAppStore((state) => state.profile);
  const activeAttempt = useAppStore((state) => state.activeAttempt);
  const refresh = useAppStore((state) => state.refresh);

  const attemptId = typeof params.id === 'string' ? params.id : activeAttempt?.id;

  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [index, setIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [redirectResults, setRedirectResults] = useState(false);

  const shownAt = useRef(0);
  const submittedRef = useRef(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const load = useCallback(async () => {
    if (!attemptId) {
      setLoading(false);
      return;
    }
    try {
      const found = await getAttempt(attemptId);
      if (!found) {
        setError('That paper could not be found on this device.');
        setLoading(false);
        return;
      }
      if (found.status === 'finished') {
        setRedirectResults(true);
        setLoading(false);
        return;
      }
      const loadedQuestions = await getQuestionsByIds(found.questionIds);
      const answerMap = await getAnswerMap(found.id);
      setAttempt(found);
      setQuestions(loadedQuestions);
      setAnswers(answerMap);
      setIndex(Math.min(Math.max(0, found.currentIndex), Math.max(0, loadedQuestions.length - 1)));
      setSecondsLeft(secondsUntil(found.deadlineAt));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'This paper could not be opened.');
    } finally {
      setLoading(false);
    }
  }, [attemptId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  useEffect(() => {
    if (!attempt) return;
    const tick = () => setSecondsLeft(secondsUntil(attempt.deadlineAt));
    tick();
    const id = setInterval(tick, 1000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(id);
      subscription.remove();
    };
  }, [attempt]);

  const submit = useCallback(
    async (auto: boolean) => {
      if (!attempt || submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setConfirmOpen(false);
      const persisted = await getAnswerMap(attempt.id);
      // A tap may still be flushing to SQLite; local state is the freshest.
      const finalAnswers = { ...persisted, ...answers };
      const correct = questions.reduce(
        (sum, question) => (finalAnswers[question.id] === question.answer ? sum + 1 : sum),
        0,
      );
      try {
        await finishAttempt(attempt.id, correct);
        await refresh();
        setRedirectResults(true);
      } catch (caught) {
        submittedRef.current = false;
        setSubmitting(false);
        setError(
          auto
            ? 'Time is up, but the result could not be saved. Keep this screen open and try again.'
            : caught instanceof Error
              ? caught.message
              : 'The result could not be saved.',
        );
      }
    },
    [attempt, questions, answers, refresh],
  );

  useEffect(() => {
    if (!attempt || loading || submittedRef.current) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (secondsLeft <= 0) submit(true);
  }, [secondsLeft, attempt, loading, submit]);

  useEffect(() => {
    shownAt.current = Date.now();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [index]);

  if (!profile) return <Redirect href="/onboarding" />;
  if (redirectResults && attemptId) {
    return <Redirect href={{ pathname: '/results', params: { id: attemptId } }} />;
  }

  if (!attemptId) {
    return (
      <Screen>
        <TopBar title="Paper" onBack={() => router.back()} />
        <View style={styles.center}>
          <Ionicons name="document-outline" size={36} color={colors.mutedSoft} />
          <AppText variant="h2" align="center">
            No paper is open
          </AppText>
          <AppText variant="body" align="center">
            Choose a subject combination and start a new practice set.
          </AppText>
          <Button label="Choose a paper" onPress={() => router.replace('/(tabs)/practice')} />
        </View>
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen>
        <TopBar title="Paper" onBack={() => router.back()} />
        <View style={styles.center}>
          <AppText variant="body">Loading your paper…</AppText>
        </View>
      </Screen>
    );
  }

  if (error || !attempt || questions.length === 0) {
    return (
      <Screen>
        <TopBar title="Paper" onBack={() => router.replace('/(tabs)')} />
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={38} color={colors.coral} />
          <AppText variant="h2" align="center">
            This paper cannot open
          </AppText>
          <AppText variant="body" align="center">
            {error || 'No questions were found for this paper.'}
          </AppText>
          <Button label="Back to practice" onPress={() => router.replace('/(tabs)/practice')} />
        </View>
      </Screen>
    );
  }

  const current = questions[index];
  const currentSubject = current.subjectId;
  const subjectOrder = attempt.subjectIds;
  const subjectIndex = Math.max(0, subjectOrder.indexOf(currentSubject));
  const subjectQuestions = questions.filter((question) => question.subjectId === currentSubject);
  const subjectAnswered = subjectQuestions.filter((question) => answers[question.id] !== undefined).length;
  const isLastInSubject = index === questions.length - 1 || questions[index + 1]?.subjectId !== currentSubject;
  const nextSubject = subjectOrder[subjectIndex + 1] ?? null;
  const answeredTotal = questions.filter((question) => answers[question.id] !== undefined).length;
  const remaining = questions.length - answeredTotal;
  const urgent = secondsLeft <= 300;

  const choose = (choice: number) => {
    const correct = choice === current.answer;
    setAnswers((currentMap) => ({ ...currentMap, [current.id]: choice }));
    saveAnswer({
      attemptId: attempt.id,
      questionId: current.id,
      chosenIndex: choice,
      correct,
      // eslint-disable-next-line react-hooks/purity
      timeMs: Date.now() - shownAt.current,
    }).catch(() => setError('That answer could not be saved. Tap it again.'));
  };

  const goTo = (nextIndex: number) => {
    const clamped = Math.min(questions.length - 1, Math.max(0, nextIndex));
    setIndex(clamped);
    setNotice('');
    updateAttemptProgress(attempt.id, clamped).catch(() => {});
  };

  const changeSubject = (target: string) => {
    if (target === currentSubject) return;
    const targetIndex = subjectOrder.indexOf(target);
    if (targetIndex > subjectIndex) {
      setNotice(`Finish ${subjectShort(currentSubject)} first: ${subjectQuestions.length - subjectAnswered} question${subjectQuestions.length - subjectAnswered === 1 ? '' : 's'} left in this subject.`);
      return;
    }
    const first = questions.findIndex((question) => question.subjectId === target);
    if (first >= 0) goTo(first);
  };

  const leave = () => {
    Alert.alert(
      'Leave this paper?',
      'Your answers are saved and the timer keeps running. You can resume from Home.',
      [
        { text: 'Keep working', style: 'cancel' },
        { text: 'Leave', style: 'destructive', onPress: () => router.replace('/(tabs)') },
      ],
    );
  };

  const next = () => {
    setNotice('');
    if (!isLastInSubject) {
      goTo(index + 1);
      return;
    }
    if (nextSubject) {
      if (subjectAnswered < subjectQuestions.length) {
        setNotice(
          `Answer the ${subjectQuestions.length - subjectAnswered} remaining ${subjectShort(currentSubject)} question${subjectQuestions.length - subjectAnswered === 1 ? '' : 's'} before ${subjectShort(nextSubject)} opens.`,
        );
        return;
      }
      const first = questions.findIndex((question) => question.subjectId === nextSubject);
      if (first >= 0) goTo(first);
      return;
    }
    setConfirmOpen(true);
  };

  const mapQuestion = (targetIndex: number) => {
    setPaletteOpen(false);
    goTo(targetIndex);
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar
        title="JAMB practice"
        subtitle={`Subject ${subjectIndex + 1} of ${subjectOrder.length}`}
        showBrand={false}
        onBack={leave}
        right={
          <>
            <View style={[styles.timer, urgent ? styles.timerUrgent : null]}>
              <Ionicons name="time-outline" size={16} color={urgent ? colors.coralDeep : '#7A5200'} />
              <AppText style={[styles.timerText, urgent ? styles.timerTextUrgent : null]}>
                {formatTime(secondsLeft)}
              </AppText>
            </View>
            <Pressable
              onPress={() => setPaletteOpen(true)}
              style={({ pressed }) => [styles.mapButton, pressed ? { opacity: 0.7 } : null]}
              accessibilityLabel="Open question map"
            >
              <Ionicons name="grid-outline" size={19} color={colors.navy} />
            </Pressable>
          </>
        }
      />

      <View style={styles.subjectStrip}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subjectStripContent}>
          {subjectOrder.map((subject, position) => {
            const active = subject === currentSubject;
            const locked = position > subjectIndex;
            const total = questions.filter((question) => question.subjectId === subject).length;
            const done = questions.filter(
              (question) => question.subjectId === subject && answers[question.id] !== undefined,
            ).length;
            return (
              <Pressable
                key={subject}
                onPress={() => changeSubject(subject)}
                style={[
                  styles.subjectChip,
                  active ? styles.subjectChipActive : null,
                  locked ? styles.subjectChipLocked : null,
                ]}
              >
                {locked ? <Ionicons name="lock-closed" size={11} color={colors.mutedSoft} /> : null}
                <View>
                  <AppText
                    style={[styles.subjectChipLabel, active ? styles.subjectChipLabelActive : null]}
                  >
                    {subjectShort(subject)}
                  </AppText>
                  <AppText
                    style={[styles.subjectChipCount, active ? styles.subjectChipCountActive : null]}
                  >
                    {done}/{total}
                  </AppText>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.overall}>
        <View style={styles.overallHead}>
          <AppText variant="caption">
            ANSWERED {answeredTotal} OF {questions.length}
          </AppText>
          <AppText variant="caption" color={colors.coralDeep}>
            {remaining} LEFT
          </AppText>
        </View>
        <ProgressBar value={answeredTotal / questions.length} height={6} color={colors.amber} track={colors.soft} />
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {notice ? <Notice tone="warning" message={notice} onDismiss={() => setNotice('')} /> : null}
        {error ? <Notice tone="error" message={error} onDismiss={() => setError('')} /> : null}

        <View style={styles.questionCard}>
          <View style={styles.questionTop}>
            <Pill label={subjectShort(currentSubject).toUpperCase()} tone="coral" />
            <AppText variant="caption">
              QUESTION {index + 1} OF {questions.length}
            </AppText>
          </View>
          <AppText variant="h2" style={styles.stem}>
            {current.text}
          </AppText>
          <View style={styles.options}>
            {current.options.map((option, optionIndex) => (
              <OptionRow
                key={`${current.id}-${optionIndex}`}
                letter={optionLetter(optionIndex)}
                text={option}
                state={answers[current.id] === optionIndex ? 'selected' : 'idle'}
                onPress={() => choose(optionIndex)}
              />
            ))}
          </View>
          <AppText variant="caption" style={styles.saveHint}>
            Your answer saves the moment you tap it. You can change it before submitting.
          </AppText>
        </View>

        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.coral }]} />
            <AppText variant="caption">Answered</AppText>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.line }]} />
            <AppText variant="caption">Not answered</AppText>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.navy }]} />
            <AppText variant="caption">Current</AppText>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          label="Previous"
          variant="ghost"
          onPress={() => goTo(index - 1)}
          disabled={index === 0}
          icon={<Ionicons name="chevron-back" size={17} color={colors.navy} />}
          style={styles.prevButton}
        />
        {!isLastInSubject ? (
          <Button
            label="Next question"
            variant="dark"
            onPress={next}
            icon={<Ionicons name="chevron-forward" size={17} color={colors.white} />}
            style={styles.nextButton}
          />
        ) : nextSubject ? (
          <Button label={`Next: ${subjectShort(nextSubject)}`} onPress={next} style={styles.nextButton} />
        ) : (
          <Button
            label="Finish paper"
            onPress={() => setConfirmOpen(true)}
            icon={<Ionicons name="flag" size={16} color={colors.white} />}
            style={styles.nextButton}
          />
        )}
      </View>

      <Modal visible={paletteOpen} transparent animationType="slide" onRequestClose={() => setPaletteOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setPaletteOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHead}>
              <View>
                <AppText variant="h2">Question map</AppText>
                <AppText variant="small">
                  {subjectShort(currentSubject)} · {subjectAnswered} of {subjectQuestions.length} answered
                </AppText>
              </View>
              <Pressable onPress={() => setPaletteOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={23} color={colors.navy} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.paletteGrid}>
              {subjectQuestions.map((question) => {
                const questionIndex = questions.findIndex((item) => item.id === question.id);
                const isCurrent = questionIndex === index;
                const isAnswered = answers[question.id] !== undefined;
                return (
                  <Pressable
                    key={question.id}
                    onPress={() => mapQuestion(questionIndex)}
                    style={[
                      styles.paletteCell,
                      isCurrent ? styles.paletteCurrent : isAnswered ? styles.paletteAnswered : null,
                    ]}
                  >
                    <AppText
                      style={[
                        styles.paletteText,
                        isCurrent || isAnswered ? styles.paletteTextLight : null,
                      ]}
                    >
                      {questionIndex + 1}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
            <AppText variant="caption" style={styles.paletteFoot}>
              Tap a number to jump. The map shows only the subject you are working on.
            </AppText>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={confirmOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmOpen(false)}
      >
        <View style={styles.overlayCentered}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmIcon}>
              <Ionicons name="flag" size={24} color={colors.coralDeep} />
            </View>
            <AppText variant="h2" align="center">
              Submit this paper?
            </AppText>
            <AppText variant="body" align="center" style={styles.confirmBody}>
              You answered {answeredTotal} of {questions.length} questions. Unanswered questions
              count as wrong, and you cannot reopen this paper after submitting.
            </AppText>
            <Button
              label="Submit now"
              onPress={() => submit(false)}
              loading={submitting}
              full
              size="lg"
            />
            <Button
              label="Keep working"
              variant="ghost"
              onPress={() => setConfirmOpen(false)}
              full
              style={styles.confirmCancel}
            />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    padding: space.xxl,
  },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.amberSoft,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  timerUrgent: { backgroundColor: colors.coralSoft },
  timerText: { fontFamily: 'PublicSans_700Bold', fontSize: 13, color: '#7A5200' },
  timerTextUrgent: { color: colors.coralDeep },
  mapButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
    borderWidth: 1,
    borderColor: colors.line,
  },
  subjectStrip: { backgroundColor: colors.paper },
  subjectStripContent: {
    paddingHorizontal: space.xl,
    paddingBottom: space.sm,
    gap: space.sm,
  },
  subjectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.md,
    backgroundColor: colors.soft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    minWidth: 86,
  },
  subjectChipActive: { backgroundColor: colors.navy },
  subjectChipLocked: { opacity: 0.62 },
  subjectChipLabel: { fontFamily: 'PublicSans_700Bold', fontSize: 12, color: colors.navy },
  subjectChipLabelActive: { color: colors.white },
  subjectChipCount: { fontFamily: 'PublicSans_500Medium', fontSize: 10, color: colors.muted },
  subjectChipCountActive: { color: '#C7C7E8' },
  overall: {
    paddingHorizontal: space.xl,
    paddingBottom: space.sm,
    backgroundColor: colors.paper,
    gap: 5,
  },
  overallHead: { flexDirection: 'row', justifyContent: 'space-between' },
  scroll: { flex: 1, backgroundColor: colors.canvas },
  scrollContent: { padding: space.xl, gap: space.md, paddingBottom: space.xxl },
  questionCard: {
    backgroundColor: colors.paper,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.lg,
  },
  questionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  stem: { marginTop: space.md, marginBottom: space.lg, lineHeight: 27, fontSize: 19 },
  options: { gap: space.sm },
  saveHint: { marginTop: space.md, textAlign: 'center' },
  legend: { flexDirection: 'row', gap: space.lg, justifyContent: 'center', flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  footer: {
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    paddingBottom: space.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.paper,
  },
  prevButton: { minWidth: 108 },
  nextButton: { flex: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(15,15,45,0.5)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.paper,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space.xl,
    paddingBottom: space.xxxl,
    maxHeight: '72%',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.line,
    marginBottom: space.md,
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  paletteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
    paddingTop: space.lg,
    paddingBottom: space.sm,
  },
  paletteCell: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paletteCurrent: { backgroundColor: colors.navy },
  paletteAnswered: { backgroundColor: colors.coral },
  paletteText: { fontFamily: 'PublicSans_700Bold', fontSize: 12, color: colors.navy },
  paletteTextLight: { color: colors.white },
  paletteFoot: { marginTop: space.sm },
  overlayCentered: {
    flex: 1,
    backgroundColor: 'rgba(15,15,45,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.paper,
    borderRadius: radius.lg,
    padding: space.xl,
    gap: space.md,
  },
  confirmIcon: {
    alignSelf: 'center',
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBody: { marginTop: -6, marginBottom: space.sm },
  confirmCancel: {},
});
