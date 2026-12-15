import { useCallback, useEffect, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';

import { ProgressBar } from '@/components/ProgressBar';
import { Screen, ScreenScroll } from '@/components/Screen';
import { StatTile } from '@/components/StatTile';
import { TopBar } from '@/components/TopBar';
import { colors, radius, space } from '@/design/tokens';
import { getAnswers, getAttempt, getQuestionsByIds, type Attempt } from '@/db/repo';
import type { Question } from '@/packs/types';
import { percent, scoreMessage } from '@/exam/engine';
import { subjectShort } from '@/packs/packs';
import { useAppStore } from '@/state/store';

type Loaded = {
  attempt: Attempt;
  questions: Question[];
  answers: Record<string, number>;
};

export default function ResultsScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const profile = useAppStore((state) => state.profile);
  const attempts = useAppStore((state) => state.attempts);
  const credits = useAppStore((state) => state.credits);
  const refresh = useAppStore((state) => state.refresh);

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const attemptId = typeof params.id === 'string' ? params.id : attempts[0]?.id;

  const load = useCallback(async () => {
    if (!attemptId) {
      setLoading(false);
      return;
    }
    try {
      const attempt = await getAttempt(attemptId);
      if (!attempt) {
        setError('That result is not on this device.');
        setLoading(false);
        return;
      }
      const questions = await getQuestionsByIds(attempt.questionIds);
      const answerRows = await getAnswers(attempt.id);
      const answers: Record<string, number> = {};
      for (const answer of answerRows) {
        if (answer.chosenIndex !== null) answers[answer.questionId] = answer.chosenIndex;
      }
      setLoaded({ attempt, questions, answers });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The result could not be opened.');
    } finally {
      setLoading(false);
    }
  }, [attemptId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    refresh();
  }, [load, refresh]);

  if (!profile) return <Redirect href="/onboarding" />;

  if (loading) {
    return (
      <Screen>
        <TopBar title="Result" onBack={() => router.replace('/(tabs)')} />
        <View style={styles.center}>
          <AppText variant="body">Loading your result…</AppText>
        </View>
      </Screen>
    );
  }

  if (!loaded) {
    return (
      <Screen>
        <TopBar title="Result" onBack={() => router.replace('/(tabs)')} />
        <View style={styles.padded}>
          <EmptyState
            icon={<Ionicons name="trophy-outline" size={26} color={colors.coral} />}
            title="No result here yet"
            body={error || 'Finish a practice paper first, then your score and review appear here.'}
            actionLabel="Start a paper"
            onAction={() => router.replace('/(tabs)/practice')}
          />
        </View>
      </Screen>
    );
  }

  const { attempt, questions, answers } = loaded;
  const total = questions.length;
  const correct = questions.reduce(
    (sum, question) => (answers[question.id] === question.answer ? sum + 1 : sum),
    0,
  );
  const ratio = total ? correct / total : 0;

  const position = attempts.findIndex((item) => item.id === attempt.id);
  const previous = position >= 0 ? attempts[position + 1] : undefined;
  const previousRatio = previous ? previous.correct / Math.max(1, previous.total) : null;
  const delta = previousRatio === null ? null : Math.round((ratio - previousRatio) * 100);

  const subjectStats = attempt.subjectIds.map((subjectId) => {
    const subjectQuestions = questions.filter((question) => question.subjectId === subjectId);
    const subjectCorrect = subjectQuestions.filter(
      (question) => answers[question.id] === question.answer,
    ).length;
    return {
      subjectId,
      total: subjectQuestions.length,
      correct: subjectCorrect,
      ratio: subjectQuestions.length ? subjectCorrect / subjectQuestions.length : 0,
    };
  });

  const unanswered = total - Object.keys(answers).length;

  return (
    <Screen tone="canvas">
      <TopBar
        title="Your result"
        subtitle={new Date(attempt.finishedAt ?? attempt.startedAt).toLocaleDateString(undefined, {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })}
        onBack={() => router.replace('/(tabs)')}
      />
      <ScreenScroll>
        <LinearGradient
          colors={[colors.navy, colors.navyDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.scoreCard}
        >
          <View style={styles.scoreTop}>
            <View>
              <AppText style={styles.scoreLabel}>YOUR SCORE</AppText>
              <View style={styles.scoreRow}>
                <AppText style={styles.scoreValue}>{correct}</AppText>
                <AppText style={styles.scoreTotal}>/{total || attempt.total}</AppText>
              </View>
            </View>
            <View style={styles.trophy}>
              <Ionicons name="trophy" size={30} color={colors.amber} />
            </View>
          </View>
          <AppText style={styles.scoreMessage}>{scoreMessage(correct, total || attempt.total)}</AppText>
          <View style={styles.scoreBar}>
            <View style={[styles.scoreBarFill, { width: `${Math.min(100, ratio * 100)}%` }]} />
          </View>
          <View style={styles.scoreMeta}>
            <AppText style={styles.scoreMetaText}>{percent(ratio)} correct</AppText>
            <AppText style={styles.scoreMetaText}>
              {attempt.minutes} min · {unanswered} unanswered
            </AppText>
          </View>
        </LinearGradient>

        {delta !== null ? (
          <View style={[styles.deltaCard, delta >= 0 ? styles.deltaUp : styles.deltaDown]}>
            <Ionicons
              name={delta >= 0 ? 'trending-up' : 'trending-down'}
              size={20}
              color={delta >= 0 ? colors.success : colors.coralDeep}
            />
            <AppText variant="small" style={styles.deltaText}>
              {delta === 0
                ? 'Exactly level with your previous paper.'
                : `${Math.abs(delta)} points ${delta > 0 ? 'above' : 'below'} your previous paper (${previous?.correct}/${previous?.total}).`}
            </AppText>
          </View>
        ) : null}

        <View style={styles.statsRow}>
          <StatTile
            label="Correct"
            value={String(correct)}
            caption={`${percent(ratio)} accuracy`}
            tone="soft"
          />
          <StatTile
            label="Subjects"
            value={String(attempt.subjectIds.length)}
            caption={`${total} questions`}
            tone="paper"
          />
          <StatTile
            label="Paper time"
            value={`${attempt.minutes}m`}
            caption="Fixed set"
            tone="amber"
          />
        </View>

        <AppText variant="h2" style={styles.sectionTitle}>
          By subject
        </AppText>
        <Card style={styles.subjectCard}>
          {subjectStats.map((subject, index) => (
            <View key={subject.subjectId} style={[styles.subjectRow, index > 0 ? styles.divider : null]}>
              <View style={styles.subjectHead}>
                <AppText variant="bodyStrong">{subjectShort(subject.subjectId)}</AppText>
                <AppText variant="label">
                  {subject.correct}/{subject.total}
                </AppText>
              </View>
              <ProgressBar
                value={subject.ratio}
                height={7}
                color={subject.ratio < 0.5 ? colors.coral : subject.ratio < 0.75 ? colors.amber : colors.success}
              />
            </View>
          ))}
        </Card>

        <LinearGradient
          colors={[colors.coral, colors.amber]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gameBorder}
        >
          <View style={styles.gameInner}>
            <View style={styles.gameHead}>
              <View style={styles.gameIcon}>
                <Ionicons name="game-controller" size={21} color={colors.white} />
              </View>
              <View style={styles.gameCopy}>
                <AppText variant="bodyStrong">
                  {credits > 0 ? 'You unlocked a brain break' : 'One paper, one game'}
                </AppText>
                <AppText variant="small">
                  {credits > 0
                    ? `${credits} game${credits === 1 ? '' : 's'} waiting. Play now or keep the credit for later.`
                    : 'Finish another paper to unlock the next game. Your result is already saved.'}
                </AppText>
              </View>
            </View>
            {credits > 0 ? (
              <Button
                label="Play your game"
                variant="game"
                onPress={() => router.push('/game')}
                icon={<Ionicons name="play" size={16} color={colors.white} />}
                full
                style={styles.gameButton}
              />
            ) : (
              <Button
                label="Practise for the next game"
                variant="dark"
                onPress={() => router.push('/(tabs)/practice')}
                full
                style={styles.gameButton}
              />
            )}
          </View>
        </LinearGradient>

        <Button
          label="Review answers"
          onPress={() => router.push({ pathname: '/review', params: { id: attempt.id } })}
          icon={<Ionicons name="book-outline" size={17} color={colors.white} />}
          full
          size="lg"
          style={styles.reviewButton}
        />
        <View style={styles.secondaryRow}>
          <Button
            label="Practice again"
            variant="ghost"
            onPress={() => router.push('/(tabs)/practice')}
            icon={<Ionicons name="refresh" size={16} color={colors.navy} />}
            style={styles.secondaryButton}
          />
          <Pressable
            onPress={() => router.replace('/(tabs)')}
            style={({ pressed }) => [styles.homeLink, pressed ? { opacity: 0.7 } : null]}
          >
            <Ionicons name="home-outline" size={15} color={colors.muted} />
            <AppText variant="label" color={colors.muted}>
              Home
            </AppText>
          </Pressable>
        </View>

        <View style={styles.savedRow}>
          <Ionicons name="checkmark-circle" size={14} color={colors.success} />
          <AppText variant="caption">Saved on this device · works without internet</AppText>
        </View>
      </ScreenScroll>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  padded: { padding: space.xl },
  scoreCard: {
    borderRadius: radius.lg,
    padding: space.xl,
    shadowColor: colors.navy,
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
  scoreTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  scoreLabel: {
    fontFamily: 'PublicSans_700Bold',
    fontSize: 10,
    letterSpacing: 1.1,
    color: '#BDBDE4',
  },
  scoreRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, marginTop: 2 },
  scoreValue: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 56, lineHeight: 62, color: colors.white },
  scoreTotal: {
    fontFamily: 'SpaceGrotesk_600SemiBold',
    fontSize: 22,
    color: '#9B9BCB',
    marginBottom: 10,
  },
  trophy: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(242,180,76,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreMessage: {
    fontFamily: 'PublicSans_500Medium',
    fontSize: 14,
    lineHeight: 20,
    color: '#E4E4F4',
    marginTop: 4,
  },
  scoreBar: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
    marginTop: space.lg,
  },
  scoreBarFill: { height: '100%', borderRadius: 4, backgroundColor: colors.amber },
  scoreMeta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  scoreMetaText: { fontFamily: 'PublicSans_500Medium', fontSize: 12, color: '#C7C7E8' },
  deltaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.md,
    padding: space.md,
    marginTop: space.md,
  },
  deltaUp: { backgroundColor: colors.successSoft },
  deltaDown: { backgroundColor: colors.coralSoft },
  deltaText: { flex: 1, lineHeight: 19 },
  statsRow: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  sectionTitle: { marginTop: space.xxl, marginBottom: space.md, fontSize: 19 },
  subjectCard: { paddingVertical: 2 },
  subjectRow: { gap: 6, paddingVertical: space.md },
  subjectHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  gameBorder: { borderRadius: radius.lg, padding: 2.5, marginTop: space.xxl },
  gameInner: { borderRadius: radius.lg - 2, backgroundColor: colors.paper, padding: space.lg },
  gameHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  gameIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameCopy: { flex: 1, gap: 2 },
  gameButton: { marginTop: space.md },
  reviewButton: { marginTop: space.xxl },
  secondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginTop: space.sm,
  },
  secondaryButton: { flex: 1 },
  homeLink: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.sm },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: space.lg,
  },
});
