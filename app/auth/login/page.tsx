import Link from "next/link";
import { Sparkles } from "lucide-react";
import { loginAction } from "@/lib/auth/actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default function LoginPage({
  searchParams,
}: {
  searchParams?: { error?: string; returnTo?: string };
}) {
  return (
    <main className="app-canvas flex min-h-screen items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md border-border/70 bg-card">
        <CardHeader className="space-y-3">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold transition-opacity hover:opacity-80"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-foreground text-background">
              <Sparkles className="h-4 w-4" />
            </span>
            NEDWORK İşeHazır
          </Link>
          <div>
            <CardTitle>Giriş yap</CardTitle>
            <CardDescription>
              Rolünüze göre firma, aday veya admin paneline yönlendirilirsiniz.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {searchParams?.error ? (
            <div className="mb-4 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-sm text-red-700 dark:text-red-300">
              {searchParams.error}
            </div>
          ) : null}
          <form action={loginAction} className="space-y-4">
            <input type="hidden" name="returnTo" value={searchParams?.returnTo ?? ""} />
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                data-testid="login-email-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Şifre</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                data-testid="login-password-input"
              />
            </div>
            <Button type="submit" className="w-full" data-testid="login-submit">
              Giriş yap
            </Button>
          </form>
          <div className="mt-5 grid gap-2 text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground">
              NEDWORK İşeHazır ana sayfasına dön
            </Link>
            <Link href="/auth/register/company" className="hover:text-foreground">
              Firma hesabı oluştur
            </Link>
            <Link href="/auth/register/candidate" className="hover:text-foreground">
              Aday hesabı oluştur
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
