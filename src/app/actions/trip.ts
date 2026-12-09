"use server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import type { Trip, TripSharedState } from "@/store/useTripStore";

// Get user session securely on the server
async function getUserId() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  return session.user.id;
}

function isDevBypassUser(userId: string) {
  return process.env.NODE_ENV !== "production" && userId.startsWith("dev_");
}

export async function getUserTrips() {
  const userId = await getUserId();
  if (isDevBypassUser(userId)) return null;
  const trips = await prisma.trip.findMany({
    where: {
      OR: [
        { userId },
        { collaborators: { has: userId } }
      ]
    },
    orderBy: { createdAt: 'desc' },
  });
  return trips;
}

export async function createTripOnServer(tripData: Omit<Trip, "id"> & { id?: string }) {
  const userId = await getUserId();
  if (isDevBypassUser(userId)) return null;
  const trip = await prisma.trip.create({
    data: {
      id: tripData.id,
      userId,
      title: tripData.title,
      destination: tripData.destination,
      dates: tripData.dates,
      startDate: tripData.startDate,
      endDate: tripData.endDate,
      members: tripData.members,
      image: tripData.image,
      description: tripData.description,
      currency: tripData.currency,
      budget: tripData.budget,
      budgetPlan: tripData.budgetPlan
        ? (tripData.budgetPlan as unknown as Prisma.InputJsonValue)
        : Prisma.JsonNull,
      favorite: tripData.favorite || false,
    },
  });
  return trip;
}

export async function updateTripOnServer(id: string, updates: Partial<Trip>) {
  const userId = await getUserId();
  if (isDevBypassUser(userId)) return null;
  
  // Verify ownership or collaboration
  const existing = await prisma.trip.findUnique({ where: { id } });
  if (!existing || (existing.userId !== userId && !existing.collaborators.includes(userId))) {
    throw new Error("Unauthorized");
  }

  const budgetPlanUpdate =
    "budgetPlan" in updates
      ? updates.budgetPlan
        ? (updates.budgetPlan as unknown as Prisma.InputJsonValue)
        : Prisma.JsonNull
      : undefined;

  const trip = await prisma.trip.update({
    where: updates.members !== undefined && existing.userId === userId
      ? { id, collaborators: { equals: existing.collaborators } }
      : { id },
    data: {
      title: updates.title,
      destination: updates.destination,
      dates: updates.dates,
      startDate: updates.startDate,
      endDate: updates.endDate,
      members: existing.userId === userId && updates.members !== undefined
        ? Math.max(new Set(existing.collaborators).size + 1, updates.members)
        : undefined,
      image: updates.image,
      description: updates.description,
      currency: updates.currency,
      budget: updates.budget,
      ...(budgetPlanUpdate !== undefined ? { budgetPlan: budgetPlanUpdate } : {}),
      favorite: updates.favorite,
    },
  });
  return trip;
}

export async function deleteTripOnServer(id: string) {
  const userId = await getUserId();
  if (isDevBypassUser(userId)) return true;
  const existing = await prisma.trip.findUnique({ where: { id } });
  if (!existing || existing.userId !== userId) throw new Error("Unauthorized");
  
  await prisma.trip.delete({ where: { id } });
  return true;
}

export async function getSharedTrip(id: string) {
  const userId = await getUserId();
  if (isDevBypassUser(userId)) return null;

  const trip = await prisma.trip.findUnique({ where: { id } });
  if (!trip || (trip.userId !== userId && !trip.collaborators.includes(userId))) return null;

  return trip;
}

async function changeMembership<T>(change: (tx: Prisma.TransactionClient) => Promise<T>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(change, { isolationLevel: 'Serializable' });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) ||
        (error.code !== 'P2034' && error.code !== 'P2002') || attempt === 3) throw error;
    }
  }
}

export async function getTripInvitationStatus(id: string) {
  const userId = await getUserId();
  const trip = await prisma.trip.findUnique({ where: { id }, select: { members: true, collaborators: true } });
  if (!trip) return 'missing';
  const request = await prisma.tripJoinRequest.findUnique({ where: { tripId_requesterId: { tripId: id, requesterId: userId } } });
  if (request) return request.status === 'declined' ? 'declined' : 'pending';
  return new Set(trip.collaborators).size + 1 >= trip.members ? 'full' : 'open';
}

export async function joinSharedTrip(id: string, requestIfFull = true) {
  const userId = await getUserId();
  return changeMembership(async tx => {
    const trip = await tx.trip.findUnique({ where: { id } });
    if (!trip) return { status: 'missing' } as const;
    if (trip.userId === userId || trip.collaborators.includes(userId)) return { status: 'joined', trip } as const;
    const where = { tripId_requesterId: { tripId: id, requesterId: userId } };
    const request = await tx.tripJoinRequest.findUnique({ where });
    if (request) return { status: request.status === 'declined' ? 'declined' : 'pending' } as const;
    if (new Set(trip.collaborators).size + 1 >= trip.members) {
      if (!requestIfFull) return { status: 'full' } as const;
      await tx.tripJoinRequest.create({ data: { tripId: id, requesterId: userId } });
      return { status: 'pending' } as const;
    }
    const joined = await tx.trip.update({
      where: { id },
      data: { collaborators: { push: userId } },
    });
    return { status: 'joined', trip: joined } as const;
  });
}

export async function listTripJoinRequests(id: string) {
  const userId = await getUserId();
  if (!await prisma.trip.findFirst({ where: { id, userId }, select: { id: true } })) throw new Error('Unauthorized');
  return prisma.tripJoinRequest.findMany({
    where: { tripId: id, status: 'pending' },
    select: { requesterId: true, requester: { select: { name: true, email: true } } },
  });
}

export async function reviewTripJoinRequest(id: string, requesterId: string, approve: boolean) {
  const userId = await getUserId();
  return changeMembership(async tx => {
    const trip = await tx.trip.findFirst({ where: { id, userId } });
    if (!trip) throw new Error('Unauthorized');
    const where = { tripId_requesterId: { tripId: id, requesterId } };
    const request = await tx.tripJoinRequest.findUnique({ where });
    if (request?.status !== 'pending') return null;
    if (!approve) {
      await tx.tripJoinRequest.update({ where, data: { status: 'declined' } });
      return trip.members;
    }
    await tx.tripJoinRequest.delete({ where });
    if (trip.collaborators.includes(requesterId)) return trip.members;
    const updated = await tx.trip.update({
      where: { id },
      data: { members: { increment: 1 }, collaborators: { push: requesterId } },
      select: { members: true },
    });
    return updated.members;
  });
}

export async function syncTripSharedStateOnServer(id: string, sharedState: TripSharedState) {
  const userId = await getUserId();
  if (isDevBypassUser(userId)) return null;
  
  const existing = await prisma.trip.findUnique({ where: { id } });
  if (!existing || (existing.userId !== userId && !existing.collaborators.includes(userId))) {
    throw new Error("Unauthorized");
  }

  const trip = await prisma.trip.update({
    where: { id },
    data: { sharedState: sharedState as unknown as Prisma.InputJsonValue },
  });
  return trip;
}
