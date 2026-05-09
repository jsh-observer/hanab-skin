// ==UserScript==
// @name         Hanab Live Custom Skin
// @namespace    seho.hanab.skin
// @version      0.4.7
// @description  Custom card skins for hanab.live (chibi anime characters)
// @author       jsh-observer
// @match        https://hanab.live/*
// @run-at       document-idle
// @grant        none
// @homepageURL  https://github.com/jsh-observer/hanab-skin
// @supportURL   https://github.com/jsh-observer/hanab-skin/issues
// @updateURL    https://raw.githubusercontent.com/jsh-observer/hanab-skin/main/hanab-skin.user.js
// @downloadURL  https://raw.githubusercontent.com/jsh-observer/hanab-skin/main/hanab-skin.user.js
// @license      MIT
// ==/UserScript==

(function () {
  "use strict";

  // ============================================================
  // 설정
  // ============================================================
  const CARD_W = 286;
  const CARD_H = 406;

  // 이미지 베이스 URL. 사용자가 콘솔에서 HanabSkin.setBase("...") 로 변경 가능.
  // 변경 사항은 localStorage에 저장됨.
  // 명명 규칙: <BASE>/<SuitName>/<RankLabel>.png
  //   예) BASE/Red/1.png, BASE/Red/StackBase.png, BASE/Unknown/6.png
  // jsDelivr CDN으로 GitHub raw 미러링 — raw.githubusercontent.com보다 5~10배 빠름.
  // 단점: 새 PNG push 후 CDN 캐시가 12시간 정도 남을 수 있음
  // (즉시 갱신 필요하면 https://purge.jsdelivr.net/gh/jsh-observer/hanab-skin@main/skins/Red/1.png 등)
  const DEFAULT_BASE =
    "https://cdn.jsdelivr.net/gh/jsh-observer/hanab-skin@main/skins/";
  const LS_BASE_KEY = "hanab-skin-base-url";
  const LS_HIRES_KEY = "hanab-skin-hires-mult";
  const DEFAULT_HIRES = 1; // 1~4. 기본 2배 (572×812). 4면 1144×1624 (메모리 16배)

  function getBase() {
    return localStorage.getItem(LS_BASE_KEY) || DEFAULT_BASE;
  }

  function getHiRes() {
    const raw = parseInt(localStorage.getItem(LS_HIRES_KEY) ?? "", 10);
    if (!Number.isFinite(raw)) return DEFAULT_HIRES;
    return Math.max(1, Math.min(4, raw));
  }

  // 표준 6슈트만. Unknown(색 미확정 카드)은 절대 건드리지 않음
  // — hanab-live 원본을 유지해야 후보 핍/숫자 힌트 UI가 정상 표시됨.
  const SUITS = {
    Red:    { color: "#E53935", text: "#FFFFFF" },
    Yellow: { color: "#FDD835", text: "#5A4500" },
    Green:  { color: "#43A047", text: "#FFFFFF" },
    Blue:   { color: "#1E88E5", text: "#FFFFFF" },
    Purple: { color: "#8E24AA", text: "#FFFFFF" },
    Teal:   { color: "#00ACC1", text: "#FFFFFF" },
  };

  const TAG = "[hanab-skin]";
  const log = (...a) => console.log(TAG, ...a);

  // ============================================================
  // Placeholder 캔버스 (이미지 못 불러올 때 폴백)
  // ============================================================
  function makePlaceholderCanvas(suit, rankLabel, indexMode, mult = 1) {
    const W = CARD_W * mult;
    const H = CARD_H * mult;
    const cvs = document.createElement("canvas");
    cvs.width = W;
    cvs.height = H;
    const ctx = cvs.getContext("2d", { willReadFrequently: true });

    const cfg = SUITS[suit];
    if (!cfg) return cvs;

    ctx.fillStyle = cfg.color;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 6 * mult;
    ctx.strokeRect(8 * mult, 8 * mult, W - 16 * mult, H - 16 * mult);

    ctx.fillStyle = cfg.text;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold ${32 * mult}px sans-serif`;
    ctx.fillText(suit, W / 2, 50 * mult);

    let centerLabel;
    if (rankLabel === "StackBase") centerLabel = "▢";
    else if (rankLabel === "UnknownRank") centerLabel = "?";
    else if (rankLabel === "7") centerLabel = "S";
    else centerLabel = rankLabel;

    ctx.font = `bold ${(indexMode ? 80 : 200) * mult}px sans-serif`;
    ctx.fillText(centerLabel, W / 2, H / 2 + 20 * mult);
    return cvs;
  }

  // ============================================================
  // 이미지 캐시 + 비동기 로딩
  //   상태: { state: "loading"|"ok"|"failed", img?: HTMLImageElement }
  // ============================================================
  const imgCache = new Map();

  function imageURL(suit, rankLabel) {
    return `${getBase()}${encodeURIComponent(suit)}/${encodeURIComponent(rankLabel)}.png`;
  }

  function pipImageURL(suit) {
    return `${getBase()}pips/${encodeURIComponent(suit)}.png`;
  }

  // 일반 캐시 로더 (key, url, onReady).
  // "loading" 상태면 onReady를 큐에 추가 — 동일 이미지를 prefetch + applySkin 등이
  // 다른 시점에 요청해도 모든 콜백이 완료 시 호출됨.
  function loadImageInto(key, url, onReady) {
    const cached = imgCache.get(key);
    if (cached?.state === "ok") return cached.img;
    if (cached?.state === "failed") return null;
    if (cached?.state === "loading") {
      if (onReady) cached.callbacks.push(onReady);
      return null;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    const entry = { state: "loading", callbacks: onReady ? [onReady] : [] };
    imgCache.set(key, entry);
    img.onload = () => {
      const callbacks = entry.callbacks;
      imgCache.set(key, { state: "ok", img });
      for (const cb of callbacks) {
        try { cb(); } catch (e) { console.error(TAG, "callback error", e); }
      }
    };
    img.onerror = () => {
      imgCache.set(key, { state: "failed" });
    };
    img.src = url;
    return null;
  }

  function getOrLoadImage(suit, rankLabel, onReady) {
    return loadImageInto(`${suit}/${rankLabel}`, imageURL(suit, rankLabel), onReady);
  }

  function getOrLoadPipImage(suit, onReady) {
    return loadImageInto(`__pip__${suit}`, pipImageURL(suit), onReady);
  }

  // ============================================================
  // Prefetch: 페이지 로드 즉시 모든 이미지 백그라운드 다운로드 시작
  // → 게임 진입 전에 미리 캐시되어, applySkin 호출 시 즉시 페인트 가능
  // ============================================================
  function prefetchAll() {
    const ranks = ["1", "2", "3", "4", "5", "StackBase", "UnknownRank", "7"];
    for (const suit of Object.keys(SUITS)) {
      for (const rank of ranks) {
        getOrLoadImage(suit, rank, () => {});
      }
      getOrLoadPipImage(suit, () => {});
    }
    log(`prefetch started: ${Object.keys(SUITS).length * (ranks.length + 1)} images`);
  }

  // ============================================================
  // 한 카드 캔버스에 그림: 항상 placeholder 깔고, 이미지 있으면 위에 덮음
  // ============================================================
  // 랭크 숫자 오버레이 — PNG 위에 좌상단/우하단에 숫자 그림 (hanab-live 원본과 동일 위치)
  // hanab-live drawCards.ts: x=19, y=110 (286×406 기준), bold 96pt Arial
  function drawRankOverlay(ctx, w, h, suit, rankLabel, mult) {
    let label;
    if (rankLabel === "1" || rankLabel === "2" || rankLabel === "3"
        || rankLabel === "4" || rankLabel === "5") {
      label = rankLabel;
    } else if (rankLabel === "7") {
      label = "S"; // START_CARD_RANK
    } else {
      return; // StackBase / UnknownRank 는 hanab-live도 안 그림
    }

    const cfg = SUITS[suit];
    if (!cfg) return;

    ctx.save();
    ctx.font = `bold ${96 * mult}pt Arial`;
    ctx.fillStyle = "#FFFFFF"; // 흰색 — 어떤 슈트색 위에서도 가독성 좋음
    ctx.strokeStyle = "black";
    ctx.lineWidth = 8 * mult;
    ctx.lineJoin = "round";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    const x = 19 * mult;
    const y = 110 * mult;

    // 좌상단
    ctx.strokeText(label, x, y);
    ctx.fillText(label, x, y);

    // 우하단 (180도 회전)
    ctx.translate(w, h);
    ctx.rotate(Math.PI);
    ctx.strokeText(label, x, y);
    ctx.fillText(label, x, y);
    ctx.restore();
  }

  // cover 모드로 그림: PNG 비율 유지하면서 카드를 꽉 채움 (남는 영역 0, 일부 잘림).
  // CSS object-fit: cover 와 동일.
  function drawImageCover(ctx, img, w, h) {
    const imgAR = img.width / img.height;
    const cardAR = w / h;
    let drawW, drawH, dx, dy;
    if (imgAR > cardAR) {
      // 이미지가 더 넓음 → 세로 맞추고 가로 일부 잘려나감
      drawH = h;
      drawW = h * imgAR;
      dx = (w - drawW) / 2;
      dy = 0;
    } else {
      // 이미지가 더 길쭉 → 가로 맞추고 위/아래 일부 잘려나감
      drawW = w;
      drawH = w / imgAR;
      dx = 0;
      dy = (h - drawH) / 2;
    }
    ctx.drawImage(img, dx, dy, drawW, drawH);
  }

  function paintOne(target, suit, rankLabel, indexMode) {
    // hi-res: 캔버스 자체를 키워서 PNG가 다운스케일되며 안티앨리어싱 → 더 선명
    const mult = getHiRes();
    const wantW = CARD_W * mult;
    const wantH = CARD_H * mult;
    if (target.width !== wantW || target.height !== wantH) {
      target.width = wantW;
      target.height = wantH;
    }
    const ctx = target.getContext("2d", { willReadFrequently: true });
    const w = target.width;
    const h = target.height;

    ctx.clearRect(0, 0, w, h);
    const ph = makePlaceholderCanvas(suit, rankLabel, indexMode, mult);
    ctx.drawImage(ph, 0, 0, w, h);

    const onReady = () => {
      paintOne(target, suit, rankLabel, indexMode);
      window.globals?.scaledCardImages?.clear?.();
      window.globals?.layers?.card?.batchDraw?.();
    };

    const img = getOrLoadImage(suit, rankLabel, onReady);
    if (img) drawImageCover(ctx, img, w, h);
    // PNG 위에 랭크 숫자 (좌상단 + 우하단). PNG 못 받았어도 placeholder 위에 표시.
    drawRankOverlay(ctx, w, h, suit, rankLabel, mult);
  }

  // ============================================================
  // cardImages 키 파싱
  //   "card-Red-1"           → {kind:"card",  suit:"Red",     rank:"1"}
  //   "card-Red-StackBase"   → {kind:"card",  suit:"Red",     rank:"StackBase"}
  //   "Index-Red-1"          → {kind:"Index", suit:"Red",     rank:"1"}
  //   "card-Unknown-6"       → {kind:"card",  suit:"Unknown", rank:"6"}
  //   "deck-back"            → null (특수 — 일단 건드리지 않음)
  // ============================================================
  function parseKey(key) {
    if (key === "deck-back") return null;
    const m = key.match(/^(card|Index)-([A-Z][A-Za-z]*)-(.+)$/);
    if (!m) return null;
    return { kind: m[1], suit: m[2], rank: m[3] };
  }

  // ============================================================
  // 모든 카드에 적용 (in-place 캔버스 덮어쓰기)
  // ============================================================
  function applySkin() {
    const g = window.globals;
    if (!g || !g.cardImages || g.cardImages.size === 0) return false;

    let touched = 0;
    let skipped = 0;
    for (const [key, originalCanvas] of g.cardImages.entries()) {
      const parsed = parseKey(key);
      if (!parsed) { skipped++; continue; }
      if (!SUITS[parsed.suit]) { skipped++; continue; }
      paintOne(originalCanvas, parsed.suit, parsed.rank, parsed.kind === "Index");
      touched++;
    }

    g.scaledCardImages?.clear?.();
    g.layers?.card?.batchDraw?.();
    log(`applied. touched=${touched}, skipped=${skipped}, base=${getBase()}`);

    // 핍도 같이 후킹
    applyPips();
    return true;
  }

  // ============================================================
  // 슈트 후보 핍 (suit pips) 교체 — 두 단계 후킹
  //   1) Konva.Shape.prototype.sceneFunc monkey-patch (근본)
  //      → 카드가 만들어질 때 hanab-live가 sceneFunc(원본함수) 호출하면
  //        우리 wrapper가 가로채서 핍이면 우리 함수로 강제 변환.
  //      → 새 카드/rebuild된 카드 모두 자동 처리. resize도 즉시 반영.
  //   2) applyPips (직접 적용)
  //      → 이미 sceneFunc 설정된 기존 카드들에 직접 우리 함수 박음.
  // ============================================================
  const PIP_RADIUS = 100;
  const PIP_BORDER_WIDTH = 5;
  const PIP_BORDER_COLOR = "black";

  function makePipSceneFunc(suitName) {
    const cfg = SUITS[suitName];
    return function pipSceneFunc(ctx) {
      const img = getOrLoadPipImage(suitName, () => {
        window.globals?.layers?.card?.batchDraw?.();
      });
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, PIP_RADIUS, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, -PIP_RADIUS, -PIP_RADIUS, PIP_RADIUS * 2, PIP_RADIUS * 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, PIP_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = cfg.color;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, PIP_RADIUS, 0, Math.PI * 2);
      ctx.lineWidth = PIP_BORDER_WIDTH;
      ctx.strokeStyle = PIP_BORDER_COLOR;
      ctx.stroke();
    };
  }

  // Shape이 어떤 카드의 어떤 슈트 핍인지 식별. 핍 아니면 null.
  function identifyPipShape(shape) {
    // Konva: shape.parent 는 suitPips Group, .parent 는 HanabiCard.
    const card = shape?.parent?.parent;
    const suitMap = card?.suitPipsMap;
    const variantSuits = card?.variant?.suits;
    if (!suitMap || !Array.isArray(variantSuits)) return null;
    for (const [suitIdx, s] of suitMap.entries()) {
      if (s === shape) {
        const suit = variantSuits[suitIdx];
        if (suit && SUITS[suit.name]) return { suitName: suit.name };
        return null;
      }
    }
    return null;
  }

  // === 1단계: prototype monkey-patch ===
  let prototypePatched = false;
  function tryPatchSceneFunc() {
    if (prototypePatched) return true;
    const g = window.globals;
    const sampleCard = g?.deck?.[0] || g?.stackBases?.[0];
    const sampleShape = sampleCard?.suitPipsMap?.values?.()?.next?.()?.value;
    const Proto = sampleShape?.constructor?.prototype;
    if (!Proto || typeof Proto.sceneFunc !== "function") return false;
    if (Proto.__hanabSkinPatched) { prototypePatched = true; return true; }

    const origSceneFunc = Proto.sceneFunc;
    Proto.sceneFunc = function patchedSceneFunc(fn) {
      // arity 0 = getter
      if (arguments.length === 0) return origSceneFunc.call(this);
      // setter — 핍 Shape이면 우리 함수로 강제
      const info = identifyPipShape(this);
      if (info) return origSceneFunc.call(this, makePipSceneFunc(info.suitName));
      return origSceneFunc.call(this, fn);
    };
    Proto.__hanabSkinPatched = true;
    prototypePatched = true;
    log("Konva Shape.prototype.sceneFunc patched — pips will auto-hook on creation");
    return true;
  }

  // === 2단계: 이미 만들어진 카드에 직접 적용 ===
  function applyPips() {
    const g = window.globals;
    if (!g) return false;
    const allCards = [...(g.deck ?? []), ...(g.stackBases ?? [])];
    if (allCards.length === 0) return false;

    tryPatchSceneFunc();

    let hooked = 0;
    let already = 0;
    for (const card of allCards) {
      if (!card?.suitPipsMap) continue;
      const variantSuits = card.variant?.suits;
      if (!Array.isArray(variantSuits)) continue;

      for (const [suitIdx, shape] of card.suitPipsMap.entries()) {
        if (!shape || typeof shape.sceneFunc !== "function") continue;
        if (shape.__hanabSkinHooked) { already++; continue; }
        const suit = variantSuits[suitIdx];
        if (!suit || !SUITS[suit.name]) continue;
        // 직접 박음. 이미 patch된 prototype이면 wrapper가 우리 함수로 변환해 저장.
        shape.sceneFunc(makePipSceneFunc(suit.name));
        shape.__hanabSkinHooked = true;
        hooked++;
      }
    }

    g.layers?.card?.batchDraw?.();
    if (hooked > 0) log(`pips hooked: new=${hooked}, already=${already}`);
    return true;
  }

  // ============================================================
  // SPA 감지: cardImages 인스턴스가 바뀌면 다시 적용
  // 핍은 hanab-live가 윈도우 resize 시 새로 만들 수 있으니 매 tick마다 재검사
  // (이미 후킹된 핍은 마커로 빠르게 스킵)
  // ============================================================
  let lastCardImagesRef = null;

  function tick() {
    const g = window.globals;
    const ci = g?.cardImages;
    if (ci && ci.size > 0 && ci !== lastCardImagesRef) {
      lastCardImagesRef = ci;
      setTimeout(() => {
        if (!applySkin()) lastCardImagesRef = null;
      }, 100);
    }
    // prototype patch가 성공하면 새 Shape는 자동 후킹 → tick에서 매번 안 돌려도 됨.
    // patch 실패한 케이스에만 fallback으로 폴링.
    if (!prototypePatched && g?.deck?.length > 0) applyPips();
  }
  setInterval(tick, 1000);

  // 페이지 로드 즉시 백그라운드 prefetch (게임 진입 전 미리 캐시)
  prefetchAll();

  // resize 시 prototype patch가 자동으로 새 Shape의 sceneFunc 가로채니
  // 별도 listener 불필요. 단 안전망으로 짧은 debounce 후 applyPips 한 번 호출.
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(applyPips, 300);
  });

  log(`v0.4.7 ready. base=${getBase()} hires=${getHiRes()}x`);

  // ============================================================
  // 콘솔 API
  // ============================================================
  window.HanabSkin = {
    apply: applySkin,
    applyPips,
    reset: () => {
      lastCardImagesRef = null;
      imgCache.clear();
    },
    keys: () => [...(window.globals?.cardImages?.keys() ?? [])],
    getBase,
    setBase: (url) => {
      if (!url || typeof url !== "string") {
        localStorage.removeItem(LS_BASE_KEY);
        log("base URL reset to default");
      } else {
        if (!url.endsWith("/")) url += "/";
        localStorage.setItem(LS_BASE_KEY, url);
        log("base URL set to:", url);
      }
      imgCache.clear();
      lastCardImagesRef = null;
    },
    cacheStats: () => {
      const stats = { ok: 0, failed: 0, loading: 0 };
      for (const [, v] of imgCache) stats[v.state]++;
      return stats;
    },
    getHiRes,
    setHiRes: (mult) => {
      const v = parseInt(mult, 10);
      if (!Number.isFinite(v) || v < 1 || v > 4) {
        log("setHiRes(N): N은 1~4 정수 (1=원본, 2=2배, 4=4배)");
        return;
      }
      localStorage.setItem(LS_HIRES_KEY, String(v));
      imgCache.clear();
      lastCardImagesRef = null;
      log(`hi-res mult set to ${v}. 다음 tick에서 자동 재적용 (또는 HanabSkin.apply())`);
    },
    suits: SUITS,
    version: "0.4.7",
    prefetch: prefetchAll,
    isPrototypePatched: () => prototypePatched,
  };
})();
