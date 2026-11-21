import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/options";
import { redirect } from "next/navigation";
// ToplamVakfi: no per-donor/country gateway routing (Minber #242 DonorGatewayOverrides is not ported).
import { SiteSecurityManager, EmergencySwitch } from "./ClientOnly";
export const dynamic = "force-dynamic";
export default async function SecurityPage() {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") redirect("/dashboard");
  return (
    <>
      <EmergencySwitch />
      <SiteSecurityManager />
    </>
  );
}
