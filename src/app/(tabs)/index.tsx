import { useCallback } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { Pill } from '@/components/Pill';
import { ProgressBar } from '@/components/ProgressBar';
import { Ring } from '@/components/Ring';
import { Screen, ScreenScroll } from '@/components/Screen';
import { SectionHeader } from '@/components/SectionHeader';
import { StatTile } from '@/components/StatTile';
import { TopBar } from '@/components/TopBar';
import { colors, radius, space } from '@/design/tokens';
import { abandonAttempt } from '@/db/repo';
import { formatTime, percent } from '@/exam/engine';

import { useAppStore } from '@/state/store';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function shortDate(iso: string | null) {
  if (!iso) return '';
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export default function HomeScreen() {
  const profile = useAppStore((state) => state.profile);
  const stats = useAppStore((state) => state.stats);
  const attempts = useAppStore((state) => state.attempts);
  const activeAttempt = useAppStore((state) => state.activeAttempt);
  const packInfo = useAppStore((state) => state.packInfo);
  const refresh = useAppStore((state) => state.refresh);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  if (!profile) return null;

  const firstName = profile.name.split(' ')[0];
  const goal = stats?.dailyGoal ?? profile.dailyGoal;
  const answeredToday = stats?.todayAnswered ?? 0;
  const goalProgress = goal > 0 ? answeredToday / goal : 0;
  const remainingSeconds = activeAttempt
    // Reading the wall clock for the countdown is intentional.
    // eslint-disable-next-line react-hooks/purity
    ? Math.max(0, (new Date(activeAttempt.deadlineAt).getTime() - Date.now()) / 1000)
    : 0;

  const discard = () => {
    if (!activeAttempt) return;
    Alert.alert('Discard this paper?', 'The timer will stop and this attempt will not be saved.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: async () => {
          await abandonAttempt(activeAttempt.id);
          await refresh();
        },
      },
    ]);
  };

  return (
    <Screen>
      <TopBar
        subtitle="JAMB UTME · offline"
        right={
          <View style={styles.topRight}>
            <View style={styles.streak}>
              <Ionicons name="flame" size={14} color={colors.coral} />
              <AppText style={styles.streakText}>{stats?.streakDays ?? 0}</AppText>
            </View>
            <Pressable
              onPress={() => router.push('/(tabs)/you')}
              style={({ pressed }) => [styles.avatar, pressed ? { opacity: 0.8 } : null]}
              accessibilityLabel="Open your profile"
            >
              <AppText style={styles.avatarText}>{firstName.slice(0, 1).toUpperCase()}</AppText>
            </Pressable>
          </View>
        }
      />

      <ScreenScroll>
        <AppText variant="caption" color={colors.coralDeep}>
          {greeting().toUpperCase()}
        </AppText>
        <AppText variant="display" style={styles.hello}>
          {firstName}, ready for today&apos;s set?
        </AppText>

        <LinearGradient
          colors={[colors.navySoft, colors.navy, colors.navyDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroTop}>
            <View style={styles.heroCopy}>
              <AppText style={styles.heroLabel}>TODAY&apos;S GOAL</AppText>
              <View style={styles.goalRow}>
                <AppText style={styles.goalValue}>{answeredToday}</AppText>
                <AppText style={styles.goalOf}>/ {goal}</AppText>
              </View>
              <AppText style={styles.heroBody}>
                {answeredToday >= goal
                  ? 'Goal reached. Every extra question is a bonus.'
                  : `${Math.max(0, goal - answeredToday)} questions to hit today’s goal.`}
              </AppText>
            </View>
            <Ring value={goalProgress} size={82} stroke={9} color={colors.amber} track="rgba(255,255,255,0.16)">
              <Ionicons name={answeredToday >= goal ? 'checkmark' : 'flash'} size={26} color={colors.amber} />
            </Ring>
          </View>

          <View style={styles.heroBar}>
            <View style={[styles.heroBarFill, { width: `${Math.min(100, goalProgress * 100)}%` }]} />
          </View>

          <Button
            label={activeAttempt ? 'Resume your paper' : 'Start practising'}
            icon={<Ionicons name={activeAttempt ? 'play-forward' : 'play'} size={17} color={colors.white} />}
            full
            onPress={() => {
              if (activeAttempt) router.push({ pathname: '/exam', params: { id: activeAttempt.id } });
              else router.push('/(tabs)/practice');
            }}
            style={styles.heroButton}
          />
        </LinearGradient>

        {activeAttempt ? (
          <Card tone="amber" style={styles.resumeCard}>
            <View style={styles.resumeTop}>
              <View style={styles.resumeIcon}>
                <Ionicons name="timer-outline" size={20} color={colors.coralDeep} />
              </View>
              <View style={styles.resumeCopy}>
                <AppText variant="bodyStrong">Paper in progress</AppText>
                <AppText variant="small">
                  {activeAttempt.total} questions · {formatTime(remainingSeconds)} left
                </AppText>
              </View>
              <Pill label="RESUME" tone="coral" />
            </View>
            <View style={styles.resumeActions}>
              <Button
                label="Open paper"
                size="sm"
                variant="dark"
                onPress={() => router.push({ pathname: '/exam', params: { id: activeAttempt.id } })}
                style={styles.resumeOpen}
              />
              <Pressable onPress={discard} hitSlop={8}>
                <AppText variant="label" color={colors.coralDeep}>
                  Discard
                </AppText>
              </Pressable>
            </View>
          </Card>
        ) : null}

        <View style={styles.statsRow}>
          <StatTile
            label="Accuracy"
            value={percent(stats?.accuracy ?? null)}
            caption={`${stats?.correct ?? 0} of ${stats?.answered ?? 0}`}
            tone="soft"
          />
          <StatTile
            label="Best score"
            value={
              stats?.bestCorrect != null && stats?.bestTotal != null
                ? `${stats.bestCorrect}/${stats.bestTotal}`
                : '—'
            }
            caption="All attempts"
            tone="coral"
          />
          <StatTile
            label="Papers"
            value={String(stats?.totalAttempts ?? 0)}
            caption="Completed"
            tone="paper"
          />
        </View>

        {stats && stats.weakSubjects.length > 0 ? (
          <>
            <SectionHeader title="Where to focus" actionLabel="Practice" onAction={() => router.push('/(tabs)/practice')} />
            <Card style={styles.focusCard}>
              {stats.weakSubjects.map((subject, index) => (
                <Pressable
                  key={subject.subjectId}
                  onPress={() =>
                    router.push({ pathname: '/(tabs)/practice', params: { subject: subject.subjectId } })
                  }
                  style={({ pressed }) => [
                    styles.focusRow,
                    index > 0 ? styles.focusDivider : null,
                    pressed ? { opacity: 0.75 } : null,
                  ]}
                >
                  <View style={styles.focusHead}>
                    <AppText variant="bodyStrong">{subject.label}</AppText>
                    <AppText variant="label" color={colors.coralDeep}>
                      {percent(subject.accuracy)} correct
                    </AppText>
                  </View>
                  <ProgressBar
                    value={subject.accuracy}
                    height={7}
                    color={subject.accuracy < 0.5 ? colors.coral : colors.amber}
                    track={colors.soft}
                  />
                  <AppText variant="caption">
                    {subject.correct} of {subject.answered} answered correctly
                  </AppText>
                </Pressable>
              ))}
            </Card>
          </>
        ) : null}

        <SectionHeader
          title="Recent papers"
          actionLabel={attempts.length > 0 ? 'All' : undefined}
          onAction={attempts.length > 0 ? () => router.push('/(tabs)/progress') : undefined}
        />
        {attempts.length === 0 ? (
          <EmptyState
            icon={<Ionicons name="document-text-outline" size={24} color={colors.coral} />}
            title="Your first paper is waiting"
            body="A short set is enough to start. Answers, scores and review all work without internet."
            actionLabel="Choose a paper"
            onAction={() => router.push('/(tabs)/practice')}
            compact
          />
        ) : (
          <View style={styles.attemptList}>
            {attempts.slice(0, 3).map((attempt, index) => (
              <Pressable
                key={attempt.id}
                onPress={() => router.push({ pathname: '/results', params: { id: attempt.id } })}
                style={({ pressed }) => [styles.attemptRow, pressed ? { opacity: 0.8 } : null]}
              >
                <View style={styles.attemptScore}>
                  <AppText style={styles.attemptScoreText}>
                    {Math.round((attempt.correct / Math.max(1, attempt.total)) * 100)}%
                  </AppText>
                </View>
                <View style={styles.attemptCopy}>
                  <AppText variant="bodyStrong">
                    {attempt.correct} of {attempt.total} correct
                  </AppText>
                  <AppText variant="caption">
                    {shortDate(attempt.finishedAt)} · {attempt.subjectIds.length} subjects ·{' '}
                    {attempt.minutes} min
                  </AppText>
                </View>
                {index === 0 ? <Pill label="LATEST" tone="success" /> : null}
                <Ionicons name="chevron-forward" size={17} color={colors.mutedSoft} />
              </Pressable>
            ))}
          </View>
        )}

        <View style={styles.packFooter}>
          <Ionicons name="cloud-offline-outline" size={14} color={colors.mutedSoft} />
          <AppText variant="caption">
            {packInfo ? `${packInfo.totalQuestions} questions · ${packInfo.subjects} subjects` : 'Offline pack'} on this device
          </AppText>
        </View>
      </ScreenScroll>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRight: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.coralSoft,
  },
  streakText: { fontFamily: 'PublicSans_700Bold', fontSize: 12, color: colors.coralDeep },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 15, color: colors.white },
  hello: { marginTop: 4, marginBottom: space.lg, fontSize: 29, lineHeight: 34 },
  hero: {
    borderRadius: radius.lg,
    padding: space.xl,
    shadowColor: colors.navy,
    shadowOpacity: 0.28,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  heroCopy: { flex: 1 },
  heroLabel: {
    fontFamily: 'PublicSans_700Bold',
    fontSize: 10,
    letterSpacing: 1.1,
    color: '#BDBDE4',
  },
  goalRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 5, marginTop: 4 },
  goalValue: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 44, lineHeight: 48, color: colors.white },
  goalOf: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 17, color: '#BDBDE4', marginBottom: 7 },
  heroBody: {
    fontFamily: 'PublicSans_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: '#D9D9EE',
    marginTop: 2,
  },
  heroBar: {
    height: 6,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
    marginTop: space.lg,
  },
  heroBarFill: { height: '100%', borderRadius: 4, backgroundColor: colors.amber },
  heroButton: { marginTop: space.lg },
  resumeCard: { marginTop: space.md },
  resumeTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  resumeIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumeCopy: { flex: 1, gap: 1 },
  resumeActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space.md,
  },
  resumeOpen: { minWidth: 132 },
  statsRow: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  focusCard: { paddingVertical: 2 },
  focusRow: { gap: 6, paddingVertical: space.md },
  focusDivider: { borderTopWidth: 1, borderTopColor: colors.line },
  focusHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  attemptList: { gap: space.sm },
  attemptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.paper,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.md,
  },
  attemptScore: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attemptScoreText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 13, color: colors.navy },
  attemptCopy: { flex: 1, gap: 1 },
  packFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: space.xxl,
  },
});
