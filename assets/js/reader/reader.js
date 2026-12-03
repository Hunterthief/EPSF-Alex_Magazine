(function () {
  "use strict";

  var S = EPSF.state;
  var D = EPSF.dom;
  var U = EPSF.util;
  var L = EPSF.loaders;
  var Lay = EPSF.layout;
  var UI = EPSF.ui;
  var Med = EPSF.media;
  var Flip = EPSF.flip;
  var Zoom = EPSF.zoom;

  var Sharp = EPSF.sharp = EPSF.sharp || {};

  var leftImg = null;
  var rightImg = null;

  /*
    Ensure St.PageFlip geometry matches the visible book-wrap exactly.

    This is critical for edge clicking / dragging.
    Do not apply CSS transform scaling to #flipbook.
  */
  function stabilizeFlipbookGeometry() {
    if (!D.mount) return;

    var flipEl = D.mount.querySelector("#flipbook");
    if (!flipEl) return;

    flipEl.style.position = "relative";
    flipEl.style.left = "0px";
    flipEl.style.top = "0px";
    flipEl.style.width = "100%";
    flipEl.style.height = "100%";
    flipEl.style.transform = "none";
    flipEl.style.transformOrigin = "";
    flipEl.style.willChange = "auto";
  }

  function enhanceCanvasQuality() {
    if (!D.mount) return;

    var canvases = D.mount.querySelectorAll("#flipbook canvas");

    Array.prototype.forEach.call(canvases, function (canvas) {
      try {
        var ctx = canvas.getContext("2d");

        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
        }
      } catch (e) {}

      canvas.style.imageRendering = "auto";
    });

    var imgs = D.mount.querySelectorAll("#flipbook img");

    Array.prototype.forEach.call(imgs, function (img) {
      img.style.imageRendering = "auto";
      img.decoding = "async";
    });
  }

  function ensureSharpImages() {
    if (!D.sharpLayer) return;

    if (!leftImg) {
      leftImg = document.createElement("img");
      leftImg.className = "sharp-page sharp-page--l";
      leftImg.alt = "";
      leftImg.draggable = false;
      leftImg.loading = "eager";
      leftImg.decoding = "async";
      D.sharpLayer.appendChild(leftImg);
    }

    if (!rightImg) {
      rightImg = document.createElement("img");
      rightImg.className = "sharp-page sharp-page--r";
      rightImg.alt = "";
      rightImg.draggable = false;
      rightImg.loading = "eager";
      rightImg.decoding = "async";
      D.sharpLayer.appendChild(rightImg);
    }
  }

  function canShowSharp() {
    return !!(
      D.reader &&
      !D.reader.hidden &&
      D.bookWrap &&
      D.sharpLayer &&
      S.N > 0 &&
      S.pageW > 0 &&
      S.pageH > 0 &&
      !S.coverAnimating &&
      !S.isJumping &&
      S.sfState === "read" &&
      (!S.viewMode || S.viewMode === "book")
    );
  }

  function getSharpSources() {
    if (!S.pageMeta || !S.pageMeta.length) return ["", ""];

    if (S.isPortrait) {
      var m = S.pageMeta[S.currentIdx];
      return [m && m.src ? m.src : "", ""];
    }

    var left = S.pageMeta[S.currentIdx];
    var right = S.pageMeta[S.currentIdx + 1];

    return [
      left && left.src ? left.src : "",
      right && right.src ? right.src : ""
    ];
  }

  function setSharpImage(img, src) {
    if (!img) return;

    img._sharpReq = (img._sharpReq || 0) + 1;
    var req = img._sharpReq;

    if (!src) {
      img.classList.remove("loaded");
      img.removeAttribute("src");
      img.dataset.loadedSrc = "";
      return;
    }

    if (img.dataset.loadedSrc === src && img.complete) {
      img.classList.add("loaded");
      return;
    }

    img.classList.remove("loaded");

    var probe = new Image();
    probe.decoding = "async";

    probe.onload = function () {
      if (img._sharpReq !== req) return;

      img.src = src;
      img.dataset.loadedSrc = src;
      img.classList.add("loaded");
    };

    probe.onerror = function () {
      if (img._sharpReq !== req) return;

      img.src = src;
      img.dataset.loadedSrc = src;
      img.classList.remove("loaded");
    };

    probe.src = src;
  }

  Sharp.layout = function () {
    if (!D.sharpLayer || !leftImg || !rightImg) return;

    if (S.isPortrait) {
      leftImg.style.display = "block";
      leftImg.style.left = "0px";
      leftImg.style.top = "0px";
      leftImg.style.width = "100%";
      leftImg.style.height = S.pageH + "px";

      rightImg.style.display = "none";
      rightImg.style.width = "0px";
      rightImg.style.height = "0px";
      return;
    }

    leftImg.style.display = "block";
    leftImg.style.left = "0px";
    leftImg.style.top = "0px";
    leftImg.style.width = S.pageW + "px";
    leftImg.style.height = S.pageH + "px";

    rightImg.style.display = "block";
    rightImg.style.left = S.pageW + "px";
    rightImg.style.top = "0px";
    rightImg.style.width = S.pageW + "px";
    rightImg.style.height = S.pageH + "px";
  };

  Sharp.hide = function () {
    if (D.bookWrap) {
      D.bookWrap.classList.remove("sharp-on");
    }
  };

  Sharp.show = function () {
    if (!canShowSharp()) {
      Sharp.hide();
      return;
    }

    Sharp.layout();

    if (D.bookWrap) {
      D.bookWrap.classList.add("sharp-on");
    }
  };

  Sharp.sync = function () {
    if (!D.sharpLayer) return;

    if (!canShowSharp()) {
      Sharp.hide();
      return;
    }

    ensureSharpImages();

    var sources = getSharpSources();

    setSharpImage(leftImg, sources[0]);
    setSharpImage(rightImg, sources[1]);

    Sharp.layout();
    Sharp.show();
  };

  Sharp.clear = function () {
    Sharp.hide();

    if (leftImg) {
      leftImg._sharpReq = (leftImg._sharpReq || 0) + 1;
      leftImg.classList.remove("loaded");
      leftImg.removeAttribute("src");
      leftImg.dataset.loadedSrc = "";
    }

    if (rightImg) {
      rightImg._sharpReq = (rightImg._sharpReq || 0) + 1;
      rightImg.classList.remove("loaded");
      rightImg.removeAttribute("src");
      rightImg.dataset.loadedSrc = "";
    }
  };

  EPSF.reader.destroyFlipbook = function () {
    Sharp.clear();
    Med.clearOverlays();

    if (S.pageFlip) {
      try {
        S.pageFlip.destroy();
      } catch (e) {}

      S.pageFlip = null;
    }

    if (D.mount) D.mount.innerHTML = "";

    S.isInitializing = false;
  };

  EPSF.reader.createFlipbook = function (startIndex, hideLoader) {
    EPSF.reader.destroyFlipbook();

    if (!L.hasPageFlip()) {
      var detail = L.pageFlipLastError && L.pageFlipLastError.message
        ? L.pageFlipLastError.message
        : "St.PageFlip is not available.";

      UI.failLoad("Page flip library is not ready. " + detail);
      return;
    }

    if (!S.inner.length) {
      UI.failLoad("No pages to display.");
      return;
    }

    S.isInitializing = true;
    S.suppressLoader = !!hideLoader;
    S.sfState = "read";

    var flipEl = document.createElement("div");
    flipEl.id = "flipbook";

    flipEl.style.position = "relative";
    flipEl.style.width = "100%";
    flipEl.style.height = "100%";
    flipEl.style.transform = "none";

    D.mount.appendChild(flipEl);

    try {
      S.pageFlip = new St.PageFlip(flipEl, {
        /*
          Use displayed page size directly.

          This keeps St.PageFlip hit testing aligned with the visible pages.
        */
        width: S.pageW,
        height: S.pageH,
        size: "fixed",
        showCover: false,
        usePortrait: S.isPortrait,
        flippingTime: S.RM ? 1 : 660,
        maxShadowOpacity: 0.78,
        mobileScrollSupport: false,
        startPage: Lay.clampInner(startIndex),
        startZIndex: 0,
        autoSize: false,
        clickEventForward: true,
        disableFlipByClick: false
      });
    } catch (e) {
      S.isInitializing = false;
      UI.failLoad("Could not start page flip: " + (e && e.message ? e.message : e));
      return;
    }

    S.pageFlip.on("init", function () {
      S.isInitializing = false;
      S.currentIdx = Lay.clampInner(startIndex);

      stabilizeFlipbookGeometry();
      enhanceCanvasQuality();

      if (!S.suppressLoader) D.loader.classList.add("gone");

      D.bookWrap.classList.add("visible");
      D.reader.classList.add("is-open");

      UI.updateUIAll();
      Med.syncForCurrentPage(true);
      Sharp.sync();
    });

    S.pageFlip.on("flip", function (e) {
      var idx = (e && typeof e.data === "number") ? e.data : UI.getCurrentIndex();

      S.currentIdx = Lay.clampInner(idx);

      /*
        Hide the sharp reading layer as soon as a real flip starts.
        This prevents the static overlay from interfering with animation.
      */
      Sharp.hide();

      stabilizeFlipbookGeometry();
      enhanceCanvasQuality();

      Med.pauseAll();
      UI.updateUIAll();
      Med.syncForCurrentPage(true);

      /*
        Safety re-sync in case changeState does not fire cleanly.
      */
      setTimeout(function () {
        if (S.sfState === "read") {
          Sharp.sync();
        }
      }, 80);
    });

    S.pageFlip.on("changeState", function (e) {
      S.sfState = (e && e.data) ? e.data : "read";

      stabilizeFlipbookGeometry();
      enhanceCanvasQuality();

      if (S.sfState === "read") {
        UI.updateUIAll();
        Med.syncForCurrentPage(false);
        Sharp.sync();

        if (S.heldLoopRunning) {
          setTimeout(Flip.heldLoop, 30);
        }
      } else {
        Sharp.hide();
      }
    });

    S.pageFlip.loadFromImages(S.inner);
  };

  EPSF.reader.open = function (card) {
    UI.ensureAudio();
    Flip.stopHeld();
    UI.hideSparks();

    Sharp.clear();
    Med.clearOverlays();

    S.issueManifest = null;
    S.pageMeta = [];
    S.mediaUserGesture = true;

    S.sourceW = 0;
    S.sourceH = 0;
    S.renderW = 0;
    S.renderH = 0;
    S.renderScale = 1;
    S.backgroundNormalizedSrc = "";

    if (Zoom.isOpen()) {
      Zoom.close();
    }

    EPSF.reader.destroyFlipbook();

    S.pagesUrl = card.dataset.pagesUrl;

    var parsed = U.parseIssueName(card.dataset.fileName);
    D.rTitle.textContent = parsed.title;
    D.rDl.href = card.dataset.pdfUrl;

    S.total = 1;
    S.inner = [];
    S.pageMeta = [];
    S.N = 0;
    S.maxSpread = 0;
    S.lastSpreadIdx = 0;
    S.currentIdx = 0;

    S.jumpToken++;
    S.isJumping = false;
    S.sfState = "read";

    S.coverAnimToken++;
    S.coverAnimating = false;
    S.dragTurn = 0;
    S.viewMode = "book";

    D.loader.classList.remove("err", "gone");
    D.loaderTxt.textContent = "Preparing issue";

    D.reader.hidden = false;
    D.reader.classList.remove("is-open", "is-closing", "idle");

    document.body.style.overflow = "hidden";

    UI.hideHint();
    UI.hideEnd();
    UI.hideTip();

    D.bookWrap.classList.remove(
      "visible",
      "sharp-on",
      "cover-mode",
      "back-mode",
      "turning-cover",
      "cover-opening",
      "cover-closing",
      "cover-reveal",
      "is-flipping"
    );

    var loadedManifest = null;

    /*
      Aspect is measured from the real cover page: 1.jpg.
      Cover-saver.png is never used for aspect measurement.
    */
    U.loadImage(U.pageUrl(1)).then(function (im) {
      if (!im.naturalWidth || !im.naturalHeight) {
        throw new Error("bad first page");
      }

      S.sourceW = im.naturalWidth;
      S.sourceH = im.naturalHeight;
      S.aspect = im.naturalWidth / im.naturalHeight;

      var mUrl = S.pagesUrl + "/manifest.json";

      return fetch(mUrl, { cache: "no-store" })
        .then(function (r) {
          if (!r.ok) throw new Error("manifest " + r.status);
          return r.json();
        })
        .then(function (m) {
          loadedManifest = m;

          var mp = parseInt(m && m.pages, 10);
          if (mp > 0) return mp;

          return U.probeTotal();
        })
        .catch(function () {
          loadedManifest = null;
          return U.probeTotal();
        });
    }).then(function (t) {
      S.total = Math.max(1, t);
      S.issueManifest = U.normalizeManifest(loadedManifest, S.total);

      S.pageMeta = [];
      Med.clearOverlays();
      S.mediaUserGesture = true;

      if (Med.preloadIssue) {
        Med.preloadIssue(S.issueManifest);
      }

      /*
        Normalize Cover-saver.png to the real magazine aspect.
        This prevents its original dimensions from affecting turning logic.
      */
      return U.prepareBackground();
    }).then(function () {
      return L.ensurePageFlip().then(function () {
        Lay.computeLayout();
        Lay.rebuildInner();
        Lay.buildStacks();

        Sharp.layout();

        if (D.statPages && S.cards.indexOf(card) === 0) {
          D.statPages.textContent = String(S.total).padStart(2, "0");
        }

        EPSF.reader.createFlipbook(0, false);
      });
    }).catch(function (e) {
      var msg = (e && e.message) ? e.message : String(e);

      if (/PageFlip|page-flip|St\.PageFlip|import|ESM|Script/i.test(msg)) {
        UI.failLoad(
          "Page flip library could not be loaded. Add a compiled bundle at assets/vendor/page-flip.esm.js or assets/vendor/page-flip.browser.js, or allow CDN access to page-flip. Details: " +
          msg
        );
      } else {
        UI.failLoad(
          "Couldn't load this issue. The page images may still be generating — try again in a minute. (" +
          msg +
          ")"
        );
      }
    });
  };

  EPSF.reader.close = function () {
    S.jumpToken++;
    S.coverAnimToken++;

    S.isJumping = false;
    S.coverAnimating = false;
    S.dragTurn = 0;

    Flip.stopHeld();
    Sharp.clear();
    Med.clearOverlays();

    UI.hideSparks();
    UI.hideHint();
    UI.hideEnd();
    UI.hideTip();

    clearTimeout(S.idleTimer);

    if (Zoom.isOpen()) {
      Zoom.close();
    }

    EPSF.reader.destroyFlipbook();

    D.reader.classList.add("is-closing");
    D.reader.classList.remove("idle");

    D.bookWrap.classList.remove(
      "visible",
      "sharp-on",
      "is-flipping",
      "cover-mode",
      "turning-cover",
      "cover-opening",
      "cover-closing",
      "cover-reveal"
    );

    setTimeout(function () {
      D.reader.hidden = true;
      D.reader.classList.remove("is-open", "is-closing");

      document.body.style.overflow = "";

      if (document.fullscreenElement) {
        document.exitFullscreen().catch(function () {});
      }
    }, 380);
  };
})();
