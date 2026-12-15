import { useCallback } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';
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
import { percent } from '@/exam/engine';
import { subjectShort } from '@/packs/packs';
import { useAppStore } from '@/state/store';

function dateLabel(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export default function ProgressScreen() {
  const profile = useAppStore((state) => state.profile);
  const stats = useAppStore((state) => state.stats);
  const attempts = useAppStore((state) => state.attempts);
  const refresh = useAppStore((state) => state.refresh);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  if (!profile) return null;

  if (!stats || stats.totalAttempts === 0) {
    return (
      <Screen tone="canvas">
        <TopBar subtitle="Your progress" />
        <View style={styles.emptyWrap}>
          <EmptyState
            icon={<Ionicons name="stats-chart-outline" size={26} color={colors.coral} />}
            title="Your progress starts with one paper"
            body="Finish a practice set and this page fills with accuracy, subject strengths, streaks and every result you have saved."
            actionLabel="Start a paper"
            onAction={() => router.push('/(tabs)/practice')}
          />
        </View>
      </Screen>
    );
  }

  const maxDay = Math.max(1, ...stats.weekly.map((day) => day.count));
  const strongest = [...stats.perSubject].sort((a, b) => b.accuracy - a.accuracy)[0];

  return (
    <Screen tone="canvas">
      <TopBar subtitle="Every paper, on this device" />
      <ScreenScroll>
        <AppText variant="display" style={styles.title}>
          Progress
        </AppText>
        <AppText variant="body" style={styles.intro}>
          {profile.name.split(' ')[0]}, here is what your practice is telling you.
        </AppText>

        <LinearGradient
          colors={[colors.navy, colors.navyDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <Ring value={stats.accuracy ?? 0} size={92} stroke={9} color={colors.amber} track="rgba(255,255,255,0.16)">
            <AppText style={styles.ringValue}>{percent(stats.accuracy ?? 0)}</AppText>
            <AppText style={styles.ringLabel}>ACCURACY</AppText>
          </Ring>
          <View style={styles.heroCopy}>
            <View style={styles.streakPill}>
              <Ionicons name="flame" size={14} color={colors.amber} />
              <AppText style={styles.streakText}>{stats.streakDays}-day streak</AppText>
            </View>
            <AppText style={styles.heroTitle}>
              {stats.correct} correct
            </AppText>
            <AppText style={styles.heroBody}>
              from {stats.answered} answered across {stats.totalAttempts} paper
              {stats.totalAttempts === 1 ? '' : 's'}.
            </AppText>
          </View>
        </LinearGradient>

        <View style={styles.statsRow}>
          <StatTile label="Papers" value={String(stats.totalAttempts)} caption="Finished" tone="paper" />
          <StatTile
            label="Best"
            value={stats.bestCorrect !== null ? `${stats.bestCorrect}/${stats.bestTotal}` : '—'}
            caption="One paper"
            tone="coral"
          />
          <StatTile
            label="Today"
            value={`${stats.todayAnswered}/${stats.dailyGoal}`}
            caption="Daily goal"
            tone="amber"
          />
        </View>

        <SectionHeader title="This week" />
        <Card style={styles.weekCard}>
          <View style={styles.weekBars}>
            {stats.weekly.map((day, index) => {
              const height = day.count === 0 ? 4 : Math.max(10, (day.count / maxDay) * 72);
              return (
                <View key={`${day.label}-${index}`} style={styles.dayWrap}>
                  <AppText variant="caption" color={day.isToday ? colors.coralDeep : colors.mutedSoft}>
                    {day.count}
                  </AppText>
                  <View style={styles.dayTrack}>
                    <View
                      style={[
                        styles.dayBar,
                        {
                          height,
                          backgroundColor: day.isToday ? colors.coral : day.count > 0 ? colors.navy : colors.line,
                        },
                      ]}
                    />
                  </View>
                  <AppText
                    variant="caption"
                    color={day.isToday ? colors.coralDeep : colors.mutedSoft}
                    style={styles.dayLabel}
                  >
                    {day.label}
                  </AppText>
                </View>
              );
            })}
          </View>
          <AppText variant="caption" style={styles.weekFoot}>
            Questions answered per day. A streak counts a day with a finished paper.
          </AppText>
        </Card>

        <SectionHeader title="Subject accuracy" />
        <Card style={styles.subjectCard}>
          {stats.perSubject.map((subject, index) => (
            <View key={subject.subjectId} style={[styles.subjectRow, index > 0 ? styles.divider : null]}>
              <View style={styles.subjectHead}>
                <View style={styles.subjectName}>
                  <AppText variant="bodyStrong">{subjectShort(subject.subjectId)}</AppText>
                  <AppText variant="caption">
                    {subject.correct}/{subject.answered}
                  </AppText>
                </View>
                <AppText
                  variant="label"
                  color={subject.accuracy < 0.5 ? colors.coralDeep : colors.success}
                >
                  {percent(subject.accuracy)}
                </AppText>
              </View>
              <ProgressBar
                value={subject.accuracy}
                height={7}
                color={subject.accuracy < 0.5 ? colors.coral : subject.accuracy < 0.75 ? colors.amber : colors.success}
              />
            </View>
          ))}
        </Card>

        {stats.weakSubjects.length > 0 ? (
          <Card tone="amber" style={styles.weakCard}>
            <View style={styles.weakHead}>
              <Ionicons name="construct-outline" size={19} color={colors.coralDeep} />
              <AppText variant="bodyStrong">Where the marks are hiding</AppText>
            </View>
            <AppText variant="small" style={styles.weakBody}>
              Your lowest accuracy is in{' '}
              <AppText variant="label">{stats.weakSubjects.map((subject) => subjectShort(subject.subjectId)).join(', ')}</AppText>
              . A short focused paper in {subjectShort(stats.weakSubjects[0].subjectId)} is the fastest way to move the average.
            </AppText>
            <Button
              label={`Practise ${subjectShort(stats.weakSubjects[0].subjectId)}`}
              variant="dark"
              size="sm"
              onPress={() =>
                router.push({
                  pathname: '/(tabs)/practice',
                  params: { subject: stats.weakSubjects[0].subjectId },
                })
              }
              style={styles.weakButton}
            />
          </Card>
        ) : null}

        {strongest && strongest.answered >= 5 ? (
          <View style={styles.strengthRow}>
            <Ionicons name="ribbon-outline" size={17} color={colors.success} />
            <AppText variant="small" style={styles.strengthText}>
              Strongest subject so far: <AppText variant="label">{subjectShort(strongest.subjectId)}</AppText> at {percent(strongest.accuracy)}.
            </AppText>
          </View>
        ) : null}

        <SectionHeader title="Paper history" actionLabel="Practice" onAction={() => router.push('/(tabs)/practice')} />
        <View style={styles.history}>
          {attempts.map((attempt, index) => {
            const ratio = attempt.correct / Math.max(1, attempt.total);
            return (
              <Pressable
                key={attempt.id}
                onPress={() => router.push({ pathname: '/results', params: { id: attempt.id } })}
                style={({ pressed }) => [styles.historyRow, pressed ? { opacity: 0.78 } : null]}
              >
                <View style={styles.historyScore}>
                  <AppText style={styles.historyScoreText}>{percent(ratio)}</AppText>
                </View>
                <View style={styles.historyCopy}>
                  <AppText variant="bodyStrong">
                    {attempt.correct} of {attempt.total} correct
                  </AppText>
                  <AppText variant="caption">
                    {dateLabel(attempt.finishedAt)} · {attempt.subjectIds.map(subjectShort).join(' · ')}
                  </AppText>
                </View>
                {index === 0 ? <Pill label="LATEST" tone="success" /> : null}
                <Ionicons name="chevron-forward" size={17} color={colors.mutedSoft} />
              </Pressable>
            );
          })}
        </View>
      </ScreenScroll>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 30, lineHeight: 35 },
  intro: { marginTop: 6, marginBottom: space.lg },
  emptyWrap: { padding: space.xl },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    borderRadius: radius.lg,
    padding: space.xl,
  },
  ringValue: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 21, color: colors.white },
  ringLabel: {
    fontFamily: 'PublicSans_700Bold',
    fontSize: 7,
    letterSpacing: 0.7,
    color: '#BDBDE4',
    marginTop: 1,
  },
  heroCopy: { flex: 1, gap: 4 },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: 'rgba(242,180,76,0.15)',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 2,
  },
  streakText: { fontFamily: 'PublicSans_700Bold', fontSize: 11, color: colors.amber },
  heroTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 25, color: colors.white },
  heroBody: { fontFamily: 'PublicSans_400Regular', fontSize: 12, lineHeight: 17, color: '#C7C7E8' },
  statsRow: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  weekCard: { gap: space.sm },
  weekBars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 4 },
  dayWrap: { flex: 1, alignItems: 'center', gap: 3 },
  dayTrack: { height: 76, justifyContent: 'flex-end', width: '100%', alignItems: 'center' },
  dayBar: { width: '58%', borderRadius: 4, minHeight: 4 },
  dayLabel: { fontFamily: 'PublicSans_700Bold', fontSize: 10 },
  weekFoot: { marginTop: 2 },
  subjectCard: { paddingVertical: 2 },
  subjectRow: { gap: 6, paddingVertical: space.md },
  subjectHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  subjectName: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  weakCard: { marginTop: space.lg, gap: space.sm },
  weakHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  weakBody: { lineHeight: 20 },
  weakButton: { alignSelf: 'flex-start', marginTop: 2 },
  strengthRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    marginTop: space.md,
    paddingHorizontal: space.xs,
  },
  strengthText: { flex: 1, lineHeight: 19 },
  history: { gap: space.sm },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.paper,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.md,
  },
  historyScore: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyScoreText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 12, color: colors.navy },
  historyCopy: { flex: 1, gap: 1 },
});
