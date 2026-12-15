import { computePolarityCoherence, latestReadout } from "../../../lib/signals";

const TICKER = /^[A-Za-z0-9.-]{1,12}$/;

function seriesFromChart(payload) {
  const result = payload?.chart?.result?.[0];
  if (!result) {
    const message = payload?.chart?.error?.description || "No price data returned.";
    const error = new Error(message);
    error.status = 404;
    throw error;
  }

  const timestamps = result.timestamp || [];
  const adj = result.indicators?.adjclose?.[0]?.adjclose;
  const raw = result.indicators?.quote?.[0]?.close;
  const prices = adj?.length ? adj : raw;

  const points = [];
  for (let i = 0; i < timestamps.length; i++) {
    const price = prices?.[i];
    if (price == null || !Number.isFinite(price) || price <= 0) continue;
    points.push({
      date: new Date(timestamps[i] * 1000).toISOString().slice(0, 10),
      close: price,
    });
  }

  if (points.length < 40) {
    const error = new Error("Not enough daily prices to compute a 10-day signal.");
    error.status = 404;
    throw error;
  }

  return points;
}

async function fetchDailyPrices(ticker) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=5y&interval=1d`;
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      Accept: "application/json",
    },
    next: { revalidate: 60 * 30 },
  });

  if (!response.ok) {
    const error = new Error("Price service did not return data for that ticker.");
    error.status = 502;
    throw error;
  }

  return seriesFromChart(await response.json());
}

export async function GET(request) {
  const ticker = new URL(request.url).searchParams.get("ticker")?.trim().toUpperCase() || "";

  if (!TICKER.test(ticker)) {
    return Response.json(
      { error: "Enter a ticker such as AAPL, MSFT, or SPY." },
      { status: 400 }
    );
  }

  try {
    const points = await fetchDailyPrices(ticker);
    const close = points.map((point) => point.close);
    const { polarity, coherence } = computePolarityCoherence(close);
    const readout = latestReadout(close, polarity, coherence);

    const history = points.slice(-120).map((point, index, recent) => {
      const source = points.length - recent.length + index;
      return {
        date: point.date,
        close: point.close,
        polarity: polarity[source],
        coherence: coherence[source],
      };
    });

    return Response.json({
      ticker,
      asOf: points[points.length - 1].date,
      ...readout,
      history,
      note: "Educational readout of recent price shape. It is not a forecast or a trade recommendation.",
    });
  } catch (error) {
    const status = error.status || 500;
    return Response.json(
      { error: error.message || "Could not compute the signal." },
      { status }
    );
  }
}
