import {
  rhinoVersionValues,
  toggleFilter,
  type ControlState,
  type HostFilter,
  type PlatformFilter,
  type RhinoVersionFilter,
} from "../../catalog/query";
import type { Owner } from "../../catalog/types";

interface FilterPanelProps {
  controls: ControlState;
  owners: readonly Owner[];
  onUpdate: (patch: Partial<ControlState>, history?: "push" | "replace") => void;
  onReset: () => void;
}

interface FilterOption<T> {
  label: string;
  icon: string;
  value: T;
}

const platforms: FilterOption<PlatformFilter>[] = [
  { label: "Windows", icon: "/icons/win.svg", value: "windows" },
  { label: "macOS", icon: "/icons/mac.svg", value: "macos" },
];

const versions: FilterOption<RhinoVersionFilter>[] = rhinoVersionValues.map((version) => ({
  label: `Rhino ${version}`,
  icon: `/icons/rhino${version}.png`,
  value: version,
}));

const hosts: FilterOption<HostFilter>[] = [
  { label: "Rhino plugin", icon: "/icons/rhp.png", value: "rhino" },
  { label: "Grasshopper", icon: "/icons/gha.png", value: "grasshopper" },
];

export function FilterPanel({ controls, owners, onUpdate, onReset }: FilterPanelProps) {
  return (
    <div className="space-y-5">
      <label className="block text-sm font-medium text-gray-900">
        Search
        <input
          type="search"
          value={controls.search}
          onChange={(event) => onUpdate({ search: event.currentTarget.value }, "replace")}
          placeholder="Name, author or keyword"
          className="mt-1.5 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 font-normal placeholder:text-gray-400"
        />
      </label>

      <label className="block text-sm font-medium text-gray-900">
        Publisher
        <select
          value={controls.owner?.toString() ?? ""}
          onChange={(event) => {
            const value = event.currentTarget.value;
            onUpdate({ owner: value === "" ? undefined : Number(value) });
          }}
          className="mt-1.5 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 font-normal"
        >
          <option value="">All publishers</option>
          {owners.map((owner) => (
            <option value={owner.id} key={owner.id}>
              {owner.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm font-medium text-gray-900">
        Sort by
        <select
          value={controls.sort}
          onChange={(event) =>
            onUpdate({ sort: event.currentTarget.value === "updated" ? "updated" : "downloads" })
          }
          className="mt-1.5 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 font-normal"
        >
          <option value="downloads">Downloads</option>
          <option value="updated">Last updated</option>
        </select>
      </label>

      <FilterGroup
        legend="Platform"
        options={platforms}
        selected={controls.platforms}
        onToggle={(value, enabled) =>
          onUpdate({ platforms: toggleFilter(controls.platforms, value, enabled) })
        }
      />
      <FilterGroup
        legend="Rhino version"
        options={versions}
        selected={controls.rhinoVersions}
        onToggle={(value, enabled) =>
          onUpdate({ rhinoVersions: toggleFilter(controls.rhinoVersions, value, enabled) })
        }
      />
      <FilterGroup
        legend="Package type"
        options={hosts}
        selected={controls.hosts}
        onToggle={(value, enabled) =>
          onUpdate({ hosts: toggleFilter(controls.hosts, value, enabled) })
        }
      />

      <button
        type="button"
        onClick={onReset}
        className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50"
      >
        Reset filters
      </button>
    </div>
  );
}

interface FilterGroupProps<T> {
  legend: string;
  options: FilterOption<T>[];
  selected: readonly T[];
  onToggle: (value: T, enabled: boolean) => void;
}

function FilterGroup<T extends string | number>({
  legend,
  options,
  selected,
  onToggle,
}: FilterGroupProps<T>) {
  return (
    <fieldset className="border-t border-gray-200 pt-4">
      <legend className="mb-2 pr-3 text-xs font-semibold tracking-wide text-gray-500 uppercase">
        {legend}
      </legend>
      <div className="space-y-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="grid cursor-pointer grid-cols-[1.25rem_1fr_auto] items-center gap-2 text-sm text-gray-800"
          >
            <img src={option.icon} alt="" className="h-5 w-5 object-contain" />
            {option.label}
            <input
              type="checkbox"
              role="switch"
              checked={selected.includes(option.value)}
              onChange={(event) => onToggle(option.value, event.currentTarget.checked)}
              className="h-5 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-gray-200 p-0.5 transition-colors after:block after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition-transform after:content-[''] checked:bg-gray-900 checked:after:translate-x-6 focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:ring-offset-2 focus-visible:outline-none"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
