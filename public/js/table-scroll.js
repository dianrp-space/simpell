document.addEventListener('DOMContentLoaded', () => {
    const MIN = 48;
    const CAP = 220;

    function headerLabel(th) {
        const label = th.querySelector('[data-col-label]');
        if (label) return label.textContent.replace(/\s+/g, ' ').trim();
        const clone = th.cloneNode(true);
        clone.querySelectorAll('input, select, .col-resizer').forEach((el) => el.remove());
        return clone.innerText.replace(/\s+/g, ' ').trim();
    }

    function storageKey(ths) {
        const heads = ths.map(headerLabel).join('|');
        return 'simpell-col:' + location.pathname + ':' + heads;
    }

    function readSaved(key, count) {
        try {
            const saved = JSON.parse(localStorage.getItem(key) || 'null');
            if (!Array.isArray(saved) || saved.length !== count) return null;
            return saved.map((width) => Math.max(MIN, Number(width) || MIN));
        } catch (error) {
            return null;
        }
    }

    function textWidth(text, style) {
        const probe = document.createElement('span');
        probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;';
        probe.style.fontFamily = style.fontFamily;
        probe.style.fontSize = style.fontSize;
        probe.style.fontWeight = style.fontWeight;
        probe.style.fontStyle = style.fontStyle;
        probe.style.letterSpacing = style.letterSpacing;
        probe.style.textTransform = style.textTransform;
        probe.textContent = text;
        document.body.appendChild(probe);
        const width = probe.offsetWidth;
        probe.remove();
        return width;
    }

    function boxExtra(cell) {
        const style = getComputedStyle(cell);
        return (parseFloat(style.paddingLeft) || 0)
            + (parseFloat(style.paddingRight) || 0)
            + (parseFloat(style.borderLeftWidth) || 0)
            + (parseFloat(style.borderRightWidth) || 0);
    }

    function fixedWidth(th) {
        if (!th.hasAttribute('data-col-width')) return null;
        const value = Math.round(Number(th.getAttribute('data-col-width')));
        if (!Number.isFinite(value) || value <= 0) return null;
        return Math.max(MIN, value);
    }

    function headerWidth(th) {
        const text = headerLabel(th);
        const style = getComputedStyle(th);
        return Math.ceil(textWidth(text, style) + boxExtra(th) + 28);
    }

    function isAction(label) {
        return /^(aksi|action)$/i.test(label);
    }

    function actionFloor(table, index, th) {
        let buttons = 1;
        table.querySelectorAll('tr').forEach((row) => {
            const cell = row.children[index];
            if (!cell || cell.tagName !== 'TD' || cell.hasAttribute('colspan')) return;
            buttons = Math.max(buttons, cell.querySelectorAll('a, button').length);
        });
        return Math.max(headerWidth(th), buttons * 40 + 28);
    }

    function naturalWidth(table, index) {
        let widest = MIN;
        table.querySelectorAll('tr').forEach((row) => {
            const cell = row.children[index];
            if (!cell || cell.tagName === 'TH' || cell.hasAttribute('colspan')) return;
            const text = cell.innerText.replace(/\s+/g, ' ').trim();
            if (!text) return;
            widest = Math.max(widest, Math.ceil(textWidth(text, getComputedStyle(cell)) + boxExtra(cell)));
        });
        return Math.min(widest, CAP);
    }

    function prepare(table) {
        if (table.dataset.colsReady === '1') return;
        if (table.getBoundingClientRect().width < 20) return;
        const headRow = table.querySelector('thead tr');
        if (!headRow) return;
        const ths = [...headRow.children].filter((cell) => !cell.hasAttribute('colspan'));
        if (ths.length < 2) return;

        const key = storageKey(ths);
        const saved = readSaved(key, ths.length);
        const floors = ths.map((th, index) => {
            const fixed = fixedWidth(th);
            if (fixed) return fixed;
            const label = headerLabel(th);
            if (isAction(label)) return Math.max(MIN, actionFloor(table, index, th));
            const floor = Math.max(MIN, headerWidth(th));
            if (th.hasAttribute('data-col-fit')) return floor;
            if (th.querySelector('[data-col-filter], select')) return Math.max(floor, 168);
            return floor;
        });
        const widths = ths.map((th, index) => {
            const fixed = fixedWidth(th);
            if (fixed) return fixed;
            const floor = floors[index];
            const label = headerLabel(th);
            if (saved) return Math.max(floor, saved[index]);
            if (isAction(label)) return floor;
            if (/^customer$/i.test(label)) return Math.max(floor, 280);
            return Math.max(floor, naturalWidth(table, index));
        });

        let colgroup = table.querySelector(':scope > colgroup');
        if (!colgroup) {
            colgroup = document.createElement('colgroup');
            ths.forEach(() => colgroup.appendChild(document.createElement('col')));
            table.insertBefore(colgroup, table.firstChild);
        }
        const cols = [...colgroup.children];

        function apply() {
            let sum = 0;
            widths.forEach((width, index) => {
                cols[index].style.width = width + 'px';
                if (isAction(headerLabel(ths[index]))) cols[index].style.minWidth = floors[index] + 'px';
                sum += width;
            });
            table.style.tableLayout = 'fixed';
            table.style.width = sum + 'px';
            table.classList.add('col-resized');
        }

        ths.forEach((th, index) => {
            if (fixedWidth(th) !== null) return;
            if (th.querySelector('.col-resizer')) return;
            const handle = document.createElement('span');
            handle.className = 'col-resizer';
            handle.title = 'Seret untuk mengubah lebar kolom';
            th.appendChild(handle);
            handle.addEventListener('mousedown', (event) => {
                event.preventDefault();
                event.stopPropagation();
                const startX = event.pageX;
                const startWidth = widths[index];
                handle.classList.add('is-active');
                document.body.classList.add('is-col-resizing');

                function move(moveEvent) {
                    widths[index] = Math.max(floors[index], Math.round(startWidth + moveEvent.pageX - startX));
                    apply();
                }

                function up() {
                    document.removeEventListener('mousemove', move);
                    document.removeEventListener('mouseup', up);
                    handle.classList.remove('is-active');
                    document.body.classList.remove('is-col-resizing');
                    localStorage.setItem(key, JSON.stringify(widths));
                }

                document.addEventListener('mousemove', move);
                document.addEventListener('mouseup', up);
            });
        });

        ths.forEach((th, index) => {
            const action = isAction(headerLabel(th));
            table.querySelectorAll('tr').forEach((row) => {
                const cell = row.children[index];
                if (!cell || cell.tagName !== 'TD' || cell.hasAttribute('colspan')) return;
                cell.classList.add(action ? 'col-actions' : 'col-wrap');
            });
        });

        apply();
        table.dataset.colsReady = '1';
    }

    function scan() {
        document.querySelectorAll('.overflow-auto > table, .overflow-x-auto > table').forEach(prepare);
    }

    scan();
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) prepare(entry.target);
        });
    });
    document.querySelectorAll('.overflow-auto > table, .overflow-x-auto > table').forEach((table) => {
        observer.observe(table);
    });
});
