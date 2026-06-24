import Link from "next/link";
import { notFound } from "next/navigation";
import type * as React from "react";
import {
  ArrowLeft,
  BriefcaseBusiness,
  LogOut,
  Plus,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { requireUser } from "@/lib/auth/guards";
import {
  AVAILABILITY_LABELS,
  CANDIDATE_REFERENCE_CONSENTS,
  WORK_MODEL_LABELS,
} from "@/lib/candidate-evidence-profile";
import { getOrCreateCandidateEvidenceProfileForUser } from "@/lib/candidate-evidence-profile-db";
import {
  addCandidateReferenceAction,
  removeCandidateReferenceAction,
  updateCandidateEvidenceProfileAction,
  updateCandidateReferenceAction,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function CandidateEvidenceProfilePage({
  searchParams,
}: {
  searchParams?: { saved?: string; error?: string };
}) {
  const session = await requireUser("/candidate/profile");
  if (session.user.role !== "CANDIDATE") notFound();
  const profile = await getOrCreateCandidateEvidenceProfileForUser({
    userId: session.user.id,
    name: session.user.name,
    email: session.user.email,
  });

  return (
    <div className="app-canvas min-h-screen">
      <header className="border-b border-border bg-card/85">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-foreground text-background">
              <Sparkles className="h-4 w-4" />
            </span>
            <span>NEDWORK İşeHazır</span>
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
              Aday paneli
            </span>
          </Link>
          <Link href="/auth/logout">
            <Button variant="ghost" size="sm" className="gap-1.5">
              <LogOut className="h-4 w-4" />
              Çıkış
            </Button>
          </Link>
        </div>
      </header>

      <main className="container max-w-5xl py-8">
        <div className="mb-5">
          <Link
            href="/candidate"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Aday paneline dön
          </Link>
        </div>

        <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <Badge variant="outline" shape="pill">
              Kanıt + uyum profili
            </Badge>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight">
              Aday Kanıt Profilim
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Bu bilgiler başvurduğunuz firmaların sizi daha doğru
              değerlendirmesine yardımcı olur. Zorunlu olmayan alanları boş
              bırakabilirsiniz.
            </p>
          </div>
          <Link href="/jobs">
            <Button variant="outline" className="gap-1.5">
              <BriefcaseBusiness className="h-4 w-4" />
              Açık ilanlar
            </Button>
          </Link>
        </div>

        {searchParams?.saved ? (
          <div className="mb-5 rounded-lg border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-300">
            {searchParams.saved === "1" ? "Profil kaydedildi." : searchParams.saved}
          </div>
        ) : null}
        {searchParams?.error ? (
          <div className="mb-5 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-900 dark:text-rose-300">
            {searchParams.error}
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]">
          <form action={updateCandidateEvidenceProfileAction} className="space-y-6">
            <ProfileSection
              title="Temel bilgiler"
              description="İletişim ve şehir bilgileri firmaların ilk değerlendirmesine yardımcı olur."
            >
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Ad soyad" htmlFor="name">
                  <Input id="name" name="name" defaultValue={profile.name} required />
                </Field>
                <Field label="Email" htmlFor="email">
                  <Input
                    id="email"
                    name="email"
                    value={profile.email}
                    readOnly
                    className="bg-muted/40"
                  />
                </Field>
                <Field label="Telefon" htmlFor="phone">
                  <Input
                    id="phone"
                    name="phone"
                    defaultValue={profile.phone ?? ""}
                    placeholder="0555 111 22 33"
                  />
                </Field>
                <Field label="Lokasyon / şehir" htmlFor="location">
                  <Input
                    id="location"
                    name="location"
                    defaultValue={profile.location ?? ""}
                    placeholder="İstanbul"
                  />
                </Field>
              </div>
            </ProfileSection>

            <ProfileSection
              title="Çalışma tercihleri"
              description="Bu alanlar opsiyoneldir; paylaşmak istemediğiniz bilgileri boş bırakabilirsiniz."
            >
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Çalışma modeli tercihi" htmlFor="preferredWorkModel">
                  <Select
                    id="preferredWorkModel"
                    name="preferredWorkModel"
                    defaultValue={profile.preferredWorkModel ?? ""}
                  >
                    <option value="">Seçim yok</option>
                    {Object.entries(WORK_MODEL_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Maaş paylaşımı" htmlFor="salaryVisible">
                  <Select
                    id="salaryVisible"
                    name="salaryVisible"
                    defaultValue={profile.salaryVisible ? "true" : "false"}
                  >
                    <option value="false">Paylaşmak istemiyorum</option>
                    <option value="true">Firmalarla paylaşılabilir</option>
                  </Select>
                </Field>
                <Field label="Minimum maaş beklentisi" htmlFor="salaryExpectationMin">
                  <Input
                    id="salaryExpectationMin"
                    name="salaryExpectationMin"
                    type="number"
                    min={0}
                    defaultValue={profile.salaryExpectationMin ?? ""}
                  />
                </Field>
                <Field label="Maksimum maaş beklentisi" htmlFor="salaryExpectationMax">
                  <Input
                    id="salaryExpectationMax"
                    name="salaryExpectationMax"
                    type="number"
                    min={0}
                    defaultValue={profile.salaryExpectationMax ?? ""}
                  />
                </Field>
                <Field label="Para birimi" htmlFor="salaryCurrency">
                  <Select
                    id="salaryCurrency"
                    name="salaryCurrency"
                    defaultValue={profile.salaryCurrency ?? "TRY"}
                  >
                    <option value="TRY">TRY</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                  </Select>
                </Field>
                <Field label="Başlama tarihi / müsaitlik" htmlFor="availabilityType">
                  <Select
                    id="availabilityType"
                    name="availabilityType"
                    defaultValue={profile.availabilityType ?? ""}
                  >
                    <option value="">Seçim yok</option>
                    {Object.entries(AVAILABILITY_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Tarih seç" htmlFor="availabilityDate">
                  <Input
                    id="availabilityDate"
                    name="availabilityDate"
                    type="date"
                    defaultValue={formatDateInput(profile.availabilityDate)}
                  />
                </Field>
              </div>
            </ProfileSection>

            <ProfileSection
              title="Kanıtlar"
              description="GitHub, LinkedIn, portfolyo ve proje notu teknik raporu tamamlayan kanıtlar olarak kullanılır."
            >
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="GitHub URL" htmlFor="githubUrl">
                  <Input
                    id="githubUrl"
                    name="githubUrl"
                    defaultValue={profile.githubUrl ?? ""}
                    placeholder="https://github.com/kullanici"
                  />
                </Field>
                <Field label="LinkedIn URL" htmlFor="linkedinUrl">
                  <Input
                    id="linkedinUrl"
                    name="linkedinUrl"
                    defaultValue={profile.linkedinUrl ?? ""}
                    placeholder="https://linkedin.com/in/kullanici"
                  />
                </Field>
                <Field label="Portfolyo URL" htmlFor="portfolioUrl">
                  <Input
                    id="portfolioUrl"
                    name="portfolioUrl"
                    defaultValue={profile.portfolioUrl ?? ""}
                    placeholder="https://portfolio.com"
                  />
                </Field>
                <div className="md:col-span-2">
                  <Field label="Proje notu" htmlFor="projectNote">
                    <Textarea
                      id="projectNote"
                      name="projectNote"
                      defaultValue={profile.projectNote ?? ""}
                      maxLength={1200}
                      placeholder="Kısaca en iyi gösterdiğin proje, katkın veya doğrulanabilecek teknik kanıt..."
                    />
                  </Field>
                </div>
              </div>
            </ProfileSection>

            <div className="flex justify-end">
              <Button type="submit">Profili kaydet</Button>
            </div>
          </form>

          <aside className="space-y-6">
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserRound className="h-5 w-5" />
                  Profil gücü
                </CardTitle>
                <CardDescription>
                  Dolu alanlar firmaların raporunda compact özet olarak görünür.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ProfileCompletion profile={profile} />
              </CardContent>
            </Card>

            <ReferencePanel references={profile.references} />
          </aside>
        </div>
      </main>
    </div>
  );
}

function ProfileSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="border-border/70">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

function ProfileCompletion({
  profile,
}: {
  profile: Awaited<ReturnType<typeof getOrCreateCandidateEvidenceProfileForUser>>;
}) {
  const checks = [
    Boolean(profile.phone),
    Boolean(profile.location),
    Boolean(profile.preferredWorkModel),
    profile.salaryVisible &&
      (typeof profile.salaryExpectationMin === "number" ||
        typeof profile.salaryExpectationMax === "number"),
    Boolean(profile.availabilityType),
    Boolean(profile.githubUrl || profile.linkedinUrl || profile.portfolioUrl),
    Boolean(profile.projectNote),
    profile.references.length > 0,
  ];
  const completed = checks.filter(Boolean).length;
  return (
    <div>
      <div className="flex items-end justify-between">
        <span className="text-sm text-muted-foreground">Tamamlanan alan</span>
        <span className="text-2xl font-semibold">
          {completed}/{checks.length}
        </span>
      </div>
      <div className="mt-3 h-2 rounded-full bg-muted">
        <div
          className="h-2 rounded-full bg-foreground"
          style={{ width: `${Math.round((completed / checks.length) * 100)}%` }}
        />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Profilini tamamlayarak firmaların seni yalnız teknik cevapla değil,
        kanıt ve pratik uyum bilgileriyle de değerlendirmesini sağlayabilirsin.
      </p>
    </div>
  );
}

function ReferencePanel({
  references,
}: {
  references: Awaited<ReturnType<typeof getOrCreateCandidateEvidenceProfileForUser>>["references"];
}) {
  return (
    <Card className="border-border/70">
      <CardHeader>
        <CardTitle>Referanslar</CardTitle>
        <CardDescription>
          Referans bilgilerini paylaşmak isteğe bağlıdır. Paylaşım iznini sen belirlersin.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {references.length ? (
          <div className="space-y-4">
            {references.map((reference) => (
              <ReferenceEditCard key={reference.id} reference={reference} />
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
            Henüz referans eklenmedi.
          </p>
        )}

        <form action={addCandidateReferenceAction} className="space-y-3 rounded-lg border border-border bg-muted/20 p-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Plus className="h-4 w-4" />
            Yeni referans
          </div>
          <ReferenceFields />
          <Button type="submit" variant="outline" size="sm">
            Referans ekle
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function ReferenceEditCard({
  reference,
}: {
  reference: Awaited<
    ReturnType<typeof getOrCreateCandidateEvidenceProfileForUser>
  >["references"][number];
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <form action={updateCandidateReferenceAction} className="space-y-3">
        <input type="hidden" name="referenceId" value={reference.id} />
        <ReferenceFields reference={reference} />
        <div className="flex flex-wrap justify-between gap-2">
          <Button type="submit" variant="outline" size="sm">
            Referansı güncelle
          </Button>
        </div>
      </form>
      <form action={removeCandidateReferenceAction} className="mt-2">
        <input type="hidden" name="referenceId" value={reference.id} />
        <Button type="submit" variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
          <Trash2 className="h-4 w-4" />
          Kaldır
        </Button>
      </form>
    </div>
  );
}

function ReferenceFields({
  reference,
}: {
  reference?: Awaited<
    ReturnType<typeof getOrCreateCandidateEvidenceProfileForUser>
  >["references"][number];
}) {
  return (
    <div className="grid gap-3">
      <Field label="Ad soyad" htmlFor={`referenceFullName-${reference?.id ?? "new"}`}>
        <Input
          id={`referenceFullName-${reference?.id ?? "new"}`}
          name="referenceFullName"
          defaultValue={reference?.fullName ?? ""}
          required
        />
      </Field>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Şirket" htmlFor={`referenceCompany-${reference?.id ?? "new"}`}>
          <Input
            id={`referenceCompany-${reference?.id ?? "new"}`}
            name="referenceCompany"
            defaultValue={reference?.company ?? ""}
          />
        </Field>
        <Field label="Pozisyon" htmlFor={`referenceTitle-${reference?.id ?? "new"}`}>
          <Input
            id={`referenceTitle-${reference?.id ?? "new"}`}
            name="referenceTitle"
            defaultValue={reference?.title ?? ""}
          />
        </Field>
      </div>
      <Field label="Adayla ilişkisi" htmlFor={`referenceRelationship-${reference?.id ?? "new"}`}>
        <Input
          id={`referenceRelationship-${reference?.id ?? "new"}`}
          name="referenceRelationship"
          defaultValue={reference?.relationship ?? ""}
          placeholder="Eski ekip lideri, mentor, müşteri..."
        />
      </Field>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Email" htmlFor={`referenceEmail-${reference?.id ?? "new"}`}>
          <Input
            id={`referenceEmail-${reference?.id ?? "new"}`}
            name="referenceEmail"
            type="email"
            defaultValue={reference?.email ?? ""}
          />
        </Field>
        <Field label="Telefon" htmlFor={`referencePhone-${reference?.id ?? "new"}`}>
          <Input
            id={`referencePhone-${reference?.id ?? "new"}`}
            name="referencePhone"
            defaultValue={reference?.phone ?? ""}
          />
        </Field>
      </div>
      <Field label="Paylaşım izni" htmlFor={`sharingConsent-${reference?.id ?? "new"}`}>
        <Select
          id={`sharingConsent-${reference?.id ?? "new"}`}
          name="sharingConsent"
          defaultValue={reference?.sharingConsent ?? "HIDDEN"}
        >
          {CANDIDATE_REFERENCE_CONSENTS.map((consent) => (
            <option key={consent} value={consent}>
              {referenceConsentLabel(consent)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Kısa not" htmlFor={`referenceNote-${reference?.id ?? "new"}`}>
        <Textarea
          id={`referenceNote-${reference?.id ?? "new"}`}
          name="referenceNote"
          defaultValue={reference?.note ?? ""}
          className="min-h-[76px]"
        />
      </Field>
    </div>
  );
}

function referenceConsentLabel(value: string) {
  if (value === "ON_REQUEST") return "Firma talep ederse paylaş";
  if (value === "SHARE_WITH_APPLIED_COMPANIES") {
    return "Başvurduğum firmalarla paylaşılabilir";
  }
  return "Gizli tut";
}

function formatDateInput(value: Date | string | null) {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}
