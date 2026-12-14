"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, CheckCircle2, Database, Lock, Mail } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const router = useRouter();
  const { firebaseReady, signInEmail, signUpEmail, signInGoogle } = useAppStore();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        await signInEmail(email, password);
      } else {
        await signUpEmail(name, email, password);
      }
      router.push("/");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha na autenticação Firebase."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    setLoading(true);
    try {
      await signInGoogle();
      router.push("/");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha no login com Google."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-4xl grid-cols-1 gap-6 py-8 md:grid-cols-12">
      {/* Left: Auth Form */}
      <Card className="md:col-span-7">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-base">
                {mode === "login"
                  ? "Acessar Material Control Hub"
                  : "Criar conta corporativa"}
              </CardTitle>
              <CardDescription>
                Autenticação via Firebase Authentication (E-mail/Senha e Google)
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {!firebaseReady && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <p className="font-semibold">Firebase ainda não conectado</p>
              <p className="mt-1 text-amber-800/90">
                Preencha as variáveis{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                  NEXT_PUBLIC_FIREBASE_*
                </code>{" "}
                em <code className="font-mono">.env.local</code> para ativar o
                login real e a sincronização com o Firestore. Enquanto isso, você
                pode validar todo o sistema em Modo Demo Local.
              </p>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-3.5">
            {mode === "register" && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  Nome Completo
                </label>
                <Input
                  required
                  placeholder="Ex: Ana Paula Silva"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">
                E-mail corporativo
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  required
                  type="email"
                  placeholder="nome@empresa.com"
                  className="pl-8"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">Senha</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  required
                  type="password"
                  minLength={6}
                  placeholder="••••••••"
                  className="pl-8"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={loading || !firebaseReady}
            >
              {loading
                ? "Autenticando..."
                : mode === "login"
                  ? "Entrar com E-mail e Senha"
                  : "Criar Conta"}
            </Button>
          </form>

          <div className="relative my-2 flex items-center">
            <div className="flex-grow border-t border-slate-200" />
            <span className="mx-3 text-[11px] uppercase text-slate-400">ou</span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={loading || !firebaseReady}
            onClick={handleGoogle}
          >
            Continuar com Google
          </Button>

          <div className="flex items-center justify-between pt-2 text-xs">
            <button
              type="button"
              onClick={() => setMode(mode === "login" ? "register" : "login")}
              className="font-medium text-blue-600 hover:underline cursor-pointer"
            >
              {mode === "login"
                ? "Criar uma conta nova"
                : "Já tenho conta — Fazer login"}
            </button>

            <Link
              href="/"
              className="font-medium text-slate-600 hover:text-slate-900"
            >
              Continuar em Modo Demo →
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Right: Firebase Architecture Readiness */}
      <Card className="md:col-span-5 bg-slate-900 text-slate-100 border-slate-800">
        <CardHeader>
          <div className="flex items-center gap-2 text-emerald-400">
            <Database className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Arquitetura Firebase Pronta
            </span>
          </div>
          <CardTitle className="text-base text-white">
            Estrutura pronta para produção
          </CardTitle>
          <CardDescription className="text-slate-400">
            Assim que você preencher o .env.local, o app passa a persistir no
            Firestore automaticamente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-slate-300">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <p className="font-semibold text-white">src/lib/firebase/</p>
              <p className="text-slate-400">
                Serviços prontos para coleção <code>projects</code> e
                subcoleções <code>materials</code> e <code>vendors</code> (mapa{" "}
                <code>prices</code> por <code>itemId</code>).
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <p className="font-semibold text-white">firestore.rules</p>
              <p className="text-slate-400">
                Regras estritas garantindo que apenas o usuário autenticado (
                <code>ownerId == request.auth.uid</code>) leia e grave dados.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <p className="font-semibold text-white">Firebase Hosting</p>
              <p className="text-slate-400">
                Configurado via <code>firebase.json</code> para deploy direto do
                Next.js App Router.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
