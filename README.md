# Hanab Live Custom Skin

[hanab.live](https://hanab.live)의 카드 스킨을 교체하는 Tampermonkey 유저스크립트.

## 설치

1. Chrome/Edge/Firefox에 [Tampermonkey](https://www.tampermonkey.net) 확장 설치
2. 아래 링크 클릭 → Tampermonkey가 설치 페이지를 띄움 → "설치" 버튼:

   👉 **[hanab-skin.user.js 설치](https://raw.githubusercontent.com/jsh-observer/hanab-skin/main/hanab-skin.user.js)**

3. [hanab.live](https://hanab.live) 접속 → 게임 진입 → 카드가 캐릭터로 교체됨

업데이트는 Tampermonkey가 자동 체크.

## 콘솔 API

[hanab.live](https://hanab.live)의 개발자도구(F12) Console에 입력:

```js
HanabSkin.apply()           // 강제 재적용
HanabSkin.cacheStats()      // 이미지 캐시 상태
HanabSkin.setHiRes(2)       // 카드 해상도 1~4배 (기본 1)
HanabSkin.setBase(URL)      // 다른 이미지 세트 사용
HanabSkin.setBase()         // 기본값으로 리셋
HanabSkin.version           // 현재 버전
```

## 커스텀 이미지로 교체

1. 다음 폴더 구조로 PNG 준비 (각 슈트별 8장 + pips 6장 = 54장):
   ```
   skins/
   ├── Red/  Yellow/  Green/  Blue/  Purple/  Teal/
   │   ├── 1.png  2.png  3.png  4.png  5.png
   │   ├── StackBase.png
   │   ├── UnknownRank.png   ← 색만 알고 숫자 모름
   │   └── 7.png             ← START 카드 (Up or Down 등)
   └── pips/
       └── Red.png  Yellow.png  Green.png  Blue.png  Purple.png  Teal.png
   ```

2. GitHub public repo에 업로드

3. hanab.live 콘솔:
   ```js
   HanabSkin.setBase("https://cdn.jsdelivr.net/gh/<USER>/<REPO>@main/skins/")
   ```

4. 새로고침

이미지 권장 사양:
- 카드: 572 × 1016 px PNG (또는 비율 자유, 자동 cover-fit)
- 핍: 200 × 200 px PNG (자동 둥근 마스크)

## License

MIT