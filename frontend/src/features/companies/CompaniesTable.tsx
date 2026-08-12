'use client';

import Link from 'next/link';
import {
  Badge,
  CategoryBadge,
  CompanyAvatar,
  Empty,
  StatusBadge,
  TableShell,
  Td,
  Th,
  Tr,
} from '@/components/ui/primitives';
import { useT } from '@/i18n/I18nProvider';
import type { Company } from '@/types';

/**
 * §17 — the company column carries the weight: logo, name, and the one piece of
 * identifying detail underneath. Everything else in the row is deliberately
 * lighter, so the eye runs down the first column and only stops sideways when
 * something is being compared.
 */
function CompanyName({ company }: { company: Company }) {
  const secondary = company.website
    ? company.website.replace(/^https?:\/\//, '')
    : company.externalIds.staffAm
      ? `staff.am/${company.externalIds.staffAm}`
      : null;

  return (
    <div className="flex min-w-0 items-center gap-3">
      <CompanyAvatar name={company.name} logo={company.logo} />
      <div className="min-w-0">
        <Link
          href={`/companies/${company.slug}`}
          className="block truncate font-medium text-text transition-colors hover:text-secondary-600"
        >
          {company.name}
        </Link>
        <p className="truncate text-xs text-text-faint">{secondary ?? '—'}</p>
      </div>
    </div>
  );
}

function Categories({ company }: { company: Company }) {
  if (company.categories.length === 0) return <Empty />;
  const [first, ...rest] = company.categories;
  return (
    <div className="flex flex-wrap items-center gap-1">
      <CategoryBadge name={first!.name} />
      {rest.length > 0 && (
        <Badge tone="outline" title={rest.map((category) => category.name).join(', ')}>
          +{rest.length}
        </Badge>
      )}
    </div>
  );
}

/** Contact reachability is a two-state fact per channel, so it reads as icons. */
function Contact({ company }: { company: Company }) {
  const hasEmail = company.emails.length > 0;
  const hasPhone = company.phones.length > 0;
  if (!hasEmail && !hasPhone) return <Empty />;

  return (
    <div className="flex items-center gap-1.5 text-text-muted">
      {hasEmail && (
        <span title={company.emails[0]} className="text-secondary-600">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-4">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="m3 7 9 6 9-6" />
          </svg>
          <span className="sr-only">Has email</span>
        </span>
      )}
      {hasPhone && (
        <span title={company.phones[0]} className="text-primary-700">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-4">
            <path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1Z" />
          </svg>
          <span className="sr-only">Has phone</span>
        </span>
      )}
    </div>
  );
}

export function CompaniesTable({ companies }: { companies: Company[] }) {
  const t = useT();

  return (
    <>
      {/* Desktop: a real data table (§16) */}
      <div className="hidden md:block">
        <TableShell>
          <thead>
            <tr>
              <Th>{t('companies.colCompany')}</Th>
              <Th>{t('companies.colCategories')}</Th>
              <Th>{t('companies.colSector')}</Th>
              <Th>{t('companies.colLocation')}</Th>
              <Th>{t('companies.colContact')}</Th>
              <Th align="right">{t('companies.colStatus')}</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {companies.map((company) => (
              <Tr key={company._id}>
                <Td className="max-w-[280px]">
                  <CompanyName company={company} />
                </Td>
                <Td>
                  <Categories company={company} />
                </Td>
                <Td className="max-w-[180px] truncate text-text-muted">
                  {company.rawSector ?? <Empty />}
                </Td>
                <Td className="text-text-muted">{company.cities.join(', ') || <Empty />}</Td>
                <Td>
                  <Contact company={company} />
                </Td>
                <Td align="right">
                  <StatusBadge status={company.status} />
                </Td>
              </Tr>
            ))}
          </tbody>
        </TableShell>
      </div>

      {/* Mobile: cards, not a horizontally scrolling table (§53) */}
      <ul className="divide-y divide-border md:hidden">
        {companies.map((company) => (
          <li key={company._id}>
            <Link
              href={`/companies/${company.slug}`}
              className="block px-4 py-3.5 transition-colors active:bg-surface-muted"
            >
              <CompanyName company={company} />
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <Categories company={company} />
                {company.cities[0] && <Badge tone="outline">{company.cities[0]}</Badge>}
                {company.status !== 'active' && <StatusBadge status={company.status} />}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
