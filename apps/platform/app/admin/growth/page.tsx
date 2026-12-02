
// @ts-nocheck
import {
  getOverview,
  getRevenueSeries,
  fmtKES,
  fmtNum,
  fmtPct,
} from "@/lib/queries";

import { Card, Stat } from "@/components/ui";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";

/**
 * Admin growth console.
 * Displays platform growth, revenue trends,
 * user acquisition and credit performance.
 */
export default async function AdminGrowthPage() {
  const [d, series] = await Promise.all([
    getOverview(),
    getRevenueSeries(30),
  ]);

  const roleData = [
    { name: "SMEs", value: d.smeCount },
    { name: "Customers", value: d.customerCount },
    { name: "Suppliers", value: d.supplierCount },
  ];

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div>
        <h1 className="text-xl font-semibold text-ink-900">
          Growth
        </h1>
        <p className="mt-0.5 text-sm text-ink-500">
          Platform growth and revenue trends
        </p>
      </div>

      {/* Growth statistics */}
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <Stat
          label="Revenue (30d)"
          value={fmtKES(d.revenue30)}
          tone="brand"
          hint={
            d.revenueGrowth === null
              ? "No prior period"
              : `${d.revenueGrowth >= 0 ? "+" : ""}${fmtPct(
                  Math.abs(d.revenueGrowth)
                )} vs previous 30d`
          }
        />

        <Stat label="Businesses" value={fmtNum(d.smeCount)} />
        <Stat label="Customers" value={fmtNum(d.customerCount)} />
        <Stat label="Suppliers" value={fmtNum(d.supplierCount)} />
      </div>

      {/* Revenue trend */}
      <Card>
        <div className="border-b border-ink-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-ink-900">
            Revenue trend (30 days)
          </h2>
          <p className="mt-0.5 text-xs text-ink-500">
            Daily sales revenue from completed transactions
          </p>
        </div>

        <div className="p-5">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={series}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis dataKey="label" />
              <YAxis />
              <Tooltip />

              <Line
                type="monotone"
                dataKey="revenue"
                stroke="#059669"
                strokeWidth={2}
                dot={{ fill: "#059669" }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Platform analytics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

        {/* User growth */}
        <Card>
          <div className="border-b border-ink-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-ink-900">
              User growth by role
            </h2>
            <p className="mt-0.5 text-xs text-ink-500">
              Active accounts by role on the platform
            </p>
          </div>

          <div className="p-5">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={roleData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />

                <Bar
                  dataKey="value"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Outstanding credit */}
        <Card>
          <div className="border-b border-ink-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-ink-900">
              Outstanding credit
            </h2>
            <p className="mt-0.5 text-xs text-ink-500">
              Loan principal not yet repaid
            </p>
          </div>

          <div className="p-5">
            <Stat
              label="Outstanding"
              value={fmtKES(d.outstanding)}
              tone="warning"
            />

            <Stat
              label="Repayment rate"
              value={fmtPct(d.repaymentRate)}
              hint={
                d.repaymentRate >= 0.8
                  ? "Healthy"
                  : "Needs attention"
              }
            />
          </div>
        </Card>

        {/* Credit desk */}
        <Card>
          <div className="border-b border-ink-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-ink-900">
              Credit desk
            </h2>
            <p className="mt-0.5 text-xs text-ink-500">
              Loan applications awaiting your review
            </p>
          </div>

          <div className="p-5">
            <Stat
              label="Pending review"
              value={fmtNum(d.pendingLoans.length)}
              tone="warning"
            />

            <Stat
              label="Total loans"
              value={fmtNum(d.loanCount)}
            />
          </div>
        </Card>

      </div>
    </div>
  );
}
