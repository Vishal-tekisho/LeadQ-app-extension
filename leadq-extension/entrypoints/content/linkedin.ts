/**
 * LinkedIn content script â€“ LeadQ
 *
 * Detects the current LinkedIn page type (profile / search / company / other),
 * scrapes the relevant data, and forwards it to the background service worker.
 *
 * Handles SPA navigation via MutationObserver so it stays active across
 * client-side route changes.
 *
 * Imported by the WXT entry-point wrapper at `../content.ts`.
 */

import type { LinkedInPageType, ScrapedPerson, ScrapedCompany } from '@/src/types';

// â”€â”€â”€ DOM helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function text(selector: string, root: Element | Document = document): string {
  return (
    (root.querySelector(selector) as HTMLElement | null)?.innerText?.trim() ?? ''
  );
}

function attr(
  selector: string,
  attribute: string,
  root: Element | Document = document,
): string {
  return (root.querySelector(selector)?.getAttribute(attribute) ?? '').trim();
}

// â”€â”€â”€ Page type detection â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export function detectPageType(): LinkedInPageType {
  const url = location.href;
  if (/^https:\/\/(www\.)?linkedin\.com\/in\//.test(url)) return 'profile';
  if (/^https:\/\/(www\.)?linkedin\.com\/search\//.test(url)) return 'search';
  if (/^https:\/\/(www\.)?linkedin\.com\/company\//.test(url)) return 'company';
  return 'other';
}

// â”€â”€â”€ Profile page scrapers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export function scrapeProfilePerson(): ScrapedPerson {
  const expAnchor =
    document.querySelector('#experience') ??
    document.querySelector('span[id="experience"]');
  let company = '';
  let company_url = '';

  if (expAnchor) {
    const section = expAnchor.closest('section');
    company =
      (
        section?.querySelector(
          '.pvs-entity span[aria-hidden="true"]',
        ) as HTMLElement | null
      )?.innerText?.trim() ?? '';
    const compLink = section?.querySelector(
      'a[href*="/company/"]',
    ) as HTMLAnchorElement | null;
    company_url = compLink?.href?.trim() ?? '';
  }

  // Fallback company detection
  if (!company) {
    company =
      (
        document.querySelector(
          'a[href*="/company/"] .visually-hidden',
        ) as HTMLElement | null
      )?.innerText?.trim() ?? '';
  }

  return {
    id: crypto.randomUUID(),
    name: text('h1.text-heading-xlarge') || '',
    title: text('.text-body-medium.break-words') || '',
    company: company || '',
    company_url: company_url || undefined,
    profile_url: window.location.href,
    profile_image: attr('img.pv-top-card-profile-picture__image', 'src') || undefined,
  };
}

export function scrapeProfileCompany(): ScrapedCompany {
  const expAnchor =
    document.querySelector('#experience') ??
    document.querySelector('span[id="experience"]');
  let company_name = '';
  let company_linkedin_url = '';

  if (expAnchor) {
    const section = expAnchor.closest('section');
    company_name =
      (
        section?.querySelector(
          '.pvs-entity span[aria-hidden="true"]',
        ) as HTMLElement | null
      )?.innerText?.trim() ?? '';
    const compLink = section?.querySelector(
      'a[href*="/company/"]',
    ) as HTMLAnchorElement | null;
    company_linkedin_url = compLink?.href?.trim() ?? '';
  }

  return {
    company_name,
    company_linkedin_url: company_linkedin_url || undefined,
    industry: '',
    employee_count: '',
    about: '',
    website: '',
  };
}

// â”€â”€â”€ Search page scraper â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export function scrapeSearchPeople(): ScrapedPerson[] {
  const items = Array.from(
    document.querySelectorAll<Element>(
      'div.entity-result__item, ul.reusable-search__entity-result-list li',
    ),
  );

  return items
    .map((item): ScrapedPerson => {
      const nameEl = item.querySelector(
        '.entity-result__title-text a span[aria-hidden="true"]',
      ) as HTMLElement | null;
      const name = nameEl?.innerText?.trim() ?? '';

      const rawUrl =
        (
          item.querySelector(
            '.entity-result__title-text a',
          ) as HTMLAnchorElement | null
        )?.getAttribute('href') ?? '';

      // Normalise: strip query params, keep only /in/username path
      const urlMatch = rawUrl.match(/(\/in\/[^/?#]+)/);
      const profile_url = urlMatch
        ? `https://www.linkedin.com${urlMatch[1]}`
        : rawUrl.split('?')[0];

      return {
        id: crypto.randomUUID(),
        name,
        title: text('.entity-result__primary-subtitle', item),
        company: text('.entity-result__secondary-subtitle', item),
        profile_url,
        profile_image:
          attr('img.presence-entity__image', 'src', item) || undefined,
      };
    })
    .filter((p) => p.name.length > 0);
}

// â”€â”€â”€ Company page scraper â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export function scrapeCompanyPage(): ScrapedCompany {
  const aboutFull = text('section.org-about-us-organization-description p');

  const employeeItems = document.querySelectorAll(
    '.org-top-card-summary-info-list__info-item',
  );
  const employee_count =
    (employeeItems[1] as HTMLElement | null)?.innerText?.trim() ?? '';

  return {
    company_name: text('h1.org-top-card-summary__title'),
    industry: text('.org-top-card-summary__industry'),
    employee_count,
    about: aboutFull ? aboutFull.slice(0, 300) : '',
    website:
      attr('a.org-about-us-organization-description__website', 'href') ||
      undefined,
    logo_url:
      attr('img.org-top-card-primary-actions__logo', 'src') || undefined,
  };
}

// â”€â”€â”€ Main init â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function init(): Promise<void> {
  const pageType = detectPageType();

  let personData: ScrapedPerson | undefined;
  let companyData: ScrapedCompany | undefined;
  let peopleList: ScrapedPerson[] = [];

  if (pageType === 'profile') {
    personData = scrapeProfilePerson();
    companyData = scrapeProfileCompany();
  } else if (pageType === 'search') {
    peopleList = scrapeSearchPeople();
  } else if (pageType === 'company') {
    companyData = scrapeCompanyPage();
  }

  chrome.runtime.sendMessage({
    type: 'LINKEDIN_PAGE_DATA',
    payload: { pageType, personData, companyData, peopleList },
  });
}

// â”€â”€â”€ SPA navigation handler â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

let lastUrl = location.href;

new MutationObserver(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    setTimeout(init, 1500); // wait for DOM to settle after route change
  }
}).observe(document.body, { subtree: true, childList: true });

// â”€â”€â”€ Message listener â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
  if (msg.type === 'REQUEST_PAGE_DATA') {
    init().then(() => respond({ success: true }));
    return true;
  }
  if (msg.type === 'PING') {
    respond({ active: true });
    return true;
  }
});

// â”€â”€â”€ LinkedIn Sidebar Panel â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const SIDEBAR_HOST_ID = 'leadq-sidebar-host';

export function injectSidePanel(): void {
  if (document.getElementById(SIDEBAR_HOST_ID)) return;

  import('../../src/components/panels/LinkedInSidePanel.css?inline').then(({ default: css }) => {
    import('react').then((React) => {
      import('react-dom/client').then(({ createRoot }) => {
        import('../../src/components/panels/LinkedInSidePanel').then(({ LinkedInSidePanel }) => {
          const host = document.createElement('div');
          host.id = SIDEBAR_HOST_ID;
          const shadow = host.attachShadow({ mode: 'open' });
          const style = document.createElement('style');
          style.textContent = css;
          shadow.appendChild(style);
          const mountPoint = document.createElement('div');
          shadow.appendChild(mountPoint);
          document.body.appendChild(host);
          createRoot(mountPoint).render(React.createElement(LinkedInSidePanel));
        });
      });
    });
  });
}

// â”€â”€â”€ Bootstrap â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

init();
injectSidePanel();