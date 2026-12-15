import { useEffect, useId, useRef, type ReactNode } from "react";
import { CircleAlert, CircleCheck, CircleMinus, Info, LoaderCircle, type LucideIcon } from "lucide-react";
import { useMedicineCheck } from "@/components/hooks/useMedicineCheck";
import { KitItemDetails } from "@/components/kit/KitItemDetails";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { todayIso } from "@/lib/kit-format";
import { MATCH_LEVEL_TEXTS, MATCH_LEVELS } from "@/lib/match-level";
import { checkVerdict, emptyPacks, expiredPacks, type CheckVerdict } from "@/lib/medicine-check-verdict";
import type { MatchLevel, MedicineCheckItem, MedicineCheckResponse } from "@/types";

interface MedicineCheckResultProps {
  productId: number;
  /** The match level of the check; it picks the verdict texts and the caution. */
  level: MatchLevel;
  /** Called with the full data of the searched medicine once the check has answered. */
  onSearched?: (searched: MedicineCheckResponse["searched"]) => void;
  /** Switches the match level; with it, "Nie masz" offers to search wider. */
  onLevelChange?: (level: MatchLevel) => void;
}

const UNCOMPARABLE =
  "Rejestr nie podaje substancji czynnych tego leku, więc nie dało się sprawdzić leków o podobnym składzie.";

const VERDICT_STYLE: Record<CheckVerdict["kind"], { icon: LucideIcon; className: string }> = {
  variant: { icon: CircleCheck, className: "bg-success text-success-foreground" },
  expired: { icon: CircleAlert, className: "bg-destructive/10 text-destructive" },
  substance: { icon: Info, className: "bg-warning text-warning-foreground" },
  none: { icon: CircleMinus, className: "bg-muted text-foreground" },
};

function Note({ children }: { children: ReactNode }) {
  return <p className="bg-warning text-warning-foreground rounded-md px-3 py-2 text-sm break-words">{children}</p>;
}

function ItemList({ items, today }: { items: MedicineCheckItem[]; today: string }) {
  return (
    <ul className="divide-border min-w-0 divide-y rounded-lg border">
      {items.map((item) => (
        <li key={item.id} className="min-w-0 px-3 py-3">
          <KitItemDetails item={item} today={today} substances={item.substances} />
        </li>
      ))}
    </ul>
  );
}

/** The empty packs of the matching medicines: in the kit, but left out of the verdict. */
function EmptyPacks({ items, today }: { items: MedicineCheckItem[]; today: string }) {
  const headingId = useId();
  if (items.length === 0) {
    return null;
  }
  return (
    <section className="min-w-0 space-y-2" aria-labelledby={headingId}>
      <h3 id={headingId} className="text-foreground text-sm font-semibold">
        Puste opakowania
      </h3>
      <ItemList items={items} today={today} />
    </section>
  );
}

/** The sentence the live region adds after the verdict when matching packs are empty. */
function emptyPacksAnnouncement(count: number) {
  return count > 0 ? `Puste opakowania w apteczce: ${count}` : "";
}

/** The sentence the live region adds after the verdict (and the empty packs) when matching packs are expired. */
function expiredPacksAnnouncement(count: number) {
  return count > 0 ? `Przeterminowane opakowania w apteczce: ${count}` : "";
}

/** Result of checking the picked medicine against the kit: verdict, matching kit items, caution and notes. */
export function MedicineCheckResult({ productId, level, onSearched, onLevelChange }: MedicineCheckResultProps) {
  const { status, result, retry } = useMedicineCheck(productId, level);
  const mainId = useId();
  const extraId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (result) {
      onSearched?.(result.searched);
    }
  }, [result, onSearched]);

  // Announced by the live region below, which stays mounted from the pick on, so the change is read.
  let announcement = "";
  let content: ReactNode;

  if (status === "loading") {
    content = (
      <p className="text-muted-foreground flex items-start gap-1.5 text-sm">
        <LoaderCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 animate-spin motion-reduce:animate-none" />
        <span className="min-w-0">Sprawdzam apteczkę…</span>
      </p>
    );
  } else if (status === "unauthorized" || status === "error" || !result) {
    const unauthorized = status === "unauthorized";
    announcement = unauthorized ? "Sesja wygasła — zaloguj się ponownie" : "Nie udało się sprawdzić apteczki.";
    content = (
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <p className="text-destructive flex items-start gap-1.5 text-sm font-medium break-words">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0">{announcement}</span>
        </p>
        {unauthorized ? (
          <a href="/auth/signin" className={cn(buttonVariants({ variant: "link" }), "h-auto p-0")}>
            Zaloguj się
          </a>
        ) : (
          <Button type="button" variant="outline" size="sm" onClick={retry}>
            Spróbuj ponownie
          </Button>
        )}
      </div>
    );
  } else {
    const today = todayIso();
    const verdict = checkVerdict(result, today);
    // The hook only returns a result of the requested level, so these texts match the verdict.
    const { caution, alsoHeading } = MATCH_LEVEL_TEXTS[result.level];
    const { variants, same } = verdict;
    const { icon: Icon, className } = VERDICT_STYLE[verdict.kind];
    const main = variants.length > 0 ? variants : same;
    const widerLevel = MATCH_LEVELS[MATCH_LEVELS.indexOf(result.level) + 1] as MatchLevel | undefined;
    // The notes carry the safety caveats, so they are announced together with the verdict.
    announcement = [verdict.title, verdict.detail, verdict.caution && caution, verdict.uncomparable && UNCOMPARABLE]
      .filter(Boolean)
      .join(". ");
    const empty = emptyPacks(result);
    announcement = [
      announcement,
      emptyPacksAnnouncement(empty.length),
      expiredPacksAnnouncement(expiredPacks(result, today).length),
    ]
      .filter(Boolean)
      .join(". ");

    content = (
      <div className="min-w-0 space-y-3">
        <div data-verdict className={cn("flex min-w-0 items-start gap-2 rounded-md px-3 py-2", className)}>
          <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0">
            <p className="font-semibold break-words">{verdict.title}</p>
            {verdict.detail && <p className="text-sm break-words">{verdict.detail}</p>}
          </div>
        </div>
        {verdict.kind === "none" && result.comparable && widerLevel && onLevelChange && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full whitespace-normal"
            onClick={() => {
              onLevelChange(widerLevel);
              // The result switches to its loading state and the button unmounts: keep focus inside this block.
              rootRef.current?.focus();
            }}
          >
            {MATCH_LEVEL_TEXTS[widerLevel].widerAction}
          </Button>
        )}
        {verdict.kind === "substance" && <Note>{caution}</Note>}
        {verdict.uncomparable && <Note>{UNCOMPARABLE}</Note>}
        {main.length > 0 && (
          <section className="min-w-0 space-y-2" aria-labelledby={mainId}>
            <h3 id={mainId} className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              W apteczce
            </h3>
            <ItemList items={main} today={today} />
          </section>
        )}
        {variants.length > 0 && same.length > 0 && (
          <section className="min-w-0 space-y-2" aria-labelledby={extraId}>
            <h3 id={extraId} className="text-foreground text-sm font-semibold">
              {alsoHeading}
            </h3>
            <Note>{caution}</Note>
            <ItemList items={same} today={today} />
          </section>
        )}
        <EmptyPacks items={empty} today={today} />
      </div>
    );
  }

  return (
    <div ref={rootRef} tabIndex={-1} className="min-w-0 outline-none">
      {content}
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
