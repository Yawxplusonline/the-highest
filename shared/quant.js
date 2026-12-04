/**
 * THE HIGHEST — Quantitative & Mathematical Core
 *  A. Shin's De-Vigging (24-iteration bisection for insider-trading parameter z in [0, 0.45))
 *  B. Market-Calibrated Dixon-Coles 8x8 Bivariate Poisson Model (14-iteration market inversion
 *     + bounded fundamental alpha + tau low-score correlation + 5x5 Scoreline Heatmap)
 *  C. Expected Value (EV%), Quarter-Kelly (<= 3.0% cap), Tiered EV vs Strict +5% EV (1.05x),
 *     Auto-Compounding Bankroll
 *  D. Half-Split Poisson (2H > 1H & 0-0 HT Pivot)
 *  E. Shannon Entropy (E16), CLV%, Brier Calibration Score & Haversine Travel Distance
 */

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function round(val, digits = 2) {
  const f = 10 ** digits;
  return Math.round((Number(val) + Number.EPSILON) * f) / f;
}

const FACTORIAL = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];

export function poissonPmf(k, lambda) {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  const f = k < FACTORIAL.length ? FACTORIAL[k] : FACTORIAL[FACTORIAL.length - 1];
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / f;
}

/**
 * A. Shin's De-Vigging (1X2 Fair Priors)
 * Solves sum_i p_i(z) = 1 via 24-iteration bisection for z in [0, 0.45).
 */
export function shinDeVig1X2(oddHome, oddDraw, oddAway) {
  const o1 = Math.max(1.01, Number(oddHome) || 2.4);
  const oX = Math.max(1.01, Number(oddDraw) || 3.2);
  const o2 = Math.max(1.01, Number(oddAway) || 3.1);

  const q = [1 / o1, 1 / oX, 1 / o2];
  const sumQ = q[0] + q[1] + q[2];
  const overroundPct = round(sumQ * 100, 2);

  if (sumQ <= 1.0001) {
    const p = q.map((qi) => qi / sumQ);
    return { p1: p[0], pX: p[1], p2: p[2], z: 0, overroundPct };
  }

  const evalProbs = (z) => {
    const denom = 2 * (1 - z);
    return q.map((qi) => {
      const inner = z * z + (4 * (1 - z) * qi * qi) / sumQ;
      return (Math.sqrt(Math.max(0, inner)) - z) / denom;
    });
  };

  let lo = 0;
  let hi = 0.449;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const sumP = evalProbs(mid).reduce((a, b) => a + b, 0);
    if (sumP > 1) lo = mid;
    else hi = mid;
  }

  const z = (lo + hi) / 2;
  const rawP = evalProbs(z);
  const norm = rawP.reduce((a, b) => a + b, 0) || 1;
  return {
    p1: rawP[0] / norm,
    pX: rawP[1] / norm,
    p2: rawP[2] / norm,
    z: round(z, 4),
    overroundPct,
  };
}

/**
 * Dixon-Coles low-score correlation adjustment tau(h, a, lambdaH, lambdaA, rho)
 */
export function dixonColesTau(h, a, lambdaH, lambdaA, rho) {
  if (h === 0 && a === 0) return Math.max(0.1, 1 - lambdaH * lambdaA * rho);
  if (h === 0 && a === 1) return Math.max(0.1, 1 + lambdaH * rho);
  if (h === 1 && a === 0) return Math.max(0.1, 1 + lambdaA * rho);
  if (h === 1 && a === 1) return Math.max(0.1, 1 - rho);
  return 1;
}

/**
 * Compute full 8x8 Dixon-Coles score matrix and derived markets + 5x5 heatmap (0-0 to 4-4).
 */
export function buildDixonColesMatrix(lambdaH, lambdaA, rho = -0.06) {
  const lh = clamp(lambdaH, 0.2, 4.5);
  const la = clamp(lambdaA, 0.2, 4.5);
  const matrix = Array.from({ length: 8 }, () => new Array(8).fill(0));
  let total = 0;

  for (let h = 0; h < 8; h++) {
    const ph = poissonPmf(h, lh);
    for (let a = 0; a < 8; a++) {
      const pa = poissonPmf(a, la);
      const val = ph * pa * dixonColesTau(h, a, lh, la, rho);
      matrix[h][a] = val;
      total += val;
    }
  }

  let p1 = 0;
  let pX = 0;
  let p2 = 0;
  let pO05 = 0;
  let pO15 = 0;
  let pO25 = 0;
  let pBTTS = 0;
  const scores = [];

  for (let h = 0; h < 8; h++) {
    for (let a = 0; a < 8; a++) {
      const p = matrix[h][a] / (total || 1);
      matrix[h][a] = p;
      if (h > a) p1 += p;
      else if (h === a) pX += p;
      else p2 += p;
      if (h + a >= 1) pO05 += p;
      if (h + a >= 2) pO15 += p;
      if (h + a >= 3) pO25 += p;
      if (h >= 1 && a >= 1) pBTTS += p;
      scores.push({ h, a, score: `${h}-${a}`, prob: p });
    }
  }

  scores.sort((x, y) => y.prob - x.prob);
  const heatmap5x5 = Array.from({ length: 5 }, (_, h) =>
    Array.from({ length: 5 }, (__, a) => round(matrix[h][a] * 100, 1))
  );

  return {
    lambdaH: round(lh, 2),
    lambdaA: round(la, 2),
    combinedXg: round(lh + la, 2),
    p1,
    pX,
    p2,
    p1X: p1 + pX,
    pX2: p2 + pX,
    pO05,
    pO15,
    pO25,
    pBTTS,
    topScores: scores.slice(0, 3).map((s) => ({ score: s.score, pct: round(s.prob * 100, 1) })),
    heatmap5x5,
  };
}

/**
 * B. Market Inversion (14-iteration solver) + Bounded Fundamental Alpha
 * Solves for baseline (lambdaH_mkt, lambdaA_mkt) matching Shin's vig-free (p1, pX, p2),
 * then applies bounded fundamental adjustments from standings, PPG, home fortress, rest, travel, cup damping.
 */
export function solveMarketCalibratedDixonColes({
  shin,
  rho = -0.06,
  leagueAvgGoals = 2.35,
  homeStats = null,
  awayStats = null,
  isCup = false,
  homeFortress = false,
  homeRestHours = 120,
  awayRestHours = 120,
  awayTravelKm = 250,
  totalGoalsHint = null,
}) {
  // Initial baseline total goals anchored to league DNA or total goals hint
  let totalL = clamp(totalGoalsHint || leagueAvgGoals || 2.35, 1.55, 3.6);
  let shareH = clamp(0.5 + (shin.p1 - shin.p2) * 0.42, 0.2, 0.8);

  // 14-iteration coupled solver matching Dixon-Coles (p1, pX, p2) to Shin priors
  for (let iter = 0; iter < 14; iter++) {
    const lh = totalL * shareH;
    const la = totalL * (1 - shareH);
    const m = buildDixonColesMatrix(lh, la, rho);

    const errWinDiff = (shin.p1 - shin.p2) - (m.p1 - m.p2);
    const errDraw = shin.pX - m.pX;

    shareH = clamp(shareH + errWinDiff * 0.24, 0.16, 0.84);
    // Higher total goals lowers draw probability; lower total goals raises draw probability
    totalL = clamp(totalL - errDraw * 2.1, 1.35, 4.1);
  }

  let lambdaH = totalL * shareH;
  let lambdaA = totalL * (1 - shareH);

  // Bounded Fundamental Alpha (tightened to prevent hallucinated EV against sharp sportsbook prices)
  const gfCap = isCup ? 0.05 : 0.10;
  const ppgCap = isCup ? 0.05 : 0.10;
  const alphaNotes = [];

  if (homeStats && awayStats) {
    const hAttack = Number(homeStats.gfPerGame || leagueAvgGoals / 2);
    const hDef = Number(homeStats.gaPerGame || leagueAvgGoals / 2);
    const aAttack = Number(awayStats.gfPerGame || leagueAvgGoals / 2);
    const aDef = Number(awayStats.gaPerGame || leagueAvgGoals / 2);
    const halfAvg = Math.max(0.6, leagueAvgGoals / 2);

    const hFundAdj = clamp(((hAttack / halfAvg) * (aDef / halfAvg) - 1) * 0.16, -gfCap, gfCap);
    const aFundAdj = clamp(((aAttack / halfAvg) * (hDef / halfAvg) - 1) * 0.16, -gfCap, gfCap);
    lambdaH *= 1 + hFundAdj;
    lambdaA *= 1 + aFundAdj;

    const hPpg = Number(homeStats.ppg || 1.35);
    const aPpg = Number(awayStats.ppg || 1.35);
    const ppgDiff = hPpg - aPpg;
    const ppgAdj = clamp(ppgDiff * 0.06, -ppgCap, ppgCap);
    lambdaH *= 1 + ppgAdj;
    lambdaA *= 1 - ppgAdj;
    if (Math.abs(ppgAdj) >= 0.04) {
      alphaNotes.push(`PPG alpha ${ppgAdj > 0 ? '+' : ''}${round(ppgAdj * 100, 1)}%`);
    }

    // Bounded Last-5 Form Alpha (capped +-5% max, +-3% in cups) from real ESPN lastFiveGames / Opta Win%
    const hForm = Number(homeStats.form10WinPct ?? homeStats.winPct ?? 45);
    const aForm = Number(awayStats.form10WinPct ?? awayStats.winPct ?? 45);
    const formCap = isCup ? 0.03 : 0.05;
    const formAdj = clamp(((hForm - aForm) / 100) * 0.10, -formCap, formCap);
    lambdaH *= 1 + formAdj;
    lambdaA *= 1 - formAdj;
    if (Math.abs(formAdj) >= 0.025) {
      alphaNotes.push(`Form alpha ${formAdj > 0 ? '+' : ''}${round(formAdj * 100, 1)}%`);
    }
  }

  // Elite Home Fortress (+5% / -5%)
  if (homeFortress) {
    lambdaH *= 1.05;
    lambdaA *= 0.95;
    alphaNotes.push('Home Fortress (+5%/-5%)');
  }

  // Rest < 64h (x0.92 / x1.06)
  if (homeRestHours < 64) {
    lambdaH *= 0.92;
    lambdaA *= 1.06;
    alphaNotes.push(`Home Short Rest (${homeRestHours}h)`);
  }
  if (awayRestHours < 64) {
    lambdaA *= 0.92;
    lambdaH *= 1.06;
    alphaNotes.push(`Away Short Rest (${awayRestHours}h)`);
  }

  // Travel > 1,500 km (x0.94 / x1.04)
  if (awayTravelKm > 1500) {
    lambdaA *= 0.94;
    lambdaH *= 1.04;
    alphaNotes.push(`Away Travel ${Math.round(awayTravelKm)}km`);
  }

  // Cup variance damping toward mean
  if (isCup) {
    lambdaH = lambdaH * 0.94 + (leagueAvgGoals * 0.52) * 0.06;
    lambdaA = lambdaA * 0.94 + (leagueAvgGoals * 0.48) * 0.06;
  }

  const finalMatrix = buildDixonColesMatrix(lambdaH, lambdaA, rho);
  return {
    ...finalMatrix,
    marketLambdaH: round(totalL * shareH, 2),
    marketLambdaA: round(totalL * (1 - shareH), 2),
    alphaNotes,
  };
}

/**
 * Live In-Play Time-Decay Dixon-Coles Model
 * Scales remaining expected goals by remaining match time (90 - t)/90,
 * applies live Red-Card multipliers (0.72x / 1.28x) & bounded Shots-on-Target pressure (+-12%),
 * and conditions probabilities on the live score (homeScore, awayScore).
 */
export function computeLiveTimeDecayDixonColes({
  lambdaH,
  lambdaA,
  rho = -0.06,
  minute = 0,
  homeScore = 0,
  awayScore = 0,
  homeRedCards = 0,
  awayRedCards = 0,
  homeSot = 0,
  awaySot = 0,
}) {
  const elapsed = clamp(Number(minute) || 0, 0, 89);
  const remFraction = Math.max(0.04, (90 - elapsed) / 90);

  let remH = Math.max(0.05, Number(lambdaH) * remFraction);
  let remA = Math.max(0.05, Number(lambdaA) * remFraction);

  // Red card differential adjustment
  const redDiff = (Number(awayRedCards) || 0) - (Number(homeRedCards) || 0);
  if (redDiff > 0) {
    remH *= Math.pow(1.28, redDiff);
    remA *= Math.pow(0.72, redDiff);
  } else if (redDiff < 0) {
    remA *= Math.pow(1.28, Math.abs(redDiff));
    remH *= Math.pow(0.72, Math.abs(redDiff));
  }

  // Bounded live Shots-on-Target momentum (+-12% cap)
  const totalSot = (Number(homeSot) || 0) + (Number(awaySot) || 0);
  if (totalSot >= 3) {
    const sotShareDiff = ((Number(homeSot) - Number(awaySot)) / totalSot);
    const pressureAdj = clamp(sotShareDiff * 0.12, -0.12, 0.12);
    remH *= 1 + pressureAdj;
    remA *= 1 - pressureAdj;
  }

  const remMatrix = buildDixonColesMatrix(remH, remA, rho * remFraction);
  const curH = Number(homeScore) || 0;
  const curA = Number(awayScore) || 0;

  let p1 = 0;
  let pX = 0;
  let p2 = 0;
  let pO05 = 0;
  let pO15 = 0;
  let pO25 = 0;
  let pNextGoal = 1 - Math.exp(-(remH + remA));

  // Recompute full-time outcome probabilities conditioned on current live score
  const pmfH = Array.from({ length: 7 }, (_, k) => poissonPmf(k, remH));
  const pmfA = Array.from({ length: 7 }, (_, k) => poissonPmf(k, remA));
  let total = 0;
  const joint = [];
  for (let dh = 0; dh < 7; dh++) {
    for (let da = 0; da < 7; da++) {
      const val = pmfH[dh] * pmfA[da] * dixonColesTau(dh, da, remH, remA, rho * remFraction);
      total += val;
      joint.push({ h: curH + dh, a: curA + da, val });
    }
  }
  for (const cell of joint) {
    const p = cell.val / (total || 1);
    if (cell.h > cell.a) p1 += p;
    else if (cell.h === cell.a) pX += p;
    else p2 += p;
    if (cell.h + cell.a >= 1) pO05 += p;
    if (cell.h + cell.a >= 2) pO15 += p;
    if (cell.h + cell.a >= 3) pO25 += p;
  }

  return {
    isLiveAdjusted: true,
    elapsedMinute: elapsed,
    remLambdaH: round(remH, 2),
    remLambdaA: round(remA, 2),
    p1: round(p1, 4),
    pX: round(pX, 4),
    p2: round(p2, 4),
    p1X: round(p1 + pX, 4),
    pX2: round(p2 + pX, 4),
    pO05: round(pO05, 4),
    pO15: round(pO15, 4),
    pO25: round(pO25, 4),
    pNextGoal: round(pNextGoal, 4),
    pNextGoalPct: round(pNextGoal * 100, 1),
    heatmap5x5: remMatrix.heatmap5x5,
  };
}

/**
 * C. Expected Value (EV%), Quarter-Kelly (<= 3.0% cap) & Tiered vs Strict +5% EV Sizing
 */
export function computeEvAndKelly(modelProb, bookieOdd, evMode = 'TIERED') {
  const p = clamp(Number(modelProb) || 0, 0.01, 0.99);
  const odd = Math.max(1.01, Number(bookieOdd) || 1.01);
  const fairOdd = round(1 / p, 2);
  const evPct = round((p * odd - 1) * 100, 2);
  const b = odd - 1;
  const fullKelly = b > 0 ? (b * p - (1 - p)) / b : 0;
  let quarterKellyPct = fullKelly > 0 ? Math.min(3.0, 0.25 * fullKelly * 100) : 0;

  // Apply Tiered EV caps or Strict +5% EV mode (1.05x)
  const minEvRequired = evMode === 'STRICT_5' ? 5.0 : 2.0;
  if (evPct < minEvRequired) {
    quarterKellyPct = 0;
  } else if (evMode === 'TIERED') {
    if (evPct >= 2.0 && evPct < 3.0) quarterKellyPct = Math.min(quarterKellyPct, 1.25);
    else if (evPct >= 3.0 && evPct < 5.0) quarterKellyPct = Math.min(quarterKellyPct, 1.5);
    else quarterKellyPct = Math.min(quarterKellyPct, 3.0);
  } else {
    quarterKellyPct = Math.min(quarterKellyPct, 3.0);
  }

  return {
    modelProb: round(p, 4),
    modelProbPct: round(p * 100, 1),
    fairOdd,
    evPct,
    quarterKellyPct: round(quarterKellyPct, 2),
    passesEvMode: evPct >= minEvRequired,
  };
}

/**
 * Auto-Compounding Bankroll from settled ledger results:
 * Auto-Bankroll = max(500, round(1000 + sum_settled Quarter-Kelly P/L))
 */
export function computeAutoBankroll(settledEntries = []) {
  const netProfit = settledEntries.reduce((sum, entry) => {
    if (entry.status !== 'WON' && entry.status !== 'LOST') return sum;
    return sum + (Number(entry.kellyProfitDollars) || Number(entry.unitProfit || 0) * 10);
  }, 0);
  return Math.max(500, Math.round(1000 + netProfit));
}

/**
 * D. Half-Split Poisson (2H > 1H & 0-0 HT Pivot)
 */
export function computeHalfSplitPoisson(totalLambda, isAnchorClub = false, anchorShare = 0.375) {
  const share1H = isAnchorClub ? clamp(anchorShare, 0.365, 0.385) : 0.43;
  const lambda1H = Math.max(0.2, totalLambda * share1H);
  const lambda2H = Math.max(0.25, totalLambda * (1 - share1H));

  let p2hGt1h = 0;
  let pEqual = 0;
  let p1hGt2h = 0;

  for (let g1 = 0; g1 <= 7; g1++) {
    const pg1 = poissonPmf(g1, lambda1H);
    for (let g2 = 0; g2 <= 7; g2++) {
      const pg2 = poissonPmf(g2, lambda2H);
      const joint = pg1 * pg2;
      if (g2 > g1) p2hGt1h += joint;
      else if (g2 === g1) pEqual += joint;
      else p1hGt2h += joint;
    }
  }

  const p2hOver05 = 1 - Math.exp(-lambda2H);
  return {
    lambda1H: round(lambda1H, 2),
    lambda2H: round(lambda2H, 2),
    p2hGt1h: round(p2hGt1h, 4),
    p2hGt1hPct: round(p2hGt1h * 100, 1),
    pEqual: round(pEqual, 4),
    pEqualPct: round(pEqual * 100, 1),
    p1hGt2h: round(p1hGt2h, 4),
    p1hGt2hPct: round(p1hGt2h * 100, 1),
    p2hOver05: round(p2hOver05, 4),
    p2hOver05Pct: round(p2hOver05 * 100, 1),
    fairOdd2hGt1h: round(1 / Math.max(0.05, p2hGt1h), 2),
    fairOdd2hO05: round(1 / Math.max(0.05, p2hOver05), 2),
  };
}

/**
 * E. Shannon Entropy (E16) normalized to [0, 100]% (>= 98.5% = coin-flip fail)
 */
export function computeShannonEntropy1X2(p1, pX, p2) {
  const probs = [p1, pX, p2].filter((p) => p > 0);
  const h = -probs.reduce((sum, p) => sum + p * Math.log2(p), 0);
  const normalizedPct = (h / Math.log2(3)) * 100;
  return round(normalizedPct, 2);
}

/**
 * Closing Line Value (CLV %) = ((Tip Odd / Closing Odd) - 1) * 100
 */
export function computeClvPct(tipOdd, closingOdd) {
  const t = Number(tipOdd);
  const c = Number(closingOdd);
  if (!t || !c || c <= 1) return 0;
  return round(((t / c) - 1) * 100, 2);
}

/**
 * Brier Calibration Score: (1/N) * sum((p_model - y)^2) (< 0.18 = sharp calibration)
 */
export function computeBrierScore(settledEntries = []) {
  const graded = settledEntries.filter((e) => (e.status === 'WON' || e.status === 'LOST') && e.modelProb > 0);
  if (!graded.length) return null;
  const sumSq = graded.reduce((sum, e) => {
    const y = e.status === 'WON' ? 1 : 0;
    const p = Number(e.modelProb);
    return sum + (p - y) * (p - y);
  }, 0);
  return round(sumSq / graded.length, 4);
}

/**
 * Haversine Great-Circle Travel Distance (km)
 */
export function haversineKm(lat1, lon1, lat2, lon2) {
  if ([lat1, lon1, lat2, lon2].some((v) => v == null || Number.isNaN(Number(v)))) return 220;
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/**
 * Poisson early-interval probabilities (5-Min U0.5 and 10-Min Draw X)
 */
export function computeSlowStartIntervals(totalLambda, leagueEarlyRate = 0.075) {
  // Expected goals in first 15 mins anchored to league early goal share
  const lambda15m = Math.max(0.06, totalLambda * leagueEarlyRate * 1.4);
  const lambda5m = lambda15m / 3;
  const lambda10m = (lambda15m * 2) / 3;

  const p5mUnder05 = Math.exp(-lambda5m);
  // 10-min Draw (X) includes 0-0 plus small symmetric 1-1 chance
  const lh10 = lambda10m * 0.54;
  const la10 = lambda10m * 0.46;
  const p10mDraw = Math.exp(-lambda10m) + poissonPmf(1, lh10) * poissonPmf(1, la10);

  return {
    p5mUnder05: round(p5mUnder05, 4),
    p5mUnder05Pct: round(p5mUnder05 * 100, 1),
    fairOdd5mU05: round(1 / Math.max(0.05, p5mUnder05), 2),
    p10mDraw: round(p10mDraw, 4),
    p10mDrawPct: round(p10mDraw * 100, 1),
    fairOdd10mDraw: round(1 / Math.max(0.05, p10mDraw), 2),
  };
}
