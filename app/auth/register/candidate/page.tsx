import Link from "next/link";
import { UserRound, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerCandidateAction } from "@/lib/auth/actions";

export const dynamic = "force-dynamic";

export default function CandidateRegisterPage({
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
            <CardTitle className="flex items-center gap-2">
              <UserRound className="h-5 w-5" />
              Aday hesabı oluştur
            </CardTitle>
            <CardDescription>
              Başvurularınızı aday hesabınızla takip etmek için temel profil oluşturun.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {searchParams?.error ? (
            <div className="mb-4 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-sm text-red-700 dark:text-red-300">
              {searchParams.error}
            </div>
          ) : null}
          <form action={registerCandidateAction} className="space-y-4">
            <input type="hidden" name="returnTo" value={searchParams?.returnTo ?? ""} />
            <div className="space-y-2">
              <Label htmlFor="name">Ad soyad</Label>
              <Input id="name" name="name" autoComplete="name" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" autoComplete="email" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Şifre</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </div>
            <Button type="submit" className="w-full">
              Aday hesabını oluştur
            </Button>
          </form>
          <p className="mt-5 text-sm text-muted-foreground">
            Zaten hesabınız var mı?{" "}
            <Link href="/auth/login" className="font-medium text-foreground hover:underline">
              Giriş yapın
            </Link>
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            <Link href="/" className="font-medium text-foreground hover:underline">
              NEDWORK İşeHazır ana sayfasına dön
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
