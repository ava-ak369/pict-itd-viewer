/** Same feature math as pict_itd_train_predictive.py */

function mean(values) {
  let sum = 0;
  for (const value of values) sum += value;
  return sum / values.length;
}

function stdev(values) {
  const avg = mean(values);
  let sum = 0;
  for (const value of values) {
    const delta = value - avg;
    sum += delta * delta;
  }
  return Math.sqrt(sum / values.length);
}

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = (p / 100) * (sorted.length - 1);
  const low = Math.floor(index);
  const high = Math.ceil(index);
  if (low === high) return sorted[low];
  const weight = index - low;
  return sorted[low] * (1 - weight) + sorted[high] * weight;
}

export function computePolarityCoherence(close, momentumWindow = 10, volWindow = 10) {
  const n = close.length;
  const momentum = new Array(n).fill(0);
  const volatility = new Array(n).fill(0);

  for (let i = momentumWindow; i < n; i++) {
    const start = close[i - momentumWindow];
    momentum[i] = (close[i] - start) / start;
  }

  for (let i = volWindow; i < n; i++) {
    const window = close.slice(i - volWindow, i);
    const returns = [];
    for (let j = 1; j < window.length; j++) {
      returns.push((window[j] - window[j - 1]) / window[j - 1]);
    }
    volatility[i] = stdev(returns);
  }

  const polarity = momentum.map((value) => Math.tanh(value * 5));

  const nonzeroVol = [];
  for (const value of volatility) {
    if (value !== 0) nonzeroVol.push(value);
  }
  const maxVol = percentile(nonzeroVol, 95);

  const coherence = volatility.map(
    (value) => 1 - Math.min(1, Math.max(0, value / (maxVol + 1e-8)))
  );

  return { polarity, coherence };
}

export function latestReadout(close, polarity, coherence) {
  const i = close.length - 1;
  const polarityNow = polarity[i];
  const coherenceNow = coherence[i];

  let bias = "flat";
  if (polarityNow > 0.15) bias = "uptrend";
  else if (polarityNow < -0.15) bias = "downtrend";

  const texture = coherenceNow >= 0.55 ? "smooth" : "choppy";

  return {
    close: close[i],
    polarity: polarityNow,
    coherence: coherenceNow,
    bias,
    texture,
  };
}
