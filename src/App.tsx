import { useState, useEffect, useRef, useCallback } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import {
  Play, Activity, Zap, Gauge, Droplets, TrendingDown,
  ShieldCheck, Calendar, ChevronRight
} from 'lucide-react';
import DigitalTwin from './components/DigitalTwin';
import {
  runDetailedSimulation,
  evaluateConfig,
  findOptimalConfig,
  type DailyState,
  type SimMetrics,
  type OptimalConfig,
} from './engine/simulation';

function formatMNT(n: number) {
  return (n / 1_000_000).toFixed(1) + ' M';
}

function Slider({ label, value, min, max, step, onChange, unit, disabled }: any) {
  return (
    <div className="mb-4">
      <div className="flex justify-between mb-1">
        <label className="text-sm font-medium text-slate-700">{label}</label>
        <span className="text-sm font-bold text-blue-700 tabular-nums">{value} {unit}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        className="slider-track disabled:opacity-50"
      />
      <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
        <span>{min}</span><span>{max}</span>
      </div>
    </div>
  );
}

export default function App() {
  const [muG, setMuG] = useState(41);
  const [muD, setMuD] = useState(30);
  const [V_eq, setVeq] = useState(6);
  const [Q_treat, setQtreat] = useState(40);
  const [S_max, setSmax] = useState(12);

  const [simulating, setSimulating] = useState(false);
  const [currentDay, setCurrentDay] = useState(0);
  const [simData, setSimData] = useState<DailyState[]>([]);
  const [displayData, setDisplayData] = useState<DailyState[]>([]);
  const [finished, setFinished] = useState(false);

  const [optimizing, setOptimizing] = useState(false);
  const [optimalResult, setOptimalResult] = useState<OptimalConfig | null>(null);

  const [metrics, setMetrics] = useState<SimMetrics | null>(null);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startSimulation = useCallback(() => {
    const data = runDetailedSimulation({ muG, sigmaG: 5, muD, sigmaD: 4, V_eq, Q_treat, S_max });
    const m = evaluateConfig({ muG, sigmaG: 5, muD, sigmaD: 4, V_eq, Q_treat, S_max });
    setSimData(data);
    setMetrics(m);
    setDisplayData([]);
    setCurrentDay(0);
    setFinished(false);
    setSimulating(true);
  }, [muG, muD, V_eq, Q_treat, S_max]);

  useEffect(() => {
    if (!simulating) return;
    intervalRef.current = setInterval(() => {
      setCurrentDay((prev) => {
        const next = prev + 1;
        if (next >= 365) {
          setSimulating(false);
          setFinished(true);
          return 365;
        }
        setDisplayData((d) => [...d, simData[next - 1]]);
        return next;
      });
    }, 60);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [simulating, simData]);

  const handleOptimize = () => {
    setOptimizing(true);
    setTimeout(() => {
      const result = findOptimalConfig(muG, 5, muD, 4);
      if (result) {
        setVeq(result.V_eq);
        setQtreat(result.Q_treat);
        setSmax(result.S_max);
        setOptimalResult(result);
      }
      setOptimizing(false);
    }, 100);
  };

  const applyPreset = (type: 'optimal' | 'undersized' | 'oversized') => {
    if (type === 'optimal') {
      setVeq(Math.round(muG * 0.146));
      setQtreat(Math.round(muD * 1.33));
      setSmax(Math.round(muD * 0.40));
    } else if (type === 'undersized') {
      setVeq(4);
      setQtreat(Math.max(20, muD - 5));
      setSmax(8);
    } else {
      setVeq(24);
      setQtreat(50);
      setSmax(40);
    }
  };

  const currentState = simData[currentDay - 1] || { EQ: 0, TR: 0, G: 0, D: 0, success: false };
  const successDays = displayData.filter((d) => d.success).length;
  const reliability = currentDay > 0 ? (successDays / currentDay) * 100 : 0;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-100">
      <aside className="w-[30%] min-w-[340px] h-full overflow-y-auto bg-slate-50 border-r border-slate-200 flex flex-col">
        <div className="p-6 border-b border-slate-200 bg-white sticky top-0 z-10">
          <h1 className="text-lg font-bold text-slate-900 leading-tight">Greywater Recycling Digital Twin</h1>
          <p className="text-xs text-slate-500 mt-1">Stochastic Mass Balance & Capital Optimization</p>
        </div>

        <div className="p-5 space-y-5 flex-1">
          <div className="control-group">
            <div className="flex items-center gap-2 mb-3">
              <Gauge size={16} className="text-blue-600" />
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide">System Inputs</h3>
            </div>
            <Slider label="Mean Generation (μ_G)" value={muG} min={20} max={60} step={1} unit="m³/d" onChange={setMuG} disabled={simulating} />
            <Slider label="Mean Demand (μ_D)" value={muD} min={15} max={45} step={1} unit="m³/d" onChange={setMuD} disabled={simulating} />
            <div className="flex gap-4 text-xs text-slate-500 mt-2">
              <span>σ_G = 5.0</span>
              <span>σ_D = 4.0</span>
            </div>
            <button
              onClick={handleOptimize}
              disabled={optimizing || simulating}
              className="mt-4 w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition"
            >
              {optimizing ? <Activity size={16} className="animate-spin" /> : <Zap size={16} />}
              {optimizing ? 'Searching Grid...' : 'Find Optimal Design'}
            </button>

            {optimalResult && (
              <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs">
                <div className="font-semibold text-emerald-800 mb-1">Optimal Configuration Found</div>
                <div className="grid grid-cols-3 gap-2 text-slate-700 tabular-nums">
                  <div>V_eq: <b>{optimalResult.V_eq}</b></div>
                  <div>Q: <b>{optimalResult.Q_treat}</b></div>
                  <div>S: <b>{optimalResult.S_max}</b></div>
                </div>
                <div className="mt-1 text-slate-600">
                  NPV: <b className="text-emerald-700">{formatMNT(optimalResult.metrics.npv)} MNT</b> · R: <b>{(optimalResult.metrics.reliability * 100).toFixed(1)}%</b>
                </div>
              </div>
            )}
          </div>

          <div className="control-group">
            <div className="flex items-center gap-2 mb-3">
              <Gauge size={16} className="text-blue-600" />
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide">Design Parameters</h3>
            </div>
            <Slider label="V_eq (TK-101 Capacity)" value={V_eq} min={4} max={24} step={1} unit="m³" onChange={setVeq} disabled={simulating} />
            <Slider label="Q_treat (Treatment Cap)" value={Q_treat} min={20} max={50} step={1} unit="m³/d" onChange={setQtreat} disabled={simulating} />
            <Slider label="S_max (TK-102 Capacity)" value={S_max} min={8} max={40} step={1} unit="m³" onChange={setSmax} disabled={simulating} />
          </div>

          <div className="control-group">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-3">Quick Presets</h3>
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => applyPreset('optimal')} disabled={simulating} className="px-2 py-2 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg text-xs font-semibold text-blue-700 disabled:opacity-50">Optimal</button>
              <button onClick={() => applyPreset('undersized')} disabled={simulating} className="px-2 py-2 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg text-xs font-semibold text-amber-700 disabled:opacity-50">Undersized</button>
              <button onClick={() => applyPreset('oversized')} disabled={simulating} className="px-2 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg text-xs font-semibold text-rose-700 disabled:opacity-50">Oversized</button>
            </div>
          </div>

          <button
            onClick={startSimulation}
            disabled={simulating}
            className="w-full py-3.5 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white rounded-xl font-bold text-sm shadow-lg flex items-center justify-center gap-2 transition"
          >
            {simulating ? <Activity size={18} className="animate-spin" /> : <Play size={18} />}
            {simulating ? `Simulating Day ${currentDay}/365...` : 'Execute 365-Day Simulation'}
          </button>

          {simulating && (
            <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
              <div className="bg-blue-600 h-full transition-all duration-75" style={{ width: `${(currentDay / 365) * 100}%` }} />
            </div>
          )}
        </div>
      </aside>

      <main className="flex-1 h-full overflow-y-auto bg-slate-900">
        <div className="max-w-6xl mx-auto p-6 space-y-6">
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <Droplets size={16} className="text-blue-400" /> 3D Process Flow Digital Twin
              </h2>
              <span className="text-xs text-slate-500">Drag to rotate · Scroll to zoom</span>
            </div>
            <DigitalTwin
              currentEQ={currentState.EQ}
              maxEQ={V_eq}
              currentTR={currentState.TR}
              maxTR={S_max}
              isRunning={simulating || finished}
            />
          </section>

          <section className="grid grid-cols-5 gap-4">
            <TelemetryCard icon={<Calendar size={18} />} label="Simulation Day" value={`${Math.min(currentDay, 365)}/365`} color="text-slate-100" />
            <TelemetryCard icon={<Droplets size={18} />} label="Inflow Vol" value={`${currentState.G.toFixed(1)} m³`} color="text-sky-400" />
            <TelemetryCard icon={<TrendingDown size={18} />} label="Demand Vol" value={`${currentState.D.toFixed(1)} m³`} color="text-amber-400" />
            <TelemetryCard icon={<ShieldCheck size={18} />} label="Success Days" value={`${successDays}`} color="text-emerald-400" />
            <TelemetryCard icon={<Activity size={18} />} label="Reliability" value={`${reliability.toFixed(1)}%`} color={reliability >= 95 ? 'text-emerald-400' : reliability >= 90 ? 'text-amber-400' : 'text-rose-400'} />
          </section>

          <section className="scada-card">
            <h3 className="scada-label mb-4 flex items-center gap-2">
              <Gauge size={14} /> Daily Tank Volume Profiles
            </h3>
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={displayData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="day" stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 12 }} label={{ value: 'Day', position: 'insideBottomRight', offset: -5, fill: '#94a3b8' }} />
                  <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 12 }} label={{ value: 'Volume (m³)', angle: -90, position: 'insideLeft', fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '8px', color: '#f1f5f9' }}
                    itemStyle={{ color: '#f1f5f9' }}
                  />
                  <Line type="monotone" dataKey="EQ" stroke="#A0522D" strokeWidth={2} dot={false} isAnimationActive={false} name="TK-101 (EQ)" />
                  <Line type="monotone" dataKey="TR" stroke="#4682B4" strokeWidth={2} dot={false} isAnimationActive={false} name="TK-102 (Storage)" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {finished && metrics && (
            <section className="scada-card border-t-4 border-t-blue-500">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                <ChevronRight size={16} className="text-blue-400" /> Final Results — Year-End Analysis
              </h3>
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wide border-b border-slate-700 pb-1">Hydraulic Metrics</h4>
                  <ResultRow
                    label="System Reliability"
                    value={`${(metrics.reliability * 100).toFixed(1)}%`}
                    status={metrics.reliability >= 0.95 ? 'good' : metrics.reliability >= 0.90 ? 'warn' : 'bad'}
                  />
                  <ResultRow label="Total Recycled Water" value={`${metrics.reuse.toFixed(0)} m³/yr`} />
                  <ResultRow label="EQ Tank Overflow" value={`${metrics.eqOvf.toFixed(0)} m³/yr`} />
                  <ResultRow label="Storage Overflow" value={`${metrics.trOvf.toFixed(0)} m³/yr`} />
                  <ResultRow label="Quality Rejected (η=0.95)" value={`${metrics.qrej.toFixed(0)} m³/yr`} />
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wide border-b border-slate-700 pb-1">Economic Metrics (20-Year LCCA)</h4>
                  <ResultRow label="Initial CAPEX" value={`${formatMNT(metrics.capex)} MNT`} />
                  <ResultRow label="Annual OPEX" value={`${formatMNT(metrics.opex)} MNT/yr`} />
                  <ResultRow label="Annual Savings" value={`${formatMNT(metrics.savings)} MNT/yr`} />
                  <ResultRow label="Net Annual Benefit" value={`${formatMNT(metrics.netBenefit)} MNT/yr`} />
                  <ResultRow label="Simple Payback" value={`${metrics.payback.toFixed(1)} years`} />
                  <div className="pt-2 border-t border-slate-700">
                    <ResultRow
                      label="20-Year NPV"
                      value={`${formatMNT(metrics.npv)} MNT`}
                      status={metrics.npv < 0 ? 'good' : 'bad'}
                      highlight
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      * Negative NPV indicates profitability. Includes equipment replacement costs (UV lamps every 2yr, filter media every 5yr, pump overhaul every 7yr) and 10% salvage value.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

function TelemetryCard({ icon, label, value, color }: any) {
  return (
    <div className="scada-card flex flex-col items-center justify-center text-center py-4">
      <div className={`mb-2 ${color}`}>{icon}</div>
      <div className={`text-xl font-bold tabular-nums ${color}`}>{value}</div>
      <div className="text-[10px] text-slate-400 uppercase tracking-wider mt-1">{label}</div>
    </div>
  );
}

function ResultRow({ label, value, status, highlight }: { label: string; value: string; status?: 'good' | 'warn' | 'bad'; highlight?: boolean }) {
  const statusColors = {
    good: 'text-emerald-400',
    warn: 'text-amber-400',
    bad: 'text-rose-400',
  };
  return (
    <div className={`flex justify-between items-center py-1.5 ${highlight ? 'bg-slate-700/40 -mx-2 px-2 rounded' : ''}`}>
      <span className="text-sm text-slate-300">{label}</span>
      <span className={`text-sm font-bold tabular-nums ${status ? statusColors[status] : 'text-slate-100'}`}>
        {value}
        {status === 'good' && <span className="ml-1.5 text-xs">✓</span>}
        {status === 'bad' && <span className="ml-1.5 text-xs">✗</span>}
      </span>
    </div>
  );
}
