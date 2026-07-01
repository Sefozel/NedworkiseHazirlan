import Link from "next/link";

export function AdminPagination({
  page,
  pageCount,
  basePath,
  searchParams,
}: {
  page: number;
  pageCount: number;
  basePath: string;
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const previous = Math.max(1, page - 1);
  const next = Math.min(pageCount, page + 1);
  return (
    <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm">
      <span className="text-muted-foreground">
        Sayfa {page} / {pageCount}
      </span>
      <div className="flex items-center gap-2">
        <Link
          href={hrefFor(basePath, searchParams, previous)}
          className="rounded-md border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground"
        >
          Önceki
        </Link>
        <Link
          href={hrefFor(basePath, searchParams, next)}
          className="rounded-md border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground"
        >
          Sonraki
        </Link>
      </div>
    </div>
  );
}

function hrefFor(
  basePath: string,
  searchParams: Record<string, string | string[] | undefined> | undefined,
  page: number
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams ?? {})) {
    if (key === "page") continue;
    const single = Array.isArray(value) ? value[0] : value;
    if (single) params.set(key, single);
  }
  params.set("page", String(page));
  return `${basePath}?${params.toString()}`;
}
