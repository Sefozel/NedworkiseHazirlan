"use client";

import * as React from "react";
import {
  Building2,
  Check,
  ChevronDown,
  PenLine,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  buildCatalogJobSectorSelection,
  buildCustomJobSectorSelection,
  type JobSectorSelection,
} from "@/lib/job-sector-selection";
import { buildJobSectorSelectorOptions } from "@/lib/job-sector-selector-options";

export function JobSectorCombobox({
  value,
  companyProfileSector,
  onChange,
  required = true,
}: {
  value: JobSectorSelection | null;
  companyProfileSector?: string | null;
  onChange: (selection: JobSectorSelection) => void;
  required?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [customMode, setCustomMode] = React.useState(false);
  const [customDraft, setCustomDraft] = React.useState("");
  const [customError, setCustomError] = React.useState<string | null>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const customRef = React.useRef<HTMLInputElement>(null);
  const listboxId = React.useId();
  const options = buildJobSectorSelectorOptions({
    companyProfileSector,
    search,
  });

  React.useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [open]);

  React.useEffect(() => {
    if (customMode) customRef.current?.focus();
  }, [customMode]);

  const choose = (selection: JobSectorSelection) => {
    onChange(selection);
    setOpen(false);
    setSearch("");
    setCustomMode(false);
    setCustomDraft("");
    setCustomError(null);
    triggerRef.current?.focus();
  };

  const openCustomInput = () => {
    setOpen(false);
    setSearch("");
    setCustomDraft(value?.source === "CUSTOM" ? value.label : "");
    setCustomError(null);
    setCustomMode(true);
  };

  const submitCustom = () => {
    const result = buildCustomJobSectorSelection(customDraft);
    if (!result.ok) {
      setCustomError(result.issues[0]?.message ?? "Geçerli bir sektör adı yazın.");
      return;
    }
    choose(result.selection);
  };

  const moveOptionFocus = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const optionElements = Array.from(
      rootRef.current?.querySelectorAll<HTMLElement>("[data-sector-option='true']") ?? []
    );
    if (!optionElements.length) return;
    event.preventDefault();
    const currentIndex = optionElements.indexOf(document.activeElement as HTMLElement);
    const nextIndex =
      event.key === "ArrowDown"
        ? Math.min(optionElements.length - 1, currentIndex + 1)
        : currentIndex <= 0
          ? optionElements.length - 1
          : currentIndex - 1;
    optionElements[nextIndex]?.focus();
  };

  return (
    <div ref={rootRef} className="relative" data-testid="job-sector-selector">
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label="Sektör seçin"
        aria-controls={listboxId}
        aria-expanded={open}
        aria-required={required}
        aria-invalid={required && !value ? true : undefined}
        onClick={() => {
          setOpen((current) => !current);
          setCustomMode(false);
        }}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-3 rounded-md border border-input bg-background px-3 text-left text-sm shadow-sm",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          !value && "text-muted-foreground"
        )}
      >
        <span className="min-w-0 truncate">
          {value?.label ?? "Sektör seçin veya yazın"}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>

      {open ? (
        <div
          data-testid="job-sector-dropdown"
          className="absolute left-0 top-[calc(100%+6px)] z-50 w-full max-w-[420px] overflow-hidden rounded-md border border-border bg-background p-2 text-foreground shadow-lg"
          onKeyDown={moveOptionFocus}
        >
          <div className="relative mb-2 bg-background">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              ref={searchRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && options.customAction) {
                  event.preventDefault();
                  const result = buildCustomJobSectorSelection(
                    options.customAction.value
                  );
                  if (result.ok) choose(result.selection);
                }
              }}
              placeholder="Sektör ara"
              aria-label="Sektör kataloğunda ara"
              className="pl-8"
            />
          </div>

          <div
            id={listboxId}
            role="listbox"
            className="max-h-80 overflow-y-auto overscroll-contain bg-background"
          >
            {options.profileSelection ? (
              <SectorOptionGroup title="ŞİRKET PROFİLİNİZ">
                <SectorOption
                  selected={sameSelection(value, options.profileSelection)}
                  onSelect={() => choose(options.profileSelection!)}
                  icon={<Building2 className="h-4 w-4" />}
                  label={options.profileSelection.label}
                  description="Şirket profiliniz"
                />
              </SectorOptionGroup>
            ) : null}

            <SectorOptionGroup title="FARKLI BİR SEKTÖR">
              <SectorOption
                selected={false}
                onSelect={openCustomInput}
                icon={<PenLine className="h-4 w-4" />}
                label={options.manualActionLabel}
              />
              {options.customAction ? (
                <SectorOption
                  selected={false}
                  onSelect={() => {
                    const result = buildCustomJobSectorSelection(
                      options.customAction!.value
                    );
                    if (result.ok) choose(result.selection);
                  }}
                  icon={<PenLine className="h-4 w-4" />}
                  label={options.customAction.label}
                />
              ) : null}
            </SectorOptionGroup>

            <SectorOptionGroup title="SEKTÖRLER">
              {options.catalogItems.length ? (
                options.catalogItems.map((item) => {
                  const selection = buildCatalogJobSectorSelection(item.id);
                  if (!selection) return null;
                  return (
                    <SectorOption
                      key={item.id}
                      selected={sameSelection(value, selection)}
                      onSelect={() => choose(selection)}
                      label={item.label}
                    />
                  );
                })
              ) : (
                <p className="px-2 py-3 text-sm text-muted-foreground">
                  Eşleşen katalog sektörü yok.
                </p>
              )}
            </SectorOptionGroup>
          </div>
        </div>
      ) : null}

      {customMode ? (
        <div className="mt-2 space-y-2 border-l-2 border-border pl-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              ref={customRef}
              value={customDraft}
              onChange={(event) => {
                setCustomDraft(event.target.value);
                setCustomError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  submitCustom();
                }
                if (event.key === "Escape") {
                  setCustomMode(false);
                  triggerRef.current?.focus();
                }
              }}
              aria-label="Özel sektör adı"
              aria-invalid={customError ? true : undefined}
              aria-describedby={customError ? `${listboxId}-custom-error` : undefined}
              placeholder="Örn. Denizcilik ve Liman Teknolojileri"
              maxLength={120}
            />
            <Button type="button" onClick={submitCustom}>
              Kullan
            </Button>
          </div>
          {customError ? (
            <p
              id={`${listboxId}-custom-error`}
              role="alert"
              className="text-xs text-red-700 dark:text-red-300"
            >
              {customError}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Bu değer yalnız bu ilanda kullanılır; şirket profilinizi ve sektör
              kataloğunu değiştirmez.
            </p>
          )}
        </div>
      ) : null}

      {value ? (
        <p className="mt-1.5 text-xs text-muted-foreground">
          {value.source === "COMPANY_PROFILE"
            ? "Şirket profilinizden varsayılan olarak seçildi."
            : value.source === "CATALOG"
              ? "NEDWORK sektör kataloğundan seçildi."
              : "Yalnız bu ilan için özel sektör olarak kullanılacak."}
        </p>
      ) : (
        <p className="mt-1.5 text-xs text-red-700 dark:text-red-300">
          Devam etmek için sektör seçin veya yazın.
        </p>
      )}
    </div>
  );
}

function SectorOptionGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="py-1">
      <p className="px-2 py-1 text-[11px] font-semibold text-muted-foreground">
        {title}
      </p>
      <div>{children}</div>
    </div>
  );
}

function SectorOption({
  selected,
  onSelect,
  icon,
  label,
  description,
}: {
  selected: boolean;
  onSelect: () => void;
  icon?: React.ReactNode;
  label: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      data-sector-option="true"
      onClick={onSelect}
      className="flex w-full items-center gap-2 px-2 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
    >
      <span className="flex h-4 w-4 shrink-0 items-center justify-center text-muted-foreground">
        {selected ? <Check className="h-4 w-4 text-emerald-600" /> : icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words">{label}</span>
        {description ? (
          <span className="block text-xs text-muted-foreground">{description}</span>
        ) : null}
      </span>
    </button>
  );
}

function sameSelection(
  left: JobSectorSelection | null,
  right: JobSectorSelection
) {
  return (
    left?.source === right.source &&
    left?.catalogId === right.catalogId &&
    left?.label === right.label
  );
}
