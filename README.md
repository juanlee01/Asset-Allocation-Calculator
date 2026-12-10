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
- **2가지 리밸런싱 모드**:
  - **전체 리밸런싱 (매수 + 매도)**: 목표 비중에 정확히 맞도록 매수/매도 금액 및 예상 수량(주/g) 계산
  - **매수 전용 (매도 없음)**: 기존 자산은 매도하지 않고 추가 투자금만으로 목표 비중에 가장 가깝게 배분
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

### 2. 개인 서버(미니PC) 배포

같은 네트워크(LAN / Tailscale 등)에서 접속하려면 `HOST`와 `PORT` 환경변수를 지정합니다.

**Windows PowerShell (미니PC 예시):**
```powershell
$env:HOST="0.0.0.0"
$env:PORT="8000"
.\.venv\Scripts\python.exe run.py
```

**macOS / Linux:**
```bash
HOST=0.0.0.0 PORT=8000 .venv/bin/python run.py
```

> 외부 인터넷에 직접 공개할 경우, `HOST=127.0.0.1`로 유지하고 Nginx + HTTPS(TLS) 및 Tailscale / Cloudflare Access 같은 접근 제어를 앞단에 두는 것을 권장합니다.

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
