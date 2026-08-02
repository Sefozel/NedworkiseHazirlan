import type { Metadata } from "next";
import Link from "next/link";
import { AuthLayout } from "@/components/site/auth-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerCandidateAction } from "@/lib/auth/actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Aday hesabı oluştur — NEDA",
};

export default function CandidateRegisterPage({
  searchParams,
}: {
  searchParams?: { error?: string; returnTo?: string };
}) {
  return (
    <AuthLayout
      title="Aday hesabı oluşturun"
      description="Başvurularınızı takip edebilmeniz için temel bir profil açılır."
      error={searchParams?.error}
      /* Panel metni adaya konuşur: firma vaadi burada ters düşer. Adayın
         buradaki asıl sorusu "bu değerlendirme adil mi, ne kadar sürecek?" */
      panelTitle="Sizi geçmişiniz değil, işiniz anlatsın."
      panelPoints={[
        "Ezber soru yok; rolün gerçek işine benzeyen kısa bir görev",
        "Tek oturumda biter, günlerinizi almaz",
        "Değerlendirme yazılı gerekçeyle yapılır",
        "Kararı firma verir, bir algoritma değil",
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
      <form action={registerCandidateAction} className="space-y-5">
        <input
          type="hidden"
          name="returnTo"
          value={searchParams?.returnTo ?? ""}
        />
        <div className="space-y-2">
          <Label htmlFor="name">Ad soyad</Label>
          <Input id="name" name="name" autoComplete="name" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">E-posta</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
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
            aria-describedby="password-hint"
          />
          <p id="password-hint" className="text-b4 text-muted-foreground">
            En az 8 karakter.
          </p>
        </div>
        <Button type="submit" size="lg" className="w-full">
          Aday hesabını oluştur
        </Button>
      </form>
    </AuthLayout>
  );
}
