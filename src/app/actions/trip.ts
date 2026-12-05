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
    where: { id },
    data: {
      title: updates.title,
      destination: updates.destination,
      dates: updates.dates,
      startDate: updates.startDate,
      endDate: updates.endDate,
      members: updates.members,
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
  if (!trip) throw new Error("Trip not found");

  if (trip.userId !== userId && !trip.collaborators.includes(userId)) {
    throw new Error("Forbidden");
  }

  return trip;
}

export async function joinSharedTrip(id: string) {
  const userId = await getUserId();
  if (isDevBypassUser(userId)) return null;

  let trip = await prisma.trip.findUnique({ where: { id } });
  if (!trip) throw new Error("Trip not found");

  if (trip.userId !== userId && !trip.collaborators.includes(userId)) {
    trip = await prisma.trip.update({
      where: { id },
      data: {
        collaborators: {
          push: userId,
        },
      },
    });
  }

  return trip;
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
