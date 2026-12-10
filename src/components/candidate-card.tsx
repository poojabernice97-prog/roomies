import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme, fonts } from '@/constants/theme';
import { compatibilityScore, topMatchReasons } from '@/lib/compatibility';
import { formatBudget, formatDistance, formatMoveIn, initials } from '@/lib/format';
import { INTERESTS, labelFor, PET_OPTIONS, SLEEP_OPTIONS, SMOKING_OPTIONS } from '@/lib/options';
import type { Candidate, Profile } from '@/lib/types';

export function CandidateCard({
  viewer,
  candidate,
  onSafety,
}: {
  viewer: Profile;
  candidate: Candidate;
  onSafety: () => void;
}) {
  const reasons = topMatchReasons(compatibilityScore(viewer, candidate));
  const distance = formatDistance(candidate.distanceKm);
  const interestLabels = candidate.interests
    .map((slug) => INTERESTS.find((interest) => interest.slug === slug)?.label ?? slug)
    .slice(0, 4);

  return (
    <View style={styles.card}>
      <View style={styles.hero}>
        {candidate.photoUrl ? (
          <Image source={{ uri: candidate.photoUrl }} style={styles.photo} contentFit="cover" />
        ) : (
          <View style={styles.placeholder}>
            <Text style={styles.initials}>{initials(candidate.displayName)}</Text>
          </View>
        )}
        <View style={styles.score}>
          <Text style={styles.scoreNumber}>{candidate.score}</Text>
          <Text style={styles.scoreLabel}>match</Text>
        </View>
      </View>
      <View style={styles.body}>
        <Text style={styles.name}>{candidate.displayName}</Text>
        <Text style={styles.meta}>
          {[candidate.neighborhood || candidate.city, distance].filter(Boolean).join(' · ')}
        </Text>
        <Text style={styles.meta}>
          {formatBudget(candidate.budgetMin, candidate.budgetMax)} ·{' '}
          {formatMoveIn(candidate.moveInDate)}
        </Text>
        {candidate.bio ? <Text style={styles.bio}>{candidate.bio}</Text> : null}
        <Text style={styles.habits}>
          {[
            labelFor(SLEEP_OPTIONS, candidate.sleepSchedule),
            candidate.cleanliness ? `Cleanliness ${candidate.cleanliness}/5` : null,
            labelFor(PET_OPTIONS, candidate.pets),
            labelFor(SMOKING_OPTIONS, candidate.smoking),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        <View style={styles.reasons}>
          {reasons.map((reason) => (
            <View key={reason} style={styles.reason}>
              <Text style={styles.reasonText}>{reason}</Text>
            </View>
          ))}
          {interestLabels.map((label) => (
            <View key={label} style={styles.interest}>
              <Text style={styles.interestText}>{label}</Text>
            </View>
          ))}
        </View>
        <Pressable accessibilityRole="button" onPress={onSafety}>
          <Text style={styles.safety}>Report or block</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.card,
    borderColor: theme.line,
    borderRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
  },
  hero: {
    height: 220,
  },
  photo: {
    height: '100%',
    width: '100%',
  },
  placeholder: {
    alignItems: 'center',
    backgroundColor: '#E7D3C3',
    flex: 1,
    justifyContent: 'center',
  },
  initials: {
    color: theme.ink,
    fontFamily: fonts.display,
    fontSize: 64,
  },
  score: {
    alignItems: 'center',
    backgroundColor: theme.good,
    borderRadius: 18,
    bottom: 14,
    minWidth: 72,
    paddingHorizontal: 12,
    paddingVertical: 8,
    position: 'absolute',
    right: 14,
  },
  scoreNumber: {
    color: theme.onAccent,
    fontSize: 22,
    fontWeight: '800',
  },
  scoreLabel: {
    color: theme.onAccent,
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  body: {
    gap: 8,
    padding: 18,
  },
  name: {
    color: theme.ink,
    fontFamily: fonts.display,
    fontSize: 28,
  },
  meta: {
    color: theme.muted,
    fontSize: 14,
  },
  bio: {
    color: theme.ink,
    fontSize: 16,
    lineHeight: 23,
    marginTop: 4,
  },
  habits: {
    color: theme.ink,
    fontSize: 14,
    lineHeight: 20,
  },
  reasons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  reason: {
    backgroundColor: theme.goodBg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  reasonText: {
    color: theme.good,
    fontSize: 13,
    fontWeight: '700',
  },
  interest: {
    backgroundColor: theme.chip,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  interestText: {
    color: theme.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  safety: {
    color: theme.muted,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
    textDecorationLine: 'underline',
  },
});
