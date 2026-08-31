"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GoogleIcon } from "@/components/icons";
import { login, loginWithGoogle, register, saveTokens } from "@/lib/api";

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

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  async function handleGoogleToken(idToken: string) {
    setError(null);
    setLoading(true);
    try {
      const tokens = await loginWithGoogle(idToken);
      saveTokens(tokens);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google нэвтрэлт амжилтгүй боллоо");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!googleClientId) return;

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google && googleBtnRef.current) {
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
          width: "100%",
        });
      }
    };
    document.body.appendChild(script);

    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, [googleClientId, mode]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const tokens =
        mode === "login"
          ? await login(email, password)
          : await register(email, password, name);
      saveTokens(tokens);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Алдаа гарлаа");
    } finally {
      setLoading(false);
    }
  }

  function handleGoogleCustomClick() {
    if (!googleClientId) {
      // In dev mode or when client ID is not configured yet
      setError(
        "Google OAuth тохируулахын тулд .env файлд NEXT_PUBLIC_GOOGLE_CLIENT_ID утгыг оруулна уу."
      );
      return;
    }
    if (window.google) {
      window.google.accounts.id.prompt();
    }
  }

  return (
    <div className="flex w-full flex-col gap-4">
      {/* Official Google Sign-In Button */}
      <div className="flex flex-col gap-2">
        <div ref={googleBtnRef} id="google-signin-btn" className="w-full min-h-[40px] flex justify-center" />
        
        {/* Custom Fallback / Direct Google Button */}
        {(!googleClientId || !window?.google) && (
          <button
            type="button"
            onClick={handleGoogleCustomClick}
            disabled={loading}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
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

      {/* Email Password Form */}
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
        {error && (
          <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-400">{error}</p>
        )}
        <button type="submit" disabled={loading} className="btn-primary mt-1">
          {loading ? "Түр хүлээнэ үү…" : mode === "login" ? "Нэвтрэх" : "Бүртгүүлэх"}
        </button>
      </form>
    </div>
  );
}
