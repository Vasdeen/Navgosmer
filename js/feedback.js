/* Обратная связь: существующая форма Яндекс Форм в закрываемом окне. */
(function () {
  const button = document.getElementById("feedbackBtn");
  if (!button) return;

  const dialog = document.createElement("dialog");
  dialog.className = "feedback-dialog";
  dialog.setAttribute("aria-label", "Обратная связь");
  dialog.innerHTML = `
    <div class="feedback-dialog-header">
      <form method="dialog">
        <button type="submit" class="version-btn">Закрыть</button>
      </form>
    </div>
    <iframe title="Форма обратной связи" name="ya-form-6b17cea1902902180a76028f"></iframe>
  `;
  document.body.appendChild(dialog);
  const frame = dialog.querySelector("iframe");
  button.setAttribute("aria-haspopup", "dialog");

  button.addEventListener("click", () => {
    if (!frame.hasAttribute("src")) {
      frame.src = "https://forms.yandex.ru/u/6b17cea1902902180a76028f?iframe=1";
    }
    if (!dialog.open) dialog.showModal();
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener("close", () => button.focus());
})();
