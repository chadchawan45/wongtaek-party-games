import type {
  HeatLevel,
  LikelyCategory,
  MostLikelyPrompt,
  NeverCategory,
  NeverPrompt,
  TruthOrDarePrompt,
} from '../types/party.ts';
import type { AdminPromptRecord } from '../types/admin.ts';

export const FREE_PROMPT_QUOTA = 20;
export const VIP_PROMPT_QUOTA = 50;

function interleaveBuckets<T>(buckets: T[][], limit: number): T[] {
  const nonEmpty = buckets.filter((b) => b.length > 0);
  if (nonEmpty.length === 0 || limit <= 0) return [];
  const out: T[] = [];
  let cursor = 0;
  while (out.length < limit) {
    let addedInPass = false;
    for (const bucket of nonEmpty) {
      if (cursor < bucket.length && out.length < limit) {
        out.push(bucket[cursor]);
        addedInPass = true;
      }
    }
    if (!addedInPass) break;
    cursor += 1;
  }
  return out;
}

export function mapAdminToTruthOrDare(adminPrompts: AdminPromptRecord[]): TruthOrDarePrompt[] {
  return adminPrompts
    .filter((p) => p.game === 'truth-or-dare')
    .map((p) => ({
      id: p.id,
      type: p.promptType ?? 'dare',
      level: p.level ?? 'party',
      text: p.text,
    }));
}

export function mapAdminToNever(adminPrompts: AdminPromptRecord[]): NeverPrompt[] {
  return adminPrompts
    .filter((p) => p.game === 'never-have-i-ever')
    .map((p) => ({
      id: p.id,
      category: p.neverCategory ?? 'drinking',
      text: p.text,
    }));
}

export function mapAdminToMostLikely(adminPrompts: AdminPromptRecord[]): MostLikelyPrompt[] {
  return adminPrompts
    .filter((p) => p.game === 'most-likely')
    .map((p) => ({
      id: p.id,
      category: p.likelyCategory ?? 'party',
      text: p.text,
    }));
}

export function mapAdminToTimeBomb(adminPrompts: AdminPromptRecord[]): string[] {
  return adminPrompts.filter((p) => p.game === 'time-bomb').map((p) => p.text);
}

/**
 * Deterministically slices built-in Truth or Dare prompts to quota (default 20 Free / 50 VIP),
 * balanced 50/50 between Truth & Dare and evenly spread across selected heat levels.
 */
export function buildTruthOrDarePool(
  builtIn: TruthOrDarePrompt[],
  custom: TruthOrDarePrompt[],
  selectedLevels: HeatLevel[],
  isVip: boolean,
  quotaOverride?: number
): TruthOrDarePrompt[] {
  const limit = quotaOverride ?? (isVip ? VIP_PROMPT_QUOTA : FREE_PROMPT_QUOTA);
  const half = Math.floor(limit / 2);

  const truthBuckets = selectedLevels.map((lvl) =>
    builtIn.filter((p) => p.type === 'truth' && p.level === lvl)
  );
  const dareBuckets = selectedLevels.map((lvl) =>
    builtIn.filter((p) => p.type === 'dare' && p.level === lvl)
  );

  const pickedTruths = interleaveBuckets(truthBuckets, half);
  const pickedDares = interleaveBuckets(dareBuckets, limit - pickedTruths.length);

  const remaining = limit - (pickedTruths.length + pickedDares.length);
  const extraTruths =
    remaining > 0
      ? interleaveBuckets(truthBuckets, pickedTruths.length + remaining).slice(pickedTruths.length)
      : [];
  const extraDares =
    remaining - extraTruths.length > 0
      ? interleaveBuckets(dareBuckets, pickedDares.length + (remaining - extraTruths.length)).slice(
          pickedDares.length
        )
      : [];

  const filteredCustom = custom.filter((p) => selectedLevels.includes(p.level));
  return [...filteredCustom, ...pickedTruths, ...extraTruths, ...pickedDares, ...extraDares];
}

/**
 * Deterministically slices built-in Never Have I Ever prompts to quota (default 20 Free / 50 VIP),
 * interleaved evenly across categories when "all" is selected.
 */
export function buildNeverPool(
  builtIn: NeverPrompt[],
  custom: NeverPrompt[],
  category: NeverCategory,
  isVip: boolean,
  quotaOverride?: number
): NeverPrompt[] {
  const limit = quotaOverride ?? (isVip ? VIP_PROMPT_QUOTA : FREE_PROMPT_QUOTA);
  const filteredCustom = category === 'all' ? custom : custom.filter((p) => p.category === category);

  if (category !== 'all') {
    const matching = builtIn.filter((p) => p.category === category).slice(0, limit);
    return [...filteredCustom, ...matching];
  }

  const byCategory = new Map<string, NeverPrompt[]>();
  for (const item of builtIn) {
    const arr = byCategory.get(item.category);
    if (arr) arr.push(item);
    else byCategory.set(item.category, [item]);
  }
  const picked = interleaveBuckets(Array.from(byCategory.values()), limit);
  return [...filteredCustom, ...picked];
}

/**
 * Deterministically slices built-in Most Likely prompts to quota (default 20 Free / 50 VIP),
 * interleaved evenly across categories when "all" is selected.
 */
export function buildMostLikelyPool(
  builtIn: MostLikelyPrompt[],
  category: LikelyCategory,
  isVip: boolean,
  quotaOverride?: number
): MostLikelyPrompt[] {
  const limit = quotaOverride ?? (isVip ? VIP_PROMPT_QUOTA : FREE_PROMPT_QUOTA);
  if (category !== 'all') {
    return builtIn.filter((p) => p.category === category).slice(0, limit);
  }
  const byCategory = new Map<string, MostLikelyPrompt[]>();
  for (const item of builtIn) {
    const arr = byCategory.get(item.category);
    if (arr) arr.push(item);
    else byCategory.set(item.category, [item]);
  }
  return interleaveBuckets(Array.from(byCategory.values()), limit);
}

/**
 * Deterministically slices Time Bomb topic categories to quota (default 20 Free / 50 VIP).
 */
export function buildTimeBombPool(
  builtIn: string[],
  isVip: boolean,
  quotaOverride?: number
): string[] {
  const limit = quotaOverride ?? (isVip ? VIP_PROMPT_QUOTA : FREE_PROMPT_QUOTA);
  return builtIn.slice(0, limit);
}
