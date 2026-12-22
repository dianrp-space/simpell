(function () {
    'use strict';

    const STORAGE_PREFIX = 'simpell-scroll:';
    const MAX_AGE = 10 * 60 * 1000;
    const nativeSubmit = HTMLFormElement.prototype.submit;

    function storageKey() {
        return STORAGE_PREFIX + window.location.pathname;
    }

    function scrollContainers() {
        return Array.prototype.slice.call(document.querySelectorAll('[data-scroll-keep]'));
    }

    function containerKey(el, index) {
        return el.id ? '#' + el.id : String(index);
    }

    function capture() {
        const containers = {};
        scrollContainers().forEach(function (el, index) {
            containers[containerKey(el, index)] = {
                top: el.scrollTop,
                left: el.scrollLeft
            };
        });
        return {
            y: window.scrollY || window.pageYOffset || 0,
            containers: containers,
            at: Date.now()
        };
    }

    function saveScroll() {
        try {
            sessionStorage.setItem(storageKey(), JSON.stringify(capture()));
        } catch (error) {
            // Abaikan bila storage tidak tersedia.
        }
    }

    function restoreScroll() {
        let saved = null;
        try {
            const raw = sessionStorage.getItem(storageKey());
            if (!raw) return;
            sessionStorage.removeItem(storageKey());
            saved = JSON.parse(raw);
        } catch (error) {
            return;
        }
        if (!saved || (saved.at && Date.now() - saved.at > MAX_AGE)) return;

        function apply() {
            const containers = saved.containers || {};
            scrollContainers().forEach(function (el, index) {
                const state = containers[containerKey(el, index)];
                if (!state) return;
                el.scrollTop = Number(state.top) || 0;
                el.scrollLeft = Number(state.left) || 0;
            });
            window.scrollTo(0, Number(saved.y) || 0);
        }

        if (window.requestAnimationFrame) {
            window.requestAnimationFrame(function () {
                apply();
                window.requestAnimationFrame(apply);
            });
        } else {
            window.setTimeout(apply, 0);
        }
    }

    function wireFormsAndLinks() {
        document.querySelectorAll('main form').forEach(function (form) {
            const method = String(form.getAttribute('method') || 'get').toLowerCase();
            if (method !== 'post') return;
            form.addEventListener('submit', saveScroll);
            form.submit = function () {
                saveScroll();
                nativeSubmit.call(form);
            };
        });

        document.querySelectorAll('main a[href]').forEach(function (link) {
            const href = link.getAttribute('href') || '';
            if (!/\/edit(?:\?|$|\/)/.test(href)) return;
            link.addEventListener('click', function (event) {
                if (event.defaultPrevented || event.button !== 0 ||
                    event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                    return;
                }
                saveScroll();
            });
        });
    }

    function init() {
        restoreScroll();
        wireFormsAndLinks();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.addEventListener('pageshow', function (event) {
        if (!event.persisted) return;
        try {
            sessionStorage.removeItem(storageKey());
        } catch (error) {
            // Abaikan.
        }
    });
})();
