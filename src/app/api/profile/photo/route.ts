import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const id = (await auth())?.user?.id;
  if (!id) return new Response(null, { status: 401 });
  const profile = await prisma.userProfile.findUnique({ where: { userId: id }, select: { photo: true } });
  if (!profile?.photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(profile.photo), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
