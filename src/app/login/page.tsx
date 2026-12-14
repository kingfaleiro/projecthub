"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BuildCoreLogo } from "@/components/ui/buildcore-logo";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";

function mapFirebaseAuthError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (
    message.includes("auth/invalid-credential") ||
    message.includes("auth/wrong-password") ||
    message.includes("auth/user-not-found")
  ) {
    return "E-mail ou senha incorretos. Verifique suas credenciais e tente novamente.";
  }
  if (message.includes("auth/email-already-in-use")) {
    return "Este e-mail já possui uma conta cadastrada. Faça login ou recupere sua senha.";
  }
  if (message.includes("auth/weak-password")) {
    return "A senha precisa ter pelo menos 6 caracteres.";
  }
  if (message.includes("auth/invalid-email")) {
    return "Formato de e-mail inválido.";
  }
  if (message.includes("auth/popup-closed-by-user")) {
    return "Login com Google cancelado antes da conclusão.";
  }
  if (message.includes("auth/unauthorized-domain")) {
    return "Domínio não autorizado no Firebase Authentication. Adicione este domínio em Authorized Domains no Console.";
  }
  if (message.includes("auth/too-many-requests")) {
    return "Muitas tentativas consecutivas. Aguarde alguns instantes antes de tentar novamente.";
  }
  return message || "Não foi possível concluir a autenticação.";
}

export default function LoginPage() {
  const router = useRouter();
  const {
    firebaseReady,
    signInEmail,
    signUpEmail,
    signInGoogle,
    sendPasswordReset,
  } = useAppStore();

  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      if (mode === "login") {
        await signInEmail(email.trim(), password);
        router.replace("/");
      } else if (mode === "register") {
        await signUpEmail(name, email.trim(), password);
        router.replace("/");
      } else {
        await sendPasswordReset(email.trim());
        setNotice(
          "Enviamos um link de redefinição de senha para o seu e-mail. Verifique sua caixa de entrada e spam."
        );
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    setNotice("");
    setLoading(true);
    try {
      await signInGoogle();
      router.replace("/");
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between bg-[#F8FAFC] px-4 py-6 dark:bg-[#090D16]">
      {/* Subtle blueprint radial accent in dark mode */}
      <div className="pointer-events-none fixed inset-0 hidden bg-[radial-gradient(ellipse_at_top,_rgba(59,130,246,0.12),_transparent_55%)] dark:block" />

      {/* Top minimal bar with BuildCore brand + theme switcher */}
      <div className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between">
        <BuildCoreLogo size="md" />
        <div className="w-56">
          <ThemeSwitcher />
        </div>
      </div>

      {/* Centered Corporate Auth Card */}
      <div className="relative z-10 mx-auto my-8 w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <BuildCoreLogo size="lg" />
          <p className="mt-2 text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
            Material Control Hub
          </p>
        </div>
        <Card className="overflow-hidden">
          <CardHeader className="space-y-1.5 border-b border-slate-100 pb-4 dark:border-[#1F2937]">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#3B82F6] dark:text-[#22D3EE]">
              <ShieldCheck className="h-3.5 w-3.5" />
              BuildCore • Acesso Corporativo
            </div>
            <CardTitle className="text-lg">
              {mode === "login"
                ? "Entrar no BuildCore"
                : mode === "register"
                  ? "Criar conta no BuildCore"
                  : "Recuperar senha"}
            </CardTitle>
            <CardDescription>
              {mode === "login"
                ? "Acesse seu portfólio de obras, conferências MBT e comparativos de cotações."
                : mode === "register"
                  ? "Cadastre seu acesso com isolamento seguro por usuário no Cloud Firestore."
                  : "Informe seu e-mail corporativo para receber o link de redefinição."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-5">
            {!firebaseReady && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400">
                Configuração Firebase ausente. Verifique as variáveis{" "}
                <code className="font-mono">NEXT_PUBLIC_FIREBASE_*</code>.
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400">
                {error}
              </div>
            )}

            {notice && (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === "register" && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-[#F8FAFC]">
                    Nome completo
                  </label>
                  <div className="relative">
                    <UserIcon className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400 dark:text-[#94A3B8]" />
                    <Input
                      required
                      placeholder="Ex: Gabriel Faleiro"
                      className="pl-8"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-[#F8FAFC]">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400 dark:text-[#94A3B8]" />
                  <Input
                    required
                    type="email"
                    autoComplete="email"
                    placeholder="nome@empresa.com"
                    className="pl-8"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              {mode !== "reset" && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-700 dark:text-[#F8FAFC]">
                      Senha
                    </label>
                    {mode === "login" && (
                      <button
                        type="button"
                        onClick={() => {
                          setError("");
                          setNotice("");
                          setMode("reset");
                        }}
                        className="text-[11px] font-medium text-[#3B82F6] hover:underline dark:text-[#22D3EE] cursor-pointer"
                      >
                        Esqueci minha senha
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400 dark:text-[#94A3B8]" />
                    <Input
                      required
                      type="password"
                      autoComplete={
                        mode === "login" ? "current-password" : "new-password"
                      }
                      minLength={6}
                      placeholder="••••••••"
                      className="pl-8"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                disabled={loading || !firebaseReady}
              >
                {loading
                  ? "Processando..."
                  : mode === "login"
                    ? "Entrar no BuildCore"
                    : mode === "register"
                      ? "Criar conta e acessar"
                      : "Enviar link de redefinição"}
              </Button>
            </form>

            {mode !== "reset" && (
              <>
                <div className="relative my-2 flex items-center">
                  <div className="flex-grow border-t border-slate-200 dark:border-[#1F2937]" />
                  <span className="mx-3 text-[11px] uppercase text-slate-400 dark:text-[#94A3B8]">
                    ou
                  </span>
                  <div className="flex-grow border-t border-slate-200 dark:border-[#1F2937]" />
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={loading || !firebaseReady}
                  onClick={handleGoogle}
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.29a12 12 0 0 0 0 10.8l4-3.1Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.29 6.6l4 3.1c.94-2.84 3.59-4.95 6.71-4.95Z"
                    />
                  </svg>
                  Continuar com Google
                </Button>
              </>
            )}

            <div className="border-t border-slate-100 pt-3 text-center text-xs dark:border-[#1F2937]">
              {mode === "login" ? (
                <span className="text-slate-500 dark:text-[#94A3B8]">
                  Ainda não tem conta?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setNotice("");
                      setMode("register");
                    }}
                    className="font-semibold text-[#3B82F6] hover:underline dark:text-[#22D3EE] cursor-pointer"
                  >
                    Criar conta
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setNotice("");
                    setMode("login");
                  }}
                  className="font-semibold text-[#3B82F6] hover:underline dark:text-[#22D3EE] cursor-pointer"
                >
                  ← Voltar para o login
                </button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Footer note */}
      <p className="relative z-10 text-center text-[11px] text-slate-400 dark:text-[#94A3B8]/80">
        BuildCore • Protegido por Firebase Authentication &amp; Cloud Firestore
      </p>
    </div>
  );
}
