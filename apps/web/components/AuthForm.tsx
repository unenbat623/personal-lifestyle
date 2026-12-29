"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GoogleIcon } from "@/components/icons";
import { ApiError, fetchAuthConfig, login, loginWithGoogle, register, saveTokens } from "@/lib/api";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            auto_select?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type?: "standard" | "icon";
              theme?: "outline" | "filled_blue" | "filled_black";
              size?: "large" | "medium" | "small";
              text?: "signin_with" | "signup_with" | "continue_with" | "signin";
              shape?: "rectangular" | "pill" | "circle" | "square";
              width?: number | string;
            }
          ) => void;
          prompt: () => void;
        };
      };
    };
  }
}

type ErrorType = "duplicate_email" | "generic" | null;

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [errorType, setErrorType] = useState<ErrorType>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoaded, setGoogleLoaded] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  const [googleClientId, setGoogleClientId] = useState<string | null>(null);

  useEffect(() => {
    setEmail(new URLSearchParams(window.location.search).get("email") ?? "");
    fetchAuthConfig()
      .then((config) => setGoogleClientId(config.google_client_id))
      .catch(() => {});
  }, []);

  async function handleGoogleToken(idToken: string) {
    setError(null);
    setErrorType(null);
    setLoading(true);
    try {
      const tokens = await loginWithGoogle(idToken);
      saveTokens(tokens);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google нэвтрэлт амжилтгүй боллоо");
      setErrorType("generic");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!googleClientId) return;

    const existingScript = document.getElementById("gsi-client-script");
    if (existingScript) {
      if (window.google && googleBtnRef.current) {
        initGoogleButton();
      }
      return;
    }

    const script = document.createElement("script");
    script.id = "gsi-client-script";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => {
      setGoogleLoaded(true);
      initGoogleButton();
    };
    document.body.appendChild(script);

    return () => {
      // keep script for page navigation; don't remove
    };
  }, [googleClientId]);

  function initGoogleButton() {
    if (!window.google || !googleBtnRef.current || !googleClientId) return;
    window.google.accounts.id.initialize({
      client_id: googleClientId,
      callback: (response: { credential: string }) => {
        if (response.credential) {
          handleGoogleToken(response.credential);
        }
      },
    });
    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: "filled_black",
      size: "large",
      text: mode === "login" ? "signin_with" : "signup_with",
      shape: "rectangular",
      width: googleBtnRef.current.offsetWidth || 320,
    });
  }

  // Re-render button when ref becomes available
  useEffect(() => {
    if (googleLoaded && googleBtnRef.current) {
      initGoogleButton();
    }
  }, [googleLoaded]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setErrorType(null);
    setLoading(true);
    try {
      const tokens =
        mode === "login"
          ? await login(email, password)
          : await register(email, password, name);
      saveTokens(tokens);
      router.push("/dashboard");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Сервертэй холбогдож чадсангүй. Интернэтээ шалгана уу.";
      setError(msg);
      if (
        mode === "register" &&
        (msg.includes("бүртгэлтэй") || msg.includes("Conflict") || msg.includes("409"))
      ) {
        setErrorType("duplicate_email");
      } else {
        setErrorType("generic");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-4">
      {/* Google Sign-In */}
      <div className="flex flex-col gap-2">
        {googleClientId ? (
          <div
            ref={googleBtnRef}
            id="google-signin-btn"
            className="w-full min-h-[44px] flex justify-center"
          />
        ) : (
          <button
            type="button"
            disabled
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-400 cursor-not-allowed"
            title="Google Client ID тохируулаагүй байна"
          >
            <GoogleIcon className="text-lg" />
            <span>Google-ээр {mode === "login" ? "нэвтрэх" : "бүртгүүлэх"}</span>
          </button>
        )}
      </div>

      {/* Divider */}
      <div className="relative my-1 flex items-center justify-center">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-white/10" />
        </div>
        <span className="relative bg-[#0d1117] px-3 text-xs text-slate-500 uppercase tracking-wider">
          эсвэл имэйлээр
        </span>
      </div>

      {/* Email/Password Form */}
      <form onSubmit={onSubmit} className="flex w-full flex-col gap-3">
        {mode === "register" && (
          <input
            className="input"
            placeholder="Нэр"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
          />
        )}
        <input
          className="input"
          type="email"
          placeholder="Имэйл"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className="input"
          type="password"
          placeholder="Нууц үг (8+ тэмдэгт)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          maxLength={128}
          required
        />

        {/* Error messages */}
        {error && errorType === "duplicate_email" ? (
          <div className="rounded-xl bg-rose-500/10 px-3 py-2.5 text-sm text-rose-400">
            <p className="font-medium">⚠️ {error}</p>
            <div className="mt-2 flex gap-2">
              <Link
                href={`/login?email=${encodeURIComponent(email)}`}
                className="flex-1 rounded-lg bg-indigo-500/20 px-3 py-1.5 text-center text-xs font-medium text-indigo-300 hover:bg-indigo-500/30"
              >
                Нэвтрэх 👉
              </Link>
              <Link
                href={`/forgot-password?email=${encodeURIComponent(email)}`}
                className="flex-1 rounded-lg bg-white/5 px-3 py-1.5 text-center text-xs font-medium text-slate-300 hover:bg-white/10"
              >
                Нууц үг сэргээх 🔑
              </Link>
            </div>
          </div>
        ) : error ? (
          <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-400">{error}</p>
        ) : null}

        <button type="submit" disabled={loading} className="btn-primary mt-1">
          {loading ? "Түр хүлээнэ үү…" : mode === "login" ? "Нэвтрэх" : "Бүртгүүлэх"}
        </button>
      </form>
    </div>
  );
}
