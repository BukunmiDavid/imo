import { useCallback, useEffect, useMemo, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Pill } from '@/components/Pill';
import { Screen, ScreenScroll } from '@/components/Screen';
import { TopBar } from '@/components/TopBar';
import { colors, radius, space } from '@/design/tokens';
import { getAnswers, getAttempt, getExplanation, getQuestionsByIds, type Attempt } from '@/db/repo';
import type { Question } from '@/packs/types';
import { optionLetter } from '@/exam/engine';
import { subjectShort } from '@/packs/packs';
import { useAppStore } from '@/state/store';

type Filter = 'all' | 'wrong' | 'right';

type Loaded = {
  attempt: Attempt;
  questions: Question[];
  answers: Record<string, number>;
};

type Explanation = { text: string; verified: boolean } | null;

export default function ReviewScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const profile = useAppStore((state) => state.profile);
  const attempts = useAppStore((state) => state.attempts);
  const credits = useAppStore((state) => state.credits);

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [explanations, setExplanations] = useState<Record<string, Explanation>>({});

  const attemptId = typeof params.id === 'string' ? params.id : attempts[0]?.id;

  const load = useCallback(async () => {
    if (!attemptId) {
      setLoading(false);
      return;
    }
    try {
      const attempt = await getAttempt(attemptId);
      if (!attempt) {
        setLoading(false);
        return;
      }
      const [questions, answerRows] = await Promise.all([
        getQuestionsByIds(attempt.questionIds),
        getAnswers(attempt.id),
      ]);
      const answers: Record<string, number> = {};
      for (const answer of answerRows) {
        if (answer.chosenIndex !== null) answers[answer.questionId] = answer.chosenIndex;
      }
      setLoaded({ attempt, questions, answers });
    } finally {
      setLoading(false);
    }
  }, [attemptId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const rows = useMemo(() => {
    if (!loaded) return [];
    return loaded.questions
      .map((question) => {
        const chosen = loaded.answers[question.id];
        return {
          question,
          chosen,
          right: chosen === question.answer,
          answered: chosen !== undefined,
        };
      })
      .filter((row) => {
        if (filter === 'wrong') return !row.right;
        if (filter === 'right') return row.right;
        return true;
      });
  }, [loaded, filter]);

  const toggle = async (question: Question) => {
    const next = !open[question.id];
    setOpen((current) => ({ ...current, [question.id]: next }));
    if (next && !(question.id in explanations)) {
      const found = await getExplanation(question.id);
      setExplanations((current) => ({ ...current, [question.id]: found }));
    }
  };

  if (!profile) return <Redirect href="/onboarding" />;

  if (loading) {
    return (
      <Screen tone="canvas">
        <TopBar title="Review" onBack={() => router.back()} />
        <View style={styles.center}>
          <AppText variant="body">Loading the review…</AppText>
        </View>
      </Screen>
    );
  }

  if (!loaded) {
    return (
      <Screen tone="canvas">
        <TopBar title="Review" onBack={() => router.replace('/(tabs)')} />
        <View style={styles.padded}>
          <EmptyState
            icon={<Ionicons name="book-outline" size={25} color={colors.coral} />}
            title="Nothing to review yet"
            body="Finish a paper first. Then every question, your answer and the correct answer appear here."
            actionLabel="Start a paper"
            onAction={() => router.replace('/(tabs)/practice')}
          />
        </View>
      </Screen>
    );
  }

  const { attempt, questions, answers } = loaded;
  const correct = questions.filter((question) => answers[question.id] === question.answer).length;
  const wrong = questions.length - correct;
  const unanswered = questions.length - Object.keys(answers).length;

  return (
    <Screen tone="canvas">
      <TopBar
        title="Review answers"
        subtitle={`${correct} correct · ${wrong} wrong · ${unanswered} blank`}
        onBack={() => router.back()}
      />
      <View style={styles.filters}>
        {(
          [
            { key: 'all', label: `All ${questions.length}` },
            { key: 'wrong', label: `Needs work ${wrong}` },
            { key: 'right', label: `Correct ${correct}` },
          ] as const
        ).map((item) => {
          const active = filter === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setFilter(item.key)}
              style={[styles.filterChip, active ? styles.filterOn : null]}
            >
              <AppText style={[styles.filterText, active ? styles.filterTextOn : null]}>
                {item.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <ScreenScroll padded={false} contentStyle={styles.content}>
        {rows.length === 0 ? (
          <View style={styles.padded}>
            <EmptyState
              icon={<Ionicons name="happy-outline" size={26} color={colors.success} />}
              title={filter === 'wrong' ? 'No wrong answers' : 'Nothing in this filter'}
              body={
                filter === 'wrong'
                  ? 'Every question in this paper was answered correctly. Try a longer paper.'
                  : 'Switch the filter to see the rest of the paper.'
              }
              compact
            />
          </View>
        ) : (
          rows.map((row) => {
            const number = questions.findIndex((question) => question.id === row.question.id) + 1;
            const isOpen = Boolean(open[row.question.id]);
            const explanation = explanations[row.question.id];
            return (
              <View key={row.question.id} style={styles.card}>
                <View style={styles.cardHead}>
                  <View style={styles.numberBadge}>
                    <AppText style={styles.numberText}>{number}</AppText>
                  </View>
                  <View style={styles.cardHeadCopy}>
                    <AppText variant="caption">{subjectShort(row.question.subjectId).toUpperCase()}</AppText>
                    <Pill
                      label={row.right ? 'CORRECT' : row.answered ? 'INCORRECT' : 'NOT ANSWERED'}
                      tone={row.right ? 'success' : 'coral'}
                    />
                  </View>
                </View>
                <AppText variant="bodyStrong" style={styles.stem}>
                  {row.question.text}
                </AppText>

                <View style={styles.answerLine}>
                  <View style={styles.answerDot}>
                    <Ionicons
                      name={row.right ? 'checkmark' : row.answered ? 'close' : 'remove'}
                      size={12}
                      color={colors.white}
                    />
                  </View>
                  <AppText variant="small" style={styles.answerText}>
                    <AppText variant="label">Your answer: </AppText>
                    {row.answered
                      ? `${optionLetter(row.chosen)} · ${row.question.options[row.chosen]}`
                      : 'Not answered'}
                  </AppText>
                </View>

                {!row.right ? (
                  <View style={[styles.answerLine, styles.correctLine]}>
                    <View style={[styles.answerDot, { backgroundColor: colors.success }]}>
                      <Ionicons name="checkmark" size={12} color={colors.white} />
                    </View>
                    <AppText variant="small" style={styles.answerText}>
                      <AppText variant="label">Correct answer: </AppText>
                      {`${optionLetter(row.question.answer)} · ${row.question.options[row.question.answer]}`}
                    </AppText>
                  </View>
                ) : null}

                <Pressable
                  onPress={() => toggle(row.question)}
                  style={({ pressed }) => [styles.expandRow, pressed ? { opacity: 0.7 } : null]}
                >
                  <Ionicons name="bulb-outline" size={16} color={colors.coralDeep} />
                  <AppText variant="label" color={colors.coralDeep} style={styles.expandLabel}>
                    {isOpen ? 'Hide explanation' : 'Show explanation'}
                  </AppText>
                  <Ionicons
                    name={isOpen ? 'chevron-up' : 'chevron-down'}
                    size={15}
                    color={colors.coralDeep}
                  />
                </Pressable>

                {isOpen ? (
                  <View style={styles.explanation}>
                    {explanation?.verified ? (
                      <>
                        <AppText variant="small" style={styles.explanationText}>
                          {explanation.text}
                        </AppText>
                        <AppText variant="caption" color={colors.success} style={styles.verified}>
                          VERIFIED EXPLANATION
                        </AppText>
                      </>
                    ) : (
                      <AppText variant="small" color={colors.muted}>
                        No verified explanation has been written for this question yet. The correct
                        answer is shown above so you can still learn from it.
                      </AppText>
                    )}
                  </View>
                ) : null}
              </View>
            );
          })
        )}

        <View style={styles.footer}>
          <Button
            label={credits > 0 ? 'Play your game' : 'Practise again'}
            variant={credits > 0 ? 'game' : 'dark'}
            onPress={() => router.push(credits > 0 ? '/game' : '/(tabs)/practice')}
            icon={
              <Ionicons
                name={credits > 0 ? 'game-controller' : 'refresh'}
                size={16}
                color={colors.white}
              />
            }
            full
            size="lg"
          />
          <Button
            label="Back to result"
            variant="ghost"
            onPress={() => router.push({ pathname: '/results', params: { id: attempt.id } })}
            full
            style={styles.backResult}
          />
          <AppText variant="caption" align="center" style={styles.footNote}>
            Every question in this paper is from the offline pack. Explanations are added only
            after an answer key has been verified.
          </AppText>
        </View>
      </ScreenScroll>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  padded: { padding: space.xl },
  filters: {
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingBottom: space.md,
    backgroundColor: colors.canvas,
  },
  filterChip: {
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
  },
  filterOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  filterText: { fontFamily: 'PublicSans_600SemiBold', fontSize: 12, color: colors.muted },
  filterTextOn: { color: colors.white },
  content: { paddingHorizontal: space.xl, paddingBottom: space.xxxl, gap: space.md },
  card: {
    backgroundColor: colors.paper,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.lg,
    gap: space.sm,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  numberBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 12, color: colors.navy },
  cardHeadCopy: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stem: { fontFamily: 'PublicSans_600SemiBold', fontSize: 15, lineHeight: 22, marginTop: 2 },
  answerLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    backgroundColor: colors.canvas,
    borderRadius: radius.sm,
    padding: 10,
  },
  correctLine: { backgroundColor: colors.successSoft },
  answerDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.coral,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  answerText: { flex: 1, lineHeight: 20 },
  expandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingTop: 2,
  },
  expandLabel: { flex: 1 },
  explanation: {
    backgroundColor: colors.canvas,
    borderRadius: radius.sm,
    padding: space.md,
    gap: 6,
  },
  explanationText: { lineHeight: 21 },
  verified: { fontSize: 9, letterSpacing: 0.8 },
  footer: { gap: space.sm, marginTop: space.lg },
  backResult: {},
  footNote: { marginTop: space.xs },
});
