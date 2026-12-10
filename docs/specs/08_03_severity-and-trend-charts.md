# FE-08.03 · Severity and trend charts
Parent: FE-08 · Monitoring dashboard (docs/FRONTEND-SPECS.md) · Sub-spec 03 of 4

**Context:** Two Recharts views of the summary from 08.01.

**Requirements:**
- `SeverityChart` (Recharts bar): open incidents by severity from `openBySeverity` of the `7d` summary, ordered Critical, High, Medium, Low.
- `TrendChart` (Recharts line): `trend` points, reported vs resolved per day, with a 7d/30d toggle (default 7d). The toggle changes only this chart; it reads `useDashboardSummary(range)`. KPIs and the severity chart stay on `7d`.
- `trend.date` is a UTC calendar day and is labelled as that day (no local time zone shift).
- Theme tokens only (severity tokens for bars, brand and operational for the lines), light and dark. Series are also told apart by something other than colour (labels, line style), and each chart has a text alternative.
- Recharts stays out of the initial bundle. Skeletons while loading, inline retry.

**Acceptance Criteria:**
- [ ] All chart inputs trace back to the summary endpoint (narrows the parent's no-aggregates criterion, owned by 08.01)

**Dependencies:** FE-08.01, BE-11

**Files to touch:**
- `src/features/dashboard/SeverityChart.tsx`, `TrendChart.tsx`, `DashboardRoute.tsx`
- `src/test/msw/` (`30d` summary fixture)

**Tests:**
- Severity text alternative lists the four counts in order, including zeros
- Trend defaults to `range=7d`; choosing 30d requests `range=30d` and leaves the KPI values unchanged
- Day labels are the same under a non-UTC time zone
- No horizontal overflow at phone width; build output keeps Recharts out of the main chunk

**Out of scope:**
- MTTA / MTTR trend chart (FE-12)
- Application-by-severity breakdown (`openByApplication`; not asked for by FE-08)
