/* Подгоняем всю запись, включая кнопку источника, под доступную высоту.
   На телефонах и в очень низких окнах оставляем естественную прокрутку. */
(function setupWorkspaceFit() {
    const pane = document.querySelector(".workspace-screen #detailPane");
    if (!pane) return;

    const desktop = window.matchMedia("(min-width: 821px) and (min-height: 420px)");
    let frame = 0;

    function fit() {
        frame = 0;
        const card = pane.querySelector(".detail-fit");
        if (!card) return;
        card.style.removeProperty("--detail-scale");
        if (!desktop.matches || pane.hidden || !pane.clientHeight) return;

        const style = getComputedStyle(pane);
        const available = pane.clientHeight -
            (parseFloat(style.paddingTop) || 0) -
            (parseFloat(style.paddingBottom) || 0) - 2;
        if (available <= 0 || card.getBoundingClientRect().height <= available) return;

        // При уменьшении масштаба в строку помещается больше текста,
        // поэтому ищем наибольший масштаб, который помещается по высоте.
        // Для исключительно длинной записи сохраняем доступ к тексту скроллом.
        let low = 0.5;
        let high = 1;
        function setScale(scale) {
            card.style.setProperty("--detail-scale", String(scale));
            return card.getBoundingClientRect().height <= available;
        }
        if (!setScale(low)) return;
        for (let i = 0; i < 9; i++) {
            const middle = (low + high) / 2;
            if (setScale(middle)) low = middle;
            else high = middle;
        }
        setScale(low);
        pane.scrollTop = 0;
    }

    function schedule() {
        if (frame) cancelAnimationFrame(frame);
        frame = requestAnimationFrame(fit);
    }

    new MutationObserver(schedule).observe(pane, { childList: true });
    if (typeof ResizeObserver !== "undefined") {
        new ResizeObserver(schedule).observe(pane);
    }
    desktop.addEventListener("change", schedule);
    window.addEventListener("resize", schedule);
    document.fonts?.ready.then(schedule);
    schedule();
})();
