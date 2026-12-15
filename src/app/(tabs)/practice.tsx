import { useEffect, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Notice } from '@/components/Notice';
import { Pill } from '@/components/Pill';
import { Screen, ScreenScroll } from '@/components/Screen';
import { SectionHeader } from '@/components/SectionHeader';
import { TopBar } from '@/components/TopBar';
import { colors, radius, space } from '@/design/tokens';
import { formatTime, PRACTICE_OPTIONS, questionCountFor, subjectQuotas } from '@/exam/engine';
import { startPractice } from '@/exam/start';
import { comingSoonSubjects, subjectLabel } from '@/packs/packs';
import { useAppStore } from '@/state/store';

const DURATIONS = PRACTICE_OPTIONS;

export default function PracticeScreen() {
  const params = useLocalSearchParams<{ subject?: string }>();
  const profile = useAppStore((state) => state.profile);
  const subjects = useAppStore((state) => state.subjects);
  const activeAttempt = useAppStore((state) => state.activeAttempt);
  const refresh = useAppStore((state) => state.refresh);

  const initialOthers = (profile?.subjects ?? ['english', 'mathematics', 'physics', 'chemistry'])
    .filter((id) => id !== 'english')
    .slice(0, 3);

  const [others, setOthers] = useState<string[]>(initialOthers);
  const [minutes, setMinutes] = useState<number>(
    profile?.practiceMinutes && DURATIONS.some((option) => option.minutes === profile.practiceMinutes)
      ? profile.practiceMinutes
      : 60,
  );
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!params.subject || params.subject === 'english') return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOthers((current) => {
      if (current.includes(params.subject!)) return current;
      const next = [params.subject!, ...current.filter((id) => id !== params.subject)];
      return next.slice(0, 3);
    });
  }, [params.subject]);

  if (!profile) return null;

  const combination = ['english', ...others];
  const quotas = subjectQuotas(minutes, combination);
  const total = questionCountFor(minutes);

  const toggleSubject = (id: string) => {
    if (id === 'english') return;
    setError('');
    setOthers((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 3) return [...current.slice(1), id];
      return [...current, id];
    });
  };

  const begin = async () => {
    if (others.length !== 3) {
      setError('English plus three subjects makes a JAMB paper. Pick three more.');
      return;
    }
    setError('');
    setStarting(true);
    try {
      const result = await startPractice(profile, combination, minutes);
      refresh();
      router.push({ pathname: '/exam', params: { id: result.attempt.id } });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The paper could not be created.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <Screen tone="canvas">
      <TopBar subtitle="Build today’s paper" />
      <ScreenScroll>
        <AppText variant="display" style={styles.title}>
          Choose your set
        </AppText>
        <AppText variant="body" style={styles.intro}>
          English is always included. Pick three more subjects and a practice length — the
          question count follows the time you choose.
        </AppText>

        <Card tone="soft" style={styles.comboCard}>
          <View style={styles.comboTop}>
            <AppText variant="caption">YOUR COMBINATION</AppText>
            <Pill label={`${others.length + 1} OF 4`} tone={others.length === 3 ? 'navy' : 'amber'} />
          </View>
          <View style={styles.chipWrap}>
            <View style={[styles.chip, styles.chipLocked]}>
              <Ionicons name="lock-closed" size={11} color={colors.coralDeep} />
              <AppText style={styles.chipLockedText}>English</AppText>
            </View>
            {others.map((id) => (
              <Pressable
                key={id}
                onPress={() => toggleSubject(id)}
                style={({ pressed }) => [styles.chip, styles.chipOn, pressed ? { opacity: 0.75 } : null]}
              >
                <AppText style={styles.chipOnText}>{subjectLabel(id)}</AppText>
                <Ionicons name="close" size={13} color={colors.coralDeep} />
              </Pressable>
            ))}
            {others.length < 3 ? (
              <View style={[styles.chip, styles.chipEmpty]}>
                <AppText variant="caption">Pick {3 - others.length} more</AppText>
              </View>
            ) : null}
          </View>
        </Card>

        <SectionHeader title="Subjects" />
        <View style={styles.subjectList}>
          <View style={[styles.subjectRow, styles.subjectLocked]}>
            <View style={styles.subjectCopy}>
              <AppText variant="bodyStrong">English</AppText>
              <AppText variant="caption">
                {subjects.find((subject) => subject.id === 'english')?.count ?? 310} questions
              </AppText>
            </View>
            <Pill label="COMPULSORY" tone="coral" />
          </View>
          {subjects
            .filter((subject) => subject.id !== 'english')
            .map((subject) => {
              const on = others.includes(subject.id);
              return (
                <Pressable
                  key={subject.id}
                  onPress={() => toggleSubject(subject.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={({ pressed }) => [
                    styles.subjectRow,
                    on ? styles.subjectOn : null,
                    pressed ? { opacity: 0.8 } : null,
                  ]}
                >
                  <View style={styles.subjectCopy}>
                    <AppText variant="bodyStrong">{subject.label}</AppText>
                    <AppText variant="caption">{subject.count} questions</AppText>
                  </View>
                  <View style={[styles.check, on ? styles.checkOn : null]}>
                    {on ? <Ionicons name="checkmark" size={15} color={colors.white} /> : null}
                  </View>
                </Pressable>
              );
            })}
        </View>

        <AppText variant="caption" style={styles.soonLabel}>
          COMING SOON
        </AppText>
        <View style={styles.soonWrap}>
          {comingSoonSubjects.map((subject) => (
            <View key={subject} style={styles.soonPill}>
              <AppText variant="caption">{subject}</AppText>
            </View>
          ))}
        </View>

        <SectionHeader title="Practice length" />
        <View style={styles.durationGrid}>
          {DURATIONS.map((option) => {
            const on = option.minutes === minutes;
            return (
              <Pressable
                key={option.minutes}
                onPress={() => setMinutes(option.minutes)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [
                  styles.durationCard,
                  on ? styles.durationOn : null,
                  pressed ? { opacity: 0.8 } : null,
                ]}
              >
                <View style={styles.durationHead}>
                  <AppText variant="bodyStrong">{option.label}</AppText>
                  {on ? <Ionicons name="checkmark-circle" size={18} color={colors.coral} /> : null}
                </View>
                <AppText variant="caption">{questionCountFor(option.minutes)} questions</AppText>
              </Pressable>
            );
          })}
        </View>

        <Card style={styles.planCard}>
          <View style={styles.planHead}>
            <AppText variant="bodyStrong">This paper</AppText>
            <AppText variant="label" color={colors.coralDeep}>
              {total} questions
            </AppText>
          </View>
          {quotas.map((quota) => (
            <View key={quota.subjectId} style={styles.planRow}>
              <AppText variant="small">{subjectLabel(quota.subjectId)}</AppText>
              <AppText variant="label">{quota.count}</AppText>
            </View>
          ))}
          <View style={styles.planDivider} />
          <AppText variant="caption">
            One subject at a time. Finish a subject before the next one opens. Unanswered
            questions count as wrong.
          </AppText>
        </Card>

        {activeAttempt ? (
          <View style={styles.resumeBanner}>
            <Ionicons name="timer-outline" size={19} color={colors.coralDeep} />
            <View style={styles.resumeCopy}>
              <AppText variant="bodyStrong">A paper is already in progress</AppText>
              <AppText variant="small">
                {formatTime(
                  // eslint-disable-next-line react-hooks/purity
                  Math.max(0, (new Date(activeAttempt.deadlineAt).getTime() - Date.now()) / 1000),
                )}{' '}
                left. Starting a new paper closes the old one.
              </AppText>
            </View>
            <Pressable
              onPress={() => router.push({ pathname: '/exam', params: { id: activeAttempt.id } })}
              hitSlop={8}
            >
              <AppText variant="label" color={colors.coralDeep}>
                Resume
              </AppText>
            </Pressable>
          </View>
        ) : null}

        {error ? <Notice tone="error" message={error} onDismiss={() => setError('')} /> : null}

        <Button
          label={`Start · ${total} questions`}
          icon={<Ionicons name="play" size={17} color={colors.white} />}
          onPress={begin}
          loading={starting}
          disabled={others.length !== 3}
          full
          size="lg"
          style={styles.startButton}
        />
        <AppText variant="caption" align="center" style={styles.footnote}>
          The timer starts as soon as the paper opens. Your answers save as you go.
        </AppText>
      </ScreenScroll>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 30, lineHeight: 35 },
  intro: { marginTop: 6, marginBottom: space.lg },
  comboCard: { gap: space.md },
  comboTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
    maxWidth: '100%',
  },
  chipLocked: { backgroundColor: colors.paper },
  chipLockedText: { fontFamily: 'PublicSans_700Bold', fontSize: 12, color: colors.coralDeep },
  chipOn: { backgroundColor: colors.coralSoft },
  chipOnText: { fontFamily: 'PublicSans_600SemiBold', fontSize: 12, color: colors.coralDeep },
  chipEmpty: { borderWidth: 1, borderColor: colors.line, borderStyle: 'dashed' },
  subjectList: { gap: space.sm },
  subjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.paper,
    paddingVertical: 11,
    paddingHorizontal: space.md,
    minHeight: 56,
  },
  subjectLocked: { borderColor: colors.navy, backgroundColor: colors.canvas },
  subjectOn: { borderColor: colors.coral, backgroundColor: colors.coralSoft },
  subjectCopy: { gap: 1, flexShrink: 1 },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.coral, borderColor: colors.coral },
  soonLabel: { letterSpacing: 0.8, marginTop: space.lg },
  soonWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: space.sm },
  soonPill: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: colors.canvas,
  },
  durationGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  durationCard: {
    width: '48%',
    flexGrow: 1,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.paper,
    padding: space.md,
    gap: 3,
  },
  durationOn: { borderColor: colors.coral, backgroundColor: colors.coralSoft },
  durationHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  planCard: { marginTop: space.lg, gap: 7 },
  planHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  planRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  planDivider: { height: 1, backgroundColor: colors.line, marginVertical: 3 },
  resumeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    backgroundColor: colors.amberSoft,
    borderRadius: radius.md,
    padding: space.md,
    marginTop: space.lg,
  },
  resumeCopy: { flex: 1, gap: 1 },
  startButton: { marginTop: space.lg },
  footnote: { marginTop: space.sm },
});
