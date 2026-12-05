import type { Expense, ItineraryItem, PackingItem, Trip } from '@/store/useTripStore';
import type { PresetPlanItem } from './discoverTours';

export type CommunityCostItem = {
  title: string;
  category: string;
  groupAmount: number;
  personalAmount: number;
  splitCount: number;
};

export type CommunityTrip = {
  id: string;
  sourceTripId?: string;
  authorId?: string;
  authorName: string;
  title: string;
  destination: string;
  days: number;
  members: number;
  currency: string;
  image: string;
  summary: string;
  itinerary: PresetPlanItem[];
  costs: {
    groupTotal: number;
    personalTotal: number;
    items: CommunityCostItem[];
  };
  essentials: string[];
  publishedAt: string;
};

const safeText = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const safeNum = (v: unknown, min = 0, max = 100_000_000) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v * 100) / 100)) : min;

export function buildCommunityPayload(params: {
  trip: Trip;
  itinerary: ItineraryItem[];
  expenses: Expense[];
  packingList: PackingItem[];
  authorName: string;
  destinationOverride?: string;
  summary?: string;
}) {
  const { trip, itinerary, expenses, packingList, authorName, destinationOverride, summary } = params;
  const members = Math.max(1, Math.floor(trip.members || 1));
  const locationName = safeText(destinationOverride || trip.destination, 140);

  // Normalize itinerary dates into relative dayOffset (0, 1, 2...)
  const sortedPlans = [...itinerary].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const uniqueDates = Array.from(new Set(sortedPlans.map((p) => p.date).filter(Boolean))).sort();
  const baseDateStr = trip.startDate || uniqueDates[0];
  const baseMs = baseDateStr && /^\d{4}-\d{2}-\d{2}$/.test(baseDateStr) ? Date.parse(`${baseDateStr}T12:00:00Z`) : NaN;

  const normalizedItinerary: PresetPlanItem[] = sortedPlans.slice(0, 80).map((item) => {
    let dayOffset = 0;
    if (!Number.isNaN(baseMs) && /^\d{4}-\d{2}-\d{2}$/.test(item.date)) {
      dayOffset = Math.max(0, Math.round((Date.parse(`${item.date}T12:00:00Z`) - baseMs) / 86_400_000));
    } else {
      const idx = uniqueDates.indexOf(item.date);
      dayOffset = idx >= 0 ? idx : 0;
    }
    return {
      dayOffset,
      time: item.time || '10:00',
      title: item.title,
      category: item.category,
      location: item.location || trip.destination,
      estimatedCost: item.estimatedCost || 'Not estimated',
      notes: item.notes,
    };
  });

  // Compute day count from dates or itinerary span
  let days = 1;
  if (trip.startDate && trip.endDate && /^\d{4}-\d{2}-\d{2}$/.test(trip.startDate) && /^\d{4}-\d{2}-\d{2}$/.test(trip.endDate)) {
    days = Math.max(1, Math.round((Date.parse(`${trip.endDate}T12:00:00Z`) - Date.parse(`${trip.startDate}T12:00:00Z`)) / 86_400_000) + 1);
  }
  const maxOffset = normalizedItinerary.reduce((m, i) => Math.max(m, i.dayOffset), 0);
  days = Math.max(days, maxOffset + 1);

  // Allowlist ONLY cost amounts & titles (strip paidBy, bookingId, ownerId)
  const costItems: CommunityCostItem[] = expenses.slice(0, 100).map((e) => {
    const splitCount = Math.max(1, Math.floor(e.splitCount || members));
    const groupAmount = Math.round((e.expensePer === 'person' ? e.amount * members : e.amount) * 100) / 100;
    const personalAmount = Math.round((e.expensePer === 'person' ? e.amount : e.amount / splitCount) * 100) / 100;
    return {
      title: e.title,
      category: e.category || 'expense',
      groupAmount,
      personalAmount,
      splitCount: e.expensePer === 'person' ? 1 : splitCount,
    };
  });

  const groupTotal = Math.round(costItems.reduce((s, c) => s + c.groupAmount, 0) * 100) / 100;
  const personalTotal = Math.round(costItems.reduce((s, c) => s + c.personalAmount, 0) * 100) / 100;

  // Allowlist ONLY essential packing item names (strip assignedTo, ownerId)
  const essentials = Array.from(
    new Set(
      packingList
        .map((p) => p.title.trim())
        .filter(Boolean)
    )
  ).slice(0, 80);

  return {
    sourceTripId: trip.id,
    authorName: safeText(authorName, 60) || 'Traveler',
    title: locationName,
    destination: locationName,
    days,
    members,
    currency: /^[A-Z]{3}$/.test(trip.currency || '') ? trip.currency! : 'BDT',
    image: safeText(trip.image, 600),
    summary: safeText(summary ?? trip.description ?? '', 600),
    itinerary: normalizedItinerary,
    costs: { groupTotal, personalTotal, items: costItems },
    essentials,
  };
}

export function sanitizeCommunityTrip(input: unknown, authorId: string, fallbackAuthorName: string): Omit<CommunityTrip, 'id' | 'publishedAt'> {
  const raw = input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const destination = safeText(raw.destination, 140);
  if (!destination) {
    throw new Error('Location / destination name is required.');
  }
  const title = destination;

  const currencyCandidate = safeText(raw.currency, 3).toUpperCase();
  const currency = /^[A-Z]{3}$/.test(currencyCandidate) ? currencyCandidate : 'BDT';
  const imageRaw = safeText(raw.image, 600);
  const image = imageRaw.startsWith('https://') || imageRaw.startsWith('http://') || imageRaw.startsWith('/') ? imageRaw : '';

  const rawItinerary = Array.isArray(raw.itinerary) ? raw.itinerary.slice(0, 80) : [];
  const itinerary: PresetPlanItem[] = rawItinerary
    .map((entry) => {
      const p = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
      const cat = safeText(p.category, 20);
      const category: ItineraryItem['category'] =
        cat === 'food' || cat === 'transport' || cat === 'hotel' ? cat : 'activity';
      return {
        dayOffset: Math.floor(safeNum(p.dayOffset, 0, 60)),
        time: /^\d{2}:\d{2}$/.test(safeText(p.time, 10)) ? safeText(p.time, 10) : '10:00',
        title: safeText(p.title, 160),
        category,
        location: safeText(p.location, 160),
        estimatedCost: safeText(p.estimatedCost, 60) || 'Not estimated',
        notes: safeText(p.notes, 500) || undefined,
      };
    })
    .filter((i) => Boolean(i.title));

  const rawCosts = raw.costs && typeof raw.costs === 'object' && !Array.isArray(raw.costs)
    ? (raw.costs as Record<string, unknown>)
    : {};
  const rawCostItems = Array.isArray(rawCosts.items) ? rawCosts.items.slice(0, 100) : [];
  const items: CommunityCostItem[] = rawCostItems
    .map((entry) => {
      const c = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
      return {
        title: safeText(c.title, 160),
        category: safeText(c.category, 40) || 'expense',
        groupAmount: safeNum(c.groupAmount, 0),
        personalAmount: safeNum(c.personalAmount, 0),
        splitCount: Math.max(1, Math.floor(safeNum(c.splitCount, 1, 100))),
      };
    })
    .filter((c) => Boolean(c.title));

  const groupTotal = Math.round(items.reduce((s, c) => s + c.groupAmount, 0) * 100) / 100;
  const personalTotal = Math.round(items.reduce((s, c) => s + c.personalAmount, 0) * 100) / 100;

  const rawEssentials = Array.isArray(raw.essentials) ? raw.essentials.slice(0, 80) : [];
  const essentials = Array.from(new Set(rawEssentials.map((e) => safeText(e, 140)).filter(Boolean)));

  if (!itinerary.length && !items.length && !essentials.length) {
    throw new Error('Add at least one itinerary plan, cost, or essential item before publishing.');
  }

  return {
    sourceTripId: safeText(raw.sourceTripId, 120) || undefined,
    authorId,
    authorName: safeText(raw.authorName, 60) || safeText(fallbackAuthorName, 60) || 'Traveler',
    title,
    destination,
    days: Math.max(1, Math.floor(safeNum(raw.days, 1, 60))),
    members: Math.max(1, Math.floor(safeNum(raw.members, 1, 100))),
    currency,
    image,
    summary: safeText(raw.summary, 600),
    itinerary,
    costs: { groupTotal, personalTotal, items },
    essentials,
  };
}

export function matchesTripQuery(
  trip: { title: string; destination: string; summary?: string; itinerary?: { title: string; location: string }[] },
  query: string
) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    trip.title,
    trip.destination,
    trip.summary || '',
    ...(trip.itinerary || []).flatMap((i) => [i.title, i.location]),
  ]
    .join(' ')
    .toLowerCase();
  return q.split(/\s+/).every((term) => haystack.includes(term));
}
