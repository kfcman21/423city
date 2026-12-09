// Vercel Serverless Function: Tripo3D CDN .glb 모델 CORS 안전 프록시

interface ReqLike {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface ResLike {
  status: (code: number) => ResLike;
  send: (body: Buffer | string) => void;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

const ALLOWED_HOST_SUFFIXES = ['tripo3d.ai', 'tripo3ds.com', 'cloudfront.net', 'amazonaws.com'];

export default async function handler(req: ReqLike, res: ResLike) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const rawUrl = Array.isArray(req.query?.url) ? req.query?.url[0] : req.query?.url;
  if (!rawUrl) {
    return res.status(400).json({ error: 'url is required' });
  }

  try {
    const parsed = new URL(rawUrl);
    const isAllowed =
      parsed.protocol === 'https:' &&
      ALLOWED_HOST_SUFFIXES.some((suffix) => parsed.hostname === suffix || parsed.hostname.endsWith(`.${suffix}`));
    if (!isAllowed) {
      return res.status(403).json({ error: 'Host not allowed for Tripo GLB proxy' });
    }

    const upstream = await fetch(parsed.toString());
    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: 'Failed to fetch GLB model' });
    }

    const arrayBuf = await upstream.arrayBuffer();
    res.setHeader('Content-Type', 'model/gltf-binary');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(Buffer.from(arrayBuf));
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
}
