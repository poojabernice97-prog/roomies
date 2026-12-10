import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  WEIGHTS,
  compatibilityScore,
  haversineKm,
  topMatchReasons,
  type Lifestyle,
} from '@/lib/compatibility';
import { INTERESTS } from '@/lib/options';
import { SAMPLE_PROFILES } from '@/lib/sampleProfiles';
import { formatBudget, formatDistance, initials, isIsoDate } from '@/lib/format';

const base: Lifestyle = {
  budgetMin: 1000,
  budgetMax: 1400,
  moveInDate: '2026-06-01',
  city: 'Austin',
  latitude: 30.2672,
  longitude: -97.7431,
  cleanliness: 5,
  sleepSchedule: 'early_bird',
  noiseLevel: 2,
  guests: 'rarely',
  pets: 'no_pets',
  smoking: 'never',
  interests: ['cooking', 'hiking', 'coffee'],
};

function lifestyleOf(id: string): Lifestyle {
  const profile = SAMPLE_PROFILES.find((person) => person.id === id);
  if (!profile) {
    throw new Error(`missing sample ${id}`);
  }
  return profile;
}

describe('compatibilityScore', () => {
  it('weights sum to 100', () => {
    const total = Object.values(WEIGHTS).reduce((sum, weight) => sum + weight, 0);
    expect(total).toBe(100);
  });

  it('scores an identical lifestyle as 100', () => {
    expect(compatibilityScore(base, base).total).toBe(100);
  });

  it('is symmetric', () => {
    const other = lifestyleOf('22222222-2222-4222-8222-222222222222');
    expect(compatibilityScore(base, other).total).toBe(compatibilityScore(other, base).total);
  });

  it('matches the database scores for the seed profiles', () => {
    const maya = lifestyleOf('11111111-1111-4111-8111-111111111111');
    expect(compatibilityScore(maya, maya).total).toBe(100);
    expect(
      compatibilityScore(maya, lifestyleOf('44444444-4444-4444-8444-444444444444')).total,
    ).toBe(86);
    expect(
      compatibilityScore(maya, lifestyleOf('22222222-2222-4222-8222-222222222222')).total,
    ).toBe(31);
    expect(
      compatibilityScore(maya, lifestyleOf('33333333-3333-4333-8333-333333333333')).total,
    ).toBe(74);
    expect(
      compatibilityScore(maya, lifestyleOf('88888888-8888-4888-8888-888888888888')).total,
    ).toBe(3);
  });

  it('gives full budget points when one range sits inside the other', () => {
    const flexible = { ...base, budgetMin: 800, budgetMax: 2000 };
    const specific = { ...base, budgetMin: 1200, budgetMax: 1400 };
    expect(compatibilityScore(flexible, specific).parts.budget).toBe(WEIGHTS.budget);
  });

  it('gives partial credit for a small budget gap and none for a large one', () => {
    const nearby = { ...base, budgetMin: 1500, budgetMax: 1800 };
    const far = { ...base, budgetMin: 3000, budgetMax: 4000 };
    expect(compatibilityScore(base, nearby).parts.budget).toBe(5);
    expect(compatibilityScore(base, far).parts.budget).toBe(0);
  });

  it('drops move-in points as the dates get further apart', () => {
    const close = { ...base, moveInDate: '2026-06-15' };
    const far = { ...base, moveInDate: '2026-12-01' };
    const unknown = { ...base, moveInDate: null };
    expect(compatibilityScore(base, close).parts.moveIn).toBeGreaterThan(
      compatibilityScore(base, far).parts.moveIn,
    );
    expect(compatibilityScore(base, far).parts.moveIn).toBe(0);
    expect(compatibilityScore(base, unknown).parts.moveIn).toBe(WEIGHTS.moveIn / 2);
  });

  it('ranks nearby coordinates above a different city', () => {
    const nearby = { ...base, latitude: 30.28, longitude: -97.75 };
    const brooklyn = {
      ...base,
      city: 'Brooklyn',
      latitude: 40.6782,
      longitude: -73.9442,
    };
    expect(compatibilityScore(base, nearby).parts.location).toBe(WEIGHTS.location);
    expect(compatibilityScore(base, brooklyn).parts.location).toBe(0);
    expect(haversineKm(30.2672, -97.7431, 40.6782, -73.9442)).toBeGreaterThan(1000);
  });

  it('treats pet and smoking conflicts as incompatible', () => {
    const pets = { ...base, pets: 'has_pets' as const };
    const smoke = { ...base, smoking: 'inside' as const };
    expect(compatibilityScore(base, pets).parts.pets).toBe(0);
    expect(compatibilityScore(base, smoke).parts.smoking).toBe(0);
  });

  it('gives flexible sleep a partial match', () => {
    const flexible = { ...base, sleepSchedule: 'flexible' as const };
    const owl = { ...base, sleepSchedule: 'night_owl' as const };
    expect(compatibilityScore(base, flexible).parts.sleep).toBe(7);
    expect(compatibilityScore(base, owl).parts.sleep).toBe(1.5);
  });

  it('uses Jaccard overlap for interests', () => {
    const some = { ...base, interests: ['cooking', 'gaming'] };
    const none = { ...base, interests: [] };
    expect(compatibilityScore(base, some).parts.interests).toBe(5);
    expect(compatibilityScore(base, none).parts.interests).toBe(0);
  });

  it('names the strongest reasons', () => {
    const reasons = topMatchReasons(compatibilityScore(base, base));
    expect(reasons[0]).toBe('Shared interests');
    expect(reasons.length).toBeLessThanOrEqual(3);
  });
});

describe('format helpers', () => {
  it('formats budgets, distances, initials, and dates', () => {
    expect(formatBudget(1000, 1400)).toBe('$1,000–$1,400 / month');
    expect(formatBudget(null, 1000)).toBe('Budget not set');
    expect(formatDistance(0.4)).toBe('Under 1 km away');
    expect(formatDistance(12.2)).toBe('12 km away');
    expect(initials('Maya Alvarez')).toBe('MA');
    expect(isIsoDate('2026-06-01')).toBe(true);
    expect(isIsoDate('2026-02-31')).toBe(false);
  });
});

describe('schema sync', () => {
  const migration = readdirSync(join(process.cwd(), 'supabase/migrations'))
    .filter((name) => name.endsWith('.sql'))
    .map((name) => readFileSync(join(process.cwd(), 'supabase/migrations', name), 'utf8'))
    .join('\n');
  const seed = readFileSync(join(process.cwd(), 'supabase/seed.sql'), 'utf8');

  it('documents the same weights as the TypeScript scorer', () => {
    const line = migration.split('\n').find((entry) => entry.includes('weights: interests='));
    expect(line).toBeDefined();
    for (const [name, weight] of Object.entries(WEIGHTS)) {
      const sqlName = name === 'moveIn' ? 'move_in' : name;
      expect(line).toContain(`${sqlName}=${weight}`);
    }
  });

  it('ships every interest and sample roommate in SQL', () => {
    for (const interest of INTERESTS) {
      expect(migration).toContain(`'${interest.slug}'`);
      expect(migration).toContain(`'${interest.label}'`);
    }
    for (const person of SAMPLE_PROFILES) {
      expect(seed).toContain(person.id);
      expect(seed).toContain(person.displayName);
    }
  });
});
