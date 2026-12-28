import { NextResponse } from 'next/server';

const FALLBACK = {
  selic: 13.75,
  cdi: 13.65,
  ipca12m: 4.5,
  source: 'fallback' as const,
};

function parsePtNumber(raw: string): number {
  const n = Number(String(raw).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

async function fetchSeriesLast(code: number, count = 1) {
  const res = await fetch(
    `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${code}/dados/ultimos/${count}?formato=json`,
    // Se o Banco Central não responder em 5s, segue com as taxas de referência
    { next: { revalidate: 21600 }, signal: AbortSignal.timeout(5000) }
  );
  if (!res.ok) throw new Error('BCB request failed');
  return (await res.json()) as Array<{ data: string; valor: string }>;
}

export async function GET() {
  try {
    const [selicArr, cdiArr, ipcaArr] = await Promise.all([
      fetchSeriesLast(432, 1),
      fetchSeriesLast(4389, 1),
      fetchSeriesLast(433, 12),
    ]);

    const selic = parsePtNumber(selicArr?.[0]?.valor) || FALLBACK.selic;
    const cdi = parsePtNumber(cdiArr?.[0]?.valor) || Math.max(selic - 0.1, 0);

    let ipca12m = FALLBACK.ipca12m;
    if (Array.isArray(ipcaArr) && ipcaArr.length > 0) {
      const factor = ipcaArr.reduce((acc, item) => acc * (1 + parsePtNumber(item.valor) / 100), 1);
      ipca12m = Number(((factor - 1) * 100).toFixed(2));
    }

    return NextResponse.json({
      selic,
      cdi,
      ipca12m,
      updatedAt: new Date().toISOString(),
      source: 'bcb_live',
    });
  } catch {
    return NextResponse.json({ ...FALLBACK, updatedAt: new Date().toISOString() });
  }
}
