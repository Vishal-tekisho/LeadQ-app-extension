import React from 'react';
import { useLeadQStore } from '@/src/store/useLeadQStore';

export function CompanyTab() {
  const pageType = useLeadQStore((s) => s.linkedInPageType);
  const companyData = useLeadQStore((s) => s.linkedInCompanyData) as Record<string, unknown> | null;
  const peopleList = useLeadQStore((s) => s.linkedInPeopleList);

  if (companyData) {
    const companyName = String(companyData.company_name ?? 'Unknown company');
    const industry = String(companyData.industry ?? '');
    const employeeCount = String(companyData.employee_count ?? '');
    const website = String(companyData.website ?? '');
    const linkedin = String(companyData.company_linkedin_url ?? '');

    return (
      <div className="p-3 text-white">
        <div className="rounded-lg border border-gray-700 bg-gray-800 p-3 space-y-2">
          <h3 className="text-sm font-semibold">{companyName}</h3>

          {(industry || employeeCount) && (
            <p className="text-xs text-gray-400">
              {[industry, employeeCount].filter(Boolean).join(' | ')}
            </p>
          )}

          {website && (
            <a
              href={website}
              target="_blank"
              rel="noreferrer"
              className="block truncate text-xs text-green-400 hover:text-green-300"
            >
              {website}
            </a>
          )}

          {linkedin && (
            <a
              href={linkedin}
              target="_blank"
              rel="noreferrer"
              className="block truncate text-[11px] text-gray-400 hover:text-gray-300"
            >
              LinkedIn page
            </a>
          )}
        </div>
      </div>
    );
  }

  if (pageType === 'search') {
    return (
      <div className="p-3 text-xs text-gray-300">
        <p className="rounded border border-gray-700 bg-gray-800 p-3">
          Search page detected with {peopleList.length} people. Open a company page to view company details.
        </p>
      </div>
    );
  }

  return (
    <div className="p-3 text-xs text-gray-400">
      Open a LinkedIn company page to see company details.
    </div>
  );
}

export default CompanyTab;
