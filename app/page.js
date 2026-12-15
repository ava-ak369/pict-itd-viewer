"use client";

import { useState } from "react";

const SAMPLES = ["AAPL", "MSFT", "SPY"];

function formatSigned(value) {
  const number = Number(value);
  const text = number.toFixed(2);
  return number > 0 ? `+${text}` : text;
}

function linePath(values, width, height, min, max) {
  const span = max - min || 1;
  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height - ((value - min) / span) * height;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function SignalChart({ history }) {
  const width = 640;
  const height = 180;
  const polarity = history.map((point) => point.polarity);
  const coherence = history.map((point) => point.coherence);

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Polarity and coherence over the last 120 sessions">
        <path d={linePath(coherence, width, height, 0, 1)} className="coherence" />
        <path d={linePath(polarity, width, height, -1, 1)} className="polarity" />
      </svg>
      <figcaption>
        <span className="swatch polarity">Polarity</span>
        <span className="swatch coherence">Coherence</span>
        <span>{history[0].date} → {history[history.length - 1].date}</span>
      </figcaption>
    </figure>
  );
}

export default function HomePage() {
  const [ticker, setTicker] = useState("AAPL");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function lookup(nextTicker) {
    const symbol = (nextTicker ?? ticker).trim().toUpperCase();
    if (!symbol) return;
    setTicker(symbol);
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`/api/signal?ticker=${encodeURIComponent(symbol)}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Lookup failed.");
      setResult(payload);
    } catch (err) {
      setResult(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <header>
        <p className="eyebrow">PICT-ITD</p>
        <h1>Polarity and coherence</h1>
        <p className="lede">
          Enter a ticker. This uses the same 10-day math as your training script:
          polarity is smoothed momentum, coherence is how orderly the recent moves are.
        </p>
      </header>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          lookup();
        }}
      >
        <label htmlFor="ticker">Ticker</label>
        <div className="row">
          <input
            id="ticker"
            value={ticker}
            onChange={(event) => setTicker(event.target.value.toUpperCase())}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={12}
          />
          <button type="submit" disabled={loading}>
            {loading ? "Reading…" : "Read signal"}
          </button>
        </div>
        <div className="samples">
          {SAMPLES.map((symbol) => (
            <button key={symbol} type="button" onClick={() => lookup(symbol)} disabled={loading}>
              {symbol}
            </button>
          ))}
        </div>
      </form>

      {error ? <p className="error">{error}</p> : null}

      {result ? (
        <section className="readout">
          <div className="meta">
            <strong>{result.ticker}</strong>
            <span>as of {result.asOf}</span>
            <span>close {result.close.toFixed(2)}</span>
          </div>
          <div className="meters">
            <article>
              <h2>Polarity</h2>
              <p className={`value ${result.bias}`}>{formatSigned(result.polarity)}</p>
              <p>{result.bias}</p>
            </article>
            <article>
              <h2>Coherence</h2>
              <p className="value">{result.coherence.toFixed(2)}</p>
              <p>{result.texture}</p>
            </article>
          </div>
          <SignalChart history={result.history} />
          <p className="note">{result.note}</p>
        </section>
      ) : null}
    </main>
  );
}
