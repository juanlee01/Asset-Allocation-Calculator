# 자산배분 계산기 (Asset Allocation Calculator)

목표 비중 설정과 실시간 환율·시세 조회를 한 화면에서 처리할 수 있는 PC 중심 자산배분·리밸런싱 계산기입니다.

## 주요 기능

- **실시간 환율 & 수동 입력 병행**: 네이버 금융(하나은행 고시환율)에서 원/달러 환율을 불러오며, 언제든 수동으로 직접 입력할 수 있습니다.
- **5대 자산군 지원 (행별 원클릭 분류 이동 가능)**:
  - **미장 (미국 주식·ETF)**: `yfinance` 실시간 시세 + **미국 시총 Top 100+ 및 인기 ETF 한글·초성 검색**(예: `엔비디아`, `ㅇㅍ`, `ㅌㅅㄹ`, `슈드`, `VOO`) + 국내 상장 미국 ETF 검색 지원
  - **국장 (국내 주식·ETF)**: 네이버 실시간 폴링 API + 국내 전체 ETF(~1,200개) 중간 단어·초성·6자리 코드 검색
  - **채권 (미국채·국고채·회사채 ETF)**: 미국 상장 채권 ETF(`TLT`, `SGOV` 등) + 국내 상장 채권 ETF(`ACE 미국30년국채액티브(H)`, `국고채10년` 등) 통합 검색
  - **금 (현물 / ETF 선택)**: **KRX 금현물(1g 원화 시세)** 원클릭 추가 또는 **국내/미국 금 ETF** 검색 추가
  - **현금·예금**: 원화(KRW)·달러(USD) 직접 입력 (또는 파킹 ETF 분류 가능)
  - 국내 상장 해외/채권/금 ETF는 추가 시 자동 분류되며, 테이블 각 행의 자산군 배지를 클릭해 언제든 원하는 자산군으로 이동할 수 있습니다. (시세 조회 거래소·통화는 그대로 유지)
- **2단계 계층 리밸런싱 & 비중조절 ON/OFF**:
  - **자산군 → 하위 종목 통합 뷰**: 5대 자산군(`미장 · 국장 · 채권 · 금 · 현금·예금`) 목표 비중과 각 자산군 내 개별 종목 목표 비중을 한 화면에서 관리하며, 자산군별 세부 종목 접기/펼치기를 지원합니다.
  - **전체 리밸런싱 (매수 + 매도)** / **매수 전용 (매도 없음)** 모드 원클릭 전환
  - **소수점 / 1주 정수 모드 & 허용 오차 밴드(`없음` · `±2%` · `±3%` · `±5%`)**: 예산 한도 내 최소 오차 정수 주수 계산, 예상 잔여 현금 표시, 허용 오차 이내 매매 생략(`밴드 내 유지`) 지원
  - **비중조절 ON/OFF**: 특정 자산군이나 개별 종목을 OFF하면 매매 없이 현재 보유 금액 그대로 고정되며, 전체 100% 비중 기준에서 나머지 ON 항목들만 자동 분배합니다.
- **DB 없는 로컬 저장 & 백업**: 브라우저 `localStorage` 자동 저장 + JSON 파일 내보내기/불러오기

---

## 실행 방법

### 1. 로컬 실행 (개발 / 테스트)

```bash
python3 -m venv .venv
source .venv/bin/activate        # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
python run.py
```

기본적으로 `http://127.0.0.1:8000`에서 실행됩니다.

### 2. Docker 실행 (미니PC / 리버스 프록시 권장)

```bash
docker build -t asset-allocation-calculator:latest .
docker run -d --name asset-calculator -p 127.0.0.1:8000:8000 \
  -e TRUST_PROXY_HEADERS=true \
  -e API_RATE_LIMIT_MAX=60 \
  -e FORCE_REFRESH_COOLDOWN=15 \
  -e UPSTREAM_RATE_LIMIT_1M=40 \
  -e UPSTREAM_RATE_LIMIT_10M=180 \
  asset-allocation-calculator:latest
```

주요 환경변수:
- `HOST` (기본 `127.0.0.1`, Docker 기본 `0.0.0.0`), `PORT` (기본 `8000`)
- `TRUST_PROXY_HEADERS` (기본 `false`, Caddy/Nginx 등 리버스 프록시 뒤에서 `true`)
- `API_RATE_LIMIT_MAX` (IP당 분당 요청 상한, 기본 `60`)
- `FORCE_REFRESH_COOLDOWN` (`force=true` 강제 갱신 최소 간격 초, 기본 `15`)
- `UPSTREAM_RATE_LIMIT_1M` / `UPSTREAM_RATE_LIMIT_10M` (서버 전체 외부 시세 API 호출 상한, 기본 `40` / `180`)

정적 리소스(`static/...`)와 API 호출(`api/...`)은 상대 경로를 사용하므로 루트(`/`)와 서브경로(`/asset/` 등) 모두에서 그대로 동작합니다.

---

## API 엔드포인트

| Method | Path | 설명 |
|---|---|---|
| `GET` | `/api/health` | 서버 상태 확인 |
| `GET` | `/api/exchange?force=false` | USD/KRW 환율 조회 (기본 60초 캐시) |
| `GET` | `/api/search?market=us\|kr\|bond\|gold&q=...` | 종목·ETF 검색 (한글·초성·영문·코드) |
| `GET` | `/api/quote?market=us\|kr\|gold_spot&symbol=...` | 단건 시세 조회 |
| `POST` | `/api/quotes` | 다건 시세 병렬 일괄 조회 (최대 40건) |

---

## 테스트

```bash
# Python 백엔드·검색·보안 헤더·레이트 리미트 테스트 (네트워크 불필요)
.venv/bin/python -m unittest discover -s tests -v

# JavaScript 리밸런싱 계산 엔진 테스트
node tests/test_calculator.mjs
```
