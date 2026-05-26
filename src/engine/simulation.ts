export interface DailyState {
  day: number;
  G: number;
  D: number;
  EQ: number;
  TR: number;
  W: number;
  DEL: number;
  eqOverflow: number;
  trOverflow: number;
  success: boolean;
}

export interface SimMetrics {
  reliability: number;
  reuse: number;
  eqOvf: number;
  trOvf: number;
  qrej: number;
  capex: number;
  opex: number;
  savings: number;
  npv: number;
  netBenefit: number;
  payback: number;
}

export interface OptimalConfig {
  V_eq: number;
  Q_treat: number;
  S_max: number;
  metrics: SimMetrics;
}

const DAYS = 365;
const LIFE_YEARS = 20;
const DISCOUNT_RATE = 0.10;
const TOTAL_SAVINGS_PER_M3 = 5_294;
const OPEX_LABOR = 13_600_000;
const POWER_COST = 300;
const UV_LAMP_COST = 2_000_000;
const UV_LAMP_INT = 2;
const FILTER_COST = 3_500_000;
const FILTER_INT = 5;
const PUMP_COST = 1_500_000;
const PUMP_INT = 7;
const SALVAGE_FRAC = 0.10;
const CAPEX_SCREEN = 3_000_000;
const CAPEX_PIPE = 5_000_000;
const TREATMENT_EFFICIENCY = 0.95;
const SEASONAL_AMP_GEN = 0.193;
const SEASONAL_AMP_DEM = 0.30;
const MAINTENANCE_INTERVAL = 90;
const MAINTENANCE_DURATION = 1;

const HOLIDAYS = new Set([32, 33, 34, 67, 192, 193, 194, 363]);
const WEEKEND_DEM_F = 0.10;
const HOLIDAY_DEM_F = 0.05;
const WEEKEND_GEN_F = 0.15;
const HOLIDAY_GEN_F = 0.05;

function randomNormal(mean: number, stdDev: number): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return mean + stdDev * Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function isWeekend(day: number): boolean { return day % 7 >= 5; }

function generateDailyData(muG: number, sigmaG: number, muD: number, sigmaD: number) {
  const G: number[] = [];
  const D: number[] = [];
  for (let t = 0; t < DAYS; t++) {
    const sg = 1.0 - SEASONAL_AMP_GEN * Math.cos((2 * Math.PI * (t - 30)) / 365);
    const sd = 1.0 + SEASONAL_AMP_DEM * Math.sin((2 * Math.PI * (t - 80)) / 365);
    let g = Math.max(0, randomNormal(muG, sigmaG) * sg);
    let d = Math.max(0, randomNormal(muD, sigmaD) * sd);
    if (HOLIDAYS.has(t)) {
      g *= HOLIDAY_GEN_F;
      d *= HOLIDAY_DEM_F;
    } else if (isWeekend(t)) {
      g *= WEEKEND_GEN_F;
      d *= WEEKEND_DEM_F;
    }
    G.push(g);
    D.push(d);
  }
  return { G, D };
}

function maintenanceMask(): boolean[] {
  const mm = new Array(DAYS).fill(false);
  let d = MAINTENANCE_INTERVAL;
  while (d < DAYS) {
    for (let i = d; i < Math.min(d + MAINTENANCE_DURATION, DAYS); i++) mm[i] = true;
    d += MAINTENANCE_INTERVAL;
  }
  return mm;
}

function capexEq(V: number) { return 8_000_000 + 900_000 * V; }
function capexSt(S: number) { return 15_000_000 + 1_200_000 * S; }
function capexFi(Q: number) { return 10_000_000 + 400_000 * Q; }
function capexUv(Q: number) { return 6_000_000 + 300_000 * Q; }
function totalCapex(S: number, Q: number, V: number) {
  return capexSt(S) + capexEq(V) + capexFi(Q) + capexUv(Q) + CAPEX_SCREEN + CAPEX_PIPE;
}
function annEnergy(Q: number) { return (20.0 + 1.2 * Q) * DAYS * POWER_COST; }

function computeNPV(capex: number, opex: number, savings: number) {
  let npv = capex;
  for (let yr = 1; yr <= LIFE_YEARS; yr++) {
    let yc = opex - savings;
    if (yr % UV_LAMP_INT === 0) yc += UV_LAMP_COST;
    if (yr % FILTER_INT === 0) yc += FILTER_COST;
    if (yr % PUMP_INT === 0) yc += PUMP_COST;
    npv += yc / Math.pow(1 + DISCOUNT_RATE, yr);
  }
  npv -= capex * SALVAGE_FRAC / Math.pow(1 + DISCOUNT_RATE, LIFE_YEARS);
  return npv;
}

export function evaluateConfig(params: {
  muG: number; sigmaG: number; muD: number; sigmaD: number;
  V_eq: number; Q_treat: number; S_max: number;
}): SimMetrics {
  const { G, D } = generateDailyData(params.muG, params.sigmaG, params.muD, params.sigmaD);
  const mm = maintenanceMask();
  let eq = 0, tr = 0;
  let metCnt = 0, reuse = 0;
  let eqOvf = 0, trOvf = 0, qrej = 0;

  for (let t = 0; t < DAYS; t++) {
    const ei = eq + G[t];
    const w = mm[t] ? 0 : Math.min(params.Q_treat, ei);
    const ea = ei - w;
    eqOvf += Math.max(0, ea - params.V_eq);
    eq = Math.max(0, Math.min(ea, params.V_eq));

    const u = w * TREATMENT_EFFICIENCY;
    qrej += w * (1 - TREATMENT_EFFICIENCY);

    const ti = tr + u;
    const dl = Math.min(D[t], ti);
    if (dl >= D[t] - 0.001) metCnt++;
    reuse += dl;

    const ta = ti - dl;
    trOvf += Math.max(0, ta - params.S_max);
    tr = Math.max(0, Math.min(ta, params.S_max));
  }

  const reliability = metCnt / DAYS;
  const capex = totalCapex(params.S_max, params.Q_treat, params.V_eq);
  const opex = OPEX_LABOR + annEnergy(params.Q_treat);
  const savings = reuse * TOTAL_SAVINGS_PER_M3;
  const npv = computeNPV(capex, opex, savings);
  const netBenefit = savings - opex;

  return {
    reliability,
    reuse,
    eqOvf,
    trOvf,
    qrej,
    capex,
    opex,
    savings,
    npv,
    netBenefit,
    payback: netBenefit > 0 ? capex / netBenefit : Infinity,
  };
}

export function runDetailedSimulation(params: {
  muG: number; sigmaG: number; muD: number; sigmaD: number;
  V_eq: number; Q_treat: number; S_max: number;
}): DailyState[] {
  const { G, D } = generateDailyData(params.muG, params.sigmaG, params.muD, params.sigmaD);
  const mm = maintenanceMask();
  const results: DailyState[] = [];
  let eq = 0, tr = 0;

  for (let t = 0; t < DAYS; t++) {
    const ei = eq + G[t];
    const w = mm[t] ? 0 : Math.min(params.Q_treat, ei);
    const ea = ei - w;
    const eqOvf = Math.max(0, ea - params.V_eq);
    eq = Math.max(0, Math.min(ea, params.V_eq));

    const u = w * TREATMENT_EFFICIENCY;
    const ti = tr + u;
    const dl = Math.min(D[t], ti);
    const success = dl >= D[t] - 0.001;
    const ta = ti - dl;
    const trOvf = Math.max(0, ta - params.S_max);
    tr = Math.max(0, Math.min(ta, params.S_max));

    results.push({
      day: t + 1,
      G: G[t],
      D: D[t],
      EQ: eq,
      TR: tr,
      W: w,
      DEL: dl,
      eqOverflow: eqOvf,
      trOverflow: trOvf,
      success,
    });
  }
  return results;
}

export function findOptimalConfig(muG: number, sigmaG: number, muD: number, sigmaD: number): OptimalConfig {
  const vMin = Math.max(4, Math.round(muG * 0.08));
  const vMax = Math.min(30, Math.round(muG * 0.6));
  const V_eq_range: number[] = [];
  for (let v = vMin; v <= Math.max(vMin, vMax); v += 2) V_eq_range.push(v);
  if (V_eq_range.length === 0) V_eq_range.push(6);

  const qMin = Math.max(20, Math.round(muD * 0.6));
  const qMax = Math.min(60, Math.round(muG * 1.4));
  const Q_range: number[] = [];
  for (let q = qMin; q <= Math.max(qMin, qMax); q += 2) Q_range.push(q);
  if (Q_range.length === 0) Q_range.push(Math.round(muG));

  const sMin = Math.max(8, Math.round(muD * 0.2));
  const sMax = Math.min(45, Math.round(muD * 1.5));
  const S_range: number[] = [];
  for (let s = sMin; s <= Math.max(sMin, sMax); s += 2) S_range.push(s);
  if (S_range.length === 0) S_range.push(Math.round(muD));

  let best: OptimalConfig | null = null;

  for (const V of V_eq_range) {
    for (const Q of Q_range) {
      for (const S of S_range) {
        const metrics = evaluateConfig({ muG, sigmaG, muD, sigmaD, V_eq: V, Q_treat: Q, S_max: S });
        if (metrics.reliability >= 0.95) {
          if (!best || metrics.npv < best.metrics.npv) {
            best = { V_eq: V, Q_treat: Q, S_max: S, metrics };
          }
        }
      }
    }
  }

  if (!best) {
    for (const V of V_eq_range) {
      for (const Q of Q_range) {
        for (const S of S_range) {
          const metrics = evaluateConfig({ muG, sigmaG, muD, sigmaD, V_eq: V, Q_treat: Q, S_max: S });
          if (!best || metrics.reliability > best.metrics.reliability || 
             (metrics.reliability === best.metrics.reliability && metrics.npv < best.metrics.npv)) {
            best = { V_eq: V, Q_treat: Q, S_max: S, metrics };
          }
        }
      }
    }
  }

  return best!;
}
