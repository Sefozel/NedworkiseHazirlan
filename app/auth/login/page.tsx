import type { Metadata } from "next";
import Link from "next/link";
import { AuthLayout } from "@/components/site/auth-layout";
import { loginAction } from "@/lib/auth/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Giriş yap — NEDA",
};

export default function LoginPage({
  searchParams,
}: {
  searchParams?: { error?: string; returnTo?: string };
}) {
  return (
    <AuthLayout
      title="Giriş yap"
      description="Rolünüze göre firma, aday veya admin paneline yönlendirilirsiniz."
      error={searchParams?.error}
      panelTitle="Adayı CV'den değil, işten tanıyın."
      panelPoints={[
        "İlanınızdan üretilen, role özgü bir iş örneği",
        "Her puanın arkasında yazılı gerekçe",
        "Görüşmede doğrulanacakların hazır listesi",
      ]}
      footer={
        <div className="grid gap-2">
          <span>
            Firma hesabınız yok mu?{" "}
            <Link
              href="/auth/register/company"
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              Firma hesabı oluşturun
            </Link>
          </span>
          <span>
            Aday mısınız?{" "}
            <Link
              href="/auth/register/candidate"
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              Aday hesabı oluşturun
            </Link>
          </span>
        </div>
      }
    >
      <form action={loginAction} className="space-y-5">
        <input
          type="hidden"
          name="returnTo"
          value={searchParams?.returnTo ?? ""}
        />
        <div className="space-y-2">
          <Label htmlFor="email">E-posta</Label>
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
        <Button
          type="submit"
          size="lg"
          className="w-full"
          data-testid="login-submit"
        >
          Giriş yap
        </Button>
      </form>
    </AuthLayout>
  );
}
