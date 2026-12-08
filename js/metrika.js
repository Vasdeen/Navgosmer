/* Яндекс Метрика.
   Вставьте номер счётчика в YM_ID (число из кабинета Метрики, раздел «Код счётчика»).
   Пока там null, ничего не загружается и не отправляется. */
(function () {
  var YM_ID = 114948450;

  window.track = function () {};   // цели: track("pdf") и т.п.
  if (!YM_ID) return;

  (function (m, e, t, r, i, k, a) {
    m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
    m[i].l = 1 * new Date();
    k = e.createElement(t); a = e.getElementsByTagName(t)[0];
    k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
  })(window, document, "script", "https://mc.yandex.ru/metrika/tag.js", "ym");

  ym(YM_ID, "init", {
    clickmap: true,
    trackLinks: true,
    accurateTrackBounce: true,
    webvisor: true         // true — запись сессий; включать осознанно
  });

  window.track = function (goal) { ym(YM_ID, "reachGoal", goal); };
})();
