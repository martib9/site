const palette =
  "dfd4b8 b1bdbb 93ac91 dfac80 c37761 a1afc5 838e99 b4a1a1 d9c07e 638b8a c7b9a2 8d9996 ccb2a0 867e72 e1e3e1".split(
    " ",
  );
const hash = (n) => {
  const t = Math.sin(n * 17.331 + 87.59) * 43758.54;
  return t - Math.floor(t);
};
const limit = (v, min, max) => Math.max(min, Math.min(v, max));
function tint(hex, f, night) {
  const rgb = [0, 2, 4].map((p, i) =>
    Math.round(
      parseInt(hex.slice(p, p + 2), 16) *
        f *
        (night ? [0.33, 0.45, 0.61][i] : 1),
    ),
  );
  return "rgb(" + rgb + ")";
}

export function createScene(canvas) {
  const c = canvas.getContext("2d", { alpha: false }),
    viewport = document.getElementById("viewport");
  let state,
    zoom = 1,
    dx = 0,
    dy = 0,
    frame = 0,
    w,
    h;
  const rect = (x, y, a, b, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, a, b);
  };
  function poly(color, ...p) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.closePath();
    c.fill();
  }
  function oval(x, y, a, b, color) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
    c.fill();
  }
  function grad(y, end, ...colors) {
    const g = c.createLinearGradient(0, y, 0, end);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function city(horizon) {
    const { night, rain, lights } = state;
    rect(
      0,
      0,
      w,
      h,
      grad(
        0,
        horizon,
        ...(night
          ? ["#17203a", "#495377", "#ce8870"]
          : rain
            ? ["#7c91a1", "#ced4ce", "#ffdfbb"]
            : ["#7eafca", "#ffdfbc", "#f9d6ad"]),
      ),
    );
    for (let i = 1; i < 110; i++)
      oval(
        w * hash(i),
        horizon * hash(i + 10) * 0.67,
        15 + hash(i + 45) * 94,
        2 + hash(i) * 9,
        night ? "#242f5114" : "#fff3da12",
      );
    rect(
      0,
      horizon,
      w,
      h,
      grad(
        horizon,
        h,
        night ? "#475062" : "#969581",
        night ? "#162234" : "#484e49",
      ),
    );
    for (let layer = 0; layer < 2; layer++) {
      const u = (layer + 1) * limit(h / 850, 0.55, 1.3);
      for (let x = -42, j = 1; x < w; j++) {
        const n = j + layer * 123,
          b = horizon + layer * h * 0.075 + hash(n) * 12;
        const rows = 5 + Math.floor(hash(n + 19) * 10),
          cols = 5 + Math.floor(hash(n + 54) * 11);
        const width = cols * 9 * u,
          y = b - rows * 9 * u;
        c.save();
        c.translate(x, y);
        c.scale(u, u);
        rect(
          0,
          0,
          cols * 9,
          rows * 9,
          tint(hash(n) > 0.6 ? "ad9988" : "b3afa2", 1, night),
        );
        rect(-1, -1, cols * 9 + 2, 1.5, "#414450");
        rect(3, -4, 9, 4, tint("a48e7a", 1, night));
        rect(cols * 9 - 19, -9, 0.7, 9, "#383740");
        for (let r = 0; r < rows; r++) {
          rect(0, r * 9, cols * 9, 0.55, "#2524344a");
          for (let k = 0; k < cols; k++) {
            const bright = night && hash(n * 1000 + r * 50 + k) < lights / 100;
            rect(
              k * 9 + 2,
              2 + r * 9,
              4.6,
              4.6,
              bright ? "#ffd18d" : "#404552aa",
            );
            if (k % 4 === 0)
              rect(k * 9, r * 9 + 5, 8, 3, tint("90887e", 1, night));
          }
        }
        rect(0, 0, cols * 2.2, rows * 9, "#24324655");
        c.restore();
        x += width + hash(n + 70) * u * 24;
      }
      rect(
        0,
        0,
        w,
        horizon + h * 0.11,
        grad(
          0,
          horizon,
          "#ffffff00",
          night ? "#34456752" : layer ? "#ffebd949" : "#ffe5ccb0",
        ),
      );
    }
  }

  function tree(x, y, size, n) {
    const night = state.night;
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    oval(-9, 0, 22, 5, "#10162342");
    rect(-1.6, -40, 3.2, 40, tint("574a3b", 1, night));
    for (let i = 0; i < 42; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 42),
        tx = Math.cos(a) * r * 15,
        ty = Math.sin(a) * r * 22;
      oval(
        tx,
        -35 + ty,
        4 + hash(i + n) * 6,
        6 + hash(i + n + 22) * 6,
        tint(
          n % 4 ? "758044" : "ab843c",
          0.75 + hash(i + n) * 0.4 - ty * 0.013 - tx * 0.012,
          night,
        ),
      );
    }
    c.restore();
  }

  function block(L, D, pitch) {
    const { night, worn, floors, entrances, finish, shop, open, type, lights } =
      state;
    const paint = (f) => tint(palette[finish], f, night);
    const metal = tint("aaa9a1", 1, night),
      dark = tint("413e3d", 1, night);
    const frameColor = tint("f2ebdb", 1, night);
    function windowPane(x, y, width, height, n, shade) {
      const on = hash(n) < lights / 100;
      const lit = on && (night || hash(n + 15) > 0.74);
      rect(x - 0.8, y - 0.9, width + 1.6, height + 2, "#24263080");
      rect(x, y, width, height, frameColor);
      rect(
        x + 1,
        y + 1,
        width - 2,
        height - 2,
        lit
          ? grad(
              y,
              y + height,
              "#fff1c8",
              hash(n + 11) > 0.5 ? "#ffaf50" : "#da8555",
            )
          : tint(
              hash(n + 26) > 0.5 ? "55636a" : "728188",
              shade * (0.65 + hash(n + 50) * 0.5),
              night,
            ),
      );
      if (width > 9) {
        rect(
          x + 1,
          y + 1,
          hash(n + 17) * width * 0.36,
          height - 2,
          "#eee0d554",
        );
        rect(x + width * 0.56, y, 0.75, height, frameColor);
        if (width > 16) rect(x + width * 0.25, y, 0.75, height, frameColor);
        rect(x - 1, y + height, width + 2, 0.85, metal);
        if (lit)
          rect(
            x - 1,
            y - 1,
            width + 2,
            height + 2,
            night ? "#ffbd6326" : "#ffce8214",
          );
      }
    }
    for (let f = 0; f < floors; f++) {
      const y = -(f + 1) * pitch;
      const roof = f === floors - 1;
      poly(
        roof ? metal : dark,
        0,
        y,
        L,
        y + L * 0.14,
        L + D,
        y + L * 0.14 - D * 0.47,
        D,
        y - D * 0.47,
      );
      if (roof) {
        poly(
          tint("666365", 1, night),
          6,
          y,
          L - 2,
          y + (L - 2) * 0.14 - 1,
          L + D - 6,
          y + L * 0.14 - D * 0.47,
          D + 1,
          y - D * 0.47 + 2,
        );
        for (let i = 0; i < entrances; i++) {
          const x = i * 144 + 70,
            Y = y + (x - 30) * 0.14 - 14;
          rect(x + 8, Y - 24, 0.85, 22, dark);
          rect(x + 1, Y - 21, 15, 0.8, dark);
          poly(paint(0.86), x, Y - 10, x + 27, Y - 6, x + 27, Y + 4, x, Y);
          poly(
            paint(0.56),
            x + 27,
            Y - 6,
            x + 38,
            Y - 11,
            x + 38,
            Y - 1,
            x + 27,
            Y + 4,
          );
          poly(
            metal,
            x - 1,
            Y - 10,
            x + 27,
            Y - 6,
            x + 39,
            Y - 11,
            x + 11,
            Y - 15,
          );
        }
      }
      c.save();
      c.transform(1, -0.47, 0, pitch / 34, L, y + L * 0.14);
      rect(0, 0, D, 34.2, paint(0.64));
      for (let k = 0; k < D; k += 18) rect(k, 0, 0.7, 34, "#11192345");
      rect(0, 0, D, 1, "#11192366");
      for (let k = 0; k < 2; k++)
        windowPane(9 + k * 37, 8, 14, 16, 907 + f * 10 + k, 0.72);
      if (f === floors - 2) {
        c.font = "bold 11px sans-serif";
        c.fillStyle = dark;
        c.fillText("24", 27, 21);
      }
      if (!f) rect(0, 29, D, 5, dark);
      c.restore();
      c.save();
      c.transform(1, 0.14, 0, pitch / 34, 0, y);
      rect(0, 0, L, 34.2, paint(1));
      rect(0, 0, L, 1.25, "#281f254f");
      if (roof) rect(0, -4, L, 5, paint(1.09));
      if (!f) rect(0, 29, L, 5, dark);
      for (let e = 0; e < entrances; e++) {
        c.save();
        c.translate(e * 144, 0);
        const id = 1 + e * 317 + f * 1303;
        for (let k = 0; k < 6; k++) {
          const x = k * 24,
            n = id + k;
          rect(x, 0, 24, 34, "rgba(39,31,31," + hash(n) * 0.08 + ")");
          rect(x, 0, 0.8, 34, "#20253855");
          rect(x + 1, 0, 0.65, 34, "#ffecce40");
          if (worn)
            for (let j = 0; j < 5; j++)
              rect(
                x + hash(n + j) * 20,
                1,
                hash(n * j) * 5,
                hash(n + j + 8) * 28,
                "#4e372812",
              );
          if (k === 3) continue;
          if (shop && !f && k < 3) continue;
          windowPane(x + 4, 7, 16, 16, n, 1);
          if (worn && hash(n + 37) > 0.81) {
            rect(x + 13, 24, 8, 6, dark);
            rect(x + 12, 23, 8, 6, metal);
            oval(x + 17, 26, 2, 2, dark);
          }
          if (f && (k === 1 || k === (type === 1 ? 4 : 5))) {
            const a = x - 3,
              glazed = type === 2 || hash(n + 102) > 0.54;
            poly("#1a172740", a, 23, a + 26, 23, a + 31, 34, a + 6, 34);
            if (glazed) windowPane(a, 6, 26, 18, n + 78, 1);
            rect(a, 19, 26, 9, paint(type === 0 ? 0.85 : 1.13));
            rect(a, 18, 26, 1, dark);
            rect(a, 27, 26, 1.4, dark);
            for (let t = 1; t < 26; t += type === 2 ? 3 : 6)
              rect(a + t, 19, 0.6, 8, "#2b2f3d54");
            poly(paint(0.55), a + 26, 18, a + 29, 16, a + 29, 26, a + 26, 28);
          }
        }
        rect(73, 1, 22, 28, paint(type === 1 ? 0.59 : 0.84));
        if (f) windowPane(79, 5, 10, type === 2 ? 23 : 14, id + 3, 1);
        else {
          const opened = open === e + 1;
          rect(76, 11, 16, 23, dark);
          rect(78, 13, 12, 21, opened ? "#ffcd79" : "#324445");
          if (opened) {
            rect(79, 18, 6, 16, "#7c4321");
            poly("#262634", 90, 13, 98, 17, 98, 38, 90, 34);
          }
          rect(71, 9, 26, 3, metal);
          rect(71, 12, 26, 1.8, dark);
          rect(80, 12, 8, 1.7, "#ffe5a0");
          c.font = "bold 5px sans-serif";
          c.fillStyle = frameColor;
          c.fillText(e + 1, 92, 19);
          if (shop) {
            windowPane(2, 12, 68, 19, id, 1);
            rect(2, 3, 68, 9, "#bc4a28");
            c.font = "bold 7px sans-serif";
            c.fillStyle = "#ffebca";
            c.fillText(["ПРОДУКТЫ", "ЦВЕТЫ", "БУЛОЧНАЯ"][e % 3], 11, 10);
          }
        }
        c.restore();
      }
      c.restore();
    }
  }
  function render() {
    frame = 0;
    if (!state) return;
    if (w && (w !== canvas.clientWidth || h !== canvas.clientHeight)) {
      dx = dy = 0;
      zoom = 1;
    }
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio, 2);
    if (
      canvas.width !== Math.round(w * dpr) ||
      canvas.height !== Math.round(h * dpr)
    ) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bounds = viewport.getBoundingClientRect();
    const top = Math.max(
      bounds.top,
      document.querySelector("#challenge").getBoundingClientRect().bottom + 4,
    );
    const bottom = Math.min(
      bounds.bottom,
      document.querySelector(".camera").getBoundingClientRect().top,
    );
    const v = {
      left: bounds.left,
      width: bounds.width,
      top,
      height: Math.max(80, bottom - top),
    };
    const { entrances, floors, height, night, rain } = state;
    const L = 144 * entrances,
      D = 72,
      pitch = 34 * height / 300,
      H = floors * pitch;
    const scale =
      Math.min(
        (v.width * 0.89) / (L + D),
        (v.height * 0.83) / (H + D * 0.47 + L * 0.14 + 25),
      ) * zoom;
    const x = v.left + v.width / 2 + dx - (scale * (L + D)) / 2;
    const y =
      v.top + v.height / 2 + dy + (scale * (H + D * 0.47 + 10 - L * 0.14)) / 2;
    city(bounds.top + 0.49 * bounds.height);
    const green = tint("818455", 0.95, night),
      road = tint(rain ? "455361" : "65625b", 1, night);
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.save();
    c.transform(1, 0.14, 0, 1, 0, 0);
    rect(-6000, -28, 12000, 7000, green);
    for (let i = 0; i < 320; i++)
      oval(
        hash(i + 30) * 3700 - 1150,
        159 + hash(i + 34) * 490,
        6 + hash(i) * 41,
        1 + hash(i + 77) * 5,
        "#33331818",
      );
    rect(-6000, 310, 12000, 28, tint("aba292", 0.92, night));
    rect(-6000, 467, 12000, 64, road);
    rect(-6000, 10, 12000, 126, tint("bab0a1", 1, night));
    rect(-6000, 17, 12000, 112, road);
    rect(-6000, 144, 12000, 26, road);
    for (let i = -38; i < 46; i++) {
      rect(i * 80, 71, 38, 1.4, "#e1ddc67a");
      if (rain)
        oval(
          i * 80 + 20,
          26 + hash(i) * 90,
          hash(i + 80) * 70,
          5,
          night ? "#9caec64d" : "#bbcad17d",
        );
      if (hash(i + 5) > 0.49) continue;
      c.save();
      c.translate(i * 80 + 10, hash(i) > 0.55 ? 36 : 116);
      oval(0, 0, 28, 8, "#11141c75");
      rect(-17, -5, 7, 7, "#191821");
      rect(10, -5, 7, 7, "#191821");
      rect(
        -22,
        -14,
        44,
        12,
        tint(
          ["ae5441", "d4cfc5", "536973", "b7a676"][Math.abs(i) % 4],
          1,
          night,
        ),
      );
      rect(-12, -19, 25, 11, "#344049");
      rect(-12, -20, 25, 3, metalColor());
      rect(-22, -10, 4, 3, "#ffb869");
      c.restore();
    }
    function metalColor() {
      return tint("b9b8b2", 1, night);
    }
    c.restore();
    poly(
      "#17223355",
      0,
      0,
      L,
      L * 0.14,
      L - 15,
      L * 0.14 + 9,
      -90,
      26,
      -32,
      -14,
    );
    for (let i = -24; i < 27; i++) {
      const tx = i * 59;
      if (tx < -15 || tx > L + D + 15)
        tree(tx, tx * 0.14 + hash(i) * 22, 1.2 + hash(i + 4), i);
    }
    block(L, D, pitch);
    for (let i = -26; i < 28; i++) {
      const tx = i * 74 + 22;
      tree(tx, tx * 0.14 + 191 + hash(i) * 60, 1.25 + hash(i) * 1.5, i + 3);
      if (i % 3 === 0) {
        const Y = tx * 0.14 + 131;
        rect(tx, Y - 74, 2, 74, "#34393b");
        rect(tx, Y - 74, 15, 2, "#34393b");
        rect(tx + 9, Y - 73, 10, 3, night ? "#ffd790" : "#aaa595");
        if (night)
          poly(
            "#ffca5525",
            tx + 9,
            Y - 70,
            tx + 19,
            Y - 70,
            tx + 48,
            Y,
            tx - 18,
            Y,
          );
      }
    }
    c.restore();
    if (rain)
      for (let i = 0; i < 320; i++)
        rect(
          w * hash(i),
          h * hash(i + 1234),
          0.8,
          hash(i + 21) * 12,
          "#e3f2ff40",
        );
  }
  function queue() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function resetCamera() {
    dx = dy = 0;
    zoom = 1;
    queue();
  }
  function pan(a, b) {
    dx = limit(dx + a, -w * zoom * 0.46, w * zoom * 0.46);
    dy = limit(dy + b, -h * zoom * 0.46, h * zoom * 0.46);
    queue();
  }
  function magnify(step) {
    const last = zoom;
    zoom = limit(zoom * 1.25 ** step, 0.7, 5);
    dx *= zoom / last;
    dy *= zoom / last;
    queue();
  }
  canvas.style.touchAction = "none";
  const fingers = new Map();
  const span = () => {
    const [a, b] = fingers.values();
    return b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0;
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, e);
  };
  canvas.onpointermove = (e) => {
    const prev = fingers.get(e.pointerId);
    if (!prev) return;
    const old = span();
    fingers.set(e.pointerId, e);
    if (old && span()) magnify(Math.log(span() / old) / Math.log(1.25));
    else pan(e.clientX - prev.clientX, e.clientY - prev.clientY);
  };
  canvas.onlostpointercapture =
    canvas.onpointerup =
    canvas.onpointercancel =
      (e) => fingers.delete(e.pointerId);
  canvas.onwheel = (e) => {
    e.preventDefault();
    magnify(-Math.sign(e.deltaY) * 0.45);
  };
  canvas.onkeydown = (e) => {
    const move = {
      ArrowLeft: [-24, 0],
      ArrowRight: [24, 0],
      ArrowUp: [0, -24],
      ArrowDown: [0, 24],
    }[e.key];
    if (move) {
      e.preventDefault();
      pan(...move);
    }
    if (e.key === "Home") resetCamera();
    if (["+", "=", "-"].includes(e.key)) magnify(e.key === "-" ? -1 : 1);
  };
  const observer = new ResizeObserver(queue);
  observer.observe(canvas);
  observer.observe(viewport);
  return {
    update(next) {
      state = next;
      queue();
    },
    resetCamera,
    zoom: magnify,
  };
}
