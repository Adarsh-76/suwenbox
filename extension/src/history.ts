import type { PageReport } from './scanner.js'

export function retainReports(
  reports: unknown,
  latest: PageReport,
  retentionDays: number,
  now = Date.now(),
): PageReport[] {
  const days = [7, 30, 90].includes(retentionDays) ? retentionDays : 30
  const cutoff = now - days * 24 * 60 * 60 * 1000
  const existing = Array.isArray(reports)
    ? reports.filter(isPageReport).filter((report) => Date.parse(report.scannedAt) >= cutoff)
    : []
  return [latest, ...existing].slice(0, 50)
}

export function pruneReports(reports: unknown, retentionDays: number, now = Date.now()): PageReport[] {
  const days = [7, 30, 90].includes(retentionDays) ? retentionDays : 30
  const cutoff = now - days * 24 * 60 * 60 * 1000
  return Array.isArray(reports)
    ? reports.filter(isPageReport).filter((report) => Date.parse(report.scannedAt) >= cutoff).slice(0, 50)
    : []
}

export function isPageReport(value: unknown): value is PageReport {
  if (!value || typeof value !== 'object') return false
  const report = value as Partial<PageReport>
  return typeof report.domain === 'string'
    && typeof report.registrableDomain === 'string'
    && typeof report.scannedAt === 'string'
    && Number.isFinite(Date.parse(report.scannedAt))
    && Number.isFinite(report.totalResources)
    && Array.isArray(report.domains)
    && report.domains.every((item) =>
      item && typeof item.domain === 'string'
      && typeof item.registrableDomain === 'string'
      && ['first-party', 'known-tracker', 'other-third-party'].includes(item.kind)
      && Number.isFinite(item.count)
      && Number.isFinite(item.potentialPixelCount)
      && ['analytics', 'advertising', 'social', 'tracking', 'font', 'cdn', 'script', 'frame', 'image', 'other'].includes(item.category)
      && item.typeCounts !== null && typeof item.typeCounts === 'object'
      && Object.values(item.typeCounts).every((count) => Number.isFinite(count)))
}
