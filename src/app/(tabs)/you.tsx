import { useCallback, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Pill } from '@/components/Pill';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen, ScreenScroll } from '@/components/Screen';
import { SectionHeader } from '@/components/SectionHeader';
import { StatTile } from '@/components/StatTile';
import { TopBar } from '@/components/TopBar';
import { colors, radius, space } from '@/design/tokens';
import { percent } from '@/exam/engine';
import { confirmDestructive, notifyError } from '@/lib/dialogs';
import { subjectLabel, subjectShort } from '@/packs/packs';
import { useAppStore } from '@/state/store';

export default function YouScreen() {
  const profile = useAppStore((state) => state.profile);
  const profiles = useAppStore((state) => state.profiles);
  const stats = useAppStore((state) => state.stats);
  const packInfo = useAppStore((state) => state.packInfo);
  const subjects = useAppStore((state) => state.subjects);
  const bestGameScore = useAppStore((state) => state.bestGameScore);
  const refresh = useAppStore((state) => state.refresh);
  const switchProfile = useAppStore((state) => state.switchProfile);
  const removeProfile = useAppStore((state) => state.removeProfile);
  const resetActiveProgress = useAppStore((state) => state.resetActiveProgress);
  const [busy, setBusy] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  if (!profile) return null;

  const initialsOf = (name: string) =>
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.slice(0, 1).toUpperCase())
      .join('');

  const initials = initialsOf(profile.name);

  const changeStudent = async (id: string) => {
    if (id === profile.id) return;
    setBusy(id);
    try {
      await switchProfile(id);
    } finally {
      setBusy(null);
    }
  };

  const confirmReset = async () => {
    const confirmed = await confirmDestructive({
      title: 'Reset practice progress?',
      message: `Every attempt, answer and game score for ${profile.name} will be cleared. The profile and chosen subjects stay. This cannot be undone.`,
      confirmLabel: 'Reset',
    });
    if (!confirmed) return;
    try {
      await resetActiveProgress();
    } catch (error) {
      notifyError(
        'Could not reset progress',
        error instanceof Error ? error.message : 'Try again in a moment.',
      );
    }
  };

  const confirmDelete = async () => {
    const last = profiles.length <= 1;
    const confirmed = await confirmDestructive({
      title: `Delete ${profile.name}?`,
      message: last
        ? 'This removes the only student on this phone and returns you to setup. All their answers and game scores are erased. This cannot be undone.'
        : 'This removes the student, their answers and their game scores from this phone. Other students are not affected. This cannot be undone.',
      confirmLabel: 'Delete',
    });
    if (!confirmed) return;
    try {
      await removeProfile(profile.id);
    } catch (error) {
      notifyError(
        'Could not delete student',
        error instanceof Error ? error.message : 'Try again in a moment.',
      );
    }
  };

  const goal = stats?.dailyGoal ?? profile.dailyGoal;
  const answeredToday = stats?.todayAnswered ?? 0;
  const goalProgress = goal > 0 ? Math.min(1, answeredToday / goal) : 0;

  const chosenOthers = profile.subjects.filter((id) => id !== 'english');
  const installedAt = packInfo?.installedAt
    ? new Date(packInfo.installedAt).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;

  return (
    <Screen tone="canvas">
      <TopBar subtitle="Your account on this phone" right={<Pill label="OFFLINE" tone="soft" />} />
      <ScreenScroll>
        <LinearGradient
          colors={[colors.navySoft, colors.navy, colors.navyDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.profileCard}
        >
          <View style={styles.avatar}>
            <AppText style={styles.avatarText}>{initials || '?'}</AppText>
          </View>
          <View style={styles.profileCopy}>
            <AppText style={styles.profileName}>{profile.name}</AppText>
            <View style={styles.profileMeta}>
              <Ionicons name="school-outline" size={13} color="#C7C7E8" />
              <AppText style={styles.profileMetaText}>
                {profile.school || 'No school added'}
              </AppText>
            </View>
            <View style={styles.profileMeta}>
              <Ionicons name="location-outline" size={13} color="#C7C7E8" />
              <AppText style={styles.profileMetaText}>{profile.state}</AppText>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.profileActions}>
          <Button
            label="Edit profile"
            variant="dark"
            size="sm"
            icon={<Ionicons name="create-outline" size={16} color={colors.white} />}
            onPress={() => router.push('/profile-edit')}
            style={styles.editButton}
          />
          <Button
            label="Practice"
            size="sm"
            icon={<Ionicons name="play" size={15} color={colors.white} />}
            onPress={() => router.push('/(tabs)/practice')}
            style={styles.practiceButton}
          />
        </View>

        <SectionHeader
          title="Students on this phone"
          actionLabel="Add"
          onAction={() => router.push('/onboarding?add=1')}
        />
        <Card padded={false} style={styles.studentsCard}>
          {profiles.map((student, index) => {
            const active = student.id === profile.id;
            return (
              <View key={student.id}>
                {index > 0 ? <View style={styles.studentDivider} /> : null}
                <Pressable
                  onPress={() => changeStudent(student.id)}
                  disabled={active || busy !== null}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active, disabled: active || busy !== null }}
                  accessibilityLabel={active ? `${student.name}, active student` : `Switch to ${student.name}`}
                  style={({ pressed }) => [
                    styles.studentRow,
                    pressed && !active ? styles.pressed : null,
                  ]}
                >
                  <View style={[styles.studentAvatar, active ? styles.studentAvatarActive : null]}>
                    <AppText
                      style={[styles.studentInitials, active ? styles.studentInitialsActive : null]}
                    >
                      {initialsOf(student.name) || '?'}
                    </AppText>
                  </View>
                  <View style={styles.studentCopy}>
                    <AppText variant="bodyStrong" numberOfLines={1}>
                      {student.name}
                    </AppText>
                    <AppText variant="caption" numberOfLines={1}>
                      {active ? 'Practising now' : `${student.state} · ${student.subjects.length} subjects`}
                    </AppText>
                  </View>
                  {active ? (
                    <Pill label="ACTIVE" tone="success" />
                  ) : busy === student.id ? (
                    <AppText variant="caption">Switching…</AppText>
                  ) : (
                    <Ionicons name="swap-horizontal" size={18} color={colors.muted} />
                  )}
                </Pressable>
              </View>
            );
          })}
        </Card>
        <Button
          label="Add another student"
          variant="ghost"
          size="sm"
          icon={<Ionicons name="person-add-outline" size={16} color={colors.navy} />}
          onPress={() => router.push('/onboarding?add=1')}
          full
          style={styles.addStudentButton}
        />

        <AppText variant="h2" style={styles.sectionTitle}>
          This week
        </AppText>
        <Card style={styles.goalCard}>
          <View style={styles.goalTop}>
            <View>
              <AppText variant="caption">DAILY GOAL</AppText>
              <AppText style={styles.goalValue}>
                {answeredToday}
                <AppText style={styles.goalOf}> / {goal} questions</AppText>
              </AppText>
            </View>
            <Pill
              label={answeredToday >= goal ? 'DONE' : 'IN PROGRESS'}
              tone={answeredToday >= goal ? 'success' : 'amber'}
            />
          </View>
          <ProgressBar
            value={goalProgress}
            height={8}
            color={answeredToday >= goal ? colors.success : colors.coral}
            track={colors.soft}
          />
          <AppText variant="caption" style={styles.goalFoot}>
            {answeredToday >= goal
              ? 'Today’s goal is complete. Everything else is a bonus.'
              : `${Math.max(0, goal - answeredToday)} more to hit today’s goal.`}
          </AppText>
        </Card>

        <View style={styles.statsRow}>
          <StatTile
            label="Streak"
            value={`${stats?.streakDays ?? 0}d`}
            caption="Study days"
            tone="coral"
          />
          <StatTile
            label="Accuracy"
            value={percent(stats?.accuracy ?? null)}
            caption="All answers"
            tone="soft"
          />
          <StatTile
            label="Best game"
            value={String(bestGameScore)}
            caption="Points"
            tone="amber"
          />
        </View>

        <SectionHeader title="Your subjects" actionLabel="Change" onAction={() => router.push('/profile-edit')} />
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
          {chosenOthers.map((id) => {
            const row = subjects.find((subject) => subject.id === id);
            return (
              <View key={id} style={styles.subjectRow}>
                <View style={styles.subjectCopy}>
                  <AppText variant="bodyStrong">{subjectLabel(id)}</AppText>
                  <AppText variant="caption">{row?.count ?? 0} questions</AppText>
                </View>
                <Ionicons name="checkmark-circle" size={20} color={colors.coral} />
              </View>
            );
          })}
        </View>

        <SectionHeader title="Practice settings" />
        <Card style={styles.settingsCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingIcon}>
              <Ionicons name="time-outline" size={18} color={colors.coralDeep} />
            </View>
            <View style={styles.settingCopy}>
              <AppText variant="bodyStrong">Default paper length</AppText>
              <AppText variant="caption">{profile.practiceMinutes} minutes</AppText>
            </View>
          </View>
          <View style={styles.settingDivider} />
          <View style={styles.settingRow}>
            <View style={styles.settingIcon}>
              <Ionicons name="flag-outline" size={18} color={colors.coralDeep} />
            </View>
            <View style={styles.settingCopy}>
              <AppText variant="bodyStrong">Daily question goal</AppText>
              <AppText variant="caption">{profile.dailyGoal} questions</AppText>
            </View>
          </View>
          <View style={styles.settingDivider} />
          <View style={styles.settingRow}>
            <View style={styles.settingIcon}>
              <Ionicons name="layers-outline" size={18} color={colors.coralDeep} />
            </View>
            <View style={styles.settingCopy}>
              <AppText variant="bodyStrong">Question combination</AppText>
              <AppText variant="caption">
                English + {chosenOthers.map((id) => subjectShort(id)).join(', ') || 'none yet'}
              </AppText>
            </View>
          </View>
        </Card>

        <SectionHeader title="Offline library" />
        <Card tone="soft" style={styles.packCard}>
          <View style={styles.packHead}>
            <View style={styles.packIcon}>
              <Ionicons name="cloud-offline-outline" size={20} color={colors.success} />
            </View>
            <View style={styles.packCopyWrap}>
              <AppText variant="bodyStrong">Everything works offline</AppText>
              <AppText variant="caption">
                {packInfo
                  ? `${packInfo.totalQuestions} questions across ${packInfo.subjects} subjects`
                  : 'Question pack on this device'}
              </AppText>
            </View>
          </View>
          <View style={styles.packDivider} />
          <View style={styles.packRow}>
            <AppText variant="small">Installed</AppText>
            <AppText variant="label">{installedAt ?? 'This install'}</AppText>
          </View>
          <View style={styles.packRow}>
            <AppText variant="small">Network needed</AppText>
            <AppText variant="label" color={colors.success}>
              None
            </AppText>
          </View>
          <View style={styles.packRow}>
            <AppText variant="small">Answers saved</AppText>
            <AppText variant="label">On this device</AppText>
          </View>
        </Card>

        <SectionHeader title="Data & privacy" />
        <Card padded={false} style={styles.privacyCard}>
          <Pressable
            onPress={confirmReset}
            accessibilityRole="button"
            accessibilityLabel={`Reset practice progress for ${profile.name}`}
            style={({ pressed }) => [styles.privacyRow, pressed ? styles.pressed : null]}
          >
            <View style={styles.settingIcon}>
              <Ionicons name="refresh-outline" size={18} color={colors.coralDeep} />
            </View>
            <View style={styles.settingCopy}>
              <AppText variant="bodyStrong">Reset practice progress</AppText>
              <AppText variant="caption">Clears attempts, answers and game scores. Keeps this profile.</AppText>
            </View>
            <Ionicons name="chevron-forward" size={17} color={colors.mutedSoft} />
          </Pressable>
          <View style={styles.studentDivider} />
          <Pressable
            onPress={confirmDelete}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${profile.name} from this phone`}
            style={({ pressed }) => [styles.privacyRow, pressed ? styles.pressed : null]}
          >
            <View style={[styles.settingIcon, styles.dangerIcon]}>
              <Ionicons name="trash-outline" size={18} color={colors.coralDeep} />
            </View>
            <View style={styles.settingCopy}>
              <AppText variant="bodyStrong" color={colors.coralDeep}>
                Delete this student
              </AppText>
              <AppText variant="caption">
                Removes {profile.name} and their history from this phone.
              </AppText>
            </View>
            <Ionicons name="chevron-forward" size={17} color={colors.mutedSoft} />
          </Pressable>
        </Card>
        <AppText variant="caption" style={styles.privacyNote}>
          Each student&apos;s answers stay separate. Nothing is uploaded, and nothing is shared
          between profiles on this phone.
        </AppText>

        <View style={styles.aboutRow}>
          <Ionicons name="information-circle-outline" size={14} color={colors.mutedSoft} />
          <AppText variant="caption" style={styles.aboutText}>
            ìmọ̀ · JAMB UTME practice · Your data never leaves this phone unless you choose to
            sync.
          </AppText>
        </View>
      </ScreenScroll>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    borderRadius: radius.lg,
    padding: space.xl,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 24, color: colors.white },
  profileCopy: { flex: 1, gap: 4 },
  profileName: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 22, color: colors.white },
  profileMeta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  profileMetaText: { fontFamily: 'PublicSans_500Medium', fontSize: 12, color: '#D9D9EE' },
  profileActions: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  editButton: { flex: 1 },
  practiceButton: { flex: 1 },
  sectionTitle: { fontSize: 19, marginTop: space.xxl, marginBottom: space.md },
  goalCard: { gap: space.sm },
  goalTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  goalValue: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 26, color: colors.navy, marginTop: 2 },
  goalOf: { fontFamily: 'PublicSans_500Medium', fontSize: 13, color: colors.muted },
  goalFoot: { marginTop: 2 },
  statsRow: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  studentsCard: { overflow: 'hidden' },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    minHeight: 64,
  },
  studentDivider: { height: 1, backgroundColor: colors.line, marginHorizontal: space.lg },
  studentAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studentAvatarActive: { backgroundColor: colors.navy },
  studentInitials: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 13,
    color: colors.navy,
  },
  studentInitialsActive: { color: colors.white },
  studentCopy: { flex: 1, gap: 1 },
  addStudentButton: { marginTop: space.sm },
  privacyCard: { overflow: 'hidden' },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  dangerIcon: { backgroundColor: colors.coralSoft },
  privacyNote: { marginTop: space.sm, paddingHorizontal: space.xs, lineHeight: 17 },
  pressed: { opacity: 0.75 },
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
    minHeight: 54,
  },
  subjectLocked: { borderColor: colors.navy, backgroundColor: colors.canvas },
  subjectCopy: { gap: 1, flexShrink: 1 },
  settingsCard: { paddingVertical: space.xs },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  settingIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingCopy: { flex: 1, gap: 1 },
  settingDivider: { height: 1, backgroundColor: colors.line },
  packCard: { gap: space.sm },
  packHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  packIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  packCopyWrap: { flex: 1, gap: 1 },
  packDivider: { height: 1, backgroundColor: colors.line, marginVertical: 2 },
  packRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    justifyContent: 'center',
    marginTop: space.xxl,
    paddingHorizontal: space.md,
  },
  aboutText: { flex: 1, textAlign: 'center' },
});
