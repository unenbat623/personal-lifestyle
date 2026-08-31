"use client";

import { useContext } from "react";
import { UserContext } from "@/lib/UserContext";
import type { UserOut } from "@/lib/api";

export function useUser(): UserOut {
  const user = useContext(UserContext);
  if (!user) throw new Error("useUser must be used inside the app layout");
  return user;
}
