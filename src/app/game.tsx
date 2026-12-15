import { useCallback, useEffect, useRef, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import {
  AppState,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Redirect, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { TopBar } from '@/components/TopBar';
import { colors, radius, space } from '@/design/tokens';
import { getUnplayedAttempt, recordGamePlay, type Attempt } from '@/db/repo';
import { useAppStore } from '@/state/store';

const COLS = 10;
const ROWS = 20;

type Cell = string | null;

const PIECES: Record<string, { shape: number[][]; color: string; name: string }> = {
  I: { shape: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], color: '#E84A3F', name: 'Speed Rocket' },
  O: { shape: [[1, 1], [1, 1]], color: '#F2B44C', name: 'Cargo Cube' },
  T: { shape: [[0, 1, 0], [1, 1, 1], [0, 0, 0]], color: '#FFFFFF', name: 'Star Fighter' },
  S: { shape: [[0, 1, 1], [1, 1, 0], [0, 0, 0]], color: '#FF7A6B', name: 'Wave Rider' },
  Z: { shape: [[1, 1, 0], [0, 1, 1], [0, 0, 0]], color: '#E84A3F', name: 'Lightning Ship' },
  J: { shape: [[1, 0, 0], [1, 1, 1], [0, 0, 0]], color: '#4A4A8A', name: 'Anchor Ship' },
  L: { shape: [[0, 0, 1], [1, 1, 1], [0, 0, 0]], color: '#F2B44C', name: 'Sun Cruiser' },
  U: { shape: [[1, 0, 1], [1, 1, 1], [0, 0, 0]], color: '#FFC65C', name: 'U-Boat' },
  P: { shape: [[1, 1, 0], [1, 1, 0], [1, 0, 0]], color: '#D93A2E', name: 'Patrol Ship' },
  W: { shape: [[1, 0, 0], [1, 1, 0], [0, 1, 1]], color: '#E8A13A', name: 'Wave Ship' },
  X: { shape: [[0, 1, 0], [1, 1, 1], [0, 1, 0]], color: '#FFFFFF', name: 'Cross Starship' },
  C: { shape: [[1, 1, 0], [1, 0, 0], [1, 1, 0]], color: '#F2B44C', name: 'Moon Cruiser' },
  A: { shape: [[1, 0, 0], [1, 1, 1], [1, 0, 0]], color: '#E84A3F', name: 'Arrow Ship' },
  R: { shape: [[0, 1, 0], [0, 1, 0], [1, 1, 1]], color: '#FF8A7A', name: 'Rocket Ship' },
  V: { shape: [[1, 0, 1], [0, 1, 0], [0, 1, 0]], color: '#FFFFFF', name: 'V-Squad' },
};

const KEYS = Object.keys(PIECES);

function randomKey(exclude?: string) {
  const pool = KEYS.filter((key) => key !== exclude);
  return pool[Math.floor(Math.random() * pool.length)];
}

function emptyBoard(): Cell[][] {
  return Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(null));
}

function rotate(shape: number[][]) {
  return shape[0].map((_, index) => shape.map((row) => row[index]).reverse());
}

function collides(board: Cell[][], shape: number[][], px: number, py: number) {
  for (let y = 0; y < shape.length; y += 1) {
    for (let x = 0; x < shape[y].length; x += 1) {
      if (!shape[y][x]) continue;
      const nx = px + x;
      const ny = py + y;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function dropY(board: Cell[][], shape: number[][], px: number, py: number) {
  let gy = py;
  while (!collides(board, shape, px, gy + 1)) gy += 1;
  return gy;
}

export default function GameScreen() {
  const profile = useAppStore((state) => state.profile);
  const profileId = profile?.id;
  const credits = useAppStore((state) => state.credits);
  const bestScore = useAppStore((state) => state.bestGameScore);
  const refresh = useAppStore((state) => state.refresh);
  const { height, width } = useWindowDimensions();

  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [board, setBoard] = useState<Cell[][]>(emptyBoard);
  const [pieceKey, setPieceKey] = useState('T');
  const [shape, setShape] = useState<number[][]>(PIECES.T.shape);
  const [position, setPosition] = useState({ x: 3, y: 0 });
  const [nextKey, setNextKey] = useState(() => randomKey('T'));
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(bestScore);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [lastClear, setLastClear] = useState(0);
  const [saved, setSaved] = useState(false);
  const savedRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    if (!profileId) return;
    getUnplayedAttempt(profileId)
      .then((found) => {
        if (mounted) setAttempt(found);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [profileId]);

  const boardWidth = Math.max(150, Math.min(width - 64, (height - 330) / 2));
  const cell = boardWidth / COLS;
  const boardHeight = cell * ROWS;

  const lockPiece = useCallback(
    (
      atPosition = position,
      atBoard = board,
      atShape = shape,
      atKey = pieceKey,
      atNext = nextKey,
      atScore = score,
      atLines = lines,
      atLevel = level,
    ) => {
      const merged = atBoard.map((row) => [...row]);
      atShape.forEach((row, y) =>
        row.forEach((value, x) => {
          if (!value) return;
          const ny = atPosition.y + y;
          const nx = atPosition.x + x;
          if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) {
            merged[ny][nx] = PIECES[atKey].color;
          }
        }),
      );
      const remaining = merged.filter((row) => row.some((cellValue) => !cellValue));
      const cleared = ROWS - remaining.length;
      const fresh = [
        ...Array.from({ length: cleared }, () => Array<Cell>(COLS).fill(null)),
        ...remaining,
      ];
      const gained =
        cleared === 1 ? 100 * atLevel : cleared === 2 ? 300 * atLevel : cleared === 3 ? 500 * atLevel : cleared === 4 ? 800 * atLevel : 0;
      const newScore = atScore + gained;
      const newLines = atLines + cleared;
      const newLevel = Math.floor(newLines / 8) + 1;
      const nextShape = PIECES[atNext].shape;

      setBoard(fresh);
      setScore(newScore);
      setBest((current) => Math.max(current, newScore));
      setLines(newLines);
      setLevel(newLevel);
      setLastClear(cleared);
      setPieceKey(atNext);
      setShape(nextShape);
      setPosition({ x: 3, y: 0 });
      setNextKey(randomKey(atNext));
      if (cleared > 0) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (collides(fresh, nextShape, 3, 0)) {
        setOver(true);
      }
    },
    [board, level, lines, nextKey, pieceKey, position, score, shape],
  );

  const move = (dx: number) => {
    if (!started || paused || over) return;
    if (!collides(board, shape, position.x + dx, position.y)) {
      setPosition((current) => ({ ...current, x: current.x + dx }));
    }
  };

  const spin = () => {
    if (!started || paused || over) return;
    const rotated = rotate(shape);
    for (const dx of [0, -1, 1, -2, 2]) {
      if (!collides(board, rotated, position.x + dx, position.y)) {
        setShape(rotated);
        if (dx) setPosition((current) => ({ ...current, x: current.x + dx }));
        return;
      }
    }
  };

  const softDrop = () => {
    if (!started || paused || over) return;
    if (!collides(board, shape, position.x, position.y + 1)) {
      setPosition((current) => ({ ...current, y: current.y + 1 }));
      setScore((current) => current + 1);
    } else {
      lockPiece();
    }
  };

  const slam = () => {
    if (!started || paused || over) return;
    const gy = dropY(board, shape, position.x, position.y);
    const bonus = (gy - position.y) * 2;
    if (bonus) setScore((current) => current + bonus);
    lockPiece({ x: position.x, y: gy }, board, shape, pieceKey, nextKey, score + bonus);
  };

  const startGame = () => {
    const first = randomKey();
    const upcoming = randomKey(first);
    setBoard(emptyBoard());
    setPieceKey(first);
    setShape(PIECES[first].shape);
    setPosition({ x: 3, y: 0 });
    setNextKey(upcoming);
    setScore(0);
    setLines(0);
    setLevel(1);
    setLastClear(0);
    setOver(false);
    setPaused(false);
    setStarted(true);
    setSaved(false);
  };

  useEffect(() => {
    if (!started || paused || over) return;
    const speed = Math.max(120, 620 - (level - 1) * 68);
    const interval = setInterval(() => {
      if (!collides(board, shape, position.x, position.y + 1)) {
        setPosition((current) => ({ ...current, y: current.y + 1 }));
      } else {
        lockPiece();
      }
    }, speed);
    return () => clearInterval(interval);
  }, [board, level, lockPiece, over, paused, position, shape, started]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && started && !over) setPaused(true);
    });
    return () => subscription.remove();
  }, [over, started]);

  useEffect(() => {
    if (!over || !attempt || savedRef.current) return;
    savedRef.current = true;
    recordGamePlay({
      profileId: attempt.profileId,
      attemptId: attempt.id,
      score,
      lines,
      level,
    })
      .then(() => refresh())
      .finally(() => setSaved(true));
  }, [attempt, level, lines, over, refresh, score]);

  if (!profile) return <Redirect href="/onboarding" />;

  if (loading) {
    return (
      <Screen>
        <TopBar title="Block party" onBack={() => router.replace('/(tabs)')} />
        <View style={styles.center}>
          <AppText variant="body">Checking your game credit…</AppText>
        </View>
      </Screen>
    );
  }

  if (!attempt || (!started && credits <= 0)) {
    return (
      <Screen>
        <TopBar title="Block party" onBack={() => router.replace('/(tabs)')} />
        <View style={styles.padded}>
          <EmptyState
            icon={<Ionicons name="game-controller-outline" size={27} color={colors.coral} />}
            title="No game waiting"
            body="Each finished paper unlocks one brain-break game. Finish a paper, then come back here."
            actionLabel="Take a paper"
            onAction={() => router.replace('/(tabs)/practice')}
          />
        </View>
      </Screen>
    );
  }

  const display = board.map((row) => [...row]);
  const ghost = new Set<string>();
  if (started && !over) {
    const gy = dropY(board, shape, position.x, position.y);
    shape.forEach((row, y) =>
      row.forEach((value, x) => {
        if (!value) return;
        const ny = gy + y;
        const nx = position.x + x;
        if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS && !display[ny][nx]) {
          ghost.add(`${nx}-${ny}`);
        }
      }),
    );
    shape.forEach((row, y) =>
      row.forEach((value, x) => {
        if (!value) return;
        const ny = position.y + y;
        const nx = position.x + x;
        if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) display[ny][nx] = PIECES[pieceKey].color;
      }),
    );
  }
  const nextShape = PIECES[nextKey].shape;

  return (
    <Screen tone="navy" edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <View style={styles.gameHeader}>
        <Pressable
          onPress={() => router.replace('/results')}
          style={styles.backButton}
          accessibilityLabel="Back to results"
        >
          <Ionicons name="chevron-back" size={21} color={colors.white} />
        </Pressable>
        <View style={styles.titleWrap}>
          <AppText style={styles.gameTitle}>Block party</AppText>
          <AppText style={styles.gameSubtitle}>
            {started ? PIECES[pieceKey].name : `${KEYS.length} ships in the fleet`}
          </AppText>
        </View>
        <Pressable
          onPress={() => setPaused((current) => !current)}
          style={styles.pauseButton}
          disabled={!started || over}
          accessibilityLabel={paused ? 'Resume game' : 'Pause game'}
        >
          <Ionicons name={paused ? 'play' : 'pause'} size={17} color={colors.navy} />
        </Pressable>
      </View>

      <View style={styles.scoreRow}>
        <View style={[styles.scoreTile, { backgroundColor: colors.coral }]}>
          <AppText style={styles.scoreValue}>{score}</AppText>
          <AppText style={styles.scoreLabel}>SCORE</AppText>
        </View>
        <View style={[styles.scoreTile, { backgroundColor: colors.paper }]}>
          <AppText style={[styles.scoreValue, { color: colors.navy }]}>{Math.max(best, score)}</AppText>
          <AppText style={[styles.scoreLabel, { color: colors.muted }]}>BEST</AppText>
        </View>
        <View style={[styles.scoreTile, { backgroundColor: colors.amber }]}>
          <AppText style={[styles.scoreValue, { color: colors.navy }]}>{lines}</AppText>
          <AppText style={[styles.scoreLabel, { color: '#7A5200' }]}>LINES</AppText>
        </View>
        <View style={[styles.scoreTile, { backgroundColor: colors.amber }]}>
          <AppText style={[styles.scoreValue, { color: colors.navy }]}>{level}</AppText>
          <AppText style={[styles.scoreLabel, { color: '#7A5200' }]}>LEVEL</AppText>
        </View>
      </View>

      <View style={styles.nextRow}>
        <AppText style={styles.nextLabel}>NEXT SHIP</AppText>
        <View style={styles.nextGrid}>
          {nextShape.flatMap((row, y) =>
            row.map((value, x) => (
              <View
                key={`${x}-${y}`}
                style={[
                  styles.nextCell,
                  { backgroundColor: value ? PIECES[nextKey].color : 'rgba(255,255,255,0.10)' },
                ]}
              />
            )),
          )}
        </View>
        <AppText style={styles.nextName}>{PIECES[nextKey].name}</AppText>
      </View>

      <View style={styles.boardWrap}>
        <View style={{ width: boardWidth, height: boardHeight }}>
          {display.map((row, y) => (
            <View key={y} style={styles.boardRow}>
              {row.map((value, x) => {
                const isGhost = ghost.has(`${x}-${y}`);
                return (
                  <View
                    key={`${x}-${y}`}
                    style={[
                      styles.cell,
                      {
                        width: cell - 2,
                        height: cell - 2,
                        backgroundColor: value ?? (isGhost ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.055)'),
                        borderColor: isGhost ? 'rgba(255,255,255,0.55)' : 'transparent',
                        borderWidth: isGhost ? 1 : 0,
                      },
                    ]}
                  />
                );
              })}
            </View>
          ))}
        </View>

        {!started || paused || over ? (
          <View style={styles.overlay}>
            {over ? (
              <>
                <AppText style={styles.overlayTitle}>Game over — well played</AppText>
                <AppText style={styles.overlayBody}>
                  {score} points · {lines} lines cleared. {saved ? 'This game has been used.' : 'Saving your score…'}
                </AppText>
                <Button
                  label="Take another paper"
                  variant="sun"
                  onPress={() => router.replace('/(tabs)/practice')}
                  style={styles.overlayButton}
                />
                <Pressable onPress={() => router.replace('/results')} hitSlop={8}>
                  <AppText style={styles.overlayLink}>Back to results</AppText>
                </Pressable>
              </>
            ) : paused ? (
              <>
                <AppText style={styles.overlayTitle}>Paused</AppText>
                <AppText style={styles.overlayBody}>Take a breath. Your blocks are waiting.</AppText>
                <Button
                  label="Keep playing"
                  variant="sun"
                  onPress={() => setPaused(false)}
                  style={styles.overlayButton}
                />
              </>
            ) : (
              <>
                <AppText style={styles.overlayTitle}>Ready to launch?</AppText>
                <AppText style={styles.overlayBody}>
                  Stack the falling ships and fill a row to clear it. They fall faster every level.
                </AppText>
                <Button
                  label="Start playing"
                  variant="sun"
                  onPress={startGame}
                  style={styles.overlayButton}
                />
              </>
            )}
          </View>
        ) : null}
      </View>

      {lastClear > 0 && started && !over ? (
        <AppText style={[styles.clearToast, lastClear === 4 ? styles.tetrisToast : null]}>
          {lastClear === 4 ? 'TETRIS! Four lines at once!' : `Nice — ${lastClear} line${lastClear === 1 ? '' : 's'} cleared!`}
        </AppText>
      ) : (
        <AppText style={styles.clearHint}>Clear 8 lines to level up.</AppText>
      )}

      <View style={styles.controls}>
        <Pressable onPress={() => move(-1)} disabled={!started || paused || over} style={styles.control}>
          <Ionicons name="chevron-back" size={24} color={colors.white} />
        </Pressable>
        <Pressable onPress={spin} disabled={!started || paused || over} style={[styles.control, styles.controlCoral]}>
          <Ionicons name="refresh" size={22} color={colors.white} />
        </Pressable>
        <Pressable onPress={() => move(1)} disabled={!started || paused || over} style={styles.control}>
          <Ionicons name="chevron-forward" size={24} color={colors.white} />
        </Pressable>
        <Pressable onPress={softDrop} disabled={!started || paused || over} style={[styles.control, styles.controlAmber]}>
          <Ionicons name="chevron-down" size={24} color={colors.navy} />
        </Pressable>
        <Pressable onPress={slam} disabled={!started || paused || over} style={[styles.control, styles.controlWhite]}>
          <Ionicons name="flash" size={21} color={colors.navy} />
        </Pressable>
      </View>

      <View style={styles.footer}>
        <Pressable onPress={() => router.replace('/results')} style={styles.footerButton}>
          <AppText style={styles.footerText}>Back to results</AppText>
        </Pressable>
        <Pressable onPress={() => router.replace('/(tabs)/practice')} style={styles.footerButton}>
          <AppText style={styles.footerText}>Continue learning</AppText>
          <Ionicons name="arrow-forward" size={14} color={colors.white} />
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  padded: { padding: space.xl },
  gameHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: { flex: 1 },
  gameTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 19, color: colors.white },
  gameSubtitle: { fontFamily: 'PublicSans_500Medium', fontSize: 11, color: '#BDBDE4' },
  pauseButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.amber,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreRow: { flexDirection: 'row', gap: 6, paddingHorizontal: space.lg, marginTop: space.md },
  scoreTile: { flex: 1, borderRadius: radius.sm, paddingVertical: 6, alignItems: 'center' },
  scoreValue: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 16, color: colors.white },
  scoreLabel: { fontFamily: 'PublicSans_700Bold', fontSize: 8, letterSpacing: 0.6, color: '#FFE1DE' },
  nextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    marginTop: space.sm,
    height: 36,
  },
  nextLabel: { fontFamily: 'PublicSans_700Bold', fontSize: 9, letterSpacing: 0.7, color: '#BDBDE4' },
  nextGrid: { width: 42, height: 24, flexDirection: 'row', flexWrap: 'wrap', gap: 1 },
  nextCell: { width: 9, height: 9, borderRadius: 2 },
  nextName: { fontFamily: 'PublicSans_600SemiBold', fontSize: 11, color: colors.white },
  boardWrap: {
    alignSelf: 'center',
    marginTop: space.xs,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.14)',
    backgroundColor: '#1B1B4A',
    padding: 4,
  },
  boardRow: { flexDirection: 'row', gap: 2 },
  cell: { borderRadius: 3 },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(27,27,74,0.94)',
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
    gap: space.sm,
  },
  overlayTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 20, color: colors.white, textAlign: 'center' },
  overlayBody: {
    fontFamily: 'PublicSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    color: '#C7C7E8',
    textAlign: 'center',
  },
  overlayButton: { marginTop: space.sm, minWidth: 180 },
  overlayLink: { fontFamily: 'PublicSans_700Bold', fontSize: 11, color: '#C7C7E8', marginTop: 4 },
  clearHint: { fontFamily: 'PublicSans_500Medium', fontSize: 10, color: '#8E8EB8', textAlign: 'center', marginTop: 4, height: 16 },
  clearToast: {
    fontFamily: 'PublicSans_700Bold',
    fontSize: 11,
    color: colors.navy,
    textAlign: 'center',
    marginTop: 4,
    marginHorizontal: space.xl,
    backgroundColor: colors.amber,
    borderRadius: radius.pill,
    paddingVertical: 4,
    height: 24,
  },
  tetrisToast: { backgroundColor: colors.coral, color: colors.white },
  controls: { flexDirection: 'row', gap: 7, paddingHorizontal: space.lg, marginTop: space.sm },
  control: {
    flex: 1,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlCoral: { backgroundColor: colors.coral },
  controlAmber: { backgroundColor: colors.amber },
  controlWhite: { backgroundColor: colors.white },
  footer: { flexDirection: 'row', gap: 7, paddingHorizontal: space.lg, paddingBottom: space.xs, marginTop: space.sm },
  footerButton: {
    flex: 1,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  footerText: { fontFamily: 'PublicSans_700Bold', fontSize: 11, color: colors.white },
});
