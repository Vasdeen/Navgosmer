/* Интерактивная инструкция: пятнадцать шагов без внешних библиотек. */
(function setupInstructionTour() {
    const start = document.getElementById("instructionBtn");
    if (!start) return;
    const $ = selector => document.querySelector(selector);
    const all = selector => Array.from(document.querySelectorAll(selector));

    const steps = [
        {
            id: "welcome",
            audio: 1,
            title: "Добро пожаловать!",
            text: "Привет! Я — Навигатор мер поддержки. Сейчас мы научимся пользоваться сайтом и подбирать нужные меры."
        },
        {
            id: "search",
            audio: 2,
            title: "Поиск мер поддержки",
            text: "Вы можете осуществлять поиск по любым ключевым словам.",
            targets: () => [$(".searchwrap")]
        },
        {
            id: "quick-filters",
            audio: 3,
            title: "Быстрые фильтры",
            text: "Вы также можете воспользоваться одним из предложенных фильтров. Выберите нужные значения из выпадающего списка.",
            targets: () => [...all("#quickFilters .quick-filter"), ...all("#quickFilters .quick-filter[open] .multi-filter-options")]
        },
        {
            id: "reset",
            audio: 4,
            title: "Сброс фильтров",
            text: "Фильтры можно сбросить, тогда Ваш список мер вернётся в исходное состояние полного отображения.",
            targets: () => [$("#quickResetFilters")]
        },
        {
            id: "filters",
            audio: 5,
            title: "Все фильтры",
            text: "Для более детального подбора воспользуйтесь кнопкой «Все фильтры». Выберите нужные параметры и закройте панель фильтров.",
            targets: () => [$("#filtersToggle")]
        },
        {
            id: "filter-contests",
            audio: 10,
            filterTarget: ".mode-filter .mode-switch:first-of-type",
            title: "Только конкурсы",
            text: "Отдельное внимание стоит уделить дополнительным фильтрам. Если Вы не хотите видеть меры поддержки, информация о сроках которых ограничена или отсутствует, воспользуйтесь первым переключателем, чтобы отображать только конкурсы."
        },
        {
            id: "filter-mentions",
            audio: 11,
            filterTarget: "#filtersPane .full-mention-switch",
            title: "Только меры поддержки",
            text: "Если Вы не хотите видеть упоминания об уже прошедших или неактуальных на момент публикации мерах, а также их упоминаниях, воспользуйтесь вторым переключателем, чтобы исключить такие позиции."
        },
        {
            id: "filter-subindustries",
            audio: 12,
            filterTarget: "#sphereDetails > summary",
            openDetails: "#sphereDetails",
            title: "Подотрасли",
            text: "Поле подотрасли, в отличие от группы отраслей, позволяет сделать более тонкую настройку."
        },
        {
            id: "filter-date",
            audio: 13,
            filterTarget: "#issueFrom",
            filterGroup: true,
            title: "Дата выпуска дайджеста",
            text: "Сориентироваться во времени поможет фильтр даты выпуска дайджеста с точным выбором нужного диапазона публикации на сайте."
        },
        {
            id: "filter-month",
            audio: 14,
            filterTarget: "#issueMonthDetails > summary",
            openDetails: "#issueMonthDetails",
            title: "Месяц выпуска дайджеста",
            text: "Альтернативно можно воспользоваться выпадающим списком, чтобы увидеть конкретные выпуски дайджеста по месяцам и годам."
        },
        {
            id: "publications",
            audio: 6,
            title: "Найденные публикации",
            text: "После применения фильтров перейдите к списку публикаций, в котором вы можете ознакомиться с найденными результатами.",
            targets: () => [$(".list-pane")]
        },
        {
            id: "pdf",
            audio: 7,
            title: "Скачать результаты в PDF",
            text: "Сформируйте документ по Вашему запросу. Нажмите на кнопку «Скачать результат поиска в PDF» и в поле «Принтер» в правом верхнем углу выберите «Сохранить как PDF».",
            targets: () => [$("#downloadResultsBtn")]
        },
        {
            id: "preview",
            audio: 8,
            title: "Просмотр меры поддержки",
            text: "Нажмите на интересующую Вас меру. Ознакомьтесь с информацией о мере: тип, вид поддержки, отрасли экономики, даты действия заявок при наличии и другое.",
            targets: () => [$(".list-pane")]
        },
        {
            id: "source",
            audio: 9,
            title: "Оригинальный источник",
            text: "Перейдите по ссылке на оригинальный источник информации о мере для продолжения работы с мероприятием.",
            targets: () => [$("#detailPane .source-btn")]
        },
        {
            id: "feedback",
            audio: 15,
            title: "Обратная связь",
            text: "Пожалуйста, оставьте отзыв о сайте, заполнив форму. Это важно для нас!",
            targets: () => [$("#feedbackBtn")]
        }
    ];

    const root = document.createElement("div");
    root.className = "instruction-tour";
    root.id = "instructionTour";
    root.hidden = true;
    root.innerHTML = `
        <div class="tour-spotlight" aria-hidden="true"></div>
        <section class="tour-popover" role="dialog" aria-modal="false" aria-labelledby="tourTitle" aria-describedby="tourText">
            <div class="tour-top">
                <span class="tour-progress" aria-live="polite"></span>
                <button class="tour-close" type="button" aria-label="Закрыть инструкцию">×</button>
            </div>
            <div class="tour-progress-track" aria-hidden="true"><span></span></div>
            <h2 id="tourTitle"></h2>
            <p id="tourText"></p>
            <div class="tour-controls tour-audio-controls" style="gap:8px;margin:8px 0;flex-wrap:wrap;justify-content:flex-start">
                <button type="button" class="tour-replay tour-back">Повторить озвучку</button>
                <button type="button" class="tour-mute tour-back" aria-pressed="false">Выключить звук</button>
            </div>
            <div class="tour-controls">
                <button class="tour-back" type="button">Назад</button>
                <button class="tour-next" type="button">Далее</button>
            </div>
        </section>`;
    document.body.appendChild(root);
    start.setAttribute("aria-controls", root.id);

    const spotlight = root.querySelector(".tour-spotlight");
    const card = root.querySelector(".tour-popover");
    const stepLabel = root.querySelector(".tour-progress");
    const track = root.querySelector(".tour-progress-track span");
    const heading = $("#tourTitle");
    const copy = $("#tourText");
    const back = root.querySelector(".tour-back:not(.tour-replay):not(.tour-mute)");
    const next = root.querySelector(".tour-next");

    const narration = new Audio();
    narration.preload = "auto";
    const audioBase = new URL("../assets/tour-audio/", document.currentScript.src);
    const mute = root.querySelector(".tour-mute");
    const replay = root.querySelector(".tour-replay");
    const audioControls = root.querySelector(".tour-audio-controls");
    let soundEnabled = true;
    function stopNarration() {
        narration.pause();
        if (narration.readyState) narration.currentTime = 0;
    }
    function playNarration(index) {
        stopNarration();
        // Номера аудиофайлов не зависят от позиции шага.
        // Озвучка привязана к шагу через поле audio.
        const audio = steps[index]?.audio;
        if (!soundEnabled || !audio) return;
        narration.src = new URL(`step-${audio}.mp3`, audioBase).href;
        narration.play().catch(() => {});
    }
    mute.addEventListener("click", () => {
        soundEnabled = !soundEnabled;
        mute.textContent = soundEnabled ? "Выключить звук" : "Включить звук";
        mute.setAttribute("aria-pressed", String(!soundEnabled));
        if (soundEnabled) playNarration(current); else stopNarration();
    });
    replay.addEventListener("click", () => {
        if (!soundEnabled) mute.click(); else playNarration(current);
    });
    let current = -1;
    let raf = 0;
    let inspecting = false;
    let initialPanelOpen = false;
    let positionKey = "";
    let lastContent = "";
    let stepToken = 0;
    let sourceTimer = 0;
    const initialDetail = $("#detailPane")?.innerHTML;

    const mobile = () => !!$("#detailWrap");
    const panelOpen = () => !!$("#filtersPane.open");
    const chosen = () => $("#listItems .item.active");
    const source = () => $("#detailPane .source-btn");
    const detailVisible = () => !mobile() || !$("#detailWrap").hidden;
    const stepId = () => steps[current]?.id;

    function closeFilters() {
        if (panelOpen()) $("#filtersClose")?.click();
    }

    function ensureList() {
        if (!mobile()) return;
        if (!$("#detailWrap").hidden) $("#detailClose")?.click();
        if ($("#listPane").classList.contains("collapsed")) $(".m-collapse")?.click();
    }

    function exposeWorkspace() {
        const stage = $(".workspace-stage");
        if (!stage || !window.matchMedia("(min-width: 821px) and (min-height: 420px)").matches) return false;
        const layout = stage.querySelector(".layout").getBoundingClientRect();
        const controls = stage.querySelector(".topbar-controls").getBoundingClientRect();
        if (layout.top >= 0 && layout.bottom <= innerHeight + 1 && controls.top >= -1) return true;
        const y = scrollY + stage.getBoundingClientRect().top + stage.querySelector(".site-banner").getBoundingClientRect().height;
        window.scrollTo({ top: Math.max(0, y), behavior: "instant" });
        return true;
    }

    function reveal(el, block = "center") {
        if (!el || exposeWorkspace()) return;
        el.scrollIntoView({ block, inline: "nearest", behavior: "instant" });
    }

    function filterTarget(step) {
        const el = $(step.filterTarget);
        return step.filterGroup ? el?.closest(".filter-group") : el;
    }

    function filterTargets(step) {
        if (!panelOpen()) return [$("#filtersToggle")];
        const target = filterTarget(step);
        const details = step.openDetails ? $(step.openDetails) : null;
        const options = details?.open ? details.querySelector(".multi-filter-options") : null;
        return [target, options].filter(Boolean);
    }

    function scrollFilterIntoView(step) {
        const pane = $("#filtersPane");
        const target = filterTarget(step);
        if (!pane || !target || !panelOpen()) return;
        const {top, height} = pane.getBoundingClientRect();
        const rect = target.getBoundingClientRect();
        // Прокручиваем только выдвижную панель. У раскрытого списка
        // оставляем заголовок наверху, чтобы его пункты тоже были видны.
        const offset = step.openDetails ? 14 : Math.max(14, (height - rect.height) / 2);
        pane.scrollTop += rect.top - top - offset;
    }

    function prepareFilterStep(step) {
        const toggle = $("#filtersToggle");
        reveal(toggle);
        if (!panelOpen()) toggle?.click();
        all("#filtersPane details[open]").forEach(menu => menu.open = false);
        if (step.openDetails) {
            const details = $(step.openDetails);
            if (details) details.open = true;
        }
        scrollFilterIntoView(step);
        // Положение панели может измениться после прокрутки шапки.
        const token = stepToken;
        requestAnimationFrame(() => {
            if (token === stepToken && stepId() === step.id) scrollFilterIntoView(step);
        });
    }

    function visibleItem() {
        const candidates = all("#listItems .item");
        const list = $("#listItems");
        if (!list) return null;
        const bounds = list.getBoundingClientRect();
        return candidates.find(item => {
            const rect = item.getBoundingClientRect();
            return rect.top >= Math.max(0, bounds.top) && rect.bottom <= Math.min(innerHeight, bounds.bottom);
        }) || candidates[0] || null;
    }

    function resetStep() {
        closeFilters();
        ensureList();
        all("#quickFilters details[open], #filtersPane details[open]").forEach(menu => menu.open = false);
        const search = $("#searchInput");
        if (search && search.value) {
            search.value = "";
            search.dispatchEvent(new Event("input", { bubbles: true }));
        }
        ($("#quickResetFilters") || $("#resetFilters"))?.click();
        // Если штатный сброс оставил открытую карточку, очищаем её отображение.
        if (!mobile() && chosen()) {
            all("#listItems .item.active").forEach(item => item.classList.remove("active"));
            if (initialDetail != null) $("#detailPane").innerHTML = initialDetail;
        }
        const list = $("#listItems");
        if (list) list.scrollTop = 0;
    }

    function prepareSource() {
        const token = stepToken;
        let attempts = 0;
        const openSource = () => {
            if (stepId() !== "source" || token !== stepToken) return;
            if (chosen() && source() && detailVisible()) {
                reveal(source());
                return;
            }
            const item = visibleItem();
            if (item) item.click();
            if (++attempts < 20) sourceTimer = window.setTimeout(openSource, 100);
            else if (source() && detailVisible()) reveal(source());
            else reveal($("#quickResetFilters"));
        };
        sourceTimer = window.setTimeout(openSource, 0);
    }

    function stateForStep() {
        const step = steps[current];
        if (step.id === "filters" && panelOpen()) {
            return {
                title: "Все фильтры",
                text: "Выберите нужные параметры в открывшейся панели. Закончив подбор, закройте панель фильтров кнопкой ×.",
                targets: [mobile() ? $(".filters-head") : $("#filtersPane")]
            };
        }
        if (step.id === "preview" && inspecting && source() && detailVisible() && chosen()) {
            return {
                title: "Информация о мере",
                text: "Ознакомьтесь с информацией о мере: тип, вид поддержки, отрасли экономики, даты действия заявок при наличии и другое.",
                targets: [mobile() ? $(".detail-title") : ($("#detailPane .detail-fit") || $("#detailPane"))]
            };
        }
        if (step.id === "source" && !(chosen() && source() && detailVisible())) {
            return {
                title: "Оригинальный источник",
                text: "По текущему запросу нет выбранной меры. Сбросьте фильтры или измените поиск, вернитесь к списку и выберите публикацию.",
                targets: [$("#quickResetFilters")]
            };
        }
        return {
            title: step.title,
            text: step.text,
            targets: step.filterTarget ? filterTargets(step) : (step.targets?.() || [])
        };
    }

    function visibleBounds(elements) {
        const vw = document.documentElement.clientWidth;
        const vh = innerHeight;
        const boxes = elements.filter(Boolean).map(el => el.getBoundingClientRect()).map(rect => ({
            left: Math.max(0, rect.left),
            top: Math.max(0, rect.top),
            right: Math.min(vw, rect.right),
            bottom: Math.min(vh, rect.bottom)
        })).filter(r => r.right > r.left && r.bottom > r.top);
        if (!boxes.length) return null;
        const p = 5;
        return {
            left: Math.max(2, Math.min(...boxes.map(r => r.left)) - p),
            top: Math.max(2, Math.min(...boxes.map(r => r.top)) - p),
            right: Math.min(vw - 2, Math.max(...boxes.map(r => r.right)) + p),
            bottom: Math.min(vh - 2, Math.max(...boxes.map(r => r.bottom)) + p)
        };
    }

    function position(targets) {
        const r = visibleBounds(targets);
        root.classList.toggle("tour-centered", !r);
        spotlight.hidden = !r;
        const vw = document.documentElement.clientWidth;
        const vh = innerHeight;
        const { width: w, height: h } = card.getBoundingClientRect();
        const margin = 12;
        const gap = 14;
        const clamp = (v, min, max) => Math.min(Math.max(v, min), Math.max(min, max));
        const cx = r ? (r.left + r.right) / 2 : vw / 2;
        const cy = r ? (r.top + r.bottom) / 2 : vh / 2;
        let x = (vw - w) / 2;
        let y = (vh - h) / 2;
        let side = "none";
        if (r) {
            const options = [
                { side: "below", x: cx - w / 2, y: r.bottom + gap },
                { side: "above", x: cx - w / 2, y: r.top - h - gap },
                { side: "right", x: r.right + gap, y: cy - h / 2 },
                { side: "left", x: r.left - w - gap, y: cy - h / 2 }
            ].map(option => {
                const px = clamp(option.x, margin, vw - w - margin);
                const py = clamp(option.y, margin, vh - h - margin);
                const overlap = Math.max(0, Math.min(px + w, r.right) - Math.max(px, r.left)) *
                    Math.max(0, Math.min(py + h, r.bottom) - Math.max(py, r.top));
                const separated = option.side === "below" ? py >= r.bottom :
                    option.side === "above" ? py + h <= r.top :
                    option.side === "right" ? px >= r.right : px + w <= r.left;
                return { ...option, x: px, y: py, score: overlap + (separated ? 0 : 100000), separated };
            }).sort((a,b) => a.score - b.score);
            ({ x, y } = options[0]);
            if (options[0].separated) side = options[0].side;
            // Если подсветка занимает весь экран на телефоне, оставляем верх
            // области свободным, а подсказку размещаем у нижнего края.
            if (side === "none" && mobile()) {
                x = (vw - w) / 2;
                y = vh - h - margin;
            }
        }
        x = clamp(x, margin, vw - w - margin);
        y = clamp(y, margin, vh - h - margin);
        const arrow = (side === "above" || side === "below")
            ? clamp(cx - x, 18, w - 18) : clamp(cy - y, 18, h - 18);
        const values = [Math.round(x), Math.round(y), side, Math.round(arrow), ...(r ? Object.values(r).map(Math.round) : [])];
        const key = values.join(",");
        if (key === positionKey) return;
        positionKey = key;
        card.style.left = values[0] + "px";
        card.style.top = values[1] + "px";
        card.dataset.side = side;
        card.style.setProperty("--tour-arrow", values[3] + "px");
        if (r) {
            spotlight.style.left = values[4] + "px";
            spotlight.style.top = values[5] + "px";
            spotlight.style.width = Math.max(0, values[6] - values[4]) + "px";
            spotlight.style.height = Math.max(0, values[7] - values[5]) + "px";
        }
    }

    function tick() {
        if (current < 0) return;
        const state = stateForStep();
        const content = state.title + "\n" + state.text;
        if (content !== lastContent) {
            heading.textContent = state.title;
            copy.textContent = state.text;
            lastContent = content;
        }
        position(state.targets);
        raf = requestAnimationFrame(tick);
    }

    function go(index) {
        if (index < 0 || index >= steps.length) return;
        const previous = current;
        const previousStep = steps[previous];
        const step = steps[index];
        all("#quickFilters .quick-filter[open]").forEach(menu => menu.open = false);
        clearTimeout(sourceTimer);
        stepToken++;
        current = index;
        audioControls.style.display = step.audio ? "" : "none";
        playNarration(index);
        if (previous >= 0 && index > previous) resetStep();
        if (step.id === "preview") inspecting = previousStep?.id === "source" && !!(chosen() && source() && detailVisible());
        if (step.id === "publications" || step.id === "pdf" || (step.id === "preview" && !inspecting)) ensureList();
        if (step.filterTarget) prepareFilterStep(step);
        else if (step.id !== "filters" || previousStep?.filterTarget) closeFilters();
        root.hidden = false;
        stepLabel.textContent = "Шаг " + (index + 1) + " из " + steps.length;
        track.style.width = ((index + 1) / steps.length * 100) + "%";
        back.disabled = index === 0;
        next.textContent = index === steps.length - 1 ? "Завершить" : "Далее";
        positionKey = "";
        lastContent = "";
        if (step.id === "source") prepareSource();
        else if (step.id === "feedback") {
            ensureList();
            // Возвращаем страницу к началу: закреплённая рабочая область
            // иначе может удерживать баннер выше видимой части окна.
            window.scrollTo({ top: 0, left: 0, behavior: "instant" });
            // Повторяем после пересчёта размеров закрытой карточки/фильтров.
            const token = stepToken;
            requestAnimationFrame(() => {
                if (token === stepToken && stepId() === "feedback") {
                    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
                }
            });
        }
        else if (index > 0 && !step.filterTarget) {
            const target = stateForStep().targets[0];
            reveal(target, step.id === "publications" || step.id === "preview" ? "start" : "center");
        }
        cancelAnimationFrame(raf);
        tick();
        next.focus({ preventScroll: true });
    }

    function finish() {
        if (current < 0) return;
        const wasStep = steps[current];
        current = -1;
        stopNarration();
        clearTimeout(sourceTimer);
        cancelAnimationFrame(raf);
        root.hidden = true;
        if ((wasStep.id === "filters" || wasStep.filterTarget) && !initialPanelOpen) closeFilters();
        all("#quickFilters .quick-filter[open]").forEach(menu => menu.open = false);
        // Возвращаем фокус к кнопке запуска без прокрутки к баннеру.
        start.focus({ preventScroll: true });
    }

    start.addEventListener("click", () => {
        initialPanelOpen = panelOpen();
        inspecting = false;
        go(0);
    });
    $("#feedbackBtn")?.addEventListener("click", () => {
        if (stepId() === "feedback") finish();
    }, true);
    back.addEventListener("click", () => go(current - 1));
    next.addEventListener("click", () => current === steps.length - 1 ? finish() : go(current + 1));
    root.querySelector(".tour-close").addEventListener("click", finish);
    document.addEventListener("keydown", event => {
        if (current >= 0 && event.key === "Escape") {
            // Первый Escape при открытом меню закрывает меню штатным обработчиком;
            // повторный завершает тур.
            if (panelOpen() || $(".quick-filter[open]")) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            finish();
        }
    }, true);
    document.addEventListener("click", event => {
        if (stepId() !== "preview" || !(event.target instanceof Element) || !event.target.closest("#listItems .item")) return;
        inspecting = true;
        if (!mobile()) requestAnimationFrame(() => reveal($("#detailPane")));
    }, true);
})();
