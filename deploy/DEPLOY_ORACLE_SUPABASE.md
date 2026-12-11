# 423 City — Oracle Cloud (`kfcman.link/423city`) + Supabase 무료 버전 배포 가이드

## 1단계: Supabase 무료 프로젝트 생성 및 테이블 세팅 (3분)

1. [Supabase](https://supabase.com) 로그인 → **New Project** (Free Plan, Region: `Northeast Asia (Seoul)` 권장)
2. 왼쪽 메뉴 **SQL Editor** → **New query** 클릭
3. 프로젝트의 [`supabase/schema.sql`](../supabase/schema.sql) 전체 내용을 복사해 붙여넣고 **Run** 실행
   - `teachers`, `classrooms`, `classroom_students` 테이블 생성
   - RLS 정책 및 `supabase_realtime` 실시간 구독 자동 활성화
4. 왼쪽 메뉴 **Project Settings → API**에서 아래 2개 값 복사:
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon` `public` key → `VITE_SUPABASE_ANON_KEY`

---

## 2단계: Supabase 환경변수 포함 프로덕션 빌드

> 참고: `N:` 드라이브에서 `npm install` 시 Windows `EPERM` 오류가 발생한다면 로컬 `C:` 폴더(예: `C:\build\423city`)에 복사해 빌드하세요.

1. 프로젝트 루트에 `.env` 파일 생성 (`env.example.txt` 참고):
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_PUBLIC_KEY
   ```
2. 빌드 실행 (`vite.config.ts`에 `base: '/423city/'` 적용됨):
   ```bash
   npm install
   npm run build
   ```
3. 생성된 `dist/` 폴더를 오라클 클라우드 서버에 업로드합니다.

---

## 3단계: Oracle Cloud Ubuntu 서버 업로드 및 Nginx 적용

### 1) 서버 디렉터리 생성 (OCI SSH 접속 후)
```bash
sudo mkdir -p /var/www/423city
sudo chown -R $USER:$USER /var/www/423city
```

### 2) 로컬 PC에서 `dist/` 파일 업로드 (PowerShell / Git Bash)
```bash
scp -i <OCI_SSH_KEY.key> -r dist/* ubuntu@<OCI_PUBLIC_IP>:/var/www/423city/
```

### 3) Nginx 설정 추가 (OCI 서버)
1. 기존 `kfcman.link` Nginx 설정 파일 열기:
   ```bash
   sudo nano /etc/nginx/sites-available/kfcman.link
   # (파일명이 다르면 ls /etc/nginx/sites-enabled/ 로 확인)
   ```
2. `server { ... }` 블록 내부에서 기존 `location / { ... }` **보다 위쪽**에 [`deploy/nginx-423city.conf`](./nginx-423city.conf) 내용을 붙여넣기
3. 설정 문법 검증 및 무중단 리로드:
   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```

---

## 4단계: 접속 및 동작 확인

- 접속 주소: `https://kfcman.link/423city/`
- 확인 항목:
  1. 첫 화면에서 예시 학급 없이 깨끗한 초기화 상태로 열리는지 확인
  2. **[교사 회원가입 · 교실 개설]** → 상단 배지가 **`Supabase 실시간 클라우드 연동`**으로 표시되는지 확인
  3. 교사 회원가입 → 새 학급 개설 → 발급된 QR/링크가 `https://kfcman.link/423city/?class=학급코드` 형태인지 확인
  4. 다른 기기(스마트폰/태블릿)에서 해당 링크 또는 학급 코드로 입장해 실시간 동기화 확인
