import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Users, Eye, Sparkles, Globe2, Bot, LogIn, MapPin, Monitor, Smartphone, Tablet, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { visitors as visitorsApi } from "@/api/apiClient";

// Admin -> Visitors & AI: who visits and from where, who signed in, and which AI assistants
// send people to Kamistor or read the site.
const RANGES = [[1, "Today"], [7, "7 days"], [30, "30 days"], [90, "90 days"], [365, "12 months"]];
const PURPOSE = {
  user: { label: "Answering someone now", tone: "bg-emerald-100 text-emerald-800", note: "A person asked this AI a question and it opened your page to answer." },
  search: { label: "Building AI search", tone: "bg-sky-100 text-sky-800", note: "Indexing your pages so the AI can show them in its answers." },
  training: { label: "Training", tone: "bg-gray-100 text-gray-700", note: "Collecting text to train future AI models." }
};
const countryName = (() => {
  let dn = null;
  try { dn = new Intl.DisplayNames(["en"], { type: "region" }); } catch { /* old browser */ }
  return (code) => (!code || code === "XX" ? "Unknown" : (dn?.of(code) || code));
})();
const when = (d) => new Date(d).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const place = (r) => [r.city, r.region, r.country ? countryName(r.country) : null].filter(Boolean).join(", ") || "Unknown";
const DeviceIcon = ({ name }) => name === "Phone" ? <Smartphone className="h-4 w-4" /> : name === "Tablet" ? <Tablet className="h-4 w-4" /> : <Monitor className="h-4 w-4" />;

function Stat({ icon: Icon, label, value, hint, accent = "text-gray-900" }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between text-sm text-gray-600">
          <span>{label}</span>
          <Icon className="h-4 w-4 text-gray-400" aria-hidden="true" />
        </div>
        <p className={`mt-2 text-3xl font-bold ${accent}`}>{value}</p>
        {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function Bars({ rows, labelKey, valueKey, format = (v) => v, empty }) {
  const max = Math.max(1, ...rows.map(r => r[valueKey]));
  if (!rows.length) return <p className="py-6 text-center text-sm text-gray-500">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={i} className="text-sm">
          <div className="flex justify-between gap-3">
            <span className="min-w-0 truncate text-gray-800">{format(r[labelKey], r)}</span>
            <span className="shrink-0 font-semibold text-gray-900">{r[valueKey]}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-gray-100"><div className="h-1.5 rounded-full bg-gray-900" style={{ width: `${(r[valueKey] / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

function DailyChart({ daily }) {
  const max = Math.max(1, ...daily.map(d => d.visitors));
  if (!daily.length) return <p className="py-10 text-center text-sm text-gray-500">No visits in this period yet.</p>;
  return (
    <div>
      <div className="flex h-44 items-end gap-1" role="img" aria-label="Visitors per day">
        {daily.map(d => (
          <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end" title={`${d.day}: ${d.visitors} visitors, ${d.ai_visitors} from AI`}>
            <div className="w-full rounded-t bg-gray-300" style={{ height: `${(d.visitors / max) * 100}%` }}>
              <div className="w-full rounded-t bg-rose-600" style={{ height: `${d.visitors ? (d.ai_visitors / d.visitors) * 100 : 0}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-gray-500">
        <span>{daily[0].day}</span><span>{daily[daily.length - 1].day}</span>
      </div>
      <p className="mt-3 flex gap-4 text-xs text-gray-600">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-gray-300" /> All visitors</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-rose-600" /> Sent by an AI assistant</span>
      </p>
    </div>
  );
}

export default function AdminVisitors() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await visitorsApi.summary(days));
    } catch (e) {
      setError(e.response?.data?.error || "Couldn't load visitor data");
    } finally {
      setLoading(false);
    }
  }, [days]);
  useEffect(() => { load(); }, [load]);

  const aiPagesBySource = useMemo(() => {
    const m = {};
    for (const r of data?.aiPages || []) (m[r.source] ||= []).push(r);
    return m;
  }, [data]);
  const botPages = useMemo(() => {
    const m = {};
    for (const r of data?.botPages || []) (m[r.bot] ||= []).push(r);
    return m;
  }, [data]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Visitors &amp; AI</h1>
          <p className="mt-1 text-gray-600">Who visits Kamistor and from where, who signs in, and which AI assistants recommend you.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-gray-200 bg-white p-1" role="group" aria-label="Time range">
            {RANGES.map(([d, label]) => (
              <button key={d} type="button" onClick={() => setDays(d)} aria-pressed={days === d}
                className={`rounded-md px-3 py-1.5 text-sm ${days === d ? "bg-gray-900 font-semibold text-white" : "text-gray-700 hover:bg-gray-100"}`}>{label}</button>
            ))}
          </div>
          <Button variant="outline" size="icon" onClick={load} aria-label="Refresh"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></Button>
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!data && loading && <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat icon={Users} label="Visitors" value={data.totals.visitors} hint="Different people (counted once per day)" />
            <Stat icon={Eye} label="Pages viewed" value={data.totals.views} />
            <Stat icon={Sparkles} label="Sent by AI assistants" value={data.totals.ai_visitors} accent="text-rose-600" hint="Clicked through from ChatGPT, Perplexity, Gemini…" />
            <Stat icon={Globe2} label="Countries" value={data.totals.countries} />
          </div>

          <Card>
            <CardHeader><CardTitle>Visitors per day</CardTitle></CardHeader>
            <CardContent><DailyChart daily={data.daily} /></CardContent>
          </Card>

          {/* Which AI recommends us */}
          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-rose-600" /> Which AI recommends Kamistor</CardTitle>
                <CardDescription>People who clicked a link to Kamistor inside an AI assistant&apos;s answer.</CardDescription>
              </CardHeader>
              <CardContent>
                {data.ai.length === 0 ? (
                  <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
                    No visitors from AI assistants in this period yet. When someone asks ChatGPT, Perplexity, Gemini, Copilot or Claude
                    about Afghan or Pakistani clothes and clicks through to Kamistor, they appear here with the page they landed on.
                  </p>
                ) : (
                  <ul className="divide-y">
                    {data.ai.map(a => (
                      <li key={a.source} className="py-3">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-gray-900">{a.source}</span>
                          <span className="text-sm text-gray-700"><b>{a.visitors}</b> visitors · {a.views} pages · last {when(a.last_seen)}</span>
                        </div>
                        <ul className="mt-1.5 space-y-0.5 text-xs text-gray-500">
                          {(aiPagesBySource[a.source] || []).slice(0, 3).map(p => <li key={p.path} className="truncate">Landed on {p.path} ({p.views})</li>)}
                        </ul>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Bot className="h-5 w-5" /> AI crawlers reading your site</CardTitle>
                <CardDescription>Counted on the live website (not while testing on this computer).</CardDescription>
              </CardHeader>
              <CardContent>
                {data.bots.length === 0 ? (
                  <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
                    No AI crawlers yet. Once the site is online, GPTBot and ChatGPT-User (OpenAI), ClaudeBot (Anthropic), PerplexityBot,
                    Googlebot and others show up here. <b>“Answering someone now”</b> is the strongest sign: an AI opened your page because a person asked about it.
                  </p>
                ) : (
                  <ul className="divide-y">
                    {data.bots.map(b => (
                      <li key={b.bot} className="py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-gray-900">{b.bot} <span className="font-normal text-gray-500">· {b.company}</span></span>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${PURPOSE[b.purpose]?.tone || ""}`} title={PURPOSE[b.purpose]?.note}>{PURPOSE[b.purpose]?.label || b.purpose}</span>
                        </div>
                        <p className="mt-1 text-xs text-gray-500">{b.hits} pages read · last {when(b.last_seen)}{botPages[b.bot]?.[0] ? ` · most read: ${botPages[b.bot][0].path}` : ""}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Where visitors are */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Globe2 className="h-5 w-5" /> Countries</CardTitle></CardHeader>
              <CardContent><Bars rows={data.countries} labelKey="country" valueKey="visitors" format={(c) => countryName(c)} empty="No visitors yet." /></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><MapPin className="h-5 w-5" /> Cities</CardTitle><CardDescription>Approximate, from the visitor&apos;s internet connection.</CardDescription></CardHeader>
              <CardContent><Bars rows={data.cities} labelKey="city" valueKey="visitors" format={(c, r) => place(r)} empty="No city data yet." /></CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader><CardTitle>Most viewed pages</CardTitle></CardHeader>
              <CardContent><Bars rows={data.pages} labelKey="path" valueKey="views" empty="No pages viewed yet." /></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Where they came from</CardTitle><CardDescription>Other websites that sent visitors.</CardDescription></CardHeader>
              <CardContent><Bars rows={data.referrers} labelKey="source" valueKey="visitors" empty="Everyone typed the address or used a bookmark." /></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Devices</CardTitle></CardHeader>
              <CardContent className="space-y-5">
                <Bars rows={data.devices} labelKey="name" valueKey="visitors" empty="—" />
                <Bars rows={data.browsers} labelKey="name" valueKey="visitors" empty="—" />
              </CardContent>
            </Card>
          </div>

          {/* Sign-ins */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><LogIn className="h-5 w-5" /> Sign-ins</CardTitle>
              <CardDescription>Every sign-in to Kamistor — customers, tailors, sellers and admins — including failed attempts.</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {data.logins.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">No sign-ins in this period.</p> : (
                <table className="w-full min-w-[720px] text-sm">
                  <thead><tr className="border-b text-left text-xs uppercase tracking-wide text-gray-500">
                    <th className="py-2 pr-4">When</th><th className="py-2 pr-4">Who</th><th className="py-2 pr-4">Result</th><th className="py-2 pr-4">Where</th><th className="py-2">Device</th>
                  </tr></thead>
                  <tbody>
                    {data.logins.map((l, i) => (
                      <tr key={i} className="border-b last:border-0">
                        <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{when(l.created_date)}</td>
                        <td className="py-2.5 pr-4"><span className="font-medium text-gray-900">{l.full_name || l.login || "Unknown"}</span>{l.role && <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-xs capitalize text-gray-600">{l.role === "user" ? "customer" : l.role}</span>}{l.full_name && l.login && <span className="block text-xs text-gray-500">{l.login}</span>}</td>
                        <td className="py-2.5 pr-4">{l.success ? <span className="text-emerald-700">Signed in</span> : <span className="font-medium text-red-600">Failed — {l.reason}</span>}</td>
                        <td className="py-2.5 pr-4 text-gray-700">{place(l)}</td>
                        <td className="py-2.5 text-gray-700"><span className="inline-flex items-center gap-1.5"><DeviceIcon name={l.device} />{l.browser} · {l.os}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>

          {/* Latest visits */}
          <Card>
            <CardHeader><CardTitle>Latest visits</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              {data.recent.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">No visits yet.</p> : (
                <table className="w-full min-w-[720px] text-sm">
                  <tbody>
                    {data.recent.map((v, i) => (
                      <tr key={i} className="border-b last:border-0">
                        <td className="whitespace-nowrap py-2 pr-4 text-gray-600">{when(v.created_date)}</td>
                        <td className="max-w-[260px] truncate py-2 pr-4 font-medium text-gray-900">{v.path}</td>
                        <td className="py-2 pr-4 text-gray-700">{place(v)}</td>
                        <td className="py-2 pr-4">{v.ai_source ? <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700">via {v.ai_source}</span> : <span className="text-gray-500">{v.referrer_host || "Direct"}</span>}</td>
                        <td className="py-2 pr-4 text-gray-600">{v.full_name || v.email || "Guest"}</td>
                        <td className="py-2 text-gray-600"><span className="inline-flex items-center gap-1.5"><DeviceIcon name={v.device} />{v.browser}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>

          <p className="text-xs text-gray-500">
            Privacy: Kamistor does not store visitors&apos; IP addresses. Location is approximate (city level) and the visitor id changes every day.
            Browsers that send a “do not track” privacy signal are not counted.
          </p>
        </>
      )}
    </div>
  );
}
