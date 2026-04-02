import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export default async function Home() {
  if (process.env.NODE_ENV !== "production") redirect("/dashboard");
  const session = await getSession();
  if (session) redirect("/dashboard");
  else redirect("/login");
}
