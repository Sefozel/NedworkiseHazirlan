import type { Metadata } from "next";
import Link from "next/link";
import { AuthLayout } from "@/components/site/auth-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerCompanyAction } from "@/lib/auth/actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Firma hesabı oluştur — NEDA",
};

export default function CompanyRegisterPage({
  searchParams,
}: {
  searchParams?: { error?: string };
}) {
  return (
    <AuthLayout
      title="Firma hesabı oluşturun"
      description="Yeni bir firma profili açılır ve bu kullanıcı firma sahibi olarak bağlanır."
      error={searchParams?.error}
      panelTitle="İlk pozisyonunuzu iş örneğiyle açın."
      panelPoints={[
        "İlan metnini girin, senaryoyu NEDA hazırlasın",
        "Yayımlamadan önce senaryoyu görüp düzenleyin",
        "Aday tek oturumda çözsün, raporu siz okuyun",
        "Karar sizde kalır — NEDA otomatik ret üretmez",
      ]}
      footer={
        <span>
          Zaten hesabınız var mı?{" "}
          <Link
            href="/auth/login"
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            Giriş yapın
          </Link>
        </span>
      }
    >
      <form action={registerCompanyAction} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="companyName">Firma adı</Label>
            <Input
              id="companyName"
              name="companyName"
              autoComplete="organization"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="name">Yetkili adı</Label>
            <Input id="name" name="name" autoComplete="name" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sector">Sektör</Label>
            <Input id="sector" name="sector" required />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="email">İş e-postası</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="password">Şifre</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              aria-describedby="password-hint"
            />
            {/* İpucu alanın ALTINDA ve her zaman görünür: yalnız hata anında
                gösterilen kural, kullanıcıya bir kez yanlış yazdırıyor. */}
            <p id="password-hint" className="text-b4 text-muted-foreground">
              En az 8 karakter.
            </p>
          </div>
        </div>
        <Button type="submit" size="lg" className="w-full">
          Firma hesabını oluştur
        </Button>
      </form>
    </AuthLayout>
  );
}
