import { useMemo } from 'react';
import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AnalyticsEventRecord, OrderRecord, VisitorDeviceRecord } from '../../../shared/types';
import {
  formatDateKeyLagos,
  formatRelativeTime,
  formatTimestamp,
  timestampToMs,
} from '../../lib/format';

interface AdminAnalyticsTabProps {
  events: AnalyticsEventRecord[];
  visitorDevices: VisitorDeviceRecord[];
  orders: OrderRecord[];
  nowMs: number;
}

function DeviceTypeIcon({ category }: { category: 'Mobile' | 'Tablet' | 'Desktop' }) {
  if (category === 'Mobile') return <Smartphone className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />;
  if (category === 'Tablet') return <Tablet className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />;
  return <Monitor className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />;
}

export function AdminAnalyticsTab({
  events,
  visitorDevices,
  orders,
  nowMs,
}: AdminAnalyticsTabProps) {
  const stats = useMemo(() => {
    const sessions = new Set<string>();
    const pageCounts: Record<string, number> = {};
    const productViews: Record<string, { name: string; count: number }> = {};
    const dailyMap: Record<string, number> = {};

    let pageViews = 0;
    let prodViews = 0;
    let cartAdds = 0;
    let checkouts = 0;

    for (const ev of events) {
      if (ev.sessionId) sessions.add(ev.sessionId);
      if (ev.eventType === 'page_view') {
        pageViews += 1;
        pageCounts[ev.pagePath || '/'] = (pageCounts[ev.pagePath || '/'] || 0) + 1;
      } else if (ev.eventType === 'product_view') {
        prodViews += 1;
        if (ev.productId) {
          productViews[ev.productId] = {
            name: ev.productName || ev.productId,
            count: (productViews[ev.productId]?.count || 0) + 1,
          };
        }
      } else if (ev.eventType === 'add_to_cart') {
        cartAdds += 1;
      } else if (ev.eventType === 'checkout_start') {
        checkouts += 1;
      }

      const ms = timestampToMs(ev.createdAt);
      if (ms > 0) {
        const day = formatDateKeyLagos(ms).slice(5, 10);
        dailyMap[day] = (dailyMap[day] || 0) + 1;
      }
    }

    // Count devices / browsers / OS strictly by UNIQUE device so repeat visits never inflate counts
    const deviceCounts: Record<string, number> = {};
    const browserCounts: Record<string, number> = {};
    const osCounts: Record<string, number> = {};

    if (visitorDevices.length > 0) {
      for (const dev of visitorDevices) {
        if (dev.deviceCategory) {
          deviceCounts[dev.deviceCategory] = (deviceCounts[dev.deviceCategory] || 0) + 1;
        }
        if (dev.browserCategory) {
          browserCounts[dev.browserCategory] = (browserCounts[dev.browserCategory] || 0) + 1;
        }
        if (dev.osCategory) {
          osCounts[dev.osCategory] = (osCounts[dev.osCategory] || 0) + 1;
        }
      }
    } else {
      const seenSessions = new Set<string>();
      for (const ev of events) {
        const key = ev.sessionId || ev.id || '';
        if (!key || seenSessions.has(key)) continue;
        seenSessions.add(key);
        if (ev.deviceCategory) {
          deviceCounts[ev.deviceCategory] = (deviceCounts[ev.deviceCategory] || 0) + 1;
        }
        if (ev.browserCategory) {
          browserCounts[ev.browserCategory] = (browserCounts[ev.browserCategory] || 0) + 1;
        }
        if (ev.osCategory) {
          osCounts[ev.osCategory] = (osCounts[ev.osCategory] || 0) + 1;
        }
      }
    }

    const activeNowCount = visitorDevices.filter((d) => {
      const ms = timestampToMs(d.lastSeenAt);
      return ms > 0 && nowMs - ms <= 5 * 60 * 1000;
    }).length;

    const returningDevicesCount = visitorDevices.filter((d) => (d.visitCount || 1) > 1).length;

    const trend = Object.entries(dailyMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([date, visits]) => ({ date, visits }));

    return {
      uniqueDevices: visitorDevices.length,
      activeNowCount,
      returningDevicesCount,
      totalVisits: pageViews,
      uniqueSessions: sessions.size,
      prodViews,
      cartAdds,
      checkouts,
      submittedOrders: orders.length,
      popularProducts: Object.values(productViews).sort((a, b) => b.count - a.count).slice(0, 6),
      topPages: Object.entries(pageCounts).sort((a, b) => b[1] - a[1]).slice(0, 6),
      devices: Object.entries(deviceCounts).sort((a, b) => b[1] - a[1]),
      browsers: Object.entries(browserCounts).sort((a, b) => b[1] - a[1]),
      operatingSystems: Object.entries(osCounts).sort((a, b) => b[1] - a[1]),
      trend,
    };
  }, [events, visitorDevices, orders, nowMs]);

  const kpis = [
    { label: 'Unique Devices', value: stats.uniqueDevices, accent: 'text-[#D4AF37]' },
    { label: 'Active Now (5m)', value: stats.activeNowCount, accent: 'text-[#89D6A5]' },
    { label: 'Returning Devices', value: stats.returningDevicesCount, accent: 'text-[#E8CF87]' },
    { label: 'Total Page Views', value: stats.totalVisits, accent: 'text-[#F5F3EE]' },
    { label: 'Add-to-Bag Events', value: stats.cartAdds, accent: 'text-[#F5F3EE]' },
    { label: 'Submitted Orders', value: stats.submittedOrders, accent: 'text-[#F5F3EE]' },
  ];

  return (
    <div className="space-y-8">
      <div className="p-4 border border-[#D4AF37]/25 bg-[#D4AF37]/6 text-xs text-[#E8CF87] leading-relaxed">
        <strong>Deduplicated Real-Time Tracking:</strong> Every unique phone, tablet, or computer is
        counted <strong>once</strong> under Unique Devices. Repeat visits or page refreshes from the
        same device update its <em>Last Active</em> timestamp immediately in Africa/Lagos (WAT)
        time instead of counting it as a new visitor.
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {kpis.map((k) => (
          <div key={k.label} className="p-4 border border-white/10 bg-[#0B0C10]">
            <p className="text-[11px] uppercase tracking-[0.1em] text-[#8E8C85]">{k.label}</p>
            <p className={`mt-2 font-mono-tabular text-2xl ${k.accent}`}>{k.value}</p>
          </div>
        ))}
      </div>

      {/* Live Unique Visitor Devices Table */}
      <div className="border border-white/10 bg-[#0B0C10] overflow-x-auto">
        <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-2xl text-[#F5F3EE]">
              Unique Visitor Devices ({visitorDevices.length})
            </h3>
            <p className="text-xs text-[#8E8C85] mt-0.5">
              Live updates with exact entry time to the second (WAT). Returning devices are merged
              automatically.
            </p>
          </div>
          <span className="text-[11px] font-mono-tabular text-[#89D6A5]">
            {stats.activeNowCount} active now
          </span>
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/8 text-[10px] uppercase tracking-[0.1em] text-[#8E8C85]">
              <th className="py-3 px-4">Device</th>
              <th className="py-3 px-4">OS · Browser</th>
              <th className="py-3 px-4">Visits</th>
              <th className="py-3 px-4">Last Page</th>
              <th className="py-3 px-4">First Seen (WAT)</th>
              <th className="py-3 px-4">Last Active (WAT)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/6">
            {visitorDevices.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#8E8C85]">
                  Waiting for visitor device check-ins. New entries appear here instantly.
                </td>
              </tr>
            ) : (
              visitorDevices.map((dev) => {
                const lastMs = timestampToMs(dev.lastSeenAt);
                const isActive = lastMs > 0 && nowMs - lastMs <= 5 * 60 * 1000;
                const isReturning = (dev.visitCount || 1) > 1;
                return (
                  <tr key={dev.id || dev.deviceId} className="hover:bg-white/4">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <DeviceTypeIcon category={dev.deviceCategory} />
                        <div>
                          <p className="text-[#F5F3EE] font-medium whitespace-nowrap">
                            {dev.deviceLabel || dev.deviceCategory}
                          </p>
                          <p className="text-[10px] text-[#6E6D68]">
                            {dev.deviceCategory} · {dev.screenSize}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#ABA8A0] whitespace-nowrap">
                      {dev.osCategory} · {dev.browserCategory}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 text-[10px] border font-mono-tabular ${
                          isReturning
                            ? 'border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#E8CF87]'
                            : 'border-[#4CA66E]/40 bg-[#4CA66E]/10 text-[#89D6A5]'
                        }`}
                      >
                        {isReturning ? `Returning · ${dev.visitCount}×` : '1st visit'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-[#ABA8A0]">
                      {dev.lastPage || '/'}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-[#8E8C85] whitespace-nowrap">
                      {formatTimestamp(dev.firstSeenAt)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="font-mono-tabular text-[#F5F3EE]">
                        {formatTimestamp(dev.lastSeenAt)}
                      </p>
                      <p
                        className={`text-[10px] ${
                          isActive ? 'text-[#89D6A5] font-medium' : 'text-[#8E8C85]'
                        }`}
                      >
                        {isActive ? 'Active · ' : ''}
                        {formatRelativeTime(dev.lastSeenAt, nowMs)}
                      </p>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Traffic Trend */}
      <div className="border border-white/10 bg-[#0B0C10] p-6">
        <h3 className="font-display text-2xl text-[#F5F3EE] mb-4">Recorded Activity Trend (WAT)</h3>
        {stats.trend.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#8E8C85]">
            No anonymous traffic events recorded yet.
          </p>
        ) : (
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.trend}>
                <defs>
                  <linearGradient id="mvwcGold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D4AF37" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#D4AF37" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="date" stroke="#8E8C85" fontSize={11} />
                <YAxis stroke="#8E8C85" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0E1015',
                    border: '1px solid rgba(212,175,55,0.35)',
                    fontSize: '12px',
                    color: '#F5F3EE',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="visits"
                  stroke="#D4AF37"
                  strokeWidth={2}
                  fill="url(#mvwcGold)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-white/10 bg-[#0B0C10] p-5">
          <h3 className="font-display text-xl text-[#F5F3EE] mb-4">Popular Timepieces</h3>
          <div className="space-y-2.5 text-xs">
            {stats.popularProducts.length === 0 ? (
              <p className="text-[#8E8C85]">No product views recorded yet.</p>
            ) : (
              stats.popularProducts.map((item) => (
                <div key={item.name} className="flex justify-between py-1.5 border-b border-white/6">
                  <span className="text-[#F5F3EE] truncate pr-3">{item.name}</span>
                  <span className="font-mono-tabular text-[#D4AF37]">{item.count} views</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="border border-white/10 bg-[#0B0C10] p-5">
          <h3 className="font-display text-xl text-[#F5F3EE] mb-4">Most-Viewed Pages</h3>
          <div className="space-y-2.5 text-xs">
            {stats.topPages.length === 0 ? (
              <p className="text-[#8E8C85]">No page views recorded yet.</p>
            ) : (
              stats.topPages.map(([page, count]) => (
                <div key={page} className="flex justify-between py-1.5 border-b border-white/6">
                  <span className="font-mono-tabular text-[#F5F3EE]">{page}</span>
                  <span className="font-mono-tabular text-[#D4AF37]">{count}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { title: 'Unique Devices', rows: stats.devices },
          { title: 'Browsers (Unique Devices)', rows: stats.browsers },
          { title: 'Operating Systems (Unique)', rows: stats.operatingSystems },
        ].map((group) => (
          <div key={group.title} className="border border-white/10 bg-[#0B0C10] p-5">
            <h4 className="text-xs uppercase tracking-[0.14em] text-[#D4AF37] mb-3">
              {group.title}
            </h4>
            <div className="space-y-2 text-xs">
              {group.rows.length === 0 ? (
                <p className="text-[#8E8C85]">No data yet</p>
              ) : (
                group.rows.map(([label, count]) => (
                  <div key={label} className="flex justify-between">
                    <span className="text-[#ABA8A0]">{label}</span>
                    <span className="font-mono-tabular text-[#F5F3EE]">{count}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Recent Anonymous Events */}
      <div className="border border-white/10 bg-[#0B0C10] overflow-x-auto">
        <div className="px-5 py-4 border-b border-white/10">
          <h3 className="font-display text-xl text-[#F5F3EE]">Recent Activity Stream (Live)</h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/8 text-[10px] uppercase tracking-[0.1em] text-[#8E8C85]">
              <th className="py-2.5 px-4">Event</th>
              <th className="py-2.5 px-4">Page / Item</th>
              <th className="py-2.5 px-4">Device</th>
              <th className="py-2.5 px-4">Entry Time (WAT)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/6">
            {events.slice(0, 20).map((ev) => (
              <tr key={ev.id}>
                <td className="py-2.5 px-4 text-[#D4AF37]">{ev.eventType.replace(/_/g, ' ')}</td>
                <td className="py-2.5 px-4 text-[#ABA8A0]">
                  {ev.productName || ev.searchQuery || ev.pagePath}
                </td>
                <td className="py-2.5 px-4 text-[#8E8C85]">
                  {ev.deviceCategory} · {ev.browserCategory} · {ev.osCategory}
                </td>
                <td className="py-2.5 px-4 font-mono-tabular text-[#8E8C85] whitespace-nowrap">
                  <span>{formatTimestamp(ev.createdAt)}</span>
                  <span className="block text-[10px] text-[#D4AF37]/80">
                    {formatRelativeTime(ev.createdAt, nowMs)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
