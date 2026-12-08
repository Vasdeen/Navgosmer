/* Переключатель «только конкурсы» и круговая диаграмма.
   Подключается перед app3.js. Связь с данными:
     DigestExtras.setData(rows)      отфильтрованные записи, массив объектов
     DigestExtras.splitValues(text)  разбор ячейки с несколькими значениями
     DigestExtras.contestsOnly()     положение переключателя
     событие "digest:contestmode"    переключатель изменился */
(function () {
  "use strict";

  /* key должен совпадать с названием поля в записи */
  var DIMENSIONS = [
    { key: "type",     label: "Тип поддержки", multi: true },
    { key: "kind",     label: "Вид поддержки", multi: true },
    { key: "site",     label: "Сайт" },
    { key: "group",    label: "Группа отраслей", multi: true },
    { key: "sphere",   label: "Отрасль", multi: true },
    { key: "operator", label: "Оператор", multi: true }
  ];
  var COLORS = ["#008c9e", "#d9a21b", "#3f6fb5", "#c4603c", "#8a5aae", "#6f9a35"];
  var OTHER_COLOR = "#8ea0a7";
  var MISSING_COLOR = "#d5dcde";
  var NS = "http://www.w3.org/2000/svg";

  var rows = [];
  var current = 0;
  var expanded = false;

  /* Делит по «;», запятой и переводу строки. Запятые внутри «…» и (…)
     не считаются разделителем. Первая буква делается заглавной. */
  function splitValues(text) {
    var out = [], cur = "", depth = 0, quote = false, seen = {};
    String(text || "").split("").forEach(function (ch) {
      if (ch === "«" || ch === "(") depth++;
      else if ((ch === "»" || ch === ")") && depth > 0) depth--;
      else if (ch === '"') quote = !quote;
      if (!depth && !quote && (ch === "," || ch === ";" || ch === "\n")) {
        out.push(cur); cur = "";
      } else cur += ch;
    });
    out.push(cur);
    return out
      .map(function (v) { return v.trim().replace(/\s+/g, " "); })
      .filter(function (v) {
        if (!v) return false;
        v = v.charAt(0).toUpperCase() + v.slice(1);
        if (seen[v]) return false;
        seen[v] = true;
        return true;
      })
      .map(function (v) { return v.charAt(0).toUpperCase() + v.slice(1); });
  }

  function count(dim) {
    var map = new Map();
    var missing = 0;
    rows.forEach(function (row) {
      var raw = row[dim.key];
      var values = dim.multi
        ? (Array.isArray(raw) ? raw : splitValues(raw))
        : [String(raw || "").trim()].filter(Boolean);
      values = values.filter(function (v) { return v !== "Не указано"; });
      if (!values.length) { missing++; return; }
      values.forEach(function (v) { map.set(v, (map.get(v) || 0) + 1); });
    });
    var list = Array.from(map, function (e) { return { name: e[0], n: e[1] }; })
      .sort(function (a, b) { return b.n - a.n || a.name.localeCompare(b.name, "ru"); });
    if (list.length > COLORS.length + 1) {
      var rest = list.splice(COLORS.length);
      list.push({
        name: "Остальные (" + rest.length + ")",
        n: rest.reduce(function (s, x) { return s + x.n; }, 0),
        other: true,
        items: rest
      });
    }
    list.forEach(function (x, i) {
      x.color = x.other || i >= COLORS.length ? OTHER_COLOR : COLORS[i];
    });
    if (missing) list.push({ name: "Не указано", n: missing, color: MISSING_COLOR });
    return list;
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function svgEl(tag, attrs) {
    var node = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    return node;
  }

  function percent(n, total) {
    var p = n / total * 100;
    return p < 1 ? "<1%" : Math.round(p) + "%";
  }

  function render() {
    var body = document.getElementById("chartBody");
    if (!body) return;
    var dim = DIMENSIONS[current];

    document.querySelectorAll("#chartDims button").forEach(function (b, i) {
      b.setAttribute("aria-pressed", String(i === current));
    });
    document.getElementById("chartTitle").textContent = dim.label;
    body.textContent = "";

    if (!rows.length) {
      body.appendChild(el("p", "chart-empty", "Нет записей для диаграммы"));
      document.getElementById("chartNote").textContent = "";
      return;
    }

    var data = count(dim);
    var total = data.reduce(function (s, x) { return s + x.n; }, 0);

    var svg = svgEl("svg", { viewBox: "0 0 200 200", "class": "chart-donut", role: "img",
      "aria-label": "Круговая диаграмма: " + dim.label + ". Значения перечислены в таблице." });
    var R = 78, C = 2 * Math.PI * R, offset = 0;
    var gap = data.length > 1 ? 1.5 : 0;
    var arcs = data.map(function (x) {
      var len = x.n / total * C;
      var arc = svgEl("circle", { cx: 100, cy: 100, r: R, fill: "none",
        stroke: x.color, "stroke-width": 34,
        "stroke-dasharray": Math.max(len - gap, 0.5) + " " + C,
        "stroke-dashoffset": -offset, transform: "rotate(-90 100 100)" });
      var tip = svgEl("title", {});
      tip.textContent = x.name + ": " + x.n + " (" + percent(x.n, total) + ")";
      arc.appendChild(tip);
      svg.appendChild(arc);
      offset += len;
      return arc;
    });
    var num = svgEl("text", { x: 100, y: 100, "text-anchor": "middle", "class": "chart-total" });
    num.textContent = rows.length;
    var cap = svgEl("text", { x: 100, y: 118, "text-anchor": "middle", "class": "chart-total-cap" });
    cap.textContent = { one: "запись", few: "записи" }[new Intl.PluralRules("ru").select(rows.length)] || "записей";
    svg.appendChild(num);
    svg.appendChild(cap);

    var table = el("table", "chart-legend");
    var tbody = table.createTBody();
    var mainRows = [];
    function highlight(index) {
      arcs.forEach(function (a, i) { a.style.opacity = index < 0 || i === index ? 1 : 0.3; });
      mainRows.forEach(function (r, i) { r.classList.toggle("hover", i === index); });
    }
    data.forEach(function (x, i) {
      var tr = tbody.insertRow();
      mainRows.push(tr);
      var name = el("div", "chart-name");
      tr.insertCell().appendChild(name);
      var dot = el("span", "chart-dot");
      dot.style.background = x.color;
      name.appendChild(dot);
      name.appendChild(el("span", null, x.name));
      tr.insertCell().textContent = x.n;
      tr.insertCell().textContent = percent(x.n, total);
      [tr, arcs[i]].forEach(function (node) {
        node.addEventListener("mouseenter", function () { highlight(i); });
        node.addEventListener("mouseleave", function () { highlight(-1); });
      });
    });

    var wrap = el("div", "chart-table");
    wrap.appendChild(table);
    var other = data.filter(function (x) { return x.other; })[0];
    if (other) {
      var otherRow = tbody.rows[data.indexOf(other)];
      var subRows = [];
      if (expanded) {
        var before = otherRow.nextSibling;
        other.items.forEach(function (x) {
          var tr = el("tr", "sub");
          var cell = tr.insertCell();
          cell.appendChild(el("div", "chart-name", x.name));
          tr.insertCell().textContent = x.n;
          tr.insertCell().textContent = percent(x.n, total);
          subRows.push(tr);
          tbody.insertBefore(tr, before);
        });
      }
      var more = el("button", "chart-more",
        expanded ? "Свернуть" : "Показать все значения (" + other.items.length + " в «Остальных»)");
      more.type = "button";
      more.setAttribute("aria-expanded", String(expanded));
      more.addEventListener("click", function () { expanded = !expanded; render(); });
      wrap.appendChild(more);
    }

    body.appendChild(svg);
    body.appendChild(wrap);

    document.getElementById("chartNote").textContent = dim.multi && total > rows.length
      ? "В одной записи может быть несколько значений, поэтому доли считаются от всех упоминаний."
      : "";
  }

  function step(delta) {
    expanded = false;
    current = (current + delta + DIMENSIONS.length) % DIMENSIONS.length;
    render();
  }

  var dims = document.getElementById("chartDims");
  DIMENSIONS.forEach(function (d, i) {
    var b = el("button", null, d.label);
    b.type = "button";
    b.addEventListener("click", function () { current = i; expanded = false; render(); });
    dims.appendChild(b);
  });
  document.getElementById("chartPrev").addEventListener("click", function () { step(-1); });
  document.getElementById("chartNext").addEventListener("click", function () { step(1); });

  /* Вкладки «Публикация / Диаграмма», только на десктопе */
  var tabCard = document.getElementById("tabCard");
  var tabChart = document.getElementById("tabChart");
  if (tabCard) {
    var showChart = function (on) {
      document.getElementById("detailPane").hidden = on;
      document.getElementById("chartPane").hidden = !on;
      tabCard.setAttribute("aria-pressed", String(!on));
      tabChart.setAttribute("aria-pressed", String(on));
    };
    tabCard.addEventListener("click", function () { showChart(false); });
    tabChart.addEventListener("click", function () { showChart(true); });
    document.getElementById("listItems").addEventListener("click", function (e) {
      if (e.target.closest(".item")) showChart(false);
    });
  }

  /* Переключатель конкурсов */
  var contestInput = document.getElementById("modeContest");
  var allInput = document.getElementById("modeAll");
  function contestsOnly() { return contestInput.checked; }
  function announce() {
    document.dispatchEvent(new CustomEvent("digest:contestmode",
      { detail: { contestsOnly: contestsOnly() } }));
  }
  contestInput.addEventListener("change", announce);
  allInput.addEventListener("change", announce);
  /* на фазе перехвата: режим сброшен раньше, чем app3.js пересчитает список */
  document.getElementById("resetFilters").addEventListener("click", function () {
    if (!allInput.checked) {
      allInput.checked = true;
      announce();
    }
  }, true);

  window.DigestExtras = {
    setData: function (list) { rows = Array.isArray(list) ? list : []; render(); },
    splitValues: splitValues,
    contestsOnly: contestsOnly
  };
  render();
})();


/* Заставка: минимум 1 секунда, закрывается, когда список готов */
(function () {
  var splash = document.getElementById("splash");
  if (!splash) return;
  var started = Date.now();
  function off() {
    splash.classList.add("off");
    setTimeout(function () { splash.remove(); }, 450);
  }
  function check() {
    var ready = document.querySelector("#listItems .item, #listItems .empty-msg");
    var waited = Date.now() - started;
    if ((ready && waited >= 1000) || waited > 6000) off();
    else setTimeout(check, 100);
  }
  check();
})();
