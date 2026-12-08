/* Обратная связь: кнопка слева от «Отладки» и форма (имя + отзыв).
   Отправка идёт в feedback/save.php, отзывы складываются в feedback/feedback.json.
   Устройство (компьютер / телефон) определяется автоматически. */
(function () {
  var ENDPOINT = "feedback/save.php";

  var btn = document.getElementById("feedbackBtn");
  if (!btn) return;

  var overlay = document.createElement("div");
  overlay.className = "version-overlay";
  overlay.innerHTML =
    '<div class="version-modal" role="dialog" aria-modal="true" aria-labelledby="fbTitle">' +
    '<button class="version-back" type="button" id="fbBack">← Назад</button>' +
    '<h2 id="fbTitle">Обратная связь</h2>' +
    '<form class="feedback-form" autocomplete="off" novalidate>' +
    '<label>Ваше имя<input type="text" id="fbName" maxlength="100" required></label>' +
    '<label>Отзыв<textarea id="fbText" rows="6" maxlength="3000" required></textarea></label>' +
    '<input type="text" id="fbWebsite" tabindex="-1" autocomplete="off" class="fb-trap" aria-hidden="true">' +
    '<div class="fb-msg" id="fbMsg" role="alert"></div>' +
    '<button type="submit" class="fb-send">Отправить</button>' +
    '</form></div>';
  document.body.appendChild(overlay);

  var form = overlay.querySelector("form");
  var msg = overlay.querySelector("#fbMsg");
  var send = overlay.querySelector(".fb-send");
  var name = overlay.querySelector("#fbName");
  var text = overlay.querySelector("#fbText");

  function open() {
    overlay.classList.add("open");
    msg.textContent = ""; msg.className = "fb-msg";
    setTimeout(function () { (name.value ? text : name).focus(); }, 50);
  }
  function close() { overlay.classList.remove("open"); }

  btn.addEventListener("click", open);
  overlay.querySelector("#fbBack").addEventListener("click", close);
  overlay.addEventListener("click", function (e) { if (e.target === overlay) close(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && overlay.classList.contains("open")) close();
  });

  function device() {
    var touch = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    var ua = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    var isMobilePage = /mobile\.html/i.test(location.pathname);
    return (touch || ua || isMobilePage) ? "телефон" : "компьютер";
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!name.value.trim() || !text.value.trim()) {
      msg.className = "fb-msg err";
      msg.textContent = "Заполните имя и текст отзыва";
      return;
    }
    send.disabled = true;
    msg.className = "fb-msg"; msg.textContent = "Отправляем…";

    fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.value,
        text: text.value,
        website: overlay.querySelector("#fbWebsite").value,
        device: device(),
        page: /mobile\.html/i.test(location.pathname) ? "mobile" : "desktop",
        version: window.currentCsv || "",
        screen: window.innerWidth + "x" + window.innerHeight
      })
    }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (j) {
      if (!j.ok) throw new Error("not ok");
      text.value = "";
      msg.className = "fb-msg ok";
      msg.textContent = "Спасибо! Отзыв отправлен.";
      setTimeout(close, 1400);
    }).catch(function () {
      msg.className = "fb-msg err";
      msg.textContent = "Не удалось отправить. Текст сохранён в форме — попробуйте ещё раз.";
    }).then(function () { send.disabled = false; });
  });
})();
