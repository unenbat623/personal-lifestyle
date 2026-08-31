"use client";

import { createContext } from "react";
import type { UserOut } from "@/lib/api";

export const UserContext = createContext<UserOut | null>(null);
