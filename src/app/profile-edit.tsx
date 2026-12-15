import { useMemo, useRef, useState, type ComponentRef } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Notice } from '@/components/Notice';
import { Pill } from '@/components/Pill';
import { Screen } from '@/components/Screen';
import { TopBar } from '@/components/TopBar';
import { colors, radius, space } from '@/design/tokens';
import { STATES } from '@/design/states';
import { questionCountFor, PRACTICE_OPTIONS } from '@/exam/engine';
import { comingSoonSubjects } from '@/packs/packs';
import { useAppStore } from '@/state/store';

const GOALS = [10, 20, 30, 40, 60];

export default function ProfileEditScreen() {
  const profile = useAppStore((state) => state.profile);
  const subjects = useAppStore((state) => state.subjects);
  const editProfile = useAppStore((state) => state.editProfile);

  const initialOthers = useMemo(
    () => (profile?.subjects ?? []).filter((id) => id !== 'english').slice(0, 3),
    [profile],
  );

  const [name, setName] = useState(profile?.name ?? '');
  const [school, setSchool] = useState(profile?.school ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [stateName, setStateName] = useState(profile?.state ?? '');
  const [others, setOthers] = useState<string[]>(initialOthers);
  const [minutes, setMinutes] = useState<number>(profile?.practiceMinutes ?? 60);
  const [dailyGoal, setDailyGoal] = useState<number>(profile?.dailyGoal ?? 20);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [stateOpen, setStateOpen] = useState(false);
  const [search, setSearch] = useState('');
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const filteredStates = useMemo(
    () => STATES.filter((state) => state.toLowerCase().includes(search.trim().toLowerCase())),
    [search],
  );

  if (!profile) return <Redirect href="/onboarding" />;

  const toggleSubject = (id: string) => {
    setError('');
    setOthers((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 3) return [...current.slice(1), id];
      return [...current, id];
    });
  };

  const save = async () => {
    if (!name.trim()) {
      setError('Your name cannot be empty.');
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    if (!stateName) {
      setError('Choose your state of residence.');
      return;
    }
    if (others.length !== 3) {
      setError('Keep exactly three subjects besides English.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await editProfile(profile.id, {
        name,
        school: school.trim() ? school.trim() : null,
        state: stateName,
        phone: phone.trim() ? phone.trim() : null,
        subjects: ['english', ...others],
        practiceMinutes: minutes,
        dailyGoal,
      });
      router.back();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Your changes could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <TopBar title="Edit profile" subtitle="Saved on this device" onBack={() => router.back()} showBrand={false} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <AppText variant="h2" style={styles.sectionTitle}>
            About you
          </AppText>
          <View style={styles.group}>
            <Field
              label="Full name"
              value={name}
              onChangeText={setName}
              placeholder="e.g. Adaeze Okafor"
              autoCapitalize="words"
            />
            <Field
              label="School"
              optional
              value={school}
              onChangeText={setSchool}
              placeholder="Leave blank if you do not attend one"
              autoCapitalize="words"
            />
            <View style={styles.fieldWrap}>
              <AppText variant="label" style={styles.fieldLabel}>
                State of residence
              </AppText>
              <Pressable
                onPress={() => {
                  setSearch('');
                  setStateOpen(true);
                }}
                style={({ pressed }) => [styles.select, pressed ? styles.pressed : null]}
              >
                <AppText
                  variant="body"
                  color={stateName ? colors.navy : colors.mutedSoft}
                  style={styles.selectText}
                >
                  {stateName || 'Choose your state'}
                </AppText>
                <Ionicons name="chevron-down" size={18} color={colors.muted} />
              </Pressable>
            </View>
            <Field
              label="Phone number"
              optional
              value={phone}
              onChangeText={setPhone}
              placeholder="e.g. 0803 000 0000"
              keyboardType="phone-pad"
            />
          </View>

          <AppText variant="h2" style={styles.sectionTitle}>
            Subjects
          </AppText>
          <View style={styles.subjectHeader}>
            <AppText variant="small">English is compulsory.</AppText>
            <Pill label={`${others.length + 1} OF 4`} tone={others.length === 3 ? 'navy' : 'amber'} />
          </View>
          <View style={styles.group}>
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
                      pressed ? styles.pressed : null,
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

          <AppText variant="h2" style={styles.sectionTitle}>
            Practice
          </AppText>
          <AppText variant="small" style={styles.groupHint}>
            A paper is English plus three subjects. Pick how long the timer runs.
          </AppText>
          <View style={styles.durationGrid}>
            {PRACTICE_OPTIONS.map((option) => {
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
                    pressed ? styles.pressed : null,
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

          <AppText variant="bodyStrong" style={styles.goalTitle}>
            Daily question goal
          </AppText>
          <View style={styles.goalGrid}>
            {GOALS.map((value) => {
              const on = value === dailyGoal;
              return (
                <Pressable
                  key={value}
                  onPress={() => setDailyGoal(value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  style={({ pressed }) => [
                    styles.goalChip,
                    on ? styles.goalOn : null,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <AppText
                    style={[styles.goalChipText, on ? styles.goalChipTextOn : null]}
                  >
                    {value}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          <AppText variant="caption" style={styles.goalHint}>
            Questions answered on a finished paper count toward today’s goal.
          </AppText>

          {error ? <Notice tone="error" message={error} onDismiss={() => setError('')} /> : null}

          <Button
            label="Save changes"
            icon={<Ionicons name="checkmark" size={17} color={colors.white} />}
            onPress={save}
            loading={saving}
            full
            size="lg"
            style={styles.saveButton}
          />
          <Button label="Cancel" variant="ghost" onPress={() => router.back()} full />
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={stateOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setStateOpen(false)}
      >
        <SafeAreaView style={styles.modal} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <AppText variant="h2">Choose your state</AppText>
            <Pressable onPress={() => setStateOpen(false)} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.navy} />
            </Pressable>
          </View>
          <View style={styles.searchWrap}>
            <Ionicons name="search" size={18} color={colors.mutedSoft} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search states"
              placeholderTextColor={colors.mutedSoft}
              style={styles.searchInput}
              autoFocus
            />
          </View>
          <FlatList
            data={filteredStates}
            keyExtractor={(item) => item}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.stateList}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  setStateName(item);
                  setStateOpen(false);
                }}
                style={({ pressed }) => [styles.stateRow, pressed ? styles.pressed : null]}
              >
                <AppText variant="bodyStrong">{item}</AppText>
                {stateName === item ? (
                  <Ionicons name="checkmark-circle" size={20} color={colors.coral} />
                ) : null}
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    paddingBottom: space.xxxl,
    gap: space.md,
  },
  group: { gap: space.md },
  sectionTitle: { fontSize: 19, marginTop: space.lg },
  groupHint: { marginTop: -4 },
  fieldWrap: { gap: 6 },
  fieldLabel: { fontSize: 12, letterSpacing: 0.2 },
  select: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectText: { fontFamily: 'PublicSans_500Medium' },
  pressed: { opacity: 0.8 },
  subjectHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
  soonLabel: { letterSpacing: 0.8, marginTop: space.sm },
  soonWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: -2 },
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
  goalTitle: { marginTop: space.md },
  goalGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  goalChip: {
    minWidth: 56,
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  goalOn: { borderColor: colors.coral, backgroundColor: colors.coralSoft },
  goalChipText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 16, color: colors.navy },
  goalChipTextOn: { color: colors.coralDeep },
  goalHint: { marginTop: -4 },
  saveButton: { marginTop: space.md },
  modal: { flex: 1, backgroundColor: colors.paper },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: space.xl,
    marginBottom: space.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'PublicSans_500Medium',
    fontSize: 15,
    color: colors.navy,
  },
  stateList: { paddingHorizontal: space.xl, paddingBottom: space.xxl },
  stateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 50,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
});
