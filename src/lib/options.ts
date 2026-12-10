export const INTERESTS = [
  { slug: 'cooking', label: 'Cooking' },
  { slug: 'hiking', label: 'Hiking' },
  { slug: 'gaming', label: 'Gaming' },
  { slug: 'reading', label: 'Reading' },
  { slug: 'music', label: 'Music' },
  { slug: 'fitness', label: 'Fitness' },
  { slug: 'plants', label: 'Plants' },
  { slug: 'movies', label: 'Movies' },
  { slug: 'art', label: 'Art' },
  { slug: 'coffee', label: 'Coffee' },
  { slug: 'yoga', label: 'Yoga' },
  { slug: 'cycling', label: 'Cycling' },
] as const;

export const SLEEP_OPTIONS = [
  { value: 'early_bird', label: 'Early bird' },
  { value: 'night_owl', label: 'Night owl' },
  { value: 'flexible', label: 'Flexible' },
] as const;

export const GUEST_OPTIONS = [
  { value: 'rarely', label: 'Rarely' },
  { value: 'sometimes', label: 'Sometimes' },
  { value: 'often', label: 'Often' },
] as const;

export const PET_OPTIONS = [
  { value: 'none', label: 'No pets' },
  { value: 'has_pets', label: 'I have pets' },
  { value: 'ok_with_pets', label: 'Pets are fine' },
  { value: 'no_pets', label: 'No pets please' },
] as const;

export const SMOKING_OPTIONS = [
  { value: 'never', label: 'No smoking' },
  { value: 'outside', label: 'Outside only' },
  { value: 'inside', label: 'Inside is ok' },
  { value: 'no_preference', label: 'No preference' },
] as const;

export const HOUSING_OPTIONS = [
  { value: 'have_room', label: 'I have a room' },
  { value: 'need_room', label: 'I need a room' },
  { value: 'either', label: 'Either' },
] as const;

export const REPORT_REASONS = [
  { value: 'harassment', label: 'Harassment' },
  { value: 'fake_profile', label: 'Fake profile' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'spam', label: 'Spam' },
  { value: 'safety', label: 'Safety concern' },
  { value: 'other', label: 'Other' },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]['value'];

export function labelFor<T extends string>(
  options: readonly { value: T; label: string }[],
  value: T | null | undefined,
): string {
  return options.find((option) => option.value === value)?.label ?? 'Not set';
}
