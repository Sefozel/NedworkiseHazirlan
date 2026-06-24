"use client";

import { useRouter } from "next/navigation";
import { useApplication } from "@/components/candidate/application-provider";
import { FlowFooter } from "@/components/candidate/flow-progress";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export default function ProfilePage() {
  const router = useRouter();
  const { state, update } = useApplication();
  const p = state.profile;
  const emailError =
    p.email.trim() && !isValidEmail(p.email)
      ? "Lütfen geçerli bir e-posta adresi girin."
      : "";
  const phoneError =
    p.phone.trim() && !isValidPhone(p.phone)
      ? "Lütfen geçerli bir telefon numarası girin."
      : "";

  const canContinue =
    p.fullName.trim().length > 1 &&
    isValidEmail(p.email) &&
    isValidPhone(p.phone) &&
    p.experienceLevel !== "";

  return (
    <div className="mx-auto max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Profil bilgileri</CardTitle>
          <CardDescription>
            Bu bilgiler, başvurunu değerlendirme ekibinin tanıması için kullanılır.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="fullName">Ad Soyad</Label>
            <Input
              id="fullName"
              placeholder="Örn. Selin Yılmaz"
              value={p.fullName}
              onChange={(e) =>
                update("profile", { ...p, fullName: e.target.value })
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">E-posta</Label>
            <Input
              id="email"
              type="email"
              placeholder="ornek@firma.com"
              value={p.email}
              onChange={(e) =>
                update("profile", { ...p, email: e.target.value })
              }
            />
            {emailError && (
              <p className="text-xs font-medium text-rose-700 dark:text-rose-300">{emailError}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Telefon numarası</Label>
            <Input
              id="phone"
              type="tel"
              placeholder="Örn. 0555 111 22 33"
              value={p.phone}
              onChange={(e) =>
                update("profile", { ...p, phone: e.target.value })
              }
            />
            {phoneError && (
              <p className="text-xs font-medium text-rose-700 dark:text-rose-300">{phoneError}</p>
            )}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="linkedin">
                LinkedIn{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  (opsiyonel)
                </span>
              </Label>
              <Input
                id="linkedin"
                placeholder="https://linkedin.com/in/..."
                value={p.linkedinUrl}
                onChange={(e) =>
                  update("profile", { ...p, linkedinUrl: e.target.value })
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="github">
                GitHub{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  (opsiyonel)
                </span>
              </Label>
              <Input
                id="github"
                placeholder="https://github.com/..."
                value={p.githubUrl}
                onChange={(e) =>
                  update("profile", { ...p, githubUrl: e.target.value })
                }
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="experience">Deneyim seviyesi</Label>
            <Select
              id="experience"
              value={p.experienceLevel}
              onChange={(e) =>
                update("profile", {
                  ...p,
                  experienceLevel: e.target.value as typeof p.experienceLevel,
                })
              }
            >
              <option value="" disabled>
                Seçiniz...
              </option>
              <option value="Junior">Junior (0-2 yıl)</option>
              <option value="Mid">Mid (2-5 yıl)</option>
              <option value="Senior">Senior (5+ yıl)</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <FlowFooter
        backHref="/"
        nextDisabled={!canContinue}
        onNext={() => router.push("/apply/skills")}
      />
    </div>
  );
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(value.trim());
}

function isValidPhone(value: string) {
  const digits = value.trim().replace(/\D/g, "");
  let normalized = digits;
  if (normalized.length === 12 && normalized.startsWith("90")) {
    normalized = normalized.slice(2);
  }
  if (normalized.length === 11 && normalized.startsWith("0")) {
    normalized = normalized.slice(1);
  }
  return normalized.length >= 10;
}
