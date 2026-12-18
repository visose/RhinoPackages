import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { compatibilityOptions } from "../catalog/compatibility";
import { countPackages, searchKey } from "../catalog/filter";
import { packageCount } from "../catalog/format";
import { emptyFilters, toggleFilter, type ControlState, type Filters } from "../catalog/query";
import type { Owner, Package } from "../catalog/types";
import { Footer } from "./Footer";
import { CompatibilityIcon, Icon } from "./Icons";

const groups = [
  ["platforms", "Platform"],
  ["rhinoVersions", "Rhino version"],
  ["hosts", "Package type"],
] as const;

const releaseFilters = [
  {
    key: "targeted",
    label: "Targeted only",
    title: "Only show builds tagged for the selected Rhino versions",
    icon: "target",
  },
  { key: "stable", label: "Stable only", title: "Exclude pre-release builds", icon: "tag" },
] as const;

export function activeFilters(controls: Filters, owners: Owner[]) {
  const active: { label: string; icon: ReactNode; remove: Partial<Filters> }[] = [];
  for (const { key, value, label } of compatibilityOptions) {
    const selected: readonly (string | number)[] = controls[key];
    if (selected.includes(value))
      active.push({
        label,
        icon: <CompatibilityIcon value={value} />,
        remove: { [key]: toggleFilter(selected, value) },
      });
  }
  if (controls.owner !== undefined) {
    const owner = owners.find((item) => item.id === controls.owner);
    active.push({
      label: owner?.name ?? "Unknown publisher",
      icon: <Icon name="publisher" className="size-5" />,
      remove: { owner: undefined },
    });
  }
  for (const { key, label, icon } of releaseFilters) {
    if (controls[key])
      active.push({
        label,
        icon: <Icon name={icon} className="size-5" />,
        remove: { [key]: undefined },
      });
  }
  return active;
}

export function ClearFilters({ disabled, onClick }: { disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" disabled={disabled} className="clear-filters" onClick={onClick}>
      <Icon name="reset" className="size-5" /> Clear filters
    </button>
  );
}

export function FilterPanel({
  controls,
  owners,
  update,
  disabled,
}: {
  controls: Filters;
  owners: Owner[];
  update: (patch: Partial<Filters>) => void;
  disabled?: boolean;
}) {
  return (
    <div className="filters grid gap-3 inert:opacity-50 lg:gap-5" inert={disabled}>
      <PublisherPicker
        owners={owners}
        selectedId={controls.owner}
        onSelect={(owner) => update({ owner })}
      />
      {groups.map(([key, heading]) => {
        const selected: readonly (string | number)[] = controls[key];
        return (
          <fieldset key={key}>
            <legend>{heading}</legend>
            {compatibilityOptions
              .filter((item) => item.key === key)
              .map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  className="filter-choice"
                  aria-label={label}
                  title={label}
                  aria-pressed={selected.includes(value)}
                  onClick={() => update({ [key]: toggleFilter(selected, value) })}
                >
                  <CompatibilityIcon value={value} />
                  {typeof value !== "number" && (value === "rhino" ? "Rhino" : label)}
                </button>
              ))}
          </fieldset>
        );
      })}
      <fieldset>
        <legend>Release filters</legend>
        {releaseFilters.map(({ key, label, title, icon }) => (
          <button
            key={key}
            type="button"
            className="filter-choice"
            title={title}
            aria-pressed={!!controls[key]}
            onClick={() => update({ [key]: controls[key] ? undefined : true })}
          >
            <Icon name={icon} className="size-5" />
            {label}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

export function FilterDialog({
  controls: applied,
  owners,
  packages,
  onApply,
  onClose,
}: {
  controls: ControlState;
  owners: Owner[];
  packages: Package[];
  onApply: (controls: ControlState) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [controls, setControls] = useState(applied);
  const total = countPackages(packages, controls);
  const canClear = activeFilters(controls, owners).length > 0;
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function update(patch: Partial<Filters>) {
    setControls({ ...controls, ...patch });
  }
  return (
    <dialog
      ref={ref}
      aria-label="Filters"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="bg-surface max-h-[94dvh] w-[90%] max-w-[25rem] scroll-py-24 rounded-2xl shadow-xl max-[450px]:mt-auto max-[450px]:mb-0 max-[450px]:w-full max-[450px]:rounded-b-none"
    >
      <header className="border-line bg-surface sticky top-0 z-10 flex items-center gap-3 border-b px-4 py-3 sm:px-6">
        <h2 className="text-xl font-semibold tracking-tight">Filters</h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="icon-button text-muted hover:text-ink ml-auto"
        >
          <Icon name="close" className="size-5" />
        </button>
      </header>
      <div className="space-y-2 px-4 py-3 sm:px-6">
        <FilterPanel controls={controls} owners={owners} update={update} />
        <Footer sidebar />
      </div>
      <div className="border-line bg-surface sticky bottom-0 flex items-center gap-2 border-t px-3 py-4 sm:px-6">
        <ClearFilters disabled={!canClear} onClick={() => update(emptyFilters)} />
        <button
          className="primary disabled:text-muted disabled:bg-control min-h-11 flex-1 px-2 disabled:opacity-100"
          type="button"
          disabled={total === 0 && canClear}
          onClick={() => onApply(controls)}
        >
          <span aria-live="polite">
            {total > 0 ? "Show " + packageCount(total) : canClear ? "No matches" : "Apply filters"}
          </span>
        </button>
      </div>
    </dialog>
  );
}

const publisherBatch = 32;

function PublisherPicker({
  owners,
  selectedId,
  onSelect,
}: {
  owners: Owner[];
  selectedId?: number;
  onSelect: (owner?: number) => void;
}) {
  const picker = useRef<HTMLDetailsElement>(null);
  const [filter, setFilter] = useState<string>();
  const [limit, setLimit] = useState(publisherBatch);
  const selected = owners.find((item) => item.id === selectedId);
  const query = searchKey(filter?.trim() ?? "");
  const matches = query ? owners.filter((item) => searchKey(item.name).includes(query)) : owners;

  const open = filter !== undefined;
  useEffect(() => {
    if (!open) return;
    function dismiss(event: Event) {
      const details = picker.current;
      if (details && event.target instanceof Node && !details.contains(event.target))
        details.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);

  function close() {
    const details = picker.current;
    if (!details) return;
    details.open = false;
    details.querySelector("summary")?.focus();
  }

  function choose(owner?: number) {
    close();
    onSelect(owner);
  }

  return (
    <details
      ref={picker}
      className="group relative min-w-0"
      onToggle={(event) => {
        setLimit(publisherBatch);
        setFilter(event.currentTarget.open ? "" : undefined);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.preventDefault();
          close();
        }
      }}
    >
      <summary className="picker w-full px-2.5">
        <Icon name="publisher" className="text-muted size-5" />
        <span className="truncate">
          {selectedId === undefined ? "All publishers" : (selected?.name ?? "Unknown publisher")}
        </span>
        <Icon
          name="down"
          className="text-muted ml-auto group-open:rotate-180 motion-safe:transition-transform"
        />
      </summary>
      {open && (
        <div className="menu absolute inset-x-0 top-full z-1 mt-1.5">
          <input
            autoFocus
            type="search"
            value={filter}
            onFocus={(event) => event.currentTarget.scrollIntoView({ block: "nearest" })}
            onChange={(event) => {
              setLimit(publisherBatch);
              setFilter(event.currentTarget.value);
            }}
            aria-label="Find publisher"
            placeholder="Find publisher"
            className="bg-canvas w-full rounded-lg px-3 py-2.5 text-base lg:text-sm"
          />
          <div
            key={query}
            className="mt-1 max-h-40 overflow-y-auto"
            onScroll={({ currentTarget: list }) => {
              if (
                limit < matches.length &&
                list.scrollHeight - list.scrollTop - list.clientHeight < 100
              )
                setLimit(limit + publisherBatch);
            }}
          >
            {matches.length === 0 && <p className="text-muted p-2">No publishers found</p>}
            {selectedId !== undefined && !query && (
              <button
                type="button"
                className="link w-full px-2 py-1.5 text-left"
                onClick={() => choose()}
              >
                All publishers
              </button>
            )}
            {matches.slice(0, limit).map((owner) => (
              <button
                key={owner.id}
                aria-pressed={owner.id === selectedId}
                className="hover:bg-control aria-pressed:bg-control w-full rounded-lg px-3 py-2.5 text-left wrap-anywhere aria-pressed:font-semibold"
                type="button"
                onClick={() => choose(owner.id)}
              >
                {owner.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </details>
  );
}
