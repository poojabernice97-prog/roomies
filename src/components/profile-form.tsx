import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

import { Button, Chip, ErrorText, Field, Subtitle, Title } from '@/components/ui';
import { theme } from '@/constants/theme';
import { isIsoDate } from '@/lib/format';
import {
  GUEST_OPTIONS,
  HOUSING_OPTIONS,
  INTERESTS,
  PET_OPTIONS,
  SLEEP_OPTIONS,
  SMOKING_OPTIONS,
} from '@/lib/options';
import type {
  GuestFrequency,
  PetPreference,
  SleepSchedule,
  SmokingPreference,
} from '@/lib/compatibility';
import type { Housing, Profile, ProfileInput } from '@/lib/types';

type Draft = {
  displayName: string;
  bio: string;
  city: string;
  neighborhood: string;
  latitude: number | null;
  longitude: number | null;
  housing: Housing | null;
  budgetMin: string;
  budgetMax: string;
  moveInDate: string;
  cleanliness: number | null;
  sleepSchedule: SleepSchedule | null;
  noiseLevel: number | null;
  guests: GuestFrequency | null;
  pets: PetPreference | null;
  smoking: SmokingPreference | null;
  interests: string[];
  photoUri: string | null;
};

function draftFromProfile(profile: Profile | null): Draft {
  return {
    displayName: profile?.displayName ?? '',
    bio: profile?.bio ?? '',
    city: profile?.city ?? '',
    neighborhood: profile?.neighborhood ?? '',
    latitude: profile?.latitude ?? null,
    longitude: profile?.longitude ?? null,
    housing: profile?.housing ?? null,
    budgetMin: profile?.budgetMin?.toString() ?? '',
    budgetMax: profile?.budgetMax?.toString() ?? '',
    moveInDate: profile?.moveInDate ?? '',
    cleanliness: profile?.cleanliness ?? null,
    sleepSchedule: profile?.sleepSchedule ?? null,
    noiseLevel: profile?.noiseLevel ?? null,
    guests: profile?.guests ?? null,
    pets: profile?.pets ?? null,
    smoking: profile?.smoking ?? null,
    interests: profile?.interests ?? [],
    photoUri: profile?.photoUrl ?? null,
  };
}

export function ProfileForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial: Profile | null;
  submitLabel: string;
  onSubmit: (input: ProfileInput) => Promise<void>;
}) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(() => draftFromProfile(initial));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function patch(partial: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...partial }));
  }

  function validateStep(): string | null {
    if (step === 0) {
      if (draft.displayName.trim().length < 1) return 'Add the name other roommates should see.';
      if (draft.displayName.trim().length > 40) return 'Keep the name under 40 characters.';
      if (!draft.city.trim()) return 'Add a city so matching can stay in your area.';
      if (!draft.housing) return 'Say whether you have a room or need one.';
    }
    if (step === 1) {
      const min = Number(draft.budgetMin);
      const max = Number(draft.budgetMax);
      if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < min) {
        return 'Enter a monthly budget range, with the max at least as high as the min.';
      }
      if (!isIsoDate(draft.moveInDate)) return 'Use a real move-in date in YYYY-MM-DD form.';
      if (!draft.cleanliness || !draft.noiseLevel) return 'Pick cleanliness and noise levels.';
      if (!draft.sleepSchedule || !draft.guests || !draft.pets || !draft.smoking) {
        return 'Answer the lifestyle questions so the score has something to compare.';
      }
    }
    if (step === 2 && draft.interests.length === 0) {
      return 'Pick at least one interest.';
    }
    return null;
  }

  async function fillFromLocation() {
    setError(null);
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') {
      setError('Location permission was denied. You can still type a city.');
      return;
    }
    const position = await Location.getCurrentPositionAsync({});
    const places = await Location.reverseGeocodeAsync(position.coords);
    const place = places[0];
    patch({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      city: place?.city || place?.subregion || draft.city,
      neighborhood: place?.district || place?.name || draft.neighborhood,
    });
  }

  async function pickPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Photo library permission was denied.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      patch({ photoUri: result.assets[0].uri });
      setError(null);
    }
  }

  async function next() {
    const problem = validateStep();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    if (step < 2) {
      setStep(step + 1);
      return;
    }
    const housing = draft.housing;
    const sleepSchedule = draft.sleepSchedule;
    const guests = draft.guests;
    const pets = draft.pets;
    const smoking = draft.smoking;
    const cleanliness = draft.cleanliness;
    const noiseLevel = draft.noiseLevel;
    if (!housing || !sleepSchedule || !guests || !pets || !smoking || !cleanliness || !noiseLevel) {
      setError('A few lifestyle answers are still missing.');
      return;
    }
    setBusy(true);
    try {
      await onSubmit({
        displayName: draft.displayName.trim(),
        bio: draft.bio.trim(),
        budgetMin: Number(draft.budgetMin),
        budgetMax: Number(draft.budgetMax),
        moveInDate: draft.moveInDate,
        city: draft.city.trim(),
        neighborhood: draft.neighborhood.trim(),
        latitude: draft.latitude,
        longitude: draft.longitude,
        cleanliness,
        sleepSchedule,
        noiseLevel,
        guests,
        pets,
        smoking,
        housing,
        interests: draft.interests,
        photoUri: draft.photoUri,
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not save your profile.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.form}>
      <Title>{step === 0 ? 'About you' : step === 1 ? 'How you live' : 'What you like'}</Title>
      <Subtitle>
        {step === 0
          ? 'This is what a potential roommate sees before they decide.'
          : step === 1
            ? 'These answers are the whole compatibility score. Be honest.'
            : 'Shared interests are the largest part of the score.'}
      </Subtitle>

      {step === 0 ? (
        <View style={styles.block}>
          <Field
            label="Name"
            value={draft.displayName}
            onChangeText={(displayName) => patch({ displayName })}
          />
          <Field
            label="Bio"
            value={draft.bio}
            multiline
            onChangeText={(bio) => patch({ bio })}
            placeholder="A couple of sentences about how you live."
          />
          <Field label="City" value={draft.city} onChangeText={(city) => patch({ city })} />
          <Field
            label="Neighborhood"
            value={draft.neighborhood}
            onChangeText={(neighborhood) => patch({ neighborhood })}
          />
          <Button
            label="Use my location"
            variant="secondary"
            onPress={() => void fillFromLocation()}
          />
          <Text style={styles.section}>Housing</Text>
          <View style={styles.chips}>
            {HOUSING_OPTIONS.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={draft.housing === option.value}
                onPress={() => patch({ housing: option.value })}
              />
            ))}
          </View>
        </View>
      ) : null}

      {step === 1 ? (
        <View style={styles.block}>
          <Field
            label="Budget minimum"
            keyboardType="number-pad"
            value={draft.budgetMin}
            onChangeText={(budgetMin) => patch({ budgetMin })}
          />
          <Field
            label="Budget maximum"
            keyboardType="number-pad"
            value={draft.budgetMax}
            onChangeText={(budgetMax) => patch({ budgetMax })}
          />
          <Field
            label="Move-in date"
            value={draft.moveInDate}
            onChangeText={(moveInDate) => patch({ moveInDate })}
            placeholder="2026-06-01"
            autoCapitalize="none"
          />
          <Text style={styles.section}>Cleanliness, 1 casual to 5 spotless</Text>
          <Scale value={draft.cleanliness} onChange={(cleanliness) => patch({ cleanliness })} />
          <Text style={styles.section}>Noise at home, 1 quiet to 5 loud</Text>
          <Scale value={draft.noiseLevel} onChange={(noiseLevel) => patch({ noiseLevel })} />
          <Text style={styles.section}>Sleep</Text>
          <View style={styles.chips}>
            {SLEEP_OPTIONS.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={draft.sleepSchedule === option.value}
                onPress={() => patch({ sleepSchedule: option.value })}
              />
            ))}
          </View>
          <Text style={styles.section}>Guests</Text>
          <View style={styles.chips}>
            {GUEST_OPTIONS.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={draft.guests === option.value}
                onPress={() => patch({ guests: option.value })}
              />
            ))}
          </View>
          <Text style={styles.section}>Pets</Text>
          <View style={styles.chips}>
            {PET_OPTIONS.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={draft.pets === option.value}
                onPress={() => patch({ pets: option.value })}
              />
            ))}
          </View>
          <Text style={styles.section}>Smoking</Text>
          <View style={styles.chips}>
            {SMOKING_OPTIONS.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={draft.smoking === option.value}
                onPress={() => patch({ smoking: option.value })}
              />
            ))}
          </View>
        </View>
      ) : null}

      {step === 2 ? (
        <View style={styles.block}>
          <Button
            label={draft.photoUri ? 'Change photo' : 'Add a photo'}
            variant="secondary"
            onPress={() => void pickPhoto()}
          />
          <View style={styles.chips}>
            {INTERESTS.map((interest) => {
              const selected = draft.interests.includes(interest.slug);
              return (
                <Chip
                  key={interest.slug}
                  label={interest.label}
                  selected={selected}
                  onPress={() =>
                    patch({
                      interests: selected
                        ? draft.interests.filter((slug) => slug !== interest.slug)
                        : [...draft.interests, interest.slug],
                    })
                  }
                />
              );
            })}
          </View>
        </View>
      ) : null}

      <ErrorText>{error}</ErrorText>
      <View style={styles.actions}>
        {step > 0 ? (
          <Button label="Back" variant="ghost" onPress={() => setStep(step - 1)} />
        ) : null}
        <Button
          label={step === 2 ? submitLabel : 'Continue'}
          onPress={() => void next()}
          loading={busy}
        />
      </View>
    </View>
  );
}

function Scale({ value, onChange }: { value: number | null; onChange: (next: number) => void }) {
  return (
    <View style={styles.chips}>
      {[1, 2, 3, 4, 5].map((level) => (
        <Chip
          key={level}
          label={String(level)}
          selected={value === level}
          onPress={() => onChange(level)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 16,
  },
  block: {
    gap: 12,
  },
  section: {
    color: theme.ink,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actions: {
    gap: 8,
  },
});
