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
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '@/components/AppText';
import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Notice } from '@/components/Notice';

import { Wordmark } from '@/components/Wordmark';
import { colors, radius, space } from '@/design/tokens';
import { STATES } from '@/design/states';
import { questionCountFor } from '@/exam/engine';
import { comingSoonSubjects, subjectRows } from '@/packs/packs';
import { useAppStore } from '@/state/store';

const STEP_TITLES = ['First, meet you', 'Where you are studying', 'What you are practising'];
const STEP_HINTS = [
  'A name is all we need to keep your practice together on this phone.',
  'Your state groups you with nearby students when the online layer arrives. It stays on this device.',
  'English is compulsory. Pick three more subjects, then choose how long to practise.',
];

const ADD_TITLES = ['Meet the next student', 'Where they are studying', 'What they are practising'];
const ADD_HINTS = [
  'This student gets their own practice, scores and streak. Nothing is shared except the phone.',
  'Used only to group them with nearby students once the online layer arrives. It stays on this device.',
  'English is compulsory. Pick three more subjects, then choose how long they practise.',
];

export default function OnboardingScreen() {
  const { add } = useLocalSearchParams<{ add?: string }>();
  const isAdd = add === '1';
  const profile = useAppStore((state) => state.profile);
  const subjects = useAppStore((state) => state.subjects);
  const saveProfile = useAppStore((state) => state.saveProfile);
  const addProfile = useAppStore((state) => state.addProfile);

  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [school, setSchool] = useState('');
  const [phone, setPhone] = useState('');
  const [stateName, setStateName] = useState('');
  const [others, setOthers] = useState<string[]>(['mathematics', 'physics', 'chemistry']);
  const [minutes, setMinutes] = useState<number>(60);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [stateOpen, setStateOpen] = useState(false);
  const [search, setSearch] = useState('');
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const subjectList = subjects.length > 0 ? subjects : subjectRows;
  const english = subjectList.find((subject) => subject.id === 'english');

  const filteredStates = useMemo(
    () => STATES.filter((state) => state.toLowerCase().includes(search.trim().toLowerCase())),
    [search],
  );

  if (profile && !isAdd) {
    return <Redirect href="/(tabs)" />;
  }

  const goTo = (next: number) => {
    setError('');
    setStep(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const next = () => {
    setError('');
    if (step === 0 && !name.trim()) {
      setError('Enter your name so your progress has a home.');
      return;
    }
    if (step === 1 && !stateName) {
      setError('Choose your state of residence.');
      return;
    }
    if (step === 2) {
      if (others.length !== 3) {
        setError('Pick exactly three subjects besides English.');
        return;
      }
      finish();
      return;
    }
    goTo(step + 1);
  };

  const finish = async () => {
    setSaving(true);
    setError('');
    try {
      const input = {
        name,
        school: school.trim() ? school.trim() : null,
        state: stateName,
        phone: phone.trim() ? phone.trim() : null,
        subjects: ['english', ...others],
        practiceMinutes: minutes,
        dailyGoal: 20,
      };
      if (isAdd) {
        await addProfile(input);
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)/you');
      } else {
        await saveProfile(input);
        router.replace('/(tabs)');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Your profile could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const toggleSubject = (id: string) => {
    if (id === 'english') return;
    setError('');
    setOthers((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 3) return [...current.slice(1), id];
      return [...current, id];
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.brand}>
            <BrandMark size={38} />
            <Wordmark size={25} />
          </View>
          <View style={styles.headerRight}>
            <AppText variant="caption" color={colors.coralDeep}>
              STEP {step + 1} OF 3
            </AppText>
            {isAdd ? (
              <Pressable
                onPress={() => router.back()}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Cancel adding a student"
                style={({ pressed }) => (pressed ? styles.pressed : null)}
              >
                <Ionicons name="close" size={22} color={colors.navy} />
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.progressRow}>
          {[0, 1, 2].map((index) => (
            <View
              key={index}
              style={[
                styles.progressSegment,
                { backgroundColor: index <= step ? colors.coral : colors.line },
              ]}
            />
          ))}
        </View>

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <AppText variant="display" style={styles.title}>
            {(isAdd ? ADD_TITLES : STEP_TITLES)[step]}
          </AppText>
          <AppText variant="body" style={styles.hint}>
            {(isAdd ? ADD_HINTS : STEP_HINTS)[step]}
          </AppText>

          {step === 0 ? (
            <View style={styles.section}>
              <Field
                label="Full name"
                value={name}
                onChangeText={setName}
                placeholder="e.g. Adaeze Okafor"
                autoCapitalize="words"
                autoComplete="name"
                returnKeyType="next"
              />
              <Field
                label="School you currently attend"
                optional
                value={school}
                onChangeText={setSchool}
                placeholder="Leave blank if you do not attend one"
                autoCapitalize="words"
              />
              <View style={styles.infoCard}>
                <Ionicons name="phone-portrait-outline" size={19} color={colors.coralDeep} />
                <AppText variant="small" style={styles.infoText}>
                  Everything on this screen stays on this phone. No account, no sign-in, no
                  internet needed.
                </AppText>
              </View>
            </View>
          ) : null}

          {step === 1 ? (
            <View style={styles.section}>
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
                autoComplete="tel"
              />
              <View style={styles.infoCard}>
                <Ionicons name="shield-checkmark-outline" size={19} color={colors.success} />
                <AppText variant="small" style={styles.infoText}>
                  Your phone is only used later if you choose to join the online rank and study
                  groups. It is never required for practice.
                </AppText>
              </View>
            </View>
          ) : null}

          {step === 2 ? (
            <View style={styles.section}>
              <View style={styles.subjectHeader}>
                <AppText variant="bodyStrong">Subjects</AppText>
                <View style={styles.countPill}>
                  <AppText style={styles.countText}>{others.length + 1} of 4 chosen</AppText>
                </View>
              </View>

              {english ? (
                <View style={[styles.subjectRow, styles.subjectLocked]}>
                  <View style={styles.subjectLabelWrap}>
                    <AppText variant="bodyStrong">{english.label}</AppText>
                    <AppText variant="caption">{english.count} questions</AppText>
                  </View>
                  <View style={styles.lockedPill}>
                    <Ionicons name="lock-closed" size={11} color={colors.coralDeep} />
                    <AppText style={styles.lockedText}>COMPULSORY</AppText>
                  </View>
                </View>
              ) : null}

              {subjectList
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
                        on ? styles.subjectSelected : null,
                        pressed ? styles.pressed : null,
                      ]}
                    >
                      <View style={styles.subjectLabelWrap}>
                        <AppText variant="bodyStrong">{subject.label}</AppText>
                        <AppText variant="caption">{subject.count} questions</AppText>
                      </View>
                      <View style={[styles.check, on ? styles.checkOn : null]}>
                        {on ? <Ionicons name="checkmark" size={15} color={colors.white} /> : null}
                      </View>
                    </Pressable>
                  );
                })}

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

              <AppText variant="bodyStrong" style={styles.durationTitle}>
                How long do you want to practise?
              </AppText>
              <View style={styles.durationGrid}>
                {[30, 60, 90, 120].map((value) => {
                  const on = value === minutes;
                  return (
                    <Pressable
                      key={value}
                      onPress={() => setMinutes(value)}
                      style={({ pressed }) => [
                        styles.durationCard,
                        on ? styles.durationOn : null,
                        pressed ? styles.pressed : null,
                      ]}
                    >
                      <AppText variant="bodyStrong">{value >= 60 ? `${value / 60} hr${value > 60 ? 's' : ''}` : `${value} min`}</AppText>
                      <AppText variant="caption">{questionCountFor(value)} questions</AppText>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.summary}>
                <Ionicons name="sparkles" size={17} color={colors.coralDeep} />
                <AppText variant="small" style={styles.summaryText}>
                  Your paper: English plus {others.length} subject{others.length === 1 ? '' : 's'} ·{' '}
                  {questionCountFor(minutes)} questions in {minutes} minutes.
                </AppText>
              </View>
            </View>
          ) : null}

          {error ? <Notice tone="error" message={error} onDismiss={() => setError('')} /> : null}
        </ScrollView>

        <View style={styles.footer}>
          {step > 0 ? (
            <Button label="Back" variant="ghost" onPress={() => goTo(step - 1)} style={styles.backButton} />
          ) : isAdd ? (
            <Button
              label="Cancel"
              variant="ghost"
              onPress={() => router.back()}
              style={styles.backButton}
            />
          ) : null}
          <Button
            label={step === 2 ? (isAdd ? 'Add student' : 'Create profile') : 'Continue'}
            onPress={next}
            loading={saving}
            full={step === 0 && !isAdd}
            style={step > 0 || isAdd ? styles.nextButton : undefined}
            icon={<Ionicons name={step === 2 ? 'checkmark' : 'arrow-forward'} size={17} color={colors.white} />}
          />
        </View>

        <Modal visible={stateOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setStateOpen(false)}>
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
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: space.xl,
    marginTop: space.lg,
  },
  progressSegment: { flex: 1, height: 5, borderRadius: 3 },
  content: {
    paddingHorizontal: space.xl,
    paddingTop: space.xxl,
    paddingBottom: space.xl,
    gap: space.lg,
  },
  title: { fontSize: 31, lineHeight: 36 },
  hint: { marginTop: -8, lineHeight: 22 },
  section: { gap: space.lg, marginTop: space.sm },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    backgroundColor: colors.canvas,
    borderRadius: radius.md,
    padding: space.md,
  },
  infoText: { flex: 1, lineHeight: 19 },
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
  countPill: { backgroundColor: colors.soft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  countText: { fontFamily: 'PublicSans_700Bold', fontSize: 11, color: colors.muted },
  subjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingVertical: 11,
    paddingHorizontal: space.md,
    backgroundColor: colors.paper,
    minHeight: 56,
  },
  subjectSelected: { borderColor: colors.coral, backgroundColor: colors.coralSoft },
  subjectLocked: { borderColor: colors.navy, backgroundColor: colors.canvas },
  subjectLabelWrap: { gap: 1, flexShrink: 1 },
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
  lockedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.paper,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  lockedText: { fontFamily: 'PublicSans_700Bold', fontSize: 9, letterSpacing: 0.5, color: colors.coralDeep },
  soonLabel: { letterSpacing: 0.8, marginTop: space.sm },
  soonWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: -8 },
  soonPill: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: colors.canvas,
  },
  durationTitle: { marginTop: space.sm },
  durationGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: -8 },
  durationCard: {
    width: '48%',
    flexGrow: 1,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: space.md,
    gap: 2,
    backgroundColor: colors.paper,
  },
  durationOn: { borderColor: colors.coral, backgroundColor: colors.coralSoft },
  summary: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    backgroundColor: colors.amberSoft,
    borderRadius: radius.md,
    padding: space.md,
  },
  summaryText: { flex: 1, lineHeight: 19 },
  footer: {
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingBottom: space.sm,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.paper,
  },
  backButton: { minWidth: 92 },
  nextButton: { flex: 1 },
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
