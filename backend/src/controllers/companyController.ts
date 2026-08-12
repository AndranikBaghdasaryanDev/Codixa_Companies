import * as companyService from '../services/companyService.js';
import * as audit from '../services/auditService.js';
import { validatedQuery } from '../middleware/validate.js';
import { asyncHandler, sendCreated, sendOk } from '../utils/http.js';
import { hasPermission } from '../config/permissions.js';
import type { CompanyListQueryInput } from '../validators/companyValidators.js';

/** Controllers stay thin: read the request, call a service, send the envelope. */

export const listCompanies = asyncHandler(async (req, res) => {
  const query = validatedQuery<CompanyListQueryInput>(req);
  const canSeeEverything = hasPermission(req.auth?.permissions ?? [], 'companies.update');

  const { items, meta } = await companyService.list({
    ...query,
    // Hidden and deleted records are only ever exposed to a caller who could
    // edit them anyway — the flag alone is not enough (§80).
    includeDeleted: Boolean(query.includeDeleted && canSeeEverything),
    includeCandidates: Boolean(query.includeCandidates && canSeeEverything),
  });

  sendOk(res, items, 'Companies retrieved', meta);
});

export const getCompany = asyncHandler(async (req, res) => {
  const company = await companyService.getDetail(String(req.params.idOrSlug));
  sendOk(res, company, 'Company retrieved');
});

export const getFilterOptions = asyncHandler(async (_req, res) => {
  sendOk(res, await companyService.filterOptions(), 'Filter options retrieved');
});

export const createCompany = asyncHandler(async (req, res) => {
  const company = await companyService.create(req.body);
  await audit.record(req, {
    action: 'company.create',
    entityType: 'Company',
    entityId: String(company._id),
    metadata: { name: company.name },
  });
  sendCreated(res, company, 'Company created');
});

export const updateCompany = asyncHandler(async (req, res) => {
  const company = await companyService.update(String(req.params.id), req.body);
  await audit.record(req, {
    action: 'company.update',
    entityType: 'Company',
    entityId: String(req.params.id),
    metadata: { fields: Object.keys(req.body ?? {}) },
  });
  sendOk(res, company, 'Company updated');
});

export const deleteCompany = asyncHandler(async (req, res) => {
  // Soft delete by default (§14) — the record stays recoverable.
  const company = await companyService.softDelete(String(req.params.id));
  await audit.record(req, {
    action: 'company.delete',
    entityType: 'Company',
    entityId: String(req.params.id),
    metadata: { name: company.name, mode: 'soft' },
  });
  sendOk(res, { id: req.params.id }, 'Company deleted');
});

export const restoreCompany = asyncHandler(async (req, res) => {
  const company = await companyService.restore(String(req.params.id));
  await audit.record(req, {
    action: 'company.restore',
    entityType: 'Company',
    entityId: String(req.params.id),
    metadata: { name: company.name },
  });
  sendOk(res, company, 'Company restored');
});
