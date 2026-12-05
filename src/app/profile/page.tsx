import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import ProfileSettings from "./ProfileSettings";

export const metadata = { title: "Profile and settings · TripDibo" };

export default async function ProfilePage() {
  const id = (await auth())?.user?.id;
  if (!id) redirect("/login?callbackUrl=/profile");
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      name: true, image: true, email: true, password: true,
      accounts: { select: { provider: true } },
      profile: { select: { phone: true, contactEmail: true } },
    },
  });
  if (!user) redirect("/login?callbackUrl=/profile");
  return <ProfileSettings name={user.name ?? ""} image={user.image} email={user.email}
    phone={user.profile?.phone ?? ""} contactEmail={user.profile?.contactEmail ?? ""}
    hasPassword={Boolean(user.password)} providers={user.accounts.map(account => account.provider)} />;
}
