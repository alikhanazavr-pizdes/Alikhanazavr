import { z } from "zod";
import { body, route } from "@/lib/server/api";
import { signIn, signOut } from "@/lib/server/session";

const Credentials = z.object({
  email: z.email().max(200).transform((e) => e.toLowerCase()),
  password: z.string().min(8).max(72),
  mode: z.enum(["login", "signup"]),
});

export const POST = route(async (request) => {
  const { email, password, mode } = await body(request, Credentials);
  await signIn(email, password, mode === "signup");
});

export const DELETE = route(() => signOut());
