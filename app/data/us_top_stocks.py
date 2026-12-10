"""
Built-in catalog of Top 100+ US market-cap equities, popular US ETFs, and Gold ETFs
with Korean display names and common Korean aliases for instant search.
"""

from __future__ import annotations

from typing import TypedDict


class StockCatalogEntry(TypedDict):
    symbol: str
    name_ko: str
    name_en: str
    exchange: str
    asset_type: str  # "equity" | "etf" | "gold_etf"
    market: str      # "us" | "kr"
    currency: str    # "USD" | "KRW"
    aliases: tuple[str, ...]


# Top 100+ US companies by market cap + popular US ETFs
US_STOCK_CATALOG: tuple[StockCatalogEntry, ...] = (
    # --- Mega / Top 30 ---
    {"symbol": "AAPL", "name_ko": "애플", "name_en": "Apple Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("아이폰", "맥북")},
    {"symbol": "NVDA", "name_ko": "엔비디아", "name_en": "NVIDIA Corp.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("엔비", "지포스")},
    {"symbol": "MSFT", "name_ko": "마이크로소프트", "name_en": "Microsoft Corp.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("마소", "윈도우")},
    {"symbol": "AMZN", "name_ko": "아마존", "name_en": "Amazon.com Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("아마존닷컴",)},
    {"symbol": "GOOGL", "name_ko": "알파벳 A (구글)", "name_en": "Alphabet Inc. Class A", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("구글", "알파벳", "구글A")},
    {"symbol": "GOOG", "name_ko": "알파벳 C (구글)", "name_en": "Alphabet Inc. Class C", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("구글C", "알파벳C")},
    {"symbol": "META", "name_ko": "메타 플랫폼스", "name_en": "Meta Platforms Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("메타", "페이스북", "인스타그램")},
    {"symbol": "TSLA", "name_ko": "테슬라", "name_en": "Tesla Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("테슬라모터스",)},
    {"symbol": "AVGO", "name_ko": "브로드컴", "name_en": "Broadcom Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("브로드콤",)},
    {"symbol": "BRK-B", "name_ko": "버크셔 해서웨이 B", "name_en": "Berkshire Hathaway Inc. B", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("버크셔", "버크셔해서웨이", "워렌버핏")},
    {"symbol": "TSM", "name_ko": "TSMC (대만반도체)", "name_en": "Taiwan Semiconductor", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("티에스엠씨", "대만반도체")},
    {"symbol": "LLY", "name_ko": "일라이 릴리", "name_en": "Eli Lilly and Co.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("릴리", "일라이릴리", "마운자로")},
    {"symbol": "WMT", "name_ko": "월마트", "name_en": "Walmart Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "JPM", "name_ko": "JP모건 체이스", "name_en": "JPMorgan Chase & Co.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("제이피모건", "JP모건")},
    {"symbol": "V", "name_ko": "비자", "name_en": "Visa Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("비자카드",)},
    {"symbol": "MA", "name_ko": "마스터카드", "name_en": "Mastercard Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("마스터",)},
    {"symbol": "ORCL", "name_ko": "오라클", "name_en": "Oracle Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "XOM", "name_ko": "엑슨모빌", "name_en": "Exxon Mobil Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("엑슨",)},
    {"symbol": "UNH", "name_ko": "유나이티드헬스 그룹", "name_en": "UnitedHealth Group", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("유나이티드헬스",)},
    {"symbol": "COST", "name_ko": "코스트코", "name_en": "Costco Wholesale", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("코스트코홀세일",)},
    {"symbol": "NFLX", "name_ko": "넷플릭스", "name_en": "Netflix Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "HD", "name_ko": "홈디포", "name_en": "Home Depot Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "PG", "name_ko": "프록터 앤 갬블 (P&G)", "name_en": "Procter & Gamble", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("피앤지", "프록터앤갬블")},
    {"symbol": "JNJ", "name_ko": "존슨앤드존슨", "name_en": "Johnson & Johnson", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("존슨앤존슨",)},
    {"symbol": "BAC", "name_ko": "뱅크오브아메리카", "name_en": "Bank of America", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("BOA", "보아")},
    {"symbol": "ABBV", "name_ko": "애브비", "name_en": "AbbVie Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "CRM", "name_ko": "세일즈포스", "name_en": "Salesforce Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "KO", "name_ko": "코카콜라", "name_en": "Coca-Cola Co.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("콜라",)},
    {"symbol": "CVX", "name_ko": "셰브론", "name_en": "Chevron Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("쉐브론",)},
    {"symbol": "PLTR", "name_ko": "팔란티어", "name_en": "Palantir Technologies", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("팔란티어테크놀로지스",)},

    # --- Top 31 ~ 70 ---
    {"symbol": "ASML", "name_ko": "ASML 홀딩", "name_en": "ASML Holding N.V.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("에이에스엠엘",)},
    {"symbol": "SAP", "name_ko": "SAP", "name_en": "SAP SE", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("에스에이피",)},
    {"symbol": "TMUS", "name_ko": "T-모바일", "name_en": "T-Mobile US Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("티모바일",)},
    {"symbol": "CSCO", "name_ko": "시스코 시스템즈", "name_en": "Cisco Systems Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("시스코",)},
    {"symbol": "WFC", "name_ko": "웰스파고", "name_en": "Wells Fargo & Co.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "MRK", "name_ko": "머크", "name_en": "Merck & Co. Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("MSD",)},
    {"symbol": "IBM", "name_ko": "IBM", "name_en": "International Business Machines", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("아이비엠",)},
    {"symbol": "PM", "name_ko": "필립모리스", "name_en": "Philip Morris International", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("필립모리스인터내셔널",)},
    {"symbol": "MCD", "name_ko": "맥도날드", "name_en": "McDonald's Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("맥날",)},
    {"symbol": "ABT", "name_ko": "애보트 래버러토리스", "name_en": "Abbott Laboratories", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("애보트",)},
    {"symbol": "LIN", "name_ko": "린데", "name_en": "Linde plc", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "PEP", "name_ko": "펩시코", "name_en": "PepsiCo Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("펩시",)},
    {"symbol": "GE", "name_ko": "GE 에어로스페이스", "name_en": "GE Aerospace", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("제너럴일렉트릭", "지에이")},
    {"symbol": "AXP", "name_ko": "아메리칸 익스프레스", "name_en": "American Express Co.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("아멕스",)},
    {"symbol": "MS", "name_ko": "모건스탠리", "name_en": "Morgan Stanley", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("모건스탠리",)},
    {"symbol": "GS", "name_ko": "골드만삭스", "name_en": "Goldman Sachs Group", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "ACN", "name_ko": "액센츄어", "name_en": "Accenture plc", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "NOW", "name_ko": "서비스나우", "name_en": "ServiceNow Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "TMO", "name_ko": "써모피셔 사이언티픽", "name_en": "Thermo Fisher Scientific", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("써모피셔",)},
    {"symbol": "ISRG", "name_ko": "인튜이티브 서지컬", "name_en": "Intuitive Surgical", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("인튜이티브", "다빈치")},
    {"symbol": "DIS", "name_ko": "월트 디즈니", "name_en": "Walt Disney Co.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("디즈니",)},
    {"symbol": "T", "name_ko": "AT&T", "name_en": "AT&T Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("에이티앤티",)},
    {"symbol": "VZ", "name_ko": "버라이즌", "name_en": "Verizon Communications", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "AMD", "name_ko": "AMD", "name_en": "Advanced Micro Devices", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("에이엠디", "암드")},
    {"symbol": "QCOM", "name_ko": "퀄컴", "name_en": "Qualcomm Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "TXN", "name_ko": "텍사스 인스트루먼트", "name_en": "Texas Instruments", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("텍사스인스트루먼트",)},
    {"symbol": "ADBE", "name_ko": "어도비", "name_en": "Adobe Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("포토샵",)},
    {"symbol": "INTU", "name_ko": "인튜이트", "name_en": "Intuit Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "RTX", "name_ko": "RTX (레이시온)", "name_en": "RTX Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("레이시온",)},
    {"symbol": "CAT", "name_ko": "캐터필러", "name_en": "Caterpillar Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "BKNG", "name_ko": "부킹 홀딩스", "name_en": "Booking Holdings Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("부킹닷컴", "부킹")},
    {"symbol": "UBER", "name_ko": "우버", "name_en": "Uber Technologies Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("우버테크놀로지스",)},
    {"symbol": "BLK", "name_ko": "블랙록", "name_en": "BlackRock Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "SPGI", "name_ko": "S&P 글로벌", "name_en": "S&P Global Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("에스앤피글로벌",)},
    {"symbol": "PGR", "name_ko": "프로그레시브", "name_en": "Progressive Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "AMGN", "name_ko": "암젠", "name_en": "Amgen Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "DHR", "name_ko": "다나허", "name_en": "Danaher Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "BSX", "name_ko": "보스턴 사이언티픽", "name_en": "Boston Scientific", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("보스턴사이언티픽",)},
    {"symbol": "SYK", "name_ko": "스트라이커", "name_en": "Stryker Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "NEE", "name_ko": "넥스트에라 에너지", "name_en": "NextEra Energy Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("넥스트에라",)},

    # --- Top 71 ~ 120 ---
    {"symbol": "SCHW", "name_ko": "찰스 슈왑", "name_en": "Charles Schwab Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("슈왑", "찰스슈왑")},
    {"symbol": "C", "name_ko": "씨티그룹", "name_en": "Citigroup Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("씨티", "시티그룹")},
    {"symbol": "UNP", "name_ko": "유니온 퍼시픽", "name_en": "Union Pacific Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("유니온퍼시픽",)},
    {"symbol": "TJX", "name_ko": "TJX 컴퍼니즈", "name_en": "TJX Companies Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("티제이엑스",)},
    {"symbol": "PFE", "name_ko": "화이자", "name_en": "Pfizer Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "LOW", "name_ko": "로우스", "name_en": "Lowe's Companies", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("로우스컴퍼니즈",)},
    {"symbol": "HON", "name_ko": "허니웰", "name_en": "Honeywell International", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "AMAT", "name_ko": "어플라이드 머티어리얼즈", "name_en": "Applied Materials", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("어플라이드",)},
    {"symbol": "BA", "name_ko": "보잉", "name_en": "Boeing Co.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "LMT", "name_ko": "록히드 마틴", "name_en": "Lockheed Martin Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("록히드마틴",)},
    {"symbol": "COP", "name_ko": "코노코필립스", "name_en": "ConocoPhillips", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "PANW", "name_ko": "팔로알토 네트웍스", "name_en": "Palo Alto Networks", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("팔로알토",)},
    {"symbol": "DE", "name_ko": "디어 앤 컴퍼니 (존디어)", "name_en": "Deere & Co.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("존디어", "디어")},
    {"symbol": "VRTX", "name_ko": "버텍스 파마슈티컬스", "name_en": "Vertex Pharmaceuticals", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("버텍스",)},
    {"symbol": "GILD", "name_ko": "길리어드 사이언스", "name_en": "Gilead Sciences Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("길리어드",)},
    {"symbol": "ADP", "name_ko": "ADP (오토매틱 데이터)", "name_en": "Automatic Data Processing", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("에이디피",)},
    {"symbol": "ETN", "name_ko": "이튼", "name_en": "Eaton Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "ANET", "name_ko": "아리스타 네트웍스", "name_en": "Arista Networks Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("아리스타",)},
    {"symbol": "MU", "name_ko": "마이크론 테크놀로지", "name_en": "Micron Technology", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("마이크론",)},
    {"symbol": "ADI", "name_ko": "아날로그 디바이스", "name_en": "Analog Devices Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "KLAC", "name_ko": "KLA", "name_en": "KLA Corp.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("케이엘에이",)},
    {"symbol": "LRCX", "name_ko": "램리서치", "name_en": "Lam Research Corp.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "CRWD", "name_ko": "크라우드스트라이크", "name_en": "CrowdStrike Holdings", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("크라우드",)},
    {"symbol": "ARM", "name_ko": "ARM 홀딩스", "name_en": "Arm Holdings plc", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("암홀딩스",)},
    {"symbol": "SPOT", "name_ko": "스포티파이", "name_en": "Spotify Technology", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "APP", "name_ko": "앱러빈", "name_en": "AppLovin Corp.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "KKR", "name_ko": "KKR", "name_en": "KKR & Co. Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("케이케이알",)},
    {"symbol": "CB", "name_ko": "처브", "name_en": "Chubb Limited", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "FI", "name_ko": "파이서브", "name_en": "Fiserv Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "BMY", "name_ko": "브리스톨 마이어스 스퀴브", "name_en": "Bristol-Myers Squibb", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("브리스톨마이어스",)},
    {"symbol": "SBUX", "name_ko": "스타벅스", "name_en": "Starbucks Corp.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("스벅",)},
    {"symbol": "NKE", "name_ko": "나이키", "name_en": "Nike Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "MDT", "name_ko": "메드트로닉", "name_en": "Medtronic plc", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "PLD", "name_ko": "프롤로지스", "name_en": "Prologis Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "SO", "name_ko": "서던 컴퍼니", "name_en": "Southern Co.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("서던컴퍼니",)},
    {"symbol": "DUK", "name_ko": "듀크 에너지", "name_en": "Duke Energy Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("듀크에너지",)},
    {"symbol": "ICE", "name_ko": "인터컨티넨탈 익스체인지", "name_en": "Intercontinental Exchange", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "MO", "name_ko": "알트리아", "name_en": "Altria Group Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "INTC", "name_ko": "인텔", "name_en": "Intel Corp.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "NVO", "name_ko": "노보 노디스크", "name_en": "Novo Nordisk A/S", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("노보노디스크", "위고비")},
    {"symbol": "BABA", "name_ko": "알리바바", "name_en": "Alibaba Group", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "PDD", "name_ko": "핀둬둬 (테무)", "name_en": "PDD Holdings Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("테무", "핀둬둬")},
    {"symbol": "SHOP", "name_ko": "쇼피파이", "name_en": "Shopify Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "SONY", "name_ko": "소니 그룹", "name_en": "Sony Group Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("소니",)},
    {"symbol": "TM", "name_ko": "토요타 자동차", "name_en": "Toyota Motor Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("토요타", "도요타")},
    {"symbol": "COIN", "name_ko": "코인베이스", "name_en": "Coinbase Global Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "MSTR", "name_ko": "스트래티지 (마이크로스트래티지)", "name_en": "Strategy Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("마이크로스트래티지", "스트래티지")},
    {"symbol": "PYPL", "name_ko": "페이팔", "name_en": "PayPal Holdings Inc.", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ()},
    {"symbol": "O", "name_ko": "리얼티 인컴", "name_en": "Realty Income Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("리얼티인컴", "월배당리츠")},
    {"symbol": "GEV", "name_ko": "GE 버노바", "name_en": "GE Vernova Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("버노바",)},
    {"symbol": "CEG", "name_ko": "컨스텔레이션 에너지", "name_en": "Constellation Energy", "exchange": "NASDAQ", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("컨스텔레이션",)},
    {"symbol": "VST", "name_ko": "비스트라 에너지", "name_en": "Vistra Corp.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("비스트라",)},
    {"symbol": "IONQ", "name_ko": "아이온큐", "name_en": "IonQ Inc.", "exchange": "NYSE", "asset_type": "equity", "market": "us", "currency": "USD", "aliases": ("양자컴퓨터",)},

    # --- Popular US ETFs ---
    {"symbol": "VOO", "name_ko": "뱅가드 S&P 500 ETF", "name_en": "Vanguard S&P 500 ETF", "exchange": "NYSE Arca", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("부", "에스앤피500", "S&P500", "미국지수")},
    {"symbol": "SPY", "name_ko": "SPDR S&P 500 ETF", "name_en": "SPDR S&P 500 ETF Trust", "exchange": "NYSE Arca", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("스파이", "에스앤피500", "S&P500")},
    {"symbol": "IVV", "name_ko": "iShares Core S&P 500 ETF", "name_en": "iShares Core S&P 500 ETF", "exchange": "NYSE Arca", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("아이브이브이", "에스앤피500")},
    {"symbol": "SPLG", "name_ko": "SPDR 포트폴리오 S&P 500 ETF", "name_en": "SPDR Portfolio S&P 500 ETF", "exchange": "NYSE Arca", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("에스앤피500",)},
    {"symbol": "QQQ", "name_ko": "인베스코 나스닥 100 ETF", "name_en": "Invesco QQQ Trust", "exchange": "NASDAQ", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("큐큐큐", "나스닥100", "나스닥")},
    {"symbol": "QQQM", "name_ko": "인베스코 나스닥 100 미니 ETF", "name_en": "Invesco NASDAQ 100 ETF", "exchange": "NASDAQ", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("큐큐큐엠", "나스닥100", "나스닥")},
    {"symbol": "VTI", "name_ko": "뱅가드 미국 전체주식 ETF", "name_en": "Vanguard Total Stock Market ETF", "exchange": "NYSE Arca", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("미국전체",)},
    {"symbol": "VT", "name_ko": "뱅가드 전세계 주식 ETF", "name_en": "Vanguard Total World Stock ETF", "exchange": "NYSE Arca", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("전세계주식",)},
    {"symbol": "SCHD", "name_ko": "슈왑 미국 배당주식 ETF (슈드)", "name_en": "Schwab U.S. Dividend Equity ETF", "exchange": "NYSE Arca", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("슈드", "미국배당", "배당성장")},
    {"symbol": "JEPI", "name_ko": "JP모건 주식 프리미엄 인컴 ETF", "name_en": "JPMorgan Equity Premium Income ETF", "exchange": "NYSE Arca", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("제피", "월배당", "커버드콜")},
    {"symbol": "JEPQ", "name_ko": "JP모건 나스닥 프리미엄 인컴 ETF", "name_en": "JPMorgan Nasdaq Equity Premium Income ETF", "exchange": "NASDAQ", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("제피큐", "월배당", "나스닥커버드콜")},
    {"symbol": "TLT", "name_ko": "미국 장기국채 20년+ ETF", "name_en": "iShares 20+ Year Treasury Bond ETF", "exchange": "NASDAQ", "asset_type": "bond_etf", "market": "us", "currency": "USD", "aliases": ("미국장기채", "장기국채", "미국채", "채권")},
    {"symbol": "IEF", "name_ko": "미국 중기국채 7-10년 ETF", "name_en": "iShares 7-10 Year Treasury Bond ETF", "exchange": "NASDAQ", "asset_type": "bond_etf", "market": "us", "currency": "USD", "aliases": ("미국중기채", "중기국채", "미국채", "채권")},
    {"symbol": "SHY", "name_ko": "미국 단기국채 1-3년 ETF", "name_en": "iShares 1-3 Year Treasury Bond ETF", "exchange": "NASDAQ", "asset_type": "bond_etf", "market": "us", "currency": "USD", "aliases": ("미국단기채", "단기국채", "미국채", "채권")},
    {"symbol": "SGOV", "name_ko": "미국 초단기국채 0-3개월 ETF", "name_en": "iShares 0-3 Month Treasury Bond ETF", "exchange": "NYSE Arca", "asset_type": "bond_etf", "market": "us", "currency": "USD", "aliases": ("초단기채", "달러파킹", "미국단기채", "미국채", "채권")},
    {"symbol": "BIL", "name_ko": "SPDR 미국 1-3개월 국채 ETF", "name_en": "SPDR Bloomberg 1-3 Month T-Bill ETF", "exchange": "NYSE Arca", "asset_type": "bond_etf", "market": "us", "currency": "USD", "aliases": ("초단기채", "달러파킹", "미국채", "채권")},
    {"symbol": "BND", "name_ko": "뱅가드 미국 종합채권 ETF", "name_en": "Vanguard Total Bond Market ETF", "exchange": "NASDAQ", "asset_type": "bond_etf", "market": "us", "currency": "USD", "aliases": ("미국채권", "종합채권", "채권")},
    {"symbol": "AGG", "name_ko": "iShares 미국 종합채권 ETF", "name_en": "iShares Core U.S. Aggregate Bond ETF", "exchange": "NYSE Arca", "asset_type": "bond_etf", "market": "us", "currency": "USD", "aliases": ("미국채권", "종합채권", "채권")},
    {"symbol": "EDV", "name_ko": "뱅가드 미국 초장기 스트립 국채 ETF", "name_en": "Vanguard Extended Duration Treasury ETF", "exchange": "NYSE Arca", "asset_type": "bond_etf", "market": "us", "currency": "USD", "aliases": ("미국초장기채", "장기국채", "미국채", "채권")},
    {"symbol": "TIP", "name_ko": "iShares 미국 물가연동국채 ETF", "name_en": "iShares TIPS Bond ETF", "exchange": "NYSE Arca", "asset_type": "bond_etf", "market": "us", "currency": "USD", "aliases": ("물가채", "물가연동채", "미국채", "채권")},
    {"symbol": "LQD", "name_ko": "iShares 미국 투자등급 회사채 ETF", "name_en": "iShares iBoxx $ Inv Grade Corp Bond ETF", "exchange": "NYSE Arca", "asset_type": "bond_etf", "market": "us", "currency": "USD", "aliases": ("회사채", "미국채권", "채권")},
    {"symbol": "SOXX", "name_ko": "iShares 반도체 ETF", "name_en": "iShares Semiconductor ETF", "exchange": "NASDAQ", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("속스", "반도체")},
    {"symbol": "SMH", "name_ko": "반에크 반도체 ETF", "name_en": "VanEck Semiconductor ETF", "exchange": "NASDAQ", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("반도체",)},
    {"symbol": "TQQQ", "name_ko": "프로셰어즈 나스닥 100 3배 ETF", "name_en": "ProShares UltraPro QQQ", "exchange": "NASDAQ", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("티큐", "나스닥3배")},
    {"symbol": "SOXL", "name_ko": "디렉시온 반도체 3배 ETF", "name_en": "Direxion Daily Semiconductor Bull 3X", "exchange": "NYSE Arca", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("속슬", "반도체3배")},
    {"symbol": "VNQ", "name_ko": "뱅가드 미국 리츠 ETF", "name_en": "Vanguard Real Estate ETF", "exchange": "NYSE Arca", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("리츠", "부동산")},
    {"symbol": "VXUS", "name_ko": "뱅가드 미국제외 글로벌주식 ETF", "name_en": "Vanguard Total International Stock ETF", "exchange": "NASDAQ", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("선진국신흥국", "미국제외")},
    {"symbol": "VWO", "name_ko": "뱅가드 신흥국 주식 ETF", "name_en": "Vanguard FTSE Emerging Markets ETF", "exchange": "NYSE Arca", "asset_type": "etf", "market": "us", "currency": "USD", "aliases": ("신흥국", "이머징")},

    # --- US Gold ETFs ---
    {"symbol": "GLD", "name_ko": "SPDR 골드 셰어즈 (미국 금 ETF)", "name_en": "SPDR Gold Shares", "exchange": "NYSE Arca", "asset_type": "gold_etf", "market": "us", "currency": "USD", "aliases": ("금", "골드", "미국금", "금ETF")},
    {"symbol": "IAU", "name_ko": "iShares 골드 트러스트 (미국 금 ETF)", "name_en": "iShares Gold Trust", "exchange": "NYSE Arca", "asset_type": "gold_etf", "market": "us", "currency": "USD", "aliases": ("금", "골드", "미국금", "금ETF")},
    {"symbol": "GLDM", "name_ko": "SPDR 골드 미니셰어즈 (저보수 금 ETF)", "name_en": "SPDR Gold MiniShares Trust", "exchange": "NYSE Arca", "asset_type": "gold_etf", "market": "us", "currency": "USD", "aliases": ("금", "골드", "미국금", "금미니", "금ETF")},
)


# Popular KR Gold ETFs for quick selection in Gold category
KR_GOLD_ETF_CATALOG: tuple[StockCatalogEntry, ...] = (
    {"symbol": "411060", "name_ko": "ACE KRX금현물", "name_en": "ACE KRX Gold Spot ETF", "exchange": "KRX", "asset_type": "gold_etf", "market": "kr", "currency": "KRW", "aliases": ("금현물", "금ETF", "골드", "에이스금")},
    {"symbol": "132030", "name_ko": "KODEX 골드선물(H)", "name_en": "KODEX Gold Futures(H)", "exchange": "KRX", "asset_type": "gold_etf", "market": "kr", "currency": "KRW", "aliases": ("금선물", "금ETF", "골드", "코덱스골드")},
    {"symbol": "319640", "name_ko": "TIGER 골드선물(H)", "name_en": "TIGER Gold Futures(H)", "exchange": "KRX", "asset_type": "gold_etf", "market": "kr", "currency": "KRW", "aliases": ("금선물", "금ETF", "골드", "타이거골드")},
    {"symbol": "0072R0", "name_ko": "TIGER KRX금현물", "name_en": "TIGER KRX Gold Spot ETF", "exchange": "KRX", "asset_type": "gold_etf", "market": "kr", "currency": "KRW", "aliases": ("금현물", "금ETF", "골드", "타이거금")},
)


# Popular KR Bond ETFs fallback when offline
KR_BOND_ETF_CATALOG: tuple[StockCatalogEntry, ...] = (
    {"symbol": "453850", "name_ko": "ACE 미국30년국채액티브(H)", "name_en": "ACE US 30Y Treasury Active(H)", "exchange": "KRX", "asset_type": "bond_etf", "market": "kr", "currency": "KRW", "aliases": ("미국30년국채", "미국채", "장기채", "채권")},
    {"symbol": "476760", "name_ko": "ACE 미국30년국채액티브", "name_en": "ACE US 30Y Treasury Active", "exchange": "KRX", "asset_type": "bond_etf", "market": "kr", "currency": "KRW", "aliases": ("미국30년국채", "미국채", "장기채", "채권")},
    {"symbol": "484790", "name_ko": "KODEX 미국30년국채액티브(H)", "name_en": "KODEX US 30Y Treasury Active(H)", "exchange": "KRX", "asset_type": "bond_etf", "market": "kr", "currency": "KRW", "aliases": ("미국30년국채", "미국채", "장기채", "채권")},
    {"symbol": "458250", "name_ko": "TIGER 미국30년국채스트립액티브(합성 H)", "name_en": "TIGER US 30Y Treasury Strip Active", "exchange": "KRX", "asset_type": "bond_etf", "market": "kr", "currency": "KRW", "aliases": ("미국30년국채", "스트립", "미국채", "채권")},
    {"symbol": "308620", "name_ko": "KODEX 미국채10년선물", "name_en": "KODEX US 10Y Treasury Futures", "exchange": "KRX", "asset_type": "bond_etf", "market": "kr", "currency": "KRW", "aliases": ("미국채10년", "미국채", "중기채", "채권")},
    {"symbol": "148070", "name_ko": "KIWOOM 국고채10년", "name_en": "KIWOOM KTB 10Y ETF", "exchange": "KRX", "asset_type": "bond_etf", "market": "kr", "currency": "KRW", "aliases": ("국고채", "국고채10년", "한국채권", "채권")},
    {"symbol": "114260", "name_ko": "KODEX 국고채3년", "name_en": "KODEX KTB 3Y ETF", "exchange": "KRX", "asset_type": "bond_etf", "market": "kr", "currency": "KRW", "aliases": ("국고채", "국고채3년", "단기채", "채권")},
    {"symbol": "436140", "name_ko": "SOL 종합채권(AA-이상)액티브", "name_en": "SOL Total Bond Active ETF", "exchange": "KRX", "asset_type": "bond_etf", "market": "kr", "currency": "KRW", "aliases": ("종합채권", "한국채권", "채권")},
)


# Fallback popular KR stocks & ETFs when Naver autocomplete is temporarily unreachable
KR_FALLBACK_CATALOG: tuple[StockCatalogEntry, ...] = (
    {"symbol": "005930", "name_ko": "삼성전자", "name_en": "Samsung Electronics", "exchange": "KOSPI", "asset_type": "equity", "market": "kr", "currency": "KRW", "aliases": ("삼전",)},
    {"symbol": "000660", "name_ko": "SK하이닉스", "name_en": "SK Hynix", "exchange": "KOSPI", "asset_type": "equity", "market": "kr", "currency": "KRW", "aliases": ("하이닉스",)},
    {"symbol": "005380", "name_ko": "현대차", "name_en": "Hyundai Motor", "exchange": "KOSPI", "asset_type": "equity", "market": "kr", "currency": "KRW", "aliases": ("현대자동차",)},
    {"symbol": "035420", "name_ko": "NAVER", "name_en": "NAVER Corp.", "exchange": "KOSPI", "asset_type": "equity", "market": "kr", "currency": "KRW", "aliases": ("네이버",)},
    {"symbol": "035720", "name_ko": "카카오", "name_en": "Kakao Corp.", "exchange": "KOSPI", "asset_type": "equity", "market": "kr", "currency": "KRW", "aliases": ()},
    {"symbol": "069500", "name_ko": "KODEX 200", "name_en": "KODEX 200 ETF", "exchange": "KOSPI", "asset_type": "etf", "market": "kr", "currency": "KRW", "aliases": ("코스피200", "코덱스200")},
    {"symbol": "360750", "name_ko": "TIGER 미국S&P500", "name_en": "TIGER US S&P500 ETF", "exchange": "KOSPI", "asset_type": "etf", "market": "kr", "currency": "KRW", "aliases": ("타이거S&P500", "에스앤피500")},
    {"symbol": "379800", "name_ko": "KODEX 미국S&P500", "name_en": "KODEX US S&P500 ETF", "exchange": "KOSPI", "asset_type": "etf", "market": "kr", "currency": "KRW", "aliases": ("코덱스S&P500", "에스앤피500")},
    {"symbol": "133690", "name_ko": "TIGER 미국나스닥100", "name_en": "TIGER US NASDAQ100 ETF", "exchange": "KOSPI", "asset_type": "etf", "market": "kr", "currency": "KRW", "aliases": ("타이거나스닥", "나스닥100")},
    {"symbol": "379810", "name_ko": "KODEX 미국나스닥100", "name_en": "KODEX US NASDAQ100 ETF", "exchange": "KOSPI", "asset_type": "etf", "market": "kr", "currency": "KRW", "aliases": ("코덱스나스닥", "나스닥100")},
    {"symbol": "458730", "name_ko": "TIGER 미국배당다우존스", "name_en": "TIGER US Dividend Dow Jones", "exchange": "KOSPI", "asset_type": "etf", "market": "kr", "currency": "KRW", "aliases": ("타미당", "한국판슈드")},
    {"symbol": "459580", "name_ko": "KODEX CD금리액티브(합성)", "name_en": "KODEX CD Rate Active", "exchange": "KOSPI", "asset_type": "etf", "market": "kr", "currency": "KRW", "aliases": ("파킹ETF", "CD금리")},
)
