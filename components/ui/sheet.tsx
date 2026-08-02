"use client";

import * as React from "react";
import * as SheetPrimitive from "@radix-ui/react-dialog";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Kenardan açılan panel (mobil navigasyon, filtre çekmecesi).
 * Radix Dialog üzerine kuruludur — odak tuzağı, ESC ve scroll kilidi hazır.
 */
export const Sheet = SheetPrimitive.Root;
export const SheetTrigger = SheetPrimitive.Trigger;
export const SheetClose = SheetPrimitive.Close;

/**
 * ⚠ Giriş/çıkış CSS **animasyonu** olmak zorunda, transition YETMEZ: Radix
 * `Presence` çıkışı `animationend` ile bekler, transition'ı izlemez — geçiş
 * sınıfıyla panel anında yok olur. Keyframe'ler tailwind.config.ts'te.
 * (shadcn'in orijinali `tailwindcss-animate` eklentisine dayanır; o eklenti
 * burada kurulu değil, `slide-in-from-*` sınıfları hiç CSS üretmezdi.)
 */
const sheetVariants = cva(
  "fixed z-50 flex flex-col gap-4 border-border bg-card p-6 shadow-elevated",
  {
    variants: {
      side: {
        top: "inset-x-0 top-0 border-b motion-safe:data-[state=open]:animate-slide-in-top motion-safe:data-[state=closed]:animate-slide-out-top",
        bottom:
          "inset-x-0 bottom-0 border-t motion-safe:data-[state=open]:animate-slide-in-bottom motion-safe:data-[state=closed]:animate-slide-out-bottom",
        left: "inset-y-0 left-0 h-full w-4/5 max-w-sm border-r motion-safe:data-[state=open]:animate-slide-in-left motion-safe:data-[state=closed]:animate-slide-out-left",
        right:
          "inset-y-0 right-0 h-full w-4/5 max-w-sm border-l motion-safe:data-[state=open]:animate-slide-in-right motion-safe:data-[state=closed]:animate-slide-out-right",
      },
    },
    defaultVariants: { side: "right" },
  }
);

export const SheetContent = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content> &
    VariantProps<typeof sheetVariants>
>(({ side = "right", className, children, ...props }, ref) => (
  <SheetPrimitive.Portal>
    <SheetPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay/55 backdrop-blur-sm motion-safe:data-[state=open]:animate-fade-in motion-safe:data-[state=closed]:animate-fade-out" />
    <SheetPrimitive.Content
      ref={ref}
      className={cn(sheetVariants({ side }), className)}
      {...props}
    >
      {children}
      <SheetPrimitive.Close className="absolute right-4 top-4 rounded-md p-1 text-muted-foreground opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <X className="h-5 w-5" />
        <span className="sr-only">Kapat</span>
      </SheetPrimitive.Close>
    </SheetPrimitive.Content>
  </SheetPrimitive.Portal>
));
SheetContent.displayName = "SheetContent";

export const SheetTitle = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Title>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Title
    ref={ref}
    className={cn("text-h7 text-foreground", className)}
    {...props}
  />
));
SheetTitle.displayName = "SheetTitle";

export const SheetDescription = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Description>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Description
    ref={ref}
    className={cn("text-b3 text-muted-foreground", className)}
    {...props}
  />
));
SheetDescription.displayName = "SheetDescription";
