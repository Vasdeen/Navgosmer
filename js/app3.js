//==================Загрузка CSV============================
    // Detect CSV delimiter automatically.
    function detectDelimiter(text) {
        const candidates = [";", ",", "\t", "|"];
        // Use only the header row: data rows contain free text with many
        // commas, which used to outweigh the real ";" delimiter.
        const headerEnd = text.search(/\r|\n/);
        const sample = headerEnd === -1
            ? text
            : text.slice(0, headerEnd);

        function countOutsideQuotes(delimiter) {
            let count = 0;
            let insideQuotes = false;

            for (let i = 0; i < sample.length; i++) {
                const char = sample[i];
                const nextChar = sample[i + 1];

                if (char === '"') {
                    if (insideQuotes && nextChar === '"') {
                        i++;
                    } else {
                        insideQuotes = !insideQuotes;
                    }
                }
                else if (char === delimiter && !insideQuotes) {
                    count++;
                }
            }

            return count;
        }

        return candidates.reduce((best, delimiter) => {
            return countOutsideQuotes(delimiter) > countOutsideQuotes(best)
                ? delimiter
                : best;
        }, candidates[0]);
    }


    // Parse CSV text into an array of objects.
    function parseCSV(text, delimiter = null) {

        // Remove UTF-8 BOM.
        text = text.replace(/^\uFEFF/, "");

        // Automatically detect delimiter.
        if (!delimiter) {
            delimiter = detectDelimiter(text);
        }

        const rows = [];
        let row = [];
        let field = "";
        let insideQuotes = false;

        for (let i = 0; i < text.length; i++) {

            const char = text[i];
            const nextChar = text[i + 1];

            // Handle quotes.
            if (char === '"') {

                // Escaped quote: ""
                if (insideQuotes && nextChar === '"') {
                    field += '"';
                    i++;
                }
                else {
                    insideQuotes = !insideQuotes;
                }

                continue;
            }

            // Handle delimiter.
            if (char === delimiter && !insideQuotes) {

                row.push(field);
                field = "";

                continue;
            }

            // Handle line breaks.
            if ((char === "\n" || char === "\r") && !insideQuotes) {

                // Windows CRLF.
                if (char === "\r" && nextChar === "\n") {
                    i++;
                }

                row.push(field);
                field = "";

                // Ignore completely empty rows.
                if (row.some(value => value.trim() !== "")) {
                    rows.push(row);
                }

                row = [];

                continue;
            }

            field += char;
        }

        // Add final field/row.
        if (field !== "" || row.length > 0) {

            row.push(field);

            if (row.some(value => value.trim() !== "")) {
                rows.push(row);
            }
        }

        if (rows.length === 0) {
            return {
                data: [],
                delimiter
            };
        }

        // First row contains column names.
        const headers = rows[0].map((header, index) => {

            let value = header;

            if (index === 0) {
                value = value.replace(/^\uFEFF/, "");
            }

            return value.trim();
        });


        // Convert every row into an object.
        const data = rows.slice(1).map(row => {

            const object = {};

            headers.forEach((header, index) => {
                object[header] = row[index] ?? "";
            });

            return object;
        });


        return {
            data,
            delimiter
        };
    }


    // Load CSV automatically.
    async function loadCSV(fileName = window.currentCsv || "default2.csv") {

        try {

            const start = performance.now();

            // CSV must be in the same folder as this HTML file.
            window.currentCsv = fileName;
            const response = await fetch("data/" + encodeURIComponent(fileName));

            if (!response.ok) {
                throw new Error(
                    `Failed to load CSV: HTTP ${response.status}`
                );
            }

            // Read CSV as text.
            const text = await response.text();

            // Parse CSV.
            const result = parseCSV(text);

            // THIS IS YOUR ARRAY.
            const data = result.data;

            // Make it globally accessible.
            window.csvData = data;

            const end = performance.now();

            const delimiterName =
                result.delimiter === ";"
                    ? "semicolon (;)"
                    : result.delimiter === ","
                        ? "comma (,)"
                        : result.delimiter === "\t"
                            ? "tab"
                            : result.delimiter;


            console.log(
                `Loaded ${data.length.toLocaleString()} rows, ` +
                `${Object.keys(data[0] || {}).length} columns, ` +
                `delimiter: ${delimiterName} ` +
                `(${(end - start).toFixed(2)} ms)`
            );


            // Also print the array to the console.
            console.log("CSV data:", data);

            console.log("First row:", data[0]);

            console.log("Number of rows:", data.length);
            return data;

        }
        catch (error) {

            console.error(error);
            throw error;
        }
    }


    //==========================================================================

//=========================Вывод, поиск и фильтрация============================================




const state = {
    query: "",

    spheres: new Set(),

    types: new Set(),

    kinds: new Set(),

    groups: new Set(),

    sites: new Set(),

    operators: new Set(),

    pubFrom: "",
    issueFrom: "",
    issueTo: "",
    issueMonths: new Set(),
    pubTo: "",

    startFrom: "",
    startTo: "",

    // Период действия: показывать ли меры с неизвестным периодом
    // (нет ни начала, ни окончания). По умолчанию — показывать.
    includeUnknownPeriod: true,

    // Период действия: false — выбранные даты должны входить
    // в период меры; true — достаточно пересечения периодов.
    overlapPeriod: false,

    npa: "",

    // true — показывать только конкурсы
    contestsOnly: false,

    // true — только меры поддержки (is_news = 0)
    supportOnly: false,

    selected: null
};



function fmtDate(value) {

    if (!value) {
        return "—";
    }

    return value;
}

// Сохраняем DOM списка, чтобы при повторном render() не терялись
// фокус чекбокса, раскрытое состояние и позиция прокрутки.
const multiFilterCache = new WeakMap();

function buildMultiSelect(container, values, activeSet, onToggle, labelForValue = value => value) {
    if (!container) return;

    let cached = multiFilterCache.get(container);
    if (!cached || cached.values.length !== values.length ||
        cached.values.some((value, index) => value !== values[index]) ||
        cached.activeSet !== activeSet) {

        const fragment = document.createDocumentFragment();
        const inputs = values.map(value => {
            const option = document.createElement("label");
            option.className = "multi-filter-option";

            const input = document.createElement("input");
            input.type = "checkbox";
            input.value = value;
            input.addEventListener("change", () => {
                if (input.checked) activeSet.add(value);
                else activeSet.delete(value);
                onToggle();
            });

            const text = document.createElement("span");
            text.textContent = labelForValue(value);
            option.append(input, text);
            fragment.appendChild(option);
            return input;
        });

        if (!values.length) {
            const empty = document.createElement("div");
            empty.className = "multi-filter-empty";
            empty.textContent = "Нет вариантов";
            fragment.appendChild(empty);
        }

        container.replaceChildren(fragment);
        cached = { values: [...values], inputs, activeSet };
        multiFilterCache.set(container, cached);
    }

    cached.inputs.forEach(input => {
        input.checked = activeSet.has(input.value);
    });

    const filter = container.closest(".multi-filter");
    const count = filter?.querySelector(".multi-filter-count");
    if (count) {
        const compact = filter.classList.contains("quick-filter");
        const next = activeSet.size
            ? (compact ? String(activeSet.size) : "Выбрано: " + activeSet.size)
            : "";
        if (count.textContent !== next) count.textContent = next;
        if (compact) count.title = activeSet.size ? "Выбрано: " + activeSet.size : "";
    }
}

/* =========================================================
   Работа с массивами
   ========================================================= */

function uniqueSorted(arr) {

    return [
        ...new Set(
            arr.filter(Boolean)
        )
    ].sort(
        (a, b) =>
            String(a).localeCompare(
                String(b),
                "ru"
            )
    );
}


/*
 * Отрасли записи.
 * В данных поле хранится строкой-списком "['Отрасль 1', 'Отрасль 2']"
 * или обычным текстом через запятую: "наука, образование".
 * В списке названия берутся из кавычек, поэтому запятая внутри
 * названия не разрывает его. Первая буква делается заглавной,
 * чтобы «наука» и «Наука» были одним значением.
 */
function normalizeValues(values) {

    return [
        ...new Set(
            values
                .map(v => v.trim())
                .filter(Boolean)
                .map(v => v.charAt(0).toUpperCase() + v.slice(1))
        )
    ];
}


function parseSpheres(item) {

    const raw =
        String(item["Отрасль экономики"] || "").trim();

    if (!raw) {
        return [];
    }

    if (raw.startsWith("[")) {

        const items = [
            ...raw.matchAll(/'([^']*)'|"([^"]*)"/g)
        ]
            .map(m => m[1] ?? m[2]);

        if (items.length) {
            return normalizeValues(items);
        }

        // Скобки есть, кавычек нет: "[Отрасль]" — берём как одну отрасль.
        return normalizeValues([raw.replace(/^\[|\]$/g, "")]);
    }

    return normalizeValues(raw.split(/[,;\n]/));
}


/*
 * Операторы / инициаторы записи.
 * Правило разбора — в extras.js (splitValues): по «;» и по запятой
 * перед заглавной буквой или кавычкой, чтобы не разрывать названия
 * вроде «Министерство промышленности, энергетики и инноваций».
 * «(Нет оператора)» — пометка о пустом значении, а не оператор.
 */
function parseOperators(item) {

    return DigestExtras.splitValues(
        item["Оператор меры поддержки/инициатор"]
    ).filter(v => !/^\(?\s*нет оператора\s*\)?$/i.test(v));
}


/*
 * Конкурс: значение в столбце «Проверка на конкурс».
 * В старых CSV этого столбца нет — тогда признак определяется
 * по словам «конкурс», «отбор» в названии или по дате окончания.
 */
function isContest(item) {

    const flag = item["Проверка на конкурс"];

    if (flag !== undefined) {
        return /^(1(\.0)?|true|да)$/i.test(String(flag).trim());
    }

    return /конкурс|(^|[^а-яё])отбор/i.test(
        item["Название события (если есть)"] || ""
    ) || Boolean(
        dateToComparable(item["Срок проведения конкурса (окончание)"])
    );
}


/*
 * Одинаковые значения в разном написании (регистр, пробелы, точки,
 * «ё/е») считаются одним. Показывается самый частый вариант.
 */
function canonKey(v) {

    return String(v ?? "")
        .replace(/ё/gi, "е")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "");
}

let canonSource = null;
const canonMap = new Map();

function ensureCanon() {

    if (canonSource === DATA) return;

    canonSource = DATA;
    canonMap.clear();

    const variants = new Map();

    const add = v => {

        const text = String(v ?? "").trim().replace(/\s+/g, " ");
        const key = canonKey(text);

        if (!key) return;

        if (!variants.has(key)) variants.set(key, new Map());

        const m = variants.get(key);
        m.set(text, (m.get(text) || 0) + 1);
    };

    DATA.forEach(item => {
        parseTypes(item).forEach(add);
        parseKinds(item).forEach(add);
        parseGroups(item).forEach(add);
        parseSpheres(item).forEach(add);
        parseOperators(item).forEach(add);
    });

    variants.forEach((m, key) => {

        let best = "", n = -1;

        m.forEach((count, text) => {
            if (count > n) { best = text; n = count; }
        });

        canonMap.set(
            key,
            best.charAt(0).toUpperCase() + best.slice(1)
        );
    });
}

function canon(v) {

    ensureCanon();

    const text = String(v ?? "").trim().replace(/\s+/g, " ");

    return canonMap.get(canonKey(text)) || text;
}

function uniq(arr) {
    return [...new Set(arr.filter(Boolean))];
}

/* Тип и вид поддержки: в ячейке может быть несколько значений
   через запятую или «;» — это отдельные пункты фильтра. */
function parseTypes(item) {
    return DigestExtras.splitValues(item["Тип меры поддержки"]);
}

function parseKinds(item) {
    return DigestExtras.splitValues(item["Вид меры поддержки"]);
}

function getTypes(item) {
    return uniq(parseTypes(item).map(canon));
}

function getKinds(item) {
    return uniq(parseKinds(item).map(canon));
}

// строка для показа в карточке, списке и PDF
function getType(item) {
    return getTypes(item).join(", ");
}

function getKind(item) {
    return getKinds(item).join(", ");
}

function getSpheres(item) {
    return uniq(parseSpheres(item).map(canon));
}

function getOperators(item) {
    return uniq(parseOperators(item).map(canon));
}

/* Группа отраслей — новый столбец, значения через запятую */
function parseGroups(item) {

    return DigestExtras.splitValues(item["Группа отраслей"]);
}

function getGroups(item) {
    return uniq(parseGroups(item).map(canon));
}


function plural(n) {

    return {
        one: "запись",
        few: "записи"
    }[new Intl.PluralRules("ru").select(n)] || "записей";
}


/*
 * Сайт источника: ссылка до первого слэша
 * (https://fasie.ru/press/... -> fasie.ru)
 */
function getSite(item) {

    const link =
        String(item["Ссылка"] || "").trim();

    if (!link) {
        return "";
    }

    return link
        .replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")
        .replace(/^www\./i, "")
        .split(/[\/?#]/)[0];
}


/*
 * Поиск: пробелы приводятся к обычным, «ё» к «е», регистр не важен.
 * Ищем по всем полям записи, включая «text» (полный текст новости),
 * кроме служебных (id, error, usage, «Проверка …»).
 */
function normalizeText(value) {

    return String(value ?? "")
        .replace(/[\u00a0\u202f\u2009]/g, " ")
        .replace(/ё/gi, "е")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
}

const haystackCache = new WeakMap();

function getHaystack(item) {

    let h = haystackCache.get(item);

    if (h === undefined) {

        h = normalizeText(
            Object.entries(item)
                .filter(([k]) =>
                    !/^(id|error|usage)$/i.test(k) &&
                    !/^Проверка/i.test(k)
                )
                .map(([, v]) => v)
                .join(" ")
        );

        haystackCache.set(item, h);
    }

    return h;
}


/*
 * Оба фильтра выпуска используют только «Период сбора информации»,
 * а не фактическую дату сбора или дату публикации.
 */
function parseIssueDate(value) {
    const text = String(value ?? "").trim();
    const dmy = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!dmy && !iso) return "";

    const [year, month, day] = dmy
        ? [Number(dmy[3]), Number(dmy[2]), Number(dmy[1])]
        : [Number(iso[1]), Number(iso[2]), Number(iso[3])];

    if (year < 1 || month < 1 || month > 12 || day < 1) return "";
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (day > days[month - 1]) return "";

    return String(year).padStart(4, "0") + "-" +
        String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
}

function getIssuePeriod(item) {
    const value = String(item["Период сбора информации"] ?? "").trim();
    if (!value) return null;

    const single = parseIssueDate(value);
    if (single) return { start: single, end: single };

    const datePattern = "(?:\\d{1,2}\\.\\d{1,2}\\.\\d{4}|\\d{4}-\\d{2}-\\d{2})";
    const match = value.match(new RegExp(
        "^(?:с\\s+)?(" + datePattern + ")\\s*(?:[-–—−]|по|до)\\s*(" +
        datePattern + ")$", "i"
    ));
    if (!match) return null;

    const start = parseIssueDate(match[1]);
    const end = parseIssueDate(match[2]);
    if (!start || !end || start > end) return null;
    return { start, end };
}

function matchesIssuePeriod(item, from, to) {
    if (!from && !to) return true;
    if (from && to && from > to) return false;

    const period = getIssuePeriod(item);
    if (!period) return false;

    // Границы включительные: пересечения периодов допускаются.
    return (!from || period.end >= from) &&
        (!to || period.start <= to);
}

const ISSUE_MONTH_NAMES = [
    "январь", "февраль", "март", "апрель", "май", "июнь",
    "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"
];

function issueMonthLabel(key) {
    const [year, month] = key.split("-");
    return ISSUE_MONTH_NAMES[Number(month) - 1] + " " + year;
}

function getIssueMonthOptions() {
    // Полный календарный список с января 2023 года по текущий месяц
    // (или последний месяц более позднего выпуска в загруженной версии).
    const now = new Date();
    let last = String(now.getFullYear()) + "-" +
        String(now.getMonth() + 1).padStart(2, "0");
    for (const item of DATA) {
        const period = getIssuePeriod(item);
        if (period && period.end.slice(0, 7) > last) last = period.end.slice(0, 7);
    }

    const values = [];
    for (let year = 2023, month = 1; ; ) {
        const key = String(year) + "-" + String(month).padStart(2, "0");
        if (key > last) break;
        values.push(key);
        if (++month > 12) { month = 1; year++; }
    }
    return values.reverse();
}

const issueMonthGroupCache = new WeakMap();

// Отдельный список годов: сохраняем раскрытые группы и фокус при фильтрации.
function buildIssueMonthSelect(container) {
    if (!container) return;

    const values = getIssueMonthOptions();
    let cached = issueMonthGroupCache.get(container);
    if (!cached || cached.values.length !== values.length ||
        cached.values.some((key, index) => key !== values[index])) {
        const openYears = new Set(
            cached ? [...cached.groups].filter(([, group]) => group.details.open)
                .map(([year]) => year) : []
        );
        const fragment = document.createDocumentFragment();
        const groups = new Map();
        const inputs = [];

        for (const key of values) {
            const [year, month] = key.split("-");
            let group = groups.get(year);
            if (!group) {
                const details = document.createElement("details");
                details.className = "issue-year";
                details.dataset.year = year;
                details.open = openYears.has(year);

                const summary = document.createElement("summary");
                summary.className = "multi-filter-trigger issue-year-trigger";

                const name = document.createElement("span");
                name.textContent = year;
                const count = document.createElement("span");
                count.className = "issue-year-count";
                count.setAttribute("aria-live", "polite");
                summary.append(name, count);

                const options = document.createElement("div");
                options.className = "issue-year-options";
                details.append(summary, options);
                fragment.appendChild(details);
                group = { details, options, count, inputs: [] };
                groups.set(year, group);
            }

            const option = document.createElement("label");
            option.className = "multi-filter-option";
            const input = document.createElement("input");
            input.type = "checkbox";
            input.value = key;
            input.setAttribute("aria-label", issueMonthLabel(key));
            input.addEventListener("change", () => {
                if (input.checked) {
                    state.issueMonths.add(key);
                    clearIssueDates();
                } else {
                    state.issueMonths.delete(key);
                }
                render();
            });

            const label = document.createElement("span");
            label.textContent = ISSUE_MONTH_NAMES[Number(month) - 1];
            option.append(input, label);
            group.options.appendChild(option);
            group.inputs.push(input);
            inputs.push(input);
        }

        container.replaceChildren(fragment);
        cached = { values: [...values], groups, inputs };
        issueMonthGroupCache.set(container, cached);
    }

    for (const input of cached.inputs) {
        input.checked = state.issueMonths.has(input.value);
    }
    for (const group of cached.groups.values()) {
        const selected = group.inputs.filter(input => input.checked).length;
        group.count.textContent = selected ? "Выбрано: " + selected : "";
    }

    const count = container.closest(".multi-filter")?.querySelector(".multi-filter-count");
    if (count) {
        count.textContent = state.issueMonths.size ? "Выбрано: " + state.issueMonths.size : "";
    }
}

function matchesIssueMonths(item, months) {
    if (!months.size) return true;
    const period = getIssuePeriod(item);
    if (!period) return false;

    const first = period.start.slice(0, 7);
    const last = period.end.slice(0, 7);
    // Любой пересекающийся выбранный месяц; запись отображается только один раз.
    return [...months].some(month => first <= month && month <= last);
}


/*
 * Отфильтрованные записи. Чем ниже запись в CSV, тем выше она в списке.
 */
function getFiltered() {

    return DATA.filter(matchesFilters).reverse();
}


function matchesFilters(item) {

    const spheres =
        getSpheres(item);

    const kinds =
        getKinds(item);

    const site =
        getSite(item);

    const operators =
        getOperators(item);

    const types =
        getTypes(item);

    const publicationDate =
        dateToComparable(
            item["Дата публикации"]
        );

    const startDate =
        dateToComparable(
            item[
                "Срок проведения конкурса (начало) /начало действия НПА"
            ]
        );

    const endDate =
        dateToComparable(
            item[
                "Срок проведения конкурса (окончание)"
            ]
        );

    const npa =
        item["НПА"] || "";

    const npaDetails =
        item[
            "Реквизиты НПА, регламентирующего поддержку"
        ] || "";


    /*
     * Тип публикации и конкурсы
     */

    // Все упоминания включают новости; строгий режим — только is_news = 0.
    // 0.0 также допустим при экспорте числового столбца в CSV.
    if (state.supportOnly && !/^0(?:\.0+)?$/.test(String(item.is_news ?? "").trim())) {
        return false;
    }

    if (state.contestsOnly && !isContest(item)) {
        return false;
    }


    /*
     * Группа отраслей
     */

    if (
        state.groups.size &&
        !getGroups(item).some(g => state.groups.has(g))
    ) {
        return false;
    }


    /*
     * Отрасль
     */

    if (
        state.spheres.size &&
        !spheres.some(s => state.spheres.has(s))
    ) {
        return false;
    }


    /*
     * Тип меры
     */

    if (
        state.types.size &&
        !types.some(t => state.types.has(t))
    ) {
        return false;
    }


    /*
     * Вид меры
     */

    if (
        state.kinds.size &&
        !kinds.some(k => state.kinds.has(k))
    ) {
        return false;
    }


    /*
     * Сайт
     */

    if (
        state.sites.size &&
        !state.sites.has(site)
    ) {
        return false;
    }


    /*
     * Оператор
     */

    if (
        state.operators.size &&
        !operators.some(o => state.operators.has(o))
    ) {
        return false;
    }


    /*
     * Дата выпуска дайджеста
     */

    if (!matchesIssuePeriod(item, state.issueFrom, state.issueTo) ||
        !matchesIssueMonths(item, state.issueMonths)) {
        return false;
    }


    /*
     * Дата публикации — от
     */

    if (
        state.pubFrom &&
        (
            !publicationDate ||
            publicationDate < state.pubFrom
        )
    ) {
        return false;
    }


    /*
     * Дата публикации — до
     */

    if (
        state.pubTo &&
        (
            !publicationDate ||
            publicationDate > state.pubTo
        )
    ) {
        return false;
    }


    /*
     * Период действия меры.
     *
     * Если у меры нет ни начала, ни окончания — период неизвестен;
     * такая мера проходит фильтр, пока включена кнопка
     * «Неизвестный период».
     *
     * Режим «вхождение» (по умолчанию): каждая заданная в фильтре
     * дата должна быть не раньше начала и не позже окончания меры.
     *
     * Режим «пересечение»: период меры должен пересекаться
     * с выбранным диапазоном.
     *
     * Если у меры нет начала (или окончания), проверяется
     * только та граница, которая есть.
     */

    if (state.startFrom || state.startTo) {

        if (!startDate && !endDate) {

            if (!state.includeUnknownPeriod) {
                return false;
            }
        }

        else if (state.overlapPeriod) {

            if (
                state.startTo &&
                startDate &&
                startDate > state.startTo
            ) {
                return false;
            }

            if (
                state.startFrom &&
                endDate &&
                endDate < state.startFrom
            ) {
                return false;
            }
        }

        else {

            const inPeriod = date =>
                (!startDate || date >= startDate) &&
                (!endDate || date <= endDate);

            if (
                state.startFrom &&
                !inPeriod(state.startFrom)
            ) {
                return false;
            }

            if (
                state.startTo &&
                !inPeriod(state.startTo)
            ) {
                return false;
            }
        }
    }


    /*
     * НПА
     */

    if (state.npa) {

        const search =
            state.npa.toLowerCase();

        const haystack = (
            npa +
            " " +
            npaDetails
        ).toLowerCase();

        if (
            !haystack.includes(search)
        ) {
            return false;
        }
    }


    /*
     * Общий поиск
     */

    if (state.query) {

        const words = normalizeText(state.query)
            .split(" ")
            .filter(Boolean);

        const haystack = getHaystack(item);

        if (!words.every(w => haystack.includes(w))) {
            return false;
        }
    }


    return true;
}

/* =========================================================
   Работа с датами
   ========================================================= */

function dateToComparable(value) {

    if (!value) {
        return "";
    }

    const text = String(value).trim();

    /*
     * Дата с временем или без: 07.12.2026, 7.12.2026 10:30, 2026-12-07
     */
    const dm = text.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);

    if (dm) {
        return `${dm[3]}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}`;
    }

    // Формат RSS: Tue, 07 Jul 2026 15:28:30 +0300
    const rss = text.match(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/);

    if (rss) {

        const en = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"]
            .indexOf(rss[2].toLowerCase());

        if (en >= 0) {
            return `${rss[3]}-${String(en + 1).padStart(2, "0")}-${rss[1].padStart(2, "0")}`;
        }
    }

    const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (iso) {
        return `${iso[1]}-${iso[2]}-${iso[3]}`;
    }

    /*
     * Формат DD.MM.YYYY
     */
    const parts = text.split(".");

    if (parts.length === 3) {

        const day = parts[0].padStart(2, "0");
        const month = parts[1].padStart(2, "0");
        const year = parts[2];

        if (
            /^\d{4}$/.test(year) &&
            /^\d{2}$/.test(day) &&
            /^\d{2}$/.test(month)
        ) {
            return `${year}-${month}-${day}`;
        }
    }

    /*
     * Формат:
     * 6 октября 2026
     */
    const months = {
        января: "01",
        февраля: "02",
        марта: "03",
        апреля: "04",
        мая: "05",
        июня: "06",
        июля: "07",
        августа: "08",
        сентября: "09",
        октября: "10",
        ноября: "11",
        декабря: "12"
    };

    const match = text.match(
        /^(\d{1,2})\s+([а-яё]+)\s+(\d{4})$/i
    );

    if (match) {

        const day = match[1].padStart(2, "0");
        const month = months[match[2].toLowerCase()];
        const year = match[3];

        if (month) {
            return `${year}-${month}-${day}`;
        }
    }

    return "";
}


/* =========================================================
   Основной render
   ========================================================= */

function render() {

    const filtered =
        getFiltered();

    updateVersionLabel();


    /*
     * Счётчик
     */
    DigestExtras.setData(
        filtered.map(item => ({
            type: getTypes(item),
            kind: getKinds(item),
            site: getSite(item),
            group: getGroups(item),
            sphere: getSpheres(item),
            operator: getOperators(item)
        }))
    );

    const listCount =
        document.getElementById("listCount");

    if (listCount) {
        listCount.textContent =
            `${filtered.length} ${plural(filtered.length)}`;
    }


    const topbarMeta =
        document.getElementById("topbarMeta");

    if (topbarMeta) {
        topbarMeta.textContent =
            `${filtered.length} из ${DATA.length} ${plural(DATA.length)}`;
    }


    /*
     * Список
     */

    const listEl =
        document.getElementById("listItems");

    if (!listEl) {
        return;
    }

    listEl.innerHTML = "";


    if (!filtered.length) {

        listEl.innerHTML = `
            <div class="empty-msg">
                Ничего не найдено — попробуйте изменить
                условия поиска или сбросить фильтры.
            </div>
        `;

    }


    filtered.forEach(item => {

        const el =
            document.createElement("button");

        const title =
            item[
                "Название события (если есть)"
            ] || "Без названия";

        const publicationDate =
            item[
                "Дата публикации"
            ] || "—";


        el.className =
            "item" +
            (
                state.selected === item
                    ? " active"
                    : ""
            );


        el.innerHTML = `

            <div class="item-top">

                ${
                    /* Отрасль экономики в списке временно скрыта.
                       Чтобы вернуть — раскомментируйте блок ниже
                       и удалите эту строку-заглушку: ""

                    `<span class="stamp">
                        ${sphere}
                    </span>`
                    */
                    ""
                }

                <span class="item-date" style="margin-left:auto">
                    ${publicationDate}
                </span>

            </div>


            <p class="item-title">
                ${title}
            </p>


            <div class="item-meta">

                ${
                    [...getTypes(item), ...getKinds(item)]
                        .map(t => `<span class="tag">${t}</span>`)
                        .join("")
                }

            </div>


            <p class="item-desc">
                ${
                    item[
                        "Размер оказываемой поддержки"
                    ] || ""
                }
            </p>

        `;


        el.addEventListener(
            "click",
            () => {

                // Сохраняем позицию левого списка при перерисовке.
                const listScroll = listEl.scrollTop;
                const listPane = listEl.closest(".list-pane");
                const paneScroll = listPane?.scrollTop || 0;
                state.selected = item;
                renderDetail(item);
                render();
                listEl.scrollTop = listScroll;
                if (listPane) listPane.scrollTop = paneScroll;

                // При большом масштабе карточка может располагаться ниже списка.
                // Показываем начало выбранной записи, не обрезая таблицу.
                if (!document.getElementById("detailWrap")) {
                    requestAnimationFrame(() => {
                        const detail = document.getElementById("detailPane");
                        const toolbar = document.querySelector(".topbar-controls");
                        if (!detail || detail.hidden) return;
                        const bounds = detail.getBoundingClientRect();
                        const stage = document.querySelector(".workspace-stage");
                        if (stage && window.matchMedia("(min-width: 821px) and (min-height: 420px)").matches) {
                            // При закреплённой рабочей области не сдвигаем страницу,
                            // если обе колонки уже полностью видны. Если баннер
                            // или футер занимают часть окна, возвращаемся к началу закрепления.
                            if (bounds.top >= 0 && bounds.bottom <= window.innerHeight + 1 &&
                                (toolbar?.getBoundingClientRect().top ?? 0) >= -1) return;
                            const banner = stage.querySelector(".site-banner");
                            const top = window.scrollY + stage.getBoundingClientRect().top +
                                (banner?.getBoundingClientRect().height || 0);
                            window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
                            return;
                        }
                        const offset = (toolbar?.getBoundingClientRect().height || 0) + 8;
                        if (bounds.top < offset || bounds.top >= window.innerHeight ||
                            (bounds.bottom > window.innerHeight && bounds.top > offset + 8)) {
                            window.scrollTo({
                                top: Math.max(0, window.scrollY + bounds.top - offset),
                                behavior: "auto"
                            });
                        }
                    });
                }
            }
        );


        listEl.appendChild(el);
    });


    /*
     * Фильтр отраслей
     */

    buildMultiSelect(
        document.getElementById("sphereChips"),

        uniqueSorted(
            DATA.flatMap(getSpheres)
        ),

        state.spheres,

        render
    );

    /*
     * Быстрые фильтры и те же списки в полной панели используют
     * одно состояние. Изменение любого чекбокса синхронизирует оба.
     */
    const sharedFilters = [
        ["typeChips", "quickTypeChips", uniqueSorted(DATA.flatMap(getTypes)), state.types],
        ["kindChips", "quickKindChips", uniqueSorted(DATA.flatMap(getKinds)), state.kinds],
        ["groupChips", "quickGroupChips", uniqueSorted(DATA.flatMap(getGroups)), state.groups]
    ];

    for (const [panelId, quickId, values, activeSet] of sharedFilters) {
        buildMultiSelect(document.getElementById(panelId), values, activeSet, render);
        buildMultiSelect(document.getElementById(quickId), values, activeSet, render);

        if (panelId === "groupChips") {
            for (const id of [panelId, quickId]) {
                const group = document.getElementById(id)?.closest(".multi-filter");
                if (group) group.hidden = !values.length;
            }
        }
    }

    /*
     * Фильтр сайтов
     */

    buildMultiSelect(
        document.getElementById("siteChips"),

        uniqueSorted(
            DATA.map(getSite)
        ),

        state.sites,

        render
    );


    /*
     * Фильтр операторов
     */

    buildMultiSelect(
        document.getElementById("operatorChips"),

        uniqueSorted(
            DATA.flatMap(getOperators)
        ),

        state.operators,

        render
    );

    // Месяцы выпуска — только в полной панели, в самом конце.
    buildIssueMonthSelect(document.getElementById("issueMonthChips"));
}


/* =========================================================
   Детальная информация
   ========================================================= */

// Пропускаем незаполненные значения только в центральной карточке.
// Фильтры, исходная база и формирование PDF остаются без изменений.
function hasDetailValue(value) {
    const text = String(value ?? "").trim();
    return text !== "" &&
        !/^[-–—−\s]+$/u.test(text) &&
        !/^не\s+указано\.?$/iu.test(text);
}

function renderDetail(item) {
    const pane = document.getElementById("detailPane");
    if (!pane) return;

    const title = item["Название события (если есть)"] || "Без названия";
    const type = getTypes(item).filter(hasDetailValue).join(", ");
    const kind = getKinds(item).filter(hasDetailValue).join(", ");
    const spheres = getSpheres(item).filter(hasDetailValue);
    const sphere = spheres.join(", ");
    const operator = getOperators(item).filter(hasDetailValue).join(", ");
    const groups = getGroups(item).filter(hasDetailValue).join(", ");
    const link = item["Ссылка"] || "#";

    // Сохраняем исходный порядок полей, но не создаём строки без данных.
    const fields = [
        { label: "Месяц", value: item["Месяц"] },
        { label: "Тип меры поддержки", value: type },
        { label: "Вид меры поддержки", value: kind },
        { label: "Группа отраслей", value: groups },
        { label: "Дата публикации", value: item["Дата публикации"], valueClass: "mono" },
        { label: "Отрасль экономики", value: sphere, wide: spheres.length > 3 },
        {
            label: "Срок проведения конкурса / начало действия НПА",
            value: item["Срок проведения конкурса (начало) /начало действия НПА"],
            valueClass: "mono"
        },
        {
            label: "Срок проведения конкурса — окончание",
            value: item["Срок проведения конкурса (окончание)"],
            valueClass: "mono"
        },
        {
            label: "Реквизиты НПА, регламентирующего поддержку",
            value: item["Реквизиты НПА, регламентирующего поддержку"]
        },
        { label: "Оператор меры поддержки / инициатор", value: operator },
        { label: "Получатели меры", value: item["Получатели меры"], valueClass: "multiline" },
        {
            label: "Размер оказываемой поддержки",
            value: item["Размер оказываемой поддержки"],
            valueClass: "multiline",
            fullWidth: true
        }
    ];

    const rows = fields.filter(field => hasDetailValue(field.value)).map(field => `
        <div class="meta-item${field.wide ? " wide" : ""}"${field.fullWidth ? ' style="grid-column:1/-1"' : ""}>
            <div class="k">${field.label}</div>
            <div class="v${field.valueClass ? " " + field.valueClass : ""}">${String(field.value).trim()}</div>
        </div>
    `).join("");

    // В шапке показываем не более трёх указанных отраслей.
    const sphereTags = spheres.slice(0, 3)
        .map(s => `<span class="tag">${s}</span>`)
        .join("") +
        (spheres.length > 3 ? `<span class="tag-more">ещё ${spheres.length - 3}</span>` : "");
    const stamps = (type ? `<span class="stamp">${type}</span>` : "") + sphereTags;
    const summary = String(item["summary"] ?? "").trim();

    pane.innerHTML = `
        <div class="detail-fit">
            ${stamps ? `<div class="detail-stamp-row">${stamps}</div>` : ""}
            <h1 class="detail-title">${title}</h1>
            ${hasDetailValue(summary) ? `<div class="detail-section detail-summary"><p></p></div>` : ""}
            ${rows ? `<div class="detail-meta">${rows}</div>` : ""}
            <div class="detail-actions">
                <a class="btn btn-primary source-btn"
                   href="${link}" target="_blank" rel="noopener">
                    Открыть источник ↗
                </a>
            </div>
        </div><!-- /.detail-fit -->
    `;

    // Summary is plain text from the selected CSV row, not HTML.
    const summaryText = pane.querySelector(".detail-summary p");
    if (summaryText) summaryText.textContent = summary;
}

//==============================Фильтры=================================


/* =========================================================
   Поиск
   ========================================================= */

const searchInput =
    document.getElementById("searchInput");

if (searchInput) {

    searchInput.addEventListener(
        "input",
        e => {

            state.query =
                e.target.value;

            render();
        }
    );
}


/* =========================================================
   Фильтры дат
   ========================================================= */

const issueFrom =
    document.getElementById("issueFrom");

const issueTo =
    document.getElementById("issueTo");

function clearIssueDates() {
    state.issueFrom = "";
    state.issueTo = "";
    if (issueFrom) issueFrom.value = "";
    if (issueTo) issueTo.value = "";
}

[[issueFrom, "issueFrom"], [issueTo, "issueTo"]].forEach(([el, key]) => {

    if (!el) return;

    el.addEventListener("change", e => {
        state[key] = e.target.value;
        if (e.target.value) state.issueMonths.clear();
        render();
    });
});


const pubFrom =
    document.getElementById("pubFrom");

if (pubFrom) {

    pubFrom.addEventListener(
        "change",
        e => {

            state.pubFrom =
                e.target.value;

            render();
        }
    );
}


const pubTo =
    document.getElementById("pubTo");

if (pubTo) {

    pubTo.addEventListener(
        "change",
        e => {

            state.pubTo =
                e.target.value;

            render();
        }
    );
}


const startFrom =
    document.getElementById("startFrom");

if (startFrom) {

    startFrom.addEventListener(
        "change",
        e => {

            state.startFrom =
                e.target.value;

            render();
        }
    );
}


const startTo =
    document.getElementById("startTo");

if (startTo) {

    startTo.addEventListener(
        "change",
        e => {

            state.startTo =
                e.target.value;

            render();
        }
    );
}


/* =========================================================
   Кнопки уточнения периода действия
   ========================================================= */

const periodUnknownBtn =
    document.getElementById("periodUnknownBtn");

const periodOverlapBtn =
    document.getElementById("periodOverlapBtn");


function syncPeriodButtons() {

    if (periodUnknownBtn) {
        periodUnknownBtn.setAttribute(
            "aria-pressed",
            state.includeUnknownPeriod
                ? "true"
                : "false"
        );
    }

    if (periodOverlapBtn) {
        periodOverlapBtn.setAttribute(
            "aria-pressed",
            state.overlapPeriod
                ? "true"
                : "false"
        );
    }
}


if (periodUnknownBtn) {

    periodUnknownBtn.addEventListener(
        "click",
        () => {

            state.includeUnknownPeriod =
                !state.includeUnknownPeriod;

            syncPeriodButtons();

            render();
        }
    );
}


if (periodOverlapBtn) {

    periodOverlapBtn.addEventListener(
        "click",
        () => {

            state.overlapPeriod =
                !state.overlapPeriod;

            syncPeriodButtons();

            render();
        }
    );
}


syncPeriodButtons();


/* =========================================================
   Фильтр НПА
   ========================================================= */

const npaFilter =
    document.getElementById("npaFilter");

if (npaFilter) {

    npaFilter.addEventListener(
        "input",
        e => {

            state.npa =
                e.target.value;

            render();
        }
    );
}


/* =========================================================
   Сброс фильтров
   ========================================================= */

// Оба переключателя управляют одним состоянием.
const mentionModeInputs = [...document.querySelectorAll("input[data-mention-mode]")];

function syncMentionMode() {
    mentionModeInputs.forEach(input => {
        input.checked = (input.value === "support") === state.supportOnly;
    });
}

mentionModeInputs.forEach(input => {
    input.addEventListener("change", () => {
        if (!input.checked) return;
        state.supportOnly = input.value === "support";
        syncMentionMode();
        if (DATA.length) render();
    });
});

syncMentionMode();

const resetFilters =
    document.getElementById("resetFilters");

if (resetFilters) {

    resetFilters.addEventListener(
        "click",
        () => {

            state.spheres.clear();

            state.types.clear();

            state.kinds.clear();

            state.groups.clear();

            state.sites.clear();

            state.operators.clear();

            state.pubFrom = "";
            state.pubTo = "";
            state.issueMonths.clear();
            clearIssueDates();

            state.startFrom = "";
            state.startTo = "";

            state.includeUnknownPeriod = true;
            state.overlapPeriod = false;

            syncPeriodButtons();

            state.npa = "";
            state.contestsOnly = false;
            state.supportOnly = false;
            syncMentionMode();

            if (pubFrom) {
                pubFrom.value = "";
            }

            if (pubTo) {
                pubTo.value = "";
            }

            if (startFrom) {
                startFrom.value = "";
            }

            if (startTo) {
                startTo.value = "";
            }

            if (npaFilter) {
                npaFilter.value = "";
            }

            if (searchInput) {
                searchInput.value = "";
                state.query = "";
            }

            render();
        }
    );
}


/* =========================================================
   Переключатель «только конкурсы» (событие из extras.js)
   ========================================================= */

document.addEventListener(
    "digest:contestmode",
    e => {

        state.contestsOnly =
            e.detail.contestsOnly;

        // данные ещё не загружены — применится при первом render()
        if (DATA.length) {
            render();
        }
    }
);


/* =========================================================
   Быстрые фильтры и полная выдвижная панель
   ========================================================= */

(function setupFilterPanel() {
    const bar = document.getElementById("quickFilters");
    const toggle = document.getElementById("filtersToggle");
    const pane = document.getElementById("filtersPane");
    const backdrop = document.getElementById("filtersBackdrop");
    const close = document.getElementById("filtersClose");
    const topbar = document.querySelector(".topbar");

    if (!bar || !toggle || !pane || !backdrop || !close) return;

    const menus = [...bar.querySelectorAll(".quick-filter")];
    const quickReset = document.getElementById("quickResetFilters");
    if (quickReset) {
        quickReset.addEventListener("click", () => {
            document.getElementById("resetFilters")?.click();
        });
    }

    function closeQuick(except) {
        menus.forEach(menu => {
            if (menu !== except) menu.open = false;
        });
    }

    menus.forEach(menu => menu.addEventListener("toggle", () => {
        if (menu.open) closeQuick(menu);
    }));

    function setPanel(open, returnFocus = true) {
        if (open) closeQuick();
        pane.classList.toggle("open", open);
        pane.inert = !open;
        pane.setAttribute("aria-hidden", String(!open));
        backdrop.hidden = !open;
        toggle.setAttribute("aria-expanded", String(open));
        if (open) close.focus();
        else if (returnFocus) toggle.focus();
    }

    toggle.addEventListener("click", () => setPanel(!pane.classList.contains("open")));
    close.addEventListener("click", () => setPanel(false));
    backdrop.addEventListener("click", () => setPanel(false));

    document.addEventListener("click", event => {
        if (!bar.contains(event.target)) closeQuick();
    });

    document.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;
        if (pane.classList.contains("open")) {
            setPanel(false);
        } else {
            const openMenu = menus.find(menu => menu.open);
            if (openMenu) {
                closeQuick();
                openMenu.querySelector("summary")?.focus();
            }
        }
    });

    // Баннер прокручивается вместе со страницей, а поиск остаётся
    // доступен сверху. Фильтры начинаются сразу под видимой частью шапки.
    if (topbar) {
        const banner = topbar.querySelector(".site-banner");
        const root = document.documentElement;
        const syncFiltersTop = () => {
            const bottom = topbar.getBoundingClientRect().bottom;
            root.style.setProperty("--filters-top", Math.max(0, Math.min(window.innerHeight, bottom)) + "px");
        };
        const syncHeaderHeight = () => {
            root.style.setProperty("--topbar-h", topbar.getBoundingClientRect().height + "px");
            root.style.setProperty("--banner-h", (banner ? banner.getBoundingClientRect().height : 0) + "px");
            syncFiltersTop();
        };
        syncHeaderHeight();
        if (typeof ResizeObserver !== "undefined") {
            const observer = new ResizeObserver(syncHeaderHeight);
            observer.observe(topbar);
            if (banner) observer.observe(banner);
        }
        window.addEventListener("resize", syncHeaderHeight);
        window.addEventListener("scroll", syncFiltersTop, { passive: true });
    }
})();


//==========================================================================

/* =========================================================
   Печать дайджеста через window.print()
   Русский текст отображается системными шрифтами браузера.
   В диалоге печати выберите «Сохранить как PDF».
   ========================================================= */

function downloadResultsPDF() {
    window.track?.("pdf");
    const button = document.getElementById("downloadResultsBtn");
    const printRoot = document.getElementById("printResults");

    try {
        const filtered = getFiltered();

        if (!filtered.length) {
            alert("Нет записей для формирования PDF.");
            return;
        }

        if (!printRoot) {
            throw new Error(
                'В index.html не найден элемент <div id="printResults"></div>.'
            );
        }

        if (button) {
            button.disabled = true;
            button.textContent = "Подготовка печати...";
        }

        const value = (item, key) => {
            const v = item?.[key];

            return v === undefined ||
                v === null ||
                String(v).trim() === ""
                ? "—"
                : String(v).trim();
        };

        const escapeHTML = (text) => String(text)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");

        const fields = (item) => ({
            month: value(item, "Месяц"),
            npa: value(item, "НПА"),
            publication: value(item, "Дата публикации"),
            npaDetails: value(
                item,
                "Реквизиты НПА, регламентирующего поддержку"
            ),
            title: value(item, "Название события (если есть)"),
            type: getType(item) || "—",
            kind: getKind(item) || "—",
            group: "Группа отраслей" in item ? (getGroups(item).join(", ") || "—") : "",
            sphere: getSpheres(item).join(", ") || "—",
            operator: value(
                item,
                "Оператор меры поддержки/инициатор"
            ),
            recipients: value(item, "Получатели меры"),
            amount: value(item, "Размер оказываемой поддержки"),
            start: value(
                item,
                "Срок проведения конкурса (начало) /начало действия НПА"
            ),
            end: value(
                item,
                "Срок проведения конкурса (окончание)"
            ),
            link: value(item, "Ссылка")
        });

        const row = (label, text, isLink = false) => {
            // Пустые поля (прочерк) в печать не выводим.
            if (text === "—") {
                return "";
            }

            const content = isLink && text !== "—"
                ? `<a href="${escapeHTML(text)}">${escapeHTML(text)}</a>`
                : escapeHTML(text);

            return `
                <div class="digest-row">
                    <span class="digest-label">${escapeHTML(label)}:</span>
                    ${content}
                </div>
            `;
        };

        const cards = filtered.map((item) => {
            const f = fields(item);

            return `
                <article class="digest-card">
                    <div class="digest-card-top">
                        <span>${escapeHTML(f.publication)}</span>
                    </div>

                    <h2>${escapeHTML(f.title)}</h2>

                    <div class="digest-card-rows">
                        ${row("Отрасль экономики", f.sphere)}
                        ${row("Тип меры поддержки", f.type)}
                        ${row("Вид меры поддержки", f.kind)}
                        ${f.group ? row("Группа отраслей", f.group) : ""}
                        ${row("Месяц", f.month)}
                        ${row("Дата публикации", f.publication)}
                        ${row("НПА", f.npa)}
                        ${row("Реквизиты НПА", f.npaDetails)}
                        ${row(
                            "Оператор меры поддержки / инициатор",
                            f.operator
                        )}
                        ${row("Получатели меры", f.recipients)}
                        ${row("Размер оказываемой поддержки", f.amount)}
                        ${row("Начало действия НПА / конкурса", f.start)}
                        ${row("Окончание конкурса", f.end)}
                        ${row("Источник", f.link, true)}
                    </div>
                </article>
            `;
        }).join("\n");

        const now = new Date();
        const dateLabel = now.toLocaleDateString("ru-RU");
        const oldTitle = document.title;

        document.title = `Дайджест мер поддержки - ${dateLabel}`;

        printRoot.innerHTML = `
            <div class="digest-print-document">
                <header class="digest-print-header">
                    <div class="digest-mark">М</div>
                    <div>
                        <h1>Дайджест мер поддержки</h1>
                        <p>
                            Результат поиска · ${filtered.length} ${plural(filtered.length)} ·
                            ${escapeHTML(dateLabel)}
                        </p>
                    </div>
                </header>

                <main class="digest-print-cards">
                    ${cards}
                </main>

                <footer class="digest-print-footer">
                    Дайджест мер поддержки
                </footer>
            </div>
        `;

        let style = document.getElementById("digestPrintStyles");

        if (!style) {
            style = document.createElement("style");
            style.id = "digestPrintStyles";
            document.head.appendChild(style);
        }

        style.textContent = `
            #printResults {
                display: none;
            }

            @media print {
                @page {
                    size: A4;
                    margin: 14mm 13mm 16mm;
                }

                body.digest-printing > *:not(#printResults) {
                    display: none !important;
                }

                body.digest-printing #printResults {
                    display: block !important;
                }

                body.digest-printing #printResults * {
                    box-sizing: border-box;
                }

                body.digest-printing #printResults {
                    color: #192530;
                    font-family: Arial, Helvetica, sans-serif;
                    font-size: 9pt;
                }

                .digest-print-header {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    border-bottom: 1px solid #dce1e6;
                    padding-bottom: 12px;
                    margin-bottom: 16px;
                }

                .digest-mark {
                    width: 38px;
                    height: 38px;
                    flex: 0 0 38px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 6px;
                    background: #283a49;
                    color: #fff;
                    font-size: 20pt;
                    font-weight: 700;
                }

                .digest-print-header h1 {
                    margin: 0 0 4px;
                    font-size: 20pt;
                    line-height: 1.2;
                }

                .digest-print-header p {
                    margin: 0;
                    color: #647078;
                    font-size: 9pt;
                }

                /* Снимаем ограничения экрана: иначе Chrome обрезает
                   всё, что не поместилось на первую страницу. */
                html, body.digest-printing {
                    height: auto !important;
                    min-height: 0 !important;
                    overflow: visible !important;
                    display: block !important;
                }

                body.digest-printing #printResults,
                body.digest-printing .digest-print-document,
                body.digest-printing .digest-print-cards {
                    height: auto !important;
                    max-height: none !important;
                    overflow: visible !important;
                    position: static !important;
                }

                .digest-print-header {
                    break-after: avoid;
                }

                /* Карточки длиннее страницы должны разрываться,
                   поэтому break-inside: avoid здесь нельзя. */
                .digest-card {
                    break-inside: auto;
                    page-break-inside: auto;
                    border: 1px solid #dce2e8;
                    border-radius: 6px;
                    background: #f7f9fb;
                    padding: 11px 12px;
                    margin: 0 0 12px;
                }

                .digest-card-top,
                .digest-card h2 {
                    break-after: avoid;
                    page-break-after: avoid;
                }

                .digest-card-top {
                    display: flex;
                    justify-content: flex-end;
                    gap: 12px;
                    color: #5a646e;
                    font-size: 8pt;
                    margin-bottom: 7px;
                }

                .digest-card h2 {
                    margin: 0 0 9px;
                    font-size: 12pt;
                    line-height: 1.3;
                    overflow-wrap: anywhere;
                }

                .digest-card-rows {
                    display: block;
                }

                .digest-row {
                    margin: 0 0 4px;
                    line-height: 1.35;
                    overflow-wrap: anywhere;
                }

                .digest-label {
                    font-weight: 700;
                }

                .digest-row a {
                    color: #174f83;
                    text-decoration: underline;
                    overflow-wrap: anywhere;
                }

                .digest-print-footer {
                    border-top: 1px solid #dce1e6;
                    margin-top: 16px;
                    padding-top: 7px;
                    color: #82878c;
                    font-size: 8pt;
                }
            }
        `;

        const cleanup = () => {
            document.body.classList.remove("digest-printing");
            document.title = oldTitle;

            if (button) {
                button.disabled = false;
                button.textContent = "Скачать результат поиска в PDF";
            }

            window.removeEventListener("afterprint", cleanup);
        };

        window.addEventListener("afterprint", cleanup, { once: true });

        document.body.classList.add("digest-printing");

        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                window.print();
            });
        });

    } catch (error) {
        console.error("Ошибка подготовки печати:", error);

        alert(
            "Не удалось подготовить печать:\n\n" +
            (error?.message || error)
        );

        if (button) {
            button.disabled = false;
            button.textContent = "Скачать результат поиска в PDF";
        }
    }
}

/* =========================================================
   Кнопка печати / сохранения в PDF
   ========================================================= */

// Кнопка PDF в заголовке списка публикаций.
document.addEventListener("click", event => {
    if (event.target instanceof Element && event.target.closest("#downloadResultsBtn")) {
        downloadResultsPDF();
    }
});

//=========================================================================
    //==================Главная функция, запуск страницы============================

let DATA = [];

async function init() {

    try {

        DATA =
            await loadCSV();

        // браузер мог восстановить положение переключателя
        state.contestsOnly =
            DigestExtras.contestsOnly();


        console.log(
            "CSV загружен:",
            DATA
        );


        if (!DATA.length) {

            console.warn(
                "CSV загружен, но записей нет."
            );
        }


        render();

    }

    catch (error) {

        console.error(
            "Ошибка загрузки CSV:",
            error
        );


        alert(
            "Не удалось загрузить CSV:\n\n" +
            (
                error?.message ||
                error
            )
        );
    }
}


//==================Выбор версии (CSV из папки data)============================

const DEFAULT_CSV = "default2.csv";

// Имя версии без «.csv»
function versionName(fileName) {

    const name = String(fileName).replace(/\.csv$/i, "");

    return name.toLowerCase() === "default2" ? "Основная" : name;
}

// Пароль на выбор версии. Лежит прямо в коде: это защита от случайных
// переключений, а не от посторонних. Поменять можно здесь.
const VERSION_PASSWORD = "digest2026";

function updateVersionLabel() {

    const el = document.getElementById("currentVersionName");

    if (el) {
        el.textContent = "Версия: " + versionName(window.currentCsv || DEFAULT_CSV);
    }
}

// Скачать таблицу текущей версии: data/<имя>.xlsx
async function downloadCurrentXlsx() {

    window.track?.("xlsx");

    const xlsxName =
        (window.currentCsv || DEFAULT_CSV).replace(/\.csv$/i, ".xlsx");

    const url = "data/" + encodeURIComponent(xlsxName);

    try {
        const r = await fetch(url, { method: "HEAD" });
        if (!r.ok) throw new Error("HTTP " + r.status);
    }
    catch (e) {
        alert("Файл " + xlsxName + " не найден в папке data.");
        return;
    }

    const a = document.createElement("a");
    a.href = url;
    a.download = xlsxName;
    document.body.appendChild(a);
    a.click();
    a.remove();
}

document.getElementById("downloadXlsxBtn")
    ?.addEventListener("click", downloadCurrentXlsx);

// Статический сайт не может «прочитать папку» напрямую, поэтому:
// 1) пробуем data/index.json (массив имён файлов);
// 2) пробуем список файлов, который отдаёт сервер для папки data/ (autoindex);
// 3) если ничего не вышло — показываем только стандартный файл.
async function listCSVFiles() {

    try {
        const r = await fetch("data/index.json", { cache: "no-store" });
        if (r.ok) {
            const json = await r.json();
            const arr = Array.isArray(json) ? json : (json.files || []);
            const files = arr
                .map(String)
                .filter(n => /\.csv$/i.test(n));
            if (files.length) return files;
        }
    } catch (e) { /* идём дальше */ }

    // GitHub Pages: список файлов папки data через GitHub API
    // (user.github.io/repo/ -> репозиторий user/repo)
    try {
        if (location.hostname.endsWith(".github.io")) {
            const owner = location.hostname.split(".")[0];
            const parts = location.pathname.split("/").filter(Boolean);
            const repo = parts.length && !/\.html?$/i.test(parts[0])
                ? parts[0]
                : owner + ".github.io";
            const r = await fetch(
                `https://api.github.com/repos/${owner}/${repo}/contents/data`
            );
            if (r.ok) {
                const files = (await r.json())
                    .filter(f => f.type === "file" && /\.csv$/i.test(f.name))
                    .map(f => f.name)
                    .sort();
                if (files.length) return files;
            }
        }
    } catch (e) { /* идём дальше */ }

    try {
        const r = await fetch("data/", { cache: "no-store" });
        if (r.ok) {
            const doc = new DOMParser()
                .parseFromString(await r.text(), "text/html");
            const files = [...doc.querySelectorAll("a[href]")]
                .map(a => decodeURIComponent(
                    a.getAttribute("href").split("?")[0].split("/").pop()
                ))
                .filter(n => /\.csv$/i.test(n));
            if (files.length) return [...new Set(files)].sort();
        }
    } catch (e) { /* идём дальше */ }

    return [DEFAULT_CSV];
}

async function switchVersion(fileName) {

    try {
        const data = await loadCSV(fileName);

        DATA = data;

        // Старый выбор и фильтры могут не подходить новым данным
        state.selected = null;

        const reset = document.getElementById("resetFilters");
        if (reset) reset.click();

        const detail = document.getElementById("detailPane");
        if (detail) {
            detail.innerHTML =
                '<div class="placeholder"><p>Выберите публикацию слева, чтобы увидеть подробности</p></div>';
        }

        render();
        return true;
    }
    catch (error) {
        alert("Не удалось загрузить " + fileName + ":\n\n" +
              (error?.message || error));
        return false;
    }
}

(function setupVersionModal() {

    const openBtn  = document.getElementById("versionBtn");
    const overlay  = document.getElementById("versionOverlay");
    const backBtn  = document.getElementById("versionBack");
    const listEl   = document.getElementById("versionList");

    if (!openBtn || !overlay) return;

    const close = () => overlay.classList.remove("open");

    let unlocked = false;

    try { unlocked = sessionStorage.getItem("digestVersionOk") === "1"; }
    catch (e) { /* без хранилища спросим пароль заново */ }

    function askPassword() {

        listEl.innerHTML = `
            <form class="version-pass" autocomplete="off">
                <input type="password" id="versionPass"
                       placeholder="Пароль" aria-label="Пароль" required>
                <div class="err" id="versionErr" role="alert"></div>
                <button type="submit">Войти</button>
            </form>`;

        const form = listEl.querySelector("form");
        const input = form.querySelector("input");

        setTimeout(() => input.focus(), 50);

        form.addEventListener("submit", e => {

            e.preventDefault();

            if (input.value === VERSION_PASSWORD) {

                unlocked = true;

                try { sessionStorage.setItem("digestVersionOk", "1"); }
                catch (err) { /* не страшно */ }

                showList();
            }
            else {
                form.querySelector(".err").textContent = "Неверный пароль";
                input.select();
            }
        });
    }

    async function open() {

        overlay.classList.add("open");

        if (!unlocked) {
            askPassword();
            return;
        }

        showList();
    }

    async function showList() {

        listEl.innerHTML = '<div class="version-empty">Загрузка списка…</div>';

        const files = await listCSVFiles();
        const current = window.currentCsv || DEFAULT_CSV;

        listEl.innerHTML = "";
        files.forEach(name => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "version-item" + (name === current ? " active" : "");
            b.textContent = versionName(name);
            if (name === current) {
                const m = document.createElement("span");
                m.className = "version-current";
                m.textContent = "текущая";
                b.appendChild(m);
            }
            b.onclick = async () => {
                if (name !== (window.currentCsv || DEFAULT_CSV)) {
                    if (!(await switchVersion(name))) return;
                }
                close();
            };
            // Строка: кнопка версии + кнопка «Скачать» (xlsx с тем же именем)
            const row = document.createElement("div");
            row.className = "version-row";
            row.style.cssText = "display:flex;align-items:stretch;gap:8px;";
            b.style.flex = "1";
            b.style.minWidth = "0";

            row.appendChild(b);
            listEl.appendChild(row);
        });

        const tools = document.createElement("div");
        tools.className = "debug-tools";
        tools.innerHTML =
            '<div class="debug-title">Таблица текущей версии</div>' +
            '<button type="button">Скачать таблицу XLSX</button>';
        tools.querySelector("button").onclick = downloadCurrentXlsx;
        listEl.appendChild(tools);
    }

    openBtn.addEventListener("click", open);
    backBtn.addEventListener("click", close);
    overlay.addEventListener("click", e => { if (e.target === overlay) close(); });
    document.addEventListener("keydown", e => {
        if (e.key === "Escape") close();
    });
})();

init();
