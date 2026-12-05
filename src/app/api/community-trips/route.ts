import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import fs from 'node:fs/promises';
import path from 'node:path';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import {
  matchesTripQuery,
  sanitizeCommunityTrip,
  type CommunityTrip,
} from '@/lib/community-trips';

export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'no-store' };
const storeFile = path.join(process.cwd(), 'data', 'community-trips.json');

async function readLocalTrips(): Promise<CommunityTrip[]> {
  try {
    const raw = await fs.readFile(storeFile, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CommunityTrip[]) : [];
  } catch {
    return [];
  }
}

async function writeLocalTrips(trips: CommunityTrip[]) {
  await fs.mkdir(path.dirname(storeFile), { recursive: true });
  await fs.writeFile(storeFile, JSON.stringify(trips, null, 2), 'utf8');
}

type PublishedTripRow = {
  id: string;
  sourceTripId: string | null;
  authorId: string;
  authorName: string;
  title: string;
  destination: string;
  days: number;
  members: number;
  currency: string;
  image: string;
  summary: string;
  itinerary: unknown;
  costs: unknown;
  essentials: unknown;
  publishedAt: Date;
};

type PublishedTripDelegate = {
  findMany: (args: { orderBy: { publishedAt: 'desc' }; take: number }) => Promise<PublishedTripRow[]>;
  findFirst: (args: { where: { authorId: string; sourceTripId: string } }) => Promise<PublishedTripRow | null>;
  findUnique: (args: { where: { id: string } }) => Promise<PublishedTripRow | null>;
  create: (args: { data: Record<string, unknown> }) => Promise<PublishedTripRow>;
  update: (args: { where: { id: string }; data: Record<string, unknown> }) => Promise<PublishedTripRow>;
  delete: (args: { where: { id: string } }) => Promise<PublishedTripRow>;
};

function getPublishedTripModel(): PublishedTripDelegate | null {
  const client = prisma as unknown as { publishedTrip?: PublishedTripDelegate };
  return client.publishedTrip ?? null;
}

function shouldUseCloudDb() {
  return process.env.NODE_ENV === 'production' && Boolean(process.env.DATABASE_URL) && Boolean(getPublishedTripModel());
}

function toPublicTrip(trip: CommunityTrip) {
  const { authorId: _hidden, ...publicFields } = trip;
  void _hidden;
  return publicFields;
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q') || '';
  const id = request.nextUrl.searchParams.get('id') || '';
  const sourceTripId = request.nextUrl.searchParams.get('sourceTripId') || '';

  let trips: CommunityTrip[] = [];

  const model = shouldUseCloudDb() ? getPublishedTripModel() : null;
  if (model) {
    try {
      const rows = await model.findMany({
        orderBy: { publishedAt: 'desc' },
        take: 100,
      });
      trips = rows.map((r) => ({
        id: r.id,
        sourceTripId: r.sourceTripId || undefined,
        authorId: r.authorId,
        authorName: r.authorName,
        title: r.title,
        destination: r.destination,
        days: r.days,
        members: r.members,
        currency: r.currency,
        image: r.image,
        summary: r.summary,
        itinerary: r.itinerary as CommunityTrip['itinerary'],
        costs: r.costs as CommunityTrip['costs'],
        essentials: r.essentials as CommunityTrip['essentials'],
        publishedAt: r.publishedAt.toISOString(),
      }));
    } catch (err) {
      console.warn('Falling back to local community trips store:', err);
      trips = await readLocalTrips();
    }
  } else {
    trips = await readLocalTrips();
  }

  let filtered = trips.filter((t) => matchesTripQuery(t, q));
  if (id) {
    filtered = filtered.filter((t) => t.id === id);
  }
  if (sourceTripId) {
    filtered = filtered.filter((t) => t.sourceTripId === sourceTripId);
  }

  return NextResponse.json({ trips: filtered.map(toPublicTrip) }, { headers });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: 'Please sign in to publish a trip.' }, { status: 401, headers });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400, headers });
  }

  let clean: Omit<CommunityTrip, 'id' | 'publishedAt'>;
  try {
    clean = sanitizeCommunityTrip(
      body,
      userId,
      session.user?.name || session.user?.email?.split('@')[0] || 'Traveler'
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid trip data.' },
      { status: 400, headers }
    );
  }

  const model = shouldUseCloudDb() ? getPublishedTripModel() : null;
  if (model) {
    try {
      const existing = clean.sourceTripId
        ? await model.findFirst({
            where: { authorId: userId, sourceTripId: clean.sourceTripId },
          })
        : null;

      const data = {
        sourceTripId: clean.sourceTripId ?? null,
        authorId: userId,
        authorName: clean.authorName,
        title: clean.title,
        destination: clean.destination,
        days: clean.days,
        members: clean.members,
        currency: clean.currency,
        image: clean.image,
        summary: clean.summary,
        itinerary: clean.itinerary as unknown as Prisma.InputJsonValue,
        costs: clean.costs as unknown as Prisma.InputJsonValue,
        essentials: clean.essentials as unknown as Prisma.InputJsonValue,
      };

      const saved = existing
        ? await model.update({ where: { id: existing.id }, data })
        : await model.create({ data });

      const result: CommunityTrip = {
        ...clean,
        id: saved.id,
        publishedAt: saved.publishedAt.toISOString(),
      };
      return NextResponse.json({ trip: toPublicTrip(result) }, { status: existing ? 200 : 201, headers });
    } catch (err) {
      console.warn('Cloud publish failed, saving to local community store:', err);
    }
  }

  const trips = await readLocalTrips();
  const existingIdx = clean.sourceTripId
    ? trips.findIndex((t) => t.authorId === userId && t.sourceTripId === clean.sourceTripId)
    : -1;

  const published: CommunityTrip = {
    ...clean,
    id: existingIdx >= 0 ? trips[existingIdx].id : 'pub_' + crypto.randomUUID(),
    publishedAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    trips[existingIdx] = published;
  } else {
    trips.unshift(published);
  }

  await writeLocalTrips(trips);
  return NextResponse.json({ trip: toPublicTrip(published) }, { status: existingIdx >= 0 ? 200 : 201, headers });
}

export async function DELETE(request: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers });
  }

  const id = request.nextUrl.searchParams.get('id') || '';
  if (!id) {
    return NextResponse.json({ error: 'Missing trip id.' }, { status: 400, headers });
  }

  const model = shouldUseCloudDb() ? getPublishedTripModel() : null;
  if (model) {
    try {
      const existing = await model.findUnique({ where: { id } });
      if (!existing || existing.authorId !== userId) {
        return NextResponse.json({ error: 'Not found' }, { status: 404, headers });
      }
      await model.delete({ where: { id } });
      return NextResponse.json({ ok: true }, { headers });
    } catch (err) {
      console.warn('Cloud unpublish failed, trying local store:', err);
    }
  }

  const trips = await readLocalTrips();
  const target = trips.find((t) => t.id === id);
  if (!target || target.authorId !== userId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers });
  }

  await writeLocalTrips(trips.filter((t) => t.id !== id));
  return NextResponse.json({ ok: true }, { headers });
}
