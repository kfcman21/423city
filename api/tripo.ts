// Vercel Serverless Function: Tripo3D OpenAPI v2 연동 (Text-to-3D / Image-to-3D / Poll)
// Vercel 대시보드 Environment Variables에 TRIPO_API_KEY 를 설정하면 즉시 활성화됩니다.

interface ReqLike {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: Record<string, unknown>;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

const TRIPO_BASE = process.env.TRIPO_API_BASE || 'https://api.tripo3d.ai/v2/openapi';

export default async function handler(req: ReqLike, res: ResLike) {
  res.setHeader('Cache-Control', 'no-store');
  const apiKey = process.env.TRIPO_API_KEY;

  if (req.method === 'GET') {
    const action = Array.isArray(req.query?.action) ? req.query?.action[0] : req.query?.action;

    if (action === 'status') {
      return res.status(200).json({
        configured: Boolean(apiKey),
        endpoint: TRIPO_BASE,
      });
    }

    if (action === 'poll') {
      if (!apiKey) {
        return res.status(400).json({ error: 'TRIPO_API_KEY_MISSING' });
      }
      const taskId = Array.isArray(req.query?.taskId) ? req.query?.taskId[0] : req.query?.taskId;
      if (!taskId) {
        return res.status(400).json({ error: 'taskId is required' });
      }
      try {
        const resp = await fetch(`${TRIPO_BASE}/task/${encodeURIComponent(taskId)}`, {
          headers: { Authorization: `Bearer ${apiKey}` },
        });
        const data = (await resp.json()) as {
          code?: number;
          message?: string;
          data?: {
            status?: string;
            progress?: number;
            output?: { pbr_model?: string; model?: string; rendered_image?: string };
          };
        };
        if (!resp.ok || (data.code !== undefined && data.code !== 0)) {
          return res.status(502).json({ error: data.message || 'Tripo poll failed', raw: data });
        }
        const task = data.data || {};
        const modelUrl = task.output?.pbr_model || task.output?.model || null;
        return res.status(200).json({
          status: task.status || 'running',
          progress: task.progress ?? 0,
          modelUrl,
          proxyModelUrl: modelUrl ? `/api/tripo-proxy?url=${encodeURIComponent(modelUrl)}` : null,
          thumbnailUrl: task.output?.rendered_image || null,
        });
      } catch (err) {
        return res.status(500).json({ error: String(err) });
      }
    }

    return res.status(400).json({ error: 'Unknown GET action' });
  }

  if (req.method === 'POST') {
    if (!apiKey) {
      return res.status(400).json({
        error: 'TRIPO_API_KEY_MISSING',
        message: 'Vercel 프로젝트 환경 변수에 TRIPO_API_KEY를 설정해 주세요.',
      });
    }

    let rawBody: unknown = req.body || {};
    if (typeof rawBody === 'string') {
      try {
        rawBody = JSON.parse(rawBody);
      } catch {
        return res.status(400).json({ error: 'Invalid JSON body' });
      }
    }
    const body = (rawBody || {}) as {
      action?: string;
      prompt?: string;
      imageBase64?: string;
      modelVersion?: string;
    };

    try {
      // 1) Text-to-Model
      if (body.action === 'text_to_model') {
        const prompt = String(body.prompt || '').trim();
        if (!prompt) return res.status(400).json({ error: 'prompt is required' });

        const resp = await fetch(`${TRIPO_BASE}/task`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            type: 'text_to_model',
            prompt,
            model_version: body.modelVersion || 'v2.5-20250123',
            texture: true,
            pbr: true,
          }),
        });
        const data = (await resp.json()) as { code?: number; message?: string; data?: { task_id?: string } };
        if (!resp.ok || !data.data?.task_id) {
          return res.status(502).json({ error: data.message || 'Tripo text_to_model failed', raw: data });
        }
        return res.status(200).json({ taskId: data.data.task_id });
      }

      // 2) Image-to-Model (M06 친환경 개발 계획서 그림/사진 -> 3D)
      if (body.action === 'image_to_model') {
        const dataUrl = String(body.imageBase64 || '');
        const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
        if (!match) {
          return res.status(400).json({ error: 'Valid base64 image data URL is required' });
        }
        const ext = match[1].toLowerCase() === 'jpg' ? 'jpeg' : match[1].toLowerCase();
        const buffer = Buffer.from(match[2], 'base64');

        const form = new FormData();
        const blob = new Blob([buffer], { type: `image/${ext}` });
        form.append('file', blob, `sketch.${ext}`);

        const uploadResp = await fetch(`${TRIPO_BASE}/upload`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}` },
          body: form,
        });
        const uploadData = (await uploadResp.json()) as {
          code?: number;
          message?: string;
          data?: { image_token?: string };
        };
        const imageToken = uploadData.data?.image_token;
        if (!uploadResp.ok || !imageToken) {
          return res.status(502).json({ error: uploadData.message || 'Tripo image upload failed', raw: uploadData });
        }

        const taskResp = await fetch(`${TRIPO_BASE}/task`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            type: 'image_to_model',
            model_version: body.modelVersion || 'v2.5-20250123',
            file: {
              type: ext,
              file_token: imageToken,
            },
            texture: true,
            pbr: true,
          }),
        });
        const taskData = (await taskResp.json()) as {
          code?: number;
          message?: string;
          data?: { task_id?: string };
        };
        if (!taskResp.ok || !taskData.data?.task_id) {
          return res.status(502).json({ error: taskData.message || 'Tripo image_to_model failed', raw: taskData });
        }
        return res.status(200).json({ taskId: taskData.data.task_id });
      }

      return res.status(400).json({ error: 'Unknown POST action' });
    } catch (err) {
      return res.status(500).json({ error: String(err) });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
