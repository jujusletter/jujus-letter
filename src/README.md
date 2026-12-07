# 주주스 레터 소스

- `app.html` : 앱 본체 (UI·문구·프롬프트·랜딩·측정)
- `engine.js` : 사주 계산 엔진 (만세력, 십성, 궁합 compat v2, 개운)
- `lunar.min.js` : 만세력 라이브러리
- `buildweb.py` : 위 3개를 합쳐 `web/index.html`(GitHub Pages용, AI 대체 처리 포함) 생성

## 수정 → 배포
```
cd src && python3 buildweb.py && cp web/index.html ../index.html
cd .. && git add -A && git commit -m "..." && git push
```
