import { requireSirvoAdmin } from "@/lib/sirvo/admin";

export const instant = false;

export default async function SirvoLayout({ children }: { children: React.ReactNode }) {
  await requireSirvoAdmin();
  return children;
}