import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 4230);
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

fs.mkdirSync(DATA_DIR, { recursive: true });

function emptyDb() {
  return {
    teachers: [],
    classrooms: {},
  };
}

function loadDb() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const init = emptyDb();
      saveDb(init);
      return init;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      teachers: Array.isArray(parsed.teachers) ? parsed.teachers : [],
      classrooms: parsed.classrooms && typeof parsed.classrooms === 'object' ? parsed.classrooms : {},
    };
  } catch (err) {
    console.error('[423city-api] DB load failed, starting fresh:', err);
    return emptyDb();
  }
}

function saveDb(dbObj) {
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(dbObj, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

let db = loadDb();

// 학급별 SSE 구독자 관리 (classCode -> Set<http.ServerResponse>)
const sseClients = new Map();

function broadcastRoom(classCode, eventType = 'updated') {
  const code = String(classCode || '').trim().toUpperCase();
  const payload = `data: ${JSON.stringify({ type: eventType, classCode: code, at: Date.now() })}\n\n`;
  if (code === '*') {
    for (const set of sseClients.values()) {
      for (const res of set) {
        try {
          res.write(payload);
        } catch {
          // 무시
        }
      }
    }
    return;
  }
  const set = sseClients.get(code);
  if (!set) return;
  for (const res of set) {
    try {
      res.write(payload);
    } catch {
      // 무시
    }
  }
}

// SSE keep-alive heartbeat (25초마다 연결 유지)
setInterval(() => {
  for (const set of sseClients.values()) {
    for (const res of set) {
      try {
        res.write(': ping\n\n');
      } catch {
        // 무시
      }
    }
  }
}, 25000);

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 10 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function normalizeCode(raw) {
  return String(raw || '').trim().toUpperCase();
}

function generateClassCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `423-${suffix}`;
}

function validateCustomCode(rawCustom, existingCodes) {
  if (rawCustom.length > 0) {
    const upperCustom = rawCustom.toUpperCase();
    if (!/^[A-Z0-9-]+$/.test(upperCustom)) {
      return {
        ok: false,
        error: '학급 코드는 영문, 숫자, 하이픈(-)만 입력할 수 있어요. (예: 403-ECO)',
      };
    }
    if (upperCustom.length < 3 || upperCustom.length > 16) {
      return { ok: false, error: '학급 코드는 3자 이상 16자 이하로 입력해 주세요.' };
    }
    if (!/[A-Z0-9]/.test(upperCustom) || upperCustom.startsWith('-') || upperCustom.endsWith('-')) {
      return { ok: false, error: '학급 코드는 영문 또는 숫자로 시작하고 끝나야 해요.' };
    }
    if (existingCodes.has(upperCustom)) {
      return {
        ok: false,
        error: `학급 코드 '${upperCustom}'는 이미 사용 중이에요. 다른 코드를 입력하거나 비워 두세요.`,
      };
    }
    return { ok: true, code: upperCustom };
  }

  let code = generateClassCode();
  let tries = 0;
  while (existingCodes.has(code) && tries < 100) {
    code = generateClassCode();
    tries += 1;
  }
  if (existingCodes.has(code)) {
    return { ok: false, error: '학급 코드 자동 생성에 실패했어요. 다시 시도해 주세요.' };
  }
  return { ok: true, code };
}

function listClassroomSummaries() {
  return Object.values(db.classrooms)
    .map((entry) => entry.summary)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

function mergeSubmissions(existingList, incomingList, isExplicitDelta) {
  const byKey = new Map();
  for (const sub of Array.isArray(existingList) ? existingList : []) {
    if (!sub || sub.studentNumber === undefined || !sub.missionId) continue;
    byKey.set(`${sub.studentNumber}:${sub.missionId}`, sub);
  }

  for (const inc of Array.isArray(incomingList) ? incomingList : []) {
    if (!inc || inc.studentNumber === undefined || !inc.missionId) continue;
    const key = `${inc.studentNumber}:${inc.missionId}`;
    const cur = byKey.get(key);

    if (!cur) {
      byKey.set(key, inc);
      continue;
    }

    if (isExplicitDelta) {
      byKey.set(key, inc);
      continue;
    }

    const incTime = Date.parse(inc.submittedAt || '') || 0;
    const curTime = Date.parse(cur.submittedAt || '') || 0;

    if (incTime > curTime) {
      byKey.set(key, inc);
      continue;
    }

    if (inc.id === cur.id) {
      const reviewed = cur.status === 'pending' && inc.status !== 'pending';
      const stamped = Boolean(inc.teacherStamp) && !cur.teacherStamp;
      const feedbackAdded = Boolean(inc.teacherFeedback) && !cur.teacherFeedback;
      if (reviewed || stamped || feedbackAdded) {
        byKey.set(key, inc);
      }
    }
  }

  return Array.from(byKey.values()).sort((a, b) =>
    String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')),
  );
}

function mergePosters(existingList, incomingList, isExplicitDelta) {
  const byCandidate = new Map();
  for (const p of Array.isArray(existingList) ? existingList : []) {
    if (!p || p.candidateNumber === undefined) continue;
    byCandidate.set(Number(p.candidateNumber), p);
  }

  for (const inc of Array.isArray(incomingList) ? incomingList : []) {
    if (!inc || inc.candidateNumber === undefined) continue;
    const key = Number(inc.candidateNumber);
    const cur = byCandidate.get(key);
    if (!cur || isExplicitDelta) {
      byCandidate.set(key, inc);
      continue;
    }
    const incTime = Date.parse(inc.createdAt || '') || 0;
    const curTime = Date.parse(cur.createdAt || '') || 0;
    if (incTime >= curTime) {
      byCandidate.set(key, inc);
    }
  }

  return Array.from(byCandidate.values()).sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
  );
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  let pathname = parsedUrl.pathname;
  if (pathname.startsWith('/423city/api/')) {
    pathname = pathname.slice('/423city'.length);
  }

  try {
    // 1. 헬스 체크
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        mode: 'oracle-cloud',
        teachersCount: db.teachers.length,
        classroomsCount: Object.keys(db.classrooms).length,
      });
    }

    // 2. 등록된 교사 수 조회
    if (req.method === 'GET' && pathname === '/api/teachers/count') {
      return sendJson(res, 200, { count: db.teachers.length });
    }

    // 3. 교사 회원가입
    if (req.method === 'POST' && pathname === '/api/teachers/register') {
      const body = await readJsonBody(req);
      const username = String(body.username || '').trim().toLowerCase();
      const passwordHash = String(body.passwordHash || '').trim();
      const displayName = String(body.displayName || '').trim();
      const schoolName = String(body.schoolName || '').trim() || '초등학교';

      if (username.length < 3 || !/^[a-z0-9._-]+$/.test(username)) {
        return sendJson(res, 400, { ok: false, error: '교사 아이디는 영문 소문자·숫자 3자 이상 입력해 주세요.' });
      }
      if (!passwordHash) {
        return sendJson(res, 400, { ok: false, error: '비밀번호를 입력해 주세요.' });
      }
      if (displayName.length < 2) {
        return sendJson(res, 400, { ok: false, error: '선생님 표시 이름을 2자 이상 입력해 주세요.' });
      }
      if (db.teachers.some((t) => t.username.toLowerCase() === username)) {
        return sendJson(res, 409, { ok: false, error: '이미 사용 중인 아이디예요. 다른 아이디를 입력해 주세요.' });
      }

      const created = {
        id: 'tch_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        username,
        passwordHash,
        displayName,
        schoolName,
        createdAt: new Date().toISOString(),
      };
      db.teachers.unshift(created);
      saveDb(db);

      return sendJson(res, 201, {
        ok: true,
        teacher: {
          id: created.id,
          username: created.username,
          password: '',
          displayName: created.displayName,
          schoolName: created.schoolName,
          createdAt: created.createdAt,
        },
      });
    }

    // 4. 교사 로그인
    if (req.method === 'POST' && pathname === '/api/teachers/login') {
      const body = await readJsonBody(req);
      const username = String(body.username || '').trim().toLowerCase();
      const passwordHash = String(body.passwordHash || '').trim();

      if (db.teachers.length === 0) {
        return sendJson(res, 401, {
          ok: false,
          error: '등록된 교사 계정이 없습니다. 먼저 [교사 회원가입]을 진행해 주세요.',
        });
      }

      const found = db.teachers.find(
        (t) => t.username.toLowerCase() === username && t.passwordHash === passwordHash,
      );
      if (!found) {
        return sendJson(res, 401, { ok: false, error: '아이디 또는 비밀번호가 맞지 않아요.' });
      }

      return sendJson(res, 200, {
        ok: true,
        teacher: {
          id: found.id,
          username: found.username,
          password: '',
          displayName: found.displayName,
          schoolName: found.schoolName,
          createdAt: found.createdAt,
        },
      });
    }

    // 5. 전체 학급 목록 조회
    if (req.method === 'GET' && pathname === '/api/classrooms') {
      return sendJson(res, 200, { classrooms: listClassroomSummaries() });
    }

    // 6. 새 학급 개설
    if (req.method === 'POST' && pathname === '/api/classrooms') {
      const body = await readJsonBody(req);
      const teacher = body.teacher || {};
      if (!teacher.id || !teacher.displayName) {
        return sendJson(res, 400, { ok: false, error: '교사 로그인 정보가 필요합니다.' });
      }
      const className = String(body.className || '').trim();
      if (className.length < 2) {
        return sendJson(res, 400, { ok: false, error: '교실 이름을 2자 이상 입력해 주세요.' });
      }
      const maxStudents = Math.max(1, Math.min(40, Math.round(Number(body.maxStudents) || 25)));
      const unlockedMissionOrder = Math.max(1, Math.min(14, Math.round(Number(body.unlockedMissionOrder) || 14)));
      const authMode = ['pure', 'device_bind', 'icon_pin'].includes(body.authMode) ? body.authMode : 'pure';

      const existingCodes = new Set(Object.keys(db.classrooms).map((k) => k.toUpperCase()));
      const codeCheck = validateCustomCode(String(body.customCode || '').trim(), existingCodes);
      if (!codeCheck.ok || !codeCheck.code) {
        return sendJson(res, 400, { ok: false, error: codeCheck.error });
      }

      const code = codeCheck.code;
      const now = new Date().toISOString();
      const summary = {
        classCode: code,
        className,
        teacherId: String(teacher.id),
        teacherName: String(teacher.displayName),
        maxStudents,
        authMode,
        createdAt: now,
      };
      const initialState = {
        config: {
          className,
          classCode: code,
          teacherId: String(teacher.id),
          teacherName: String(teacher.displayName),
          maxStudents,
          authMode,
          unlockedMissionOrder,
          isPaused: false,
          teacherPin: '',
          electionRevealed: false,
        },
        students: {},
        submissions: [],
        posters: [],
        votes: {},
      };

      db.classrooms[code] = { summary, state: initialState, updatedAt: now };
      saveDb(db);
      broadcastRoom(code, 'created');

      return sendJson(res, 201, { ok: true, classroom: summary, state: initialState });
    }

    // 7. 단일 학급 요약 조회 / 수정 / 삭제
    const classMatch = pathname.match(/^\/api\/classrooms\/([^/]+)$/);
    if (classMatch) {
      const code = normalizeCode(decodeURIComponent(classMatch[1]));
      if (req.method === 'GET') {
        const entry = db.classrooms[code];
        return sendJson(res, 200, { classroom: entry ? entry.summary : null });
      }
      if (req.method === 'PATCH') {
        const entry = db.classrooms[code];
        if (!entry) return sendJson(res, 404, { ok: false, error: '학급을 찾을 수 없어요.' });
        const body = await readJsonBody(req);
        if (body.className !== undefined) {
          entry.summary.className = String(body.className);
          entry.state.config.className = String(body.className);
        }
        if (body.maxStudents !== undefined) {
          const v = Math.max(1, Math.min(40, Math.round(Number(body.maxStudents) || 25)));
          entry.summary.maxStudents = v;
          entry.state.config.maxStudents = v;
        }
        if (body.authMode !== undefined && ['pure', 'device_bind', 'icon_pin'].includes(body.authMode)) {
          entry.summary.authMode = body.authMode;
          entry.state.config.authMode = body.authMode;
        }
        entry.updatedAt = new Date().toISOString();
        saveDb(db);
        broadcastRoom(code, 'updated');
        return sendJson(res, 200, { ok: true, classroom: entry.summary });
      }
      if (req.method === 'DELETE') {
        delete db.classrooms[code];
        saveDb(db);
        broadcastRoom(code, 'deleted');
        return sendJson(res, 200, { ok: true });
      }
    }

    // 8. 실시간 SSE 스트림
    const eventsMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/events$/);
    if (req.method === 'GET' && eventsMatch) {
      const code = normalizeCode(decodeURIComponent(eventsMatch[1]));
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
        'Access-Control-Allow-Origin': '*',
      });
      res.write(`data: ${JSON.stringify({ type: 'connected', classCode: code, at: Date.now() })}\n\n`);

      if (!sseClients.has(code)) sseClients.set(code, new Set());
      sseClients.get(code).add(res);

      req.on('close', () => {
        const set = sseClients.get(code);
        if (set) {
          set.delete(res);
          if (set.size === 0) sseClients.delete(code);
        }
      });
      return;
    }

    // 9. 학급 학생 데이터 초기화
    const resetMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/reset$/);
    if (req.method === 'POST' && resetMatch) {
      const code = normalizeCode(decodeURIComponent(resetMatch[1]));
      const entry = db.classrooms[code];
      if (!entry) return sendJson(res, 404, { ok: false, error: '학급을 찾을 수 없어요.' });

      entry.state = {
        config: {
          ...entry.state.config,
          isPaused: false,
          electionRevealed: false,
          activeEvent: undefined,
        },
        students: {},
        submissions: [],
        posters: [],
        votes: {},
      };
      entry.updatedAt = new Date().toISOString();
      saveDb(db);
      broadcastRoom(code, 'updated');
      return sendJson(res, 200, { ok: true, state: entry.state });
    }

    // 10. 학급 전체 상태 조회 / 동시성 안전 병합 저장
    const roomMatch = pathname.match(/^\/api\/rooms\/([^/]+)$/);
    if (roomMatch) {
      const code = normalizeCode(decodeURIComponent(roomMatch[1]));
      if (req.method === 'GET') {
        const entry = db.classrooms[code];
        return sendJson(res, 200, { state: entry ? entry.state : null });
      }
      if (req.method === 'PUT') {
        const entry = db.classrooms[code];
        if (!entry) return sendJson(res, 404, { ok: false, error: '학급을 찾을 수 없어요.' });
        const body = await readJsonBody(req);
        const incoming = body.state || {};

        const studentNumbers = Array.isArray(body.studentNumbers) ? body.studentNumbers : null;
        const hasDeltaFields =
          body.syncConfig !== undefined ||
          Array.isArray(body.upsertSubmissions) ||
          Array.isArray(body.upsertPosters) ||
          (body.upsertVotes && typeof body.upsertVotes === 'object');

        // 1) Config 병합: 명시적 syncConfig=true 이거나 구버전 전체 동기화일 때만 갱신
        if (body.syncConfig === true && incoming.config) {
          entry.state.config = {
            ...entry.state.config,
            ...incoming.config,
            classCode: code,
          };
          entry.summary.className = entry.state.config.className;
          entry.summary.maxStudents = entry.state.config.maxStudents;
          entry.summary.authMode = entry.state.config.authMode;
        } else if (!hasDeltaFields && body.syncClassroom !== false && incoming.config) {
          // 구버전 클라이언트 호환: 학생 수 1명만 보낸 경우(학생 미션 제출 등)는 교사 config 덮어쓰기 방지
          const isSingleStudentPayload = studentNumbers && studentNumbers.length === 1;
          if (!isSingleStudentPayload) {
            entry.state.config = {
              ...entry.state.config,
              ...incoming.config,
              classCode: code,
            };
            entry.summary.className = entry.state.config.className;
            entry.summary.maxStudents = entry.state.config.maxStudents;
            entry.summary.authMode = entry.state.config.authMode;
          }
        }

        // 2) Submissions 원자적 병합 (절대 전체 배열 덮어쓰기 금지!)
        if (Array.isArray(body.upsertSubmissions) && body.upsertSubmissions.length > 0) {
          entry.state.submissions = mergeSubmissions(entry.state.submissions, body.upsertSubmissions, true);
        } else if (!hasDeltaFields && body.syncClassroom !== false && Array.isArray(incoming.submissions)) {
          entry.state.submissions = mergeSubmissions(entry.state.submissions, incoming.submissions, false);
        }

        // 3) Posters 원자적 병합
        if (Array.isArray(body.upsertPosters) && body.upsertPosters.length > 0) {
          entry.state.posters = mergePosters(entry.state.posters, body.upsertPosters, true);
        } else if (!hasDeltaFields && body.syncClassroom !== false && Array.isArray(incoming.posters)) {
          entry.state.posters = mergePosters(entry.state.posters, incoming.posters, false);
        }

        // 4) Votes 원자적 병합
        if (body.upsertVotes && typeof body.upsertVotes === 'object') {
          entry.state.votes = { ...entry.state.votes, ...body.upsertVotes };
        } else if (!hasDeltaFields && body.syncClassroom !== false && incoming.votes && typeof incoming.votes === 'object') {
          entry.state.votes = { ...entry.state.votes, ...incoming.votes };
        }

        // 5) Students 번호별 원자적 병합
        const studentsMap = body.studentsPatch || incoming.students;
        if (studentNumbers && studentNumbers.length > 0) {
          for (const rawNum of studentNumbers) {
            const num = Number(rawNum);
            if (!Number.isFinite(num)) continue;
            if (studentsMap && studentsMap[num]) {
              entry.state.students[num] = studentsMap[num];
            }
          }
        } else if (!studentNumbers && studentsMap && typeof studentsMap === 'object') {
          entry.state.students = { ...entry.state.students, ...studentsMap };
        }

        entry.updatedAt = new Date().toISOString();
        saveDb(db);
        broadcastRoom(code, 'updated');
        return sendJson(res, 200, { ok: true, state: entry.state });
      }
    }

    // 11. 전체 회원 및 학급 데이터 완전 초기화
    if (req.method === 'POST' && pathname === '/api/admin/reset-all') {
      db = emptyDb();
      saveDb(db);
      broadcastRoom('*', 'deleted');
      return sendJson(res, 200, { ok: true });
    }

    // Tripo 상태 체크 스텁 (정적/OCI 호스팅 시 404 콘솔 에러 방지)
    if (req.method === 'GET' && pathname === '/api/tripo') {
      return sendJson(res, 200, { configured: false });
    }

    return sendJson(res, 404, { ok: false, error: 'Not Found' });
  } catch (err) {
    console.error('[423city-api] Error:', err);
    return sendJson(res, 500, { ok: false, error: '서버 내부 오류가 발생했습니다.' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[423city-api] Listening on http://${HOST}:${PORT} (DB: ${DB_FILE})`);
});
