import React from 'react';
import { useLeadQStore } from '@/src/store/useLeadQStore';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return (parts[0]?.[0] ?? '?').toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function PersonTab() {
  const pageType = useLeadQStore((s) => s.linkedInPageType);
  const personData = useLeadQStore((s) => s.linkedInPersonData) as Record<string, unknown> | null;
  const peopleList = useLeadQStore((s) => s.linkedInPeopleList) as Array<Record<string, unknown>>;
  const selectedPeopleUrls = useLeadQStore((s) => s.selectedPeopleUrls);
  const togglePersonSelection = useLeadQStore((s) => s.togglePersonSelection);
  const selectAllPeople = useLeadQStore((s) => s.selectAllPeople);
  const deselectAllPeople = useLeadQStore((s) => s.deselectAllPeople);

  if (pageType === 'profile' && personData) {
    const name = String(personData.name ?? 'Unknown person');
    const title = String(personData.title ?? '');
    const location = String(personData.location ?? '');
    const image = typeof personData.profile_image === 'string' ? personData.profile_image : '';

    return (
      <div className="p-3 text-white">
        <div className="rounded-lg border border-gray-700 bg-gray-800 p-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-gray-600 text-xs font-semibold flex items-center justify-center">
              {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : initials(name)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{name}</p>
              {title && <p className="truncate text-xs text-gray-400">{title}</p>}
              {location && <p className="truncate text-[11px] text-gray-500">{location}</p>}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (pageType === 'search') {
    return (
      <div className="p-3 text-white">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs text-gray-400">{peopleList.length} people on this page</span>
          <div className="flex items-center gap-2 text-[11px]">
            <button onClick={selectAllPeople} className="text-green-400 hover:text-green-300" type="button">
              Select all
            </button>
            <button onClick={deselectAllPeople} className="text-gray-400 hover:text-gray-300" type="button">
              Clear
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {peopleList.length === 0 && (
            <p className="rounded border border-gray-700 bg-gray-800 p-3 text-xs text-gray-400">
              No people were detected on this search page.
            </p>
          )}

          {peopleList.map((person, idx) => {
            const name = String(person.name ?? `Person ${idx + 1}`);
            const title = String(person.title ?? '');
            const profileUrl = String(person.profile_url ?? '');
            const checked = profileUrl ? selectedPeopleUrls.includes(profileUrl) : false;

            return (
              <label
                key={profileUrl || `${name}-${idx}`}
                className="flex cursor-pointer items-start gap-2 rounded border border-gray-700 bg-gray-800 p-2"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!profileUrl}
                  onChange={() => profileUrl && togglePersonSelection(profileUrl)}
                  className="mt-0.5"
                />
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium text-white">{name}</span>
                  {title && <span className="block truncate text-[11px] text-gray-400">{title}</span>}
                </span>
              </label>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 text-xs text-gray-400">
      Open a LinkedIn profile or search results page to see person details.
    </div>
  );
}

export default PersonTab;
