# 노아 칼럼 하루 3편 — 매일 작업 절차 (2026-11-26 대표님 지시)

저장소 /home/user/cc-, 브랜치 claude/fix-url-redirect-42f6N (다른 브랜치 push·PR 금지). 이 폴더는 `.claude/` 아래라 사이트에 배포되지 않는다.
집필 기준은 `prompt.md`(스키마·SEO 조건·금지 규칙), 발행 도구는 `README.md` 순서를 따른다. 아래는 하루 묶음용 요약.

## 0. 오늘 이미 했는지
- 한국 시간 오늘 날짜로 `queue.json`에 '발행 오늘날짜'가 3개면 아무것도 바꾸지 말고 한 줄로 알리고 끝낸다.

## 1. 준비
- `git pull --ff-only origin claude/fix-url-redirect-42f6N`. 다른 작업의 미커밋 변경은 건드리지도, 커밋에 섞지도 않는다.

## 2. 주제 고르기
- `queue.json`에서 status가 '대기'인 항목을 위에서부터 3개. 기존 칼럼·가이드·아티클과 같은 질문이면 건너뛰고 '보류: 기존 ○○와 중복'으로 바꾼다.
- 대기가 3개보다 적으면 남은 만큼만 쓰고, 0개면 쓰지 말고 "새 주제가 필요하다"고 보고한다.

## 3. 사실 확인 (가장 중요)
- 먼저 `rewrite/*.json`·`specs/*.json`의 sources·notes에 이미 확인된 사실이 있는지 본다 (같은 법·정책을 다룬 칼럼이 많다).
- 부족하면 WebSearch(공식 도메인 위주). 이 환경은 naver.com·law.go.kr·statcounter 등 원문 열람(WebFetch)이 막혀 있을 때가 많다 → 검색 요약에 나온 공식 문장, 또는 서로 다른 신뢰할 만한 보도 두 곳 이상이 같은 내용일 때만 쓴다.
- 확인 안 되는 숫자(평균 단가·전환율·고객 수·성과 배수 등)는 쓰지 않는다. 시세가 궁금한 주제는 "가격이 정해지는 요소"로 답한다. 주제 자체가 그런 숫자에 기대면 그 주제는 '보류: 이유'로 바꾸고 다음 대기 주제로.
- 법령은 조문 번호·기관명을 정확히. 개정이 잦은 것은 기준일을 적는다. 의료(의료법 제56·57조), 표시광고법·공정위 추천·보증 심사지침(2024-12-01 표시 위치), 정보통신망법 제50조는 이미 칼럼·아티클에서 확인한 문구와 맞춘다.

## 4. 원고 쓰기 — `specs/<slug>.json` (prompt.md 스키마)
- 합니다체, 첫 문장 직답, h2 4~6개(질문형 3개 이상), 표 1개(캡션에 기준일), 체크리스트, FAQ 3개, 관련 글 3~5개(실제 있는 페이지만), sources(실제로 확인한 것만), notes(확인 못 해 뺀 것).
- 금지: 순위·효과 보장 표현, 최고·1위·무조건·100%·보장, 가짜 리뷰·리뷰 대가 조건·가계정·키워드 도배·뒷광고 권유, 경쟁사 비방, 근거 없는 평균 금액.
- 노아 언급은 `noah` 한 문단만. 노아 가격·상품명은 **그날 shop.html에 보이는 상품명·가격·VAT 문구 그대로**만 쓴다(first_party.md는 2026-10-22 기준이라 낡았을 수 있음 — 결제는 지금 나이스페이). 애매하면 가격 없이 상품 안내만.
- 같은 묶음 안에서도, 기존 칼럼과도 40자 이상 같은 문장 금지(gate가 잡는다).

## 5. 발행
1. `schedule.json`의 batches에 `{"date": "오늘", "slugs": [3개]}` 추가
2. `python3 gate.py` — 오늘 slug 줄이 하나도 없어야 통과('키워드 없음' 줄만 예외). 고쳐서 다시.
3. `python3 publish_day.py --date 오늘` — 빌드·목록 카드·sitemap·feed·인벤토리·다시 빌드·llms까지 한 번에
   - 역링크는 직접 넣는다: 기존 칼럼은 모두 원고(specs/·rewrite/ JSON)에서 다시 빌드되므로 HTML에 넣은 링크는 사라진다. 새 글마다 주제가 가까운 기존 칼럼 2곳의 JSON `related`에 새 글을 추가하고 `python3 build_columns.py <그 두 slug…>`로 다시 빌드한다.
   - 다시 빌드한 기존 칼럼의 diff가 링크·목록 말고 다른 곳(스크립트·head)을 바꾸면 template.html이 낡은 것이다 — 고치고 다시 빌드한다(11/26: attrib.js 누락을 template에 반영함).
4. 점검: `python3 check_site.py <오늘 slug 3개>` (끊긴 링크 0·LD 오류 0·FAQ 화면=LD) 통과,
   저장소 루트에서 `python3 -m http.server 8796 --bind 127.0.0.1`(백그라운드) 띄우고 `node overflow.js column/<slug>.html …` — 360px 넘침 0. 서버는 끝나면 끈다.
5. `queue.json` 해당 항목 status를 `발행 YYYY-MM-DD`로 바꾼 뒤 `python3 build_admin.py`를 한 번 더 실행한다(관리 화면에 오늘 발행이 '발행 완료'로 보이게).
6. 이 작업으로 바뀐 파일만 커밋. `admin/data/`(관리 화면 데이터 — publish_day가 `build_admin.py`로 새로 만든다)도 함께 커밋한다. 메시지 끝에 세션 지시대로 Co-Authored-By·Claude-Session 두 줄. push(네트워크 오류면 2·4·8·16초 간격 최대 4번).
7. 배포 확인: `gh api "repos/cccompanymaster/cc-/actions/runs?head_sha=<sha>"`의 Auto-deploy 성공, sync 작업 로그에서 IndexNow(빙·네이버) 200, `gh api repos/cccompanymaster/cc-/contents/column/<slug>.html?ref=gh-pages`로 새 글 반영 확인.
- 어느 단계든 끝내 실패하면 올리지 말고 이유를 보고한다.

## 6. 보고 (한국어, 짧게)
- 오늘 3편 제목과 주소(https://noahgroup.co.kr/column/<slug>.html), 확인한 주요 출처, 보류한 주제와 이유, 남은 대기 주제 수, 문제가 있었다면 그 내용.
- 대기가 3개 이하로 남으면 다음 주제 후보 10~15개를 queue.json에 '제안'으로 적어 두고 대표님 확인을 요청한다(확인 전에는 쓰지 않는다).

## 관리 화면 (2026-12-07 대표님 지시)
- https://noahgroup.co.kr/admin/ — 발행 일정(대기 주제를 위에서부터 하루 3편씩 배정), 원고 전문(specs/·rewrite/), 보류·제안. 검색 차단(noindex·robots).
- 데이터는 `build_admin.py`가 queue.json·schedule.json·원고 JSON에서 만든다. 대기열을 손으로 고친 날은 `python3 build_admin.py`를 따로 실행해 함께 커밋한다.
- 12월은 12/31까지 하루 3편이 대기열에 채워져 있고(예비 6개는 1월 1~2일), 보류가 생기면 다음 주제가 앞당겨진다.
