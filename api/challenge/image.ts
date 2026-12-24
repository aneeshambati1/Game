import { Buffer } from 'node:buffer';
import type { IncomingMessage, ServerResponse } from 'node:http';

type Request = IncomingMessage & { query?: Record<string, string | string[] | undefined> };
type Response = ServerResponse & {
  status(code: number): Response;
  json(value: unknown): Response;
};

const ALLOWED_SYNTHETIC_ROWS: Record<string, string> = {
  "0": "full_synthetic_063970",
  "25": "full_synthetic_019429",
  "51": "full_synthetic_000898",
  "82": "full_synthetic_046499",
  "109": "full_synthetic_009360",
  "124": "full_synthetic_069447",
  "143": "full_synthetic_048545",
  "155": "full_synthetic_057970",
  "170": "full_synthetic_030532",
  "191": "full_synthetic_030064",
  "198": "full_synthetic_029276",
  "217": "full_synthetic_013373",
  "250": "full_synthetic_054167",
  "267": "full_synthetic_064858",
  "289": "full_synthetic_047809",
  "305": "full_synthetic_008179",
  "329": "full_synthetic_068413",
  "355": "full_synthetic_013255",
  "379": "full_synthetic_049400",
  "394": "full_synthetic_055289",
  "409": "full_synthetic_065734",
  "421": "full_synthetic_004102",
  "433": "full_synthetic_028741",
  "447": "full_synthetic_068812",
  "472": "full_synthetic_061516",
  "493": "full_synthetic_004644",
  "520": "full_synthetic_005724",
  "541": "full_synthetic_055368",
  "560": "full_synthetic_033324",
  "580": "full_synthetic_044696",
  "607": "full_synthetic_013649",
  "626": "full_synthetic_055330",
  "644": "full_synthetic_002519",
  "656": "full_synthetic_062125",
  "690": "full_synthetic_012794",
  "705": "full_synthetic_058910",
  "734": "full_synthetic_063409",
  "755": "full_synthetic_019681",
  "768": "full_synthetic_030930",
  "800": "full_synthetic_069184",
  "823": "full_synthetic_006709",
  "852": "full_synthetic_031701",
  "882": "full_synthetic_018926",
  "894": "full_synthetic_001362",
  "906": "full_synthetic_020973",
  "926": "full_synthetic_048430",
  "940": "full_synthetic_014350",
  "951": "full_synthetic_067615",
  "968": "full_synthetic_033163",
  "995": "full_synthetic_028599"
};

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });

  const rawRow = req.query?.row ?? new URL(req.url ?? '/', 'https://local.invalid').searchParams.get('row') ?? '';
  const row = Array.isArray(rawRow) ? rawRow[0] : rawRow;
  const expectedId = ALLOWED_SYNTHETIC_ROWS[String(row)];
  if (!expectedId) return res.status(404).json({ error: 'Unknown image challenge.' });

  try {
    const metadataResponse = await fetch(
      'https://datasets-server.huggingface.co/rows?dataset=saberzl%2FSID_Set&config=default&split=train&offset=' + encodeURIComponent(String(row)) + '&length=1',
      { headers: { 'User-Agent': 'BeatTheForger/1.0 (visual challenge proxy)' }, signal: AbortSignal.timeout(9000) },
    );
    if (!metadataResponse.ok) return res.status(502).json({ error: 'The visual challenge source is temporarily unavailable.' });
    const payload = await metadataResponse.json() as {
      rows?: Array<{ row?: { img_id?: string; label?: number; image?: { src?: string } } }>;
    };
    const sourceRow = payload.rows?.[0]?.row;
    if (!sourceRow || sourceRow.img_id !== expectedId || sourceRow.label !== 1 || !sourceRow.image?.src) {
      return res.status(502).json({ error: 'The image failed source-label verification.' });
    }

    const imageUrl = new URL(sourceRow.image.src);
    if (imageUrl.protocol !== 'https:' ||
        imageUrl.hostname !== 'datasets-server.huggingface.co' ||
        !imageUrl.pathname.startsWith('/cached-assets/saberzl/SID_Set/')) {
      return res.status(502).json({ error: 'The image source did not pass origin validation.' });
    }

    const imageResponse = await fetch(imageUrl, { signal: AbortSignal.timeout(10000) });
    if (!imageResponse.ok) return res.status(502).json({ error: 'The visual challenge could not be loaded.' });
    const contentType = imageResponse.headers.get('content-type') ?? 'image/jpeg';
    if (!contentType.startsWith('image/')) return res.status(502).json({ error: 'The source did not return an image.' });

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(Buffer.from(await imageResponse.arrayBuffer()));
  } catch {
    return res.status(502).json({ error: 'The visual challenge could not be loaded.' });
  }
}

export const config = { maxDuration: 20, regions: ['bom1'] };
