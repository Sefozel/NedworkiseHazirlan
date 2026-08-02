"use client";

import { useState } from "react";
import { Mail, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/**
 * Demo talep formu.
 *
 * ⚠ Form şu an SUNUCUYA GİTMİYOR: gönder'e basınca kullanıcının kendi e-posta
 * istemcisini hazır bir taslakla açar. Sebep bilinçli — bu depoda henüz
 * hız sınırlama (rate limiting) ve CSRF katmanı yok (bkz. neda/CLAUDE.md
 * "Known issues"). Halka açık, kimlik doğrulamasız bir POST uç noktası açmak
 * ilk gün spam ve maliyet riski demek.
 *
 * Kullanıcı açısından fark yok: aynı bilgiler, aynı alıcı, tek tık. Sunucu
 * tarafı hazır olduğunda bu bileşen bir server action'a bağlanır; alan
 * isimleri o gün değişmesin diye şimdiden form alanı olarak yazıldı.
 */
export function DemoRequestForm({ to }: { to: string }) {
  const [sent, setSent] = useState(false);

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const get = (key: string) => String(data.get(key) ?? "").trim();

    const subject = `Demo talebi — ${get("company") || "firma"}`;
    const body = [
      `Ad soyad: ${get("name")}`,
      `Firma: ${get("company")}`,
      `E-posta: ${get("email")}`,
      `Açık pozisyon: ${get("role")}`,
      "",
      "Not:",
      get("message"),
    ].join("\n");

    window.location.href = `mailto:${to}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">Ad soyad</Label>
          <Input id="name" name="name" required autoComplete="name" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="company">Firma</Label>
          <Input
            id="company"
            name="company"
            required
            autoComplete="organization"
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="email">İş e-postası</Label>
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="role">Hangi pozisyon için?</Label>
          <Input
            id="role"
            name="role"
            placeholder="Örn. Frontend Geliştirici"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="message">Kısaca durumunuz</Label>
        <Textarea
          id="message"
          name="message"
          rows={4}
          placeholder="Kaç pozisyon açık, süreçte şu an neyi zorlayıcı buluyorsunuz?"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" className="gap-2">
          <Send className="h-4 w-4" />
          Demo talebi gönder
        </Button>
        <a
          href={`mailto:${to}`}
          className="inline-flex items-center gap-1.5 text-b3 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          <Mail className="h-4 w-4" />
          {to}
        </a>
      </div>

      {sent ? (
        <p role="status" className="text-b3 text-muted-foreground">
          E-posta uygulamanız hazır taslakla açıldı. Açılmadıysa yukarıdaki
          adrese doğrudan yazabilirsiniz.
        </p>
      ) : null}
    </form>
  );
}
