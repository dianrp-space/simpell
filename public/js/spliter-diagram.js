(function () {
    'use strict';

    const dataEl = document.getElementById('spliterData');
    if (!dataEl) return;

    let diagram;
    try {
        diagram = JSON.parse(dataEl.textContent || '{}');
    } catch (error) {
        return;
    }

    const rawNodes = Array.isArray(diagram.nodes) ? diagram.nodes : [];
    const fiberColors = Array.isArray(diagram.fiberColors) ? diagram.fiberColors : [];
    const canEdit = Boolean(diagram.canEdit);
    const initialFocusId = diagram.focusId ? Number(diagram.focusId) : null;

    const shell = document.getElementById('spliterShell');
    const rootTabs = document.getElementById('spliterRootTabs');
    const viewport = document.getElementById('spliterViewport');
    const stage = document.getElementById('spliterStage');
    const edgesEl = document.getElementById('spliterEdges');
    const nodesLayer = document.getElementById('spliterNodes');
    const labelsLayer = document.getElementById('spliterEdgeLabels');
    const searchInput = document.getElementById('spliterSearch');
    const typeFilterSelect = document.getElementById('spliterTypeFilter');
    const orientationSelect = document.getElementById('spliterOrientation');
    const searchCount = document.getElementById('spliterSearchCount');
    const zoomLabel = document.getElementById('spliterZoomLabel');
    const zoomInBtn = document.getElementById('spliterZoomIn');
    const zoomOutBtn = document.getElementById('spliterZoomOut');
    const zoomFitBtn = document.getElementById('spliterZoomFit');
    const expandAllBtn = document.getElementById('spliterExpandAll');
    const collapseAllBtn = document.getElementById('spliterCollapseAll');
    const resetPositionsBtn = document.getElementById('spliterResetPositions');
    const fullscreenBtn = document.getElementById('spliterFullscreenBtn');
    const drawer = document.getElementById('spliterDrawer');
    const drawerContent = document.getElementById('spliterDrawerContent');
    const drawerBackdrop = document.getElementById('spliterDrawerBackdrop');

    if (!viewport || !stage || !edgesEl || !nodesLayer || !labelsLayer) return;

    const TYPE_LABEL = {
        OLT: 'OLT',
        ODC: 'ODC',
        ODP: 'ODP',
        SPLITTER: 'Splitter',
        PELANGGAN: 'Pelanggan',
        LAINNYA: 'Lainnya'
    };
    const TYPE_RANK = { OLT: 0, ODC: 1, SPLITTER: 2, ODP: 3, PELANGGAN: 4, LAINNYA: 5 };

    const W = 232;
    const H = 104;
    const PADDING = 48;
    const SIBLING_GAP = 28;
    const LEVEL_GAP = 78;
    const ORIENTATION_STORAGE_KEY = 'simpell-spliter-orientation';

    function readSavedOrientation() {
        try {
            const saved = window.localStorage && window.localStorage.getItem(ORIENTATION_STORAGE_KEY);
            if (saved === 'vertical' || saved === 'horizontal') return saved;
        } catch (error) {
            // Abaikan bila storage tidak tersedia.
        }
        return 'vertical';
    }
    let orientation = readSavedOrientation();
    if (orientationSelect) orientationSelect.value = orientation;
    if (viewport) viewport.setAttribute('data-orientation', orientation);

    const POSITION_STORAGE_KEY = 'simpell-spliter-node-positions';

    function readSavedPositions() {
        try {
            const raw = window.localStorage && window.localStorage.getItem(POSITION_STORAGE_KEY);
            if (!raw) return {};
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
            return parsed;
        } catch (error) {
            return {};
        }
    }
    let manualPositions = readSavedPositions();

    function savedPositionFor(nodeId) {
        const map = manualPositions[orientation];
        if (!map || typeof map !== 'object') return null;
        const position = map[String(nodeId)];
        if (!position) return null;
        const x = Number(position.x);
        const y = Number(position.y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        return { x: Math.max(0, x), y: Math.max(0, y) };
    }

    function saveNodePosition(nodeId, x, y) {
        if (!manualPositions[orientation] || typeof manualPositions[orientation] !== 'object') {
            manualPositions[orientation] = {};
        }
        manualPositions[orientation][String(nodeId)] = { x: Math.round(x), y: Math.round(y) };
        try {
            if (window.localStorage) window.localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(manualPositions));
        } catch (error) {
            // Abaikan bila storage tidak tersedia.
        }
    }

    function clearSavedPositions() {
        delete manualPositions[orientation];
        try {
            if (window.localStorage) window.localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(manualPositions));
        } catch (error) {
            // Abaikan bila storage tidak tersedia.
        }
    }

    const byId = new Map();
    rawNodes.forEach((raw) => {
        const node = Object.assign({}, raw, {
            id: Number(raw.id),
            parent_id: raw.parent_id ? Number(raw.parent_id) : null,
            parent_port: raw.parent_port ? Number(raw.parent_port) : null,
            jumlah_port: raw.jumlah_port ? Number(raw.jumlah_port) : null,
            children: []
        });
        byId.set(node.id, node);
    });

    const roots = [];
    byId.forEach((node) => {
        if (node.parent_id && byId.has(node.parent_id)) {
            byId.get(node.parent_id).children.push(node);
        } else {
            node.parent_id = null;
            roots.push(node);
        }
    });

    function sortSiblings(a, b) {
        const ap = a.parent_port == null ? Number.MAX_SAFE_INTEGER : a.parent_port;
        const bp = b.parent_port == null ? Number.MAX_SAFE_INTEGER : b.parent_port;
        if (ap !== bp) return ap - bp;
        const au = Number(a.urutan) || 0;
        const bu = Number(b.urutan) || 0;
        if (au !== bu) return au - bu;
        return a.id - b.id;
    }

    roots.sort((a, b) => {
        const ar = TYPE_RANK[a.tipe] != null ? TYPE_RANK[a.tipe] : 9;
        const br = TYPE_RANK[b.tipe] != null ? TYPE_RANK[b.tipe] : 9;
        if (ar !== br) return ar - br;
        const au = Number(a.urutan) || 0;
        const bu = Number(b.urutan) || 0;
        if (au !== bu) return au - bu;
        return a.id - b.id;
    });
    byId.forEach((node) => node.children.sort(sortSiblings));

    // Pastikan node yang terjebak siklus tetap tampil sebagai root terpisah.
    const reachable = new Set();
    function markReachable(node) {
        if (!node || reachable.has(node.id)) return;
        reachable.add(node.id);
        node.children.forEach(markReachable);
    }
    roots.forEach(markReachable);
    byId.forEach((node) => {
        if (reachable.has(node.id)) return;
        if (node.parent_id && byId.has(node.parent_id)) {
            const parent = byId.get(node.parent_id);
            parent.children = parent.children.filter((child) => child.id !== node.id);
        }
        node.parent_id = null;
        roots.push(node);
        markReachable(node);
    });

    function rootOf(node) {
        const seen = new Set();
        let current = node;
        while (current && current.parent_id && byId.has(current.parent_id) && !seen.has(current.id)) {
            seen.add(current.id);
            current = byId.get(current.parent_id);
        }
        return current || node;
    }

    function countDescendants(node) {
        let count = 0;
        node.children.forEach((child) => {
            count += 1 + countDescendants(child);
        });
        node._descCount = count;
        return count;
    }
    roots.forEach(countDescendants);

    function esc(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    function fiberColorForPort(port) {
        const number = Number(port);
        if (!Number.isInteger(number) || number < 1 || !fiberColors.length) return null;
        return fiberColors[(number - 1) % fiberColors.length];
    }

    function portChipHtml(port) {
        if (!port) return '';
        const color = fiberColorForPort(port);
        const background = color ? color.hex : '#94a3b8';
        const ink = color ? color.ink : '#FFFFFF';
        const colorLabel = color ? ' · ' + color.label : '';
        return '<span class="spliter-port-chip" style="background:' + esc(background) + ';color:' + esc(ink) + '" title="Port ' + esc(port) + esc(colorLabel) + '">Port ' + esc(port) + esc(colorLabel) + '</span>';
    }

    function visibleChildren(node) {
        return collapsed.has(node.id) ? [] : node.children;
    }

    const collapsed = new Set();
    let selectedId = null;
    let filtering = false;
    let matchIds = new Set();
    let keepIds = new Set();
    const layout = { width: 0, height: 0 };
    let currentVisibleNodes = [];

    function createViewState() {
        return { scale: 1, tx: 0, ty: 0, fitted: false };
    }
    let activeRootId = null;
    if (initialFocusId && byId.has(initialFocusId)) {
        activeRootId = rootOf(byId.get(initialFocusId)).id;
    } else if (roots.length) {
        activeRootId = roots[0].id;
    }
    const viewStates = new Map();
    let transform = createViewState();
    if (activeRootId != null) viewStates.set(activeRootId, transform);

    function currentRoot() {
        if (activeRootId != null && byId.has(activeRootId)) return byId.get(activeRootId);
        return roots[0] || null;
    }

    function activateRoot(rootId) {
        if (rootId === activeRootId || !byId.has(rootId)) return false;
        if (activeRootId != null) viewStates.set(activeRootId, transform);
        activeRootId = rootId;
        transform = viewStates.get(rootId) || createViewState();
        viewStates.set(rootId, transform);
        return true;
    }

    function forEachInRoot(root, callback) {
        if (!root) return;
        callback(root);
        root.children.forEach((child) => forEachInRoot(child, callback));
    }

    function subtreeHasMatch(root) {
        let found = false;
        forEachInRoot(root, (node) => {
            if (matchIds.has(node.id)) found = true;
        });
        return found;
    }

    function countMatchesInRoot(root) {
        let count = 0;
        forEachInRoot(root, (node) => {
            if (matchIds.has(node.id)) count += 1;
        });
        return count;
    }

    function measure(node, depth, acc) {
        node._depth = depth;
        const kids = visibleChildren(node);
        const crossSize = orientation === 'horizontal' ? H : W;
        if (!kids.length) {
            node._subtreeSpan = crossSize;
        } else {
            let total = 0;
            kids.forEach((child, index) => {
                measure(child, depth + 1, acc);
                total += child._subtreeSpan;
                if (index < kids.length - 1) total += SIBLING_GAP;
            });
            node._subtreeSpan = Math.max(crossSize, total);
        }
        if (depth > acc.maxDepth) acc.maxDepth = depth;
    }

    function place(node, start) {
        const kids = visibleChildren(node);
        const crossSize = orientation === 'horizontal' ? H : W;
        let crossPos;
        if (!kids.length) {
            crossPos = start + (node._subtreeSpan - crossSize) / 2;
        } else {
            let cursor = start;
            kids.forEach((child) => {
                place(child, cursor);
                cursor += child._subtreeSpan + SIBLING_GAP;
            });
            const first = kids[0];
            const last = kids[kids.length - 1];
            const center = ((first._cross + crossSize / 2) + (last._cross + crossSize / 2)) / 2;
            crossPos = Math.max(start, Math.min(center - crossSize / 2, start + node._subtreeSpan - crossSize));
        }
        node._cross = crossPos;
        if (orientation === 'horizontal') {
            node._x = PADDING + node._depth * (W + LEVEL_GAP);
            node._y = crossPos;
        } else {
            node._x = crossPos;
            node._y = PADDING + node._depth * (H + LEVEL_GAP);
        }
        const manual = savedPositionFor(node.id);
        if (manual) {
            node._x = manual.x;
            node._y = manual.y;
        }
    }

    function collectVisible(node, list) {
        list.push(node);
        visibleChildren(node).forEach((child) => collectVisible(child, list));
    }

    function computeMatches() {
        const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
        const type = typeFilterSelect ? typeFilterSelect.value : '';
        matchIds = new Set();
        keepIds = new Set();
        const active = Boolean(query || type);

        byId.forEach((node) => {
            let ok = true;
            if (type && node.tipe !== type) ok = false;
            if (ok && query) {
                const haystack = [
                    node.nama,
                    node.tipe,
                    TYPE_LABEL[node.tipe],
                    node.lokasi,
                    node.olt,
                    node.kartu,
                    node.tray,
                    node.core,
                    node.deskripsi,
                    node.destination,
                    node.template,
                    node.keterangan,
                    node.rasio,
                    node.odp && node.odp.nama_odp,
                    node.pelanggan && node.pelanggan.nama_pelanggan,
                    node.pelanggan && node.pelanggan.no_jaringan
                ].filter(Boolean).join(' ').toLowerCase();
                if (!haystack.includes(query)) ok = false;
            }
            if (ok) matchIds.add(node.id);
        });

        if (active) {
            matchIds.forEach((id) => {
                keepIds.add(id);
                let node = byId.get(id);
                const seen = new Set();
                while (node && node.parent_id && byId.has(node.parent_id) && !seen.has(node.parent_id)) {
                    seen.add(node.parent_id);
                    const parent = byId.get(node.parent_id);
                    keepIds.add(parent.id);
                    collapsed.delete(parent.id);
                    node = parent;
                }
            });
        }
        filtering = active;
        return { query, type, active };
    }

    function updateSearchCount() {
        if (!searchCount) return;
        if (!filtering) {
            searchCount.textContent = 'Menampilkan ' + byId.size + ' node';
        } else {
            searchCount.textContent = matchIds.size + ' node cocok dari ' + byId.size + ' node';
        }
    }

    function renderTabs() {
        if (!rootTabs) return;
        if (!roots.length) {
            rootTabs.innerHTML = '';
            return;
        }
        rootTabs.innerHTML = roots.map((root) => {
            const active = root.id === activeRootId;
            const total = root._descCount + 1;
            const matches = filtering ? countMatchesInRoot(root) : null;
            const meta = filtering ? matches + '/' + total + ' cocok' : total + ' node';
            const classes = ['spliter-tab'];
            if (active) classes.push('is-active');
            if (filtering && matches === 0) classes.push('is-empty');
            return '<button type="button" class="' + classes.join(' ') + '" role="tab" aria-selected="' +
                (active ? 'true' : 'false') + '" tabindex="' + (active ? '0' : '-1') +
                '" data-root-tab="' + root.id + '" title="' + esc(root.nama) + '">' +
                '<span class="spliter-type-badge" data-tipe="' + esc(root.tipe) + '">' +
                    esc(TYPE_LABEL[root.tipe] || root.tipe) + '</span>' +
                '<span class="spliter-tab-name">' + esc(root.nama) + '</span>' +
                '<span class="spliter-tab-meta">' + esc(meta) + '</span>' +
            '</button>';
        }).join('');
    }

    function nodeSubtitle(node) {
        if (collapsed.has(node.id) && node.children.length) {
            return node._descCount + ' node tersembunyi';
        }
        if (node.jumlah_port) {
            return node.children.length + '/' + node.jumlah_port + ' port terpakai';
        }
        if (node.pelanggan) {
            return node.pelanggan.nama_pelanggan + (node.pelanggan.no_jaringan ? ' · ' + node.pelanggan.no_jaringan : '');
        }
        if (node.odp) return node.odp.nama_odp;
        if (node.lokasi) return node.lokasi;
        if (node.deskripsi) return node.deskripsi;
        if (node.rasio) return 'Rasio ' + node.rasio;
        if (node.olt) return node.olt;
        return node.parent_id ? 'Tanpa keterangan' : 'Node root';
    }

    function nodeCardHtml(node) {
        const classes = ['spliter-node'];
        if (selectedId === node.id) classes.push('is-selected');
        if (filtering) {
            if (matchIds.has(node.id)) classes.push('is-match');
            else if (!keepIds.has(node.id)) classes.push('is-dimmed');
        }
        const isCollapsed = collapsed.has(node.id);
        const hasChildren = node.children.length > 0;
        const detailTitle = [node.nama, TYPE_LABEL[node.tipe] || node.tipe, node.lokasi, node.olt]
            .filter(Boolean).join(' · ');
        let flag = '';
        if (node.jumlah_port) {
            flag = node.children.length + '/' + node.jumlah_port;
        } else if (node.rasio) {
            flag = esc(node.rasio);
        }
        const toggle = hasChildren
            ? '<button type="button" class="spliter-toggle" data-toggle-node="' + node.id + '" title="' +
                (isCollapsed ? 'Tampilkan ' + node._descCount + ' node cabang' : 'Sembunyikan cabang') +
                '" aria-label="' + (isCollapsed ? 'Tampilkan cabang' : 'Sembunyikan cabang') + '">' +
                (isCollapsed ? '+' : '−') + '</button>'
            : '';
        return '<div class="' + classes.join(' ') + '" data-node-id="' + node.id + '" data-tipe="' + esc(node.tipe) +
            '" style="left:' + node._x + 'px;top:' + node._y + 'px" title="' + esc(detailTitle) + '">' +
            '<div class="spliter-node-head">' +
                '<span class="spliter-type-badge" data-tipe="' + esc(node.tipe) + '">' + esc(TYPE_LABEL[node.tipe] || node.tipe) + '</span>' +
                (flag ? '<span class="spliter-node-flag">' + flag + '</span>' : '') +
            '</div>' +
            '<div class="spliter-node-title">' + esc(node.nama) + '</div>' +
            '<div class="spliter-node-meta">' + esc(nodeSubtitle(node)) + '</div>' +
            toggle +
        '</div>';
    }

    function edgeColorFor(node) {
        const color = fiberColorForPort(node.parent_port);
        return color ? color.hex : '#94a3b8';
    }

    function renderEdges(visibleNodes) {
        const parts = [];
        const labels = [];

        visibleNodes.forEach((parent) => {
            const kids = visibleChildren(parent);
            if (!kids.length) return;

            if (orientation === 'horizontal') {
                const px = parent._x + W;
                const py = parent._y + H / 2;

                if (kids.length === 1) {
                    const child = kids[0];
                    const cx = child._x;
                    const cy = child._y + H / 2;
                    const midX = px + (cx - px) / 2;
                    const d = 'M ' + px + ' ' + py + ' L ' + midX + ' ' + py +
                        ' L ' + midX + ' ' + cy + ' L ' + cx + ' ' + cy;
                    parts.push('<path class="spliter-edge-under" d="' + d + '"></path>');
                    parts.push('<path class="spliter-edge" d="' + d + '" style="stroke:' + esc(edgeColorFor(child)) + '"></path>');
                } else {
                    const midX = px + (kids[0]._x - px) / 2;
                    const ys = kids.map((child) => child._y + H / 2);
                    const minY = Math.min(py, Math.min.apply(null, ys));
                    const maxY = Math.max(py, Math.max.apply(null, ys));
                    parts.push('<path class="spliter-edge-neutral" d="M ' + px + ' ' + py + ' L ' + midX + ' ' + py + '"></path>');
                    parts.push('<path class="spliter-edge-neutral" d="M ' + midX + ' ' + minY + ' L ' + midX + ' ' + maxY + '"></path>');
                    kids.forEach((child) => {
                        const cy = child._y + H / 2;
                        const d = 'M ' + midX + ' ' + cy + ' L ' + child._x + ' ' + cy;
                        parts.push('<path class="spliter-edge-under" d="' + d + '"></path>');
                        parts.push('<path class="spliter-edge" d="' + d + '" style="stroke:' + esc(edgeColorFor(child)) + '"></path>');
                    });
                }
            } else {
                const px = parent._x + W / 2;
                const py = parent._y + H;

                if (kids.length === 1) {
                    const child = kids[0];
                    const cx = child._x + W / 2;
                    const midY = py + (child._y - py) / 2;
                    const d = 'M ' + px + ' ' + py + ' L ' + px + ' ' + midY +
                        ' L ' + cx + ' ' + midY + ' L ' + cx + ' ' + child._y;
                    parts.push('<path class="spliter-edge-under" d="' + d + '"></path>');
                    parts.push('<path class="spliter-edge" d="' + d + '" style="stroke:' + esc(edgeColorFor(child)) + '"></path>');
                } else {
                    const midY = py + (kids[0]._y - py) / 2;
                    const xs = kids.map((child) => child._x + W / 2);
                    const minX = Math.min(px, Math.min.apply(null, xs));
                    const maxX = Math.max(px, Math.max.apply(null, xs));
                    parts.push('<path class="spliter-edge-neutral" d="M ' + px + ' ' + py + ' L ' + px + ' ' + midY + '"></path>');
                    parts.push('<path class="spliter-edge-neutral" d="M ' + minX + ' ' + midY + ' L ' + maxX + ' ' + midY + '"></path>');
                    kids.forEach((child) => {
                        const cx = child._x + W / 2;
                        const d = 'M ' + cx + ' ' + midY + ' L ' + cx + ' ' + child._y;
                        parts.push('<path class="spliter-edge-under" d="' + d + '"></path>');
                        parts.push('<path class="spliter-edge" d="' + d + '" style="stroke:' + esc(edgeColorFor(child)) + '"></path>');
                    });
                }
            }

            kids.forEach((child) => {
                if (!child.parent_port) return;
                const color = fiberColorForPort(child.parent_port);
                const background = color ? color.hex : '#94a3b8';
                const ink = color ? color.ink : '#FFFFFF';
                const colorLabel = color ? ' · ' + color.label : '';
                let labelPos;
                if (orientation === 'horizontal') {
                    labelPos = 'left:' + child._x + 'px;top:' + (child._y + H / 2) + 'px';
                } else {
                    labelPos = 'left:' + (child._x + W / 2) + 'px;top:' + (child._y - 14) + 'px';
                }
                labels.push('<div class="spliter-edge-label" style="' + labelPos +
                    ';background:' + esc(background) + ';color:' + esc(ink) + '" title="Port ' + esc(child.parent_port) +
                    esc(colorLabel) + '">P' + esc(child.parent_port) + '</div>');
            });
        });

        edgesEl.innerHTML = parts.join('');
        labelsLayer.innerHTML = labels.join('');
    }

    function renderDiagram() {
        renderTabs();
        const root = currentRoot();
        if (!root) {
            currentVisibleNodes = [];
            stage.style.width = '0px';
            stage.style.height = '0px';
            edgesEl.innerHTML = '';
            labelsLayer.innerHTML = '';
            nodesLayer.innerHTML = '';
            return;
        }
        const acc = { maxDepth: 0 };
        measure(root, 0, acc);
        place(root, PADDING);
        const visible = [];
        collectVisible(root, visible);
        currentVisibleNodes = visible;

        const depthSize = orientation === 'horizontal' ? W : H;
        const depthTotal = PADDING * 2 + acc.maxDepth * (depthSize + LEVEL_GAP) + depthSize;
        const crossTotal = PADDING * 2 + root._subtreeSpan;
        const autoWidth = orientation === 'horizontal'
            ? Math.max(W + PADDING * 2, depthTotal)
            : Math.max(W + PADDING * 2, crossTotal);
        const autoHeight = orientation === 'horizontal'
            ? Math.max(H + PADDING * 2, crossTotal)
            : Math.max(H + PADDING * 2, depthTotal);
        let maxRight = 0;
        let maxBottom = 0;
        visible.forEach((node) => {
            maxRight = Math.max(maxRight, node._x + W);
            maxBottom = Math.max(maxBottom, node._y + H);
        });
        const width = Math.max(autoWidth, maxRight + PADDING);
        const height = Math.max(autoHeight, maxBottom + PADDING);
        layout.width = width;
        layout.height = height;

        stage.style.width = width + 'px';
        stage.style.height = height + 'px';
        edgesEl.setAttribute('width', width);
        edgesEl.setAttribute('height', height);
        edgesEl.setAttribute('viewBox', '0 0 ' + width + ' ' + height);

        renderEdges(visible);
        nodesLayer.innerHTML = visible.map(nodeCardHtml).join('');
    }

    function applyTransform() {
        stage.style.transform = 'translate(' + transform.tx + 'px, ' + transform.ty + 'px) scale(' + transform.scale + ')';
        if (zoomLabel) zoomLabel.textContent = Math.round(transform.scale * 100) + '%';
    }

    function fitView() {
        const vw = viewport.clientWidth || 800;
        const vh = viewport.clientHeight || 500;
        const pad = 32;
        const scaleX = (vw - pad * 2) / Math.max(layout.width, 1);
        const scaleY = (vh - pad * 2) / Math.max(layout.height, 1);
        let scale = Math.min(scaleX, scaleY, 1.05);
        scale = clamp(scale, 0.18, 1.05);
        transform.scale = scale;
        transform.tx = Math.max(24, (vw - layout.width * scale) / 2);
        transform.ty = Math.max(24, (vh - layout.height * scale) / 2);
        transform.fitted = true;
        applyTransform();
    }

    function zoomAt(factor, px, py) {
        const newScale = clamp(transform.scale * factor, 0.15, 2.5);
        const ratio = newScale / transform.scale;
        transform.tx = px - (px - transform.tx) * ratio;
        transform.ty = py - (py - transform.ty) * ratio;
        transform.scale = newScale;
        applyTransform();
    }

    function detailRow(label, valueHtml) {
        if (valueHtml == null || valueHtml === '') return '';
        return '<div class="spliter-detail-row"><span class="spliter-detail-label">' + esc(label) +
            '</span><span class="spliter-detail-value">' + valueHtml + '</span></div>';
    }

    function pathChain(node) {
        const chain = [];
        const seen = new Set();
        let current = node;
        while (current && !seen.has(current.id)) {
            seen.add(current.id);
            chain.unshift(current);
            current = current.parent_id ? byId.get(current.parent_id) : null;
        }
        return chain.map((item) => item.nama).join(' › ');
    }

    function renderDrawer(node) {
        if (!drawerContent) return;
        const parent = node.parent_id ? byId.get(node.parent_id) : null;
        const parentHtml = parent
            ? '<button type="button" class="spliter-node-link" data-focus-node="' + parent.id + '">' +
                '<span class="spliter-type-badge" data-tipe="' + esc(parent.tipe) + '">' + esc(TYPE_LABEL[parent.tipe] || parent.tipe) + '</span>' +
                '<span class="spliter-child-name">' + esc(parent.nama) + '</span></button>'
            : '<span class="spliter-muted">Root (tidak punya induk)</span>';

        const childrenHtml = node.children.length
            ? '<div class="spliter-child-list">' + node.children.map((child) => (
                '<button type="button" class="spliter-node-link" data-focus-node="' + child.id + '">' +
                    (child.parent_port ? portChipHtml(child.parent_port) : '') +
                    '<span class="spliter-type-badge" data-tipe="' + esc(child.tipe) + '">' + esc(TYPE_LABEL[child.tipe] || child.tipe) + '</span>' +
                    '<span class="spliter-child-name">' + esc(child.nama) + '</span></button>'
            )).join('') + '</div>'
            : '<span class="spliter-muted">Belum ada anak/cabang.</span>';

        let relationHtml = '';
        if (node.odp) {
            relationHtml += detailRow('Data ODP',
                '<a href="/data-odp?search=' + encodeURIComponent(node.odp.nama_odp || '') + '">' + esc(node.odp.nama_odp || '-') + '</a>');
        }
        if (node.pelanggan) {
            const pelangganLabel = esc(node.pelanggan.nama_pelanggan || '-') +
                (node.pelanggan.no_jaringan ? ' · ' + esc(node.pelanggan.no_jaringan) : '');
            relationHtml += detailRow('Pelanggan',
                '<a href="/pelanggan/' + encodeURIComponent(String(node.pelanggan.id)) + '">' + pelangganLabel + '</a>');
        }
        if (!relationHtml) {
            relationHtml = '<span class="spliter-muted">Tidak terhubung ke Data ODP/Pelanggan (memakai nama teks bebas).</span>';
        }

        const techRows = [
            ['Lokasi', node.lokasi],
            ['OLT', node.olt],
            ['Kartu', node.kartu],
            ['Tray', node.tray],
            ['Core', node.core],
            ['Description', node.deskripsi],
            ['Destination', node.destination],
            ['Template', node.template],
            ['Keterangan', node.keterangan]
        ].filter((item) => item[1] != null && String(item[1]).trim() !== '')
            .map((item) => detailRow(item[0], esc(item[1])))
            .join('');
        const techHtml = techRows || '<span class="spliter-muted">Belum ada detail teknis.</span>';

        const actionsHtml = canEdit
            ? '<div class="spliter-drawer-actions">' +
                '<a href="/data-spliter/' + node.id + '/edit" class="spliter-btn spliter-btn-primary">Edit</a>' +
                '<a href="/data-spliter/create?parent_id=' + node.id + '" class="spliter-btn spliter-btn-secondary">Tambah Anak</a>' +
                '<form action="/data-spliter/' + node.id + '?_method=DELETE" method="POST" ' +
                    'onsubmit="return (typeof confirmSubmit === \'function\' ? confirmSubmit(this, \'Hapus node ini beserta seluruh cabang di bawahnya?\') : confirm(\'Hapus node ini beserta seluruh cabang di bawahnya?\'))">' +
                    '<button type="submit" class="spliter-btn spliter-btn-danger">Hapus</button>' +
                '</form>' +
            '</div>'
            : '';

        const subText = node.parent_id ? pathChain(node) : 'Node root / belum punya induk';

        drawerContent.innerHTML =
            '<div class="spliter-drawer-head">' +
                '<div class="spliter-drawer-top">' +
                    '<span class="spliter-type-badge" data-tipe="' + esc(node.tipe) + '">' + esc(TYPE_LABEL[node.tipe] || node.tipe) + '</span>' +
                    '<button type="button" class="spliter-drawer-close" data-close-drawer aria-label="Tutup detail">&times;</button>' +
                '</div>' +
                '<h2 class="spliter-drawer-title">' + esc(node.nama) + '</h2>' +
                '<p class="spliter-drawer-sub">' + esc(subText) + '</p>' +
                actionsHtml +
            '</div>' +
            '<div class="spliter-drawer-body">' +
                '<div class="spliter-drawer-section">' +
                    '<div class="spliter-section-title">Posisi Topologi</div>' +
                    '<div class="spliter-detail-list">' +
                        detailRow('Induk', parentHtml) +
                        detailRow('Port Masuk', node.parent_port ? portChipHtml(node.parent_port) : '<span class="spliter-muted">-</span>') +
                        (node.rasio ? detailRow('Rasio', esc(node.rasio)) : '') +
                        (node.jumlah_port ? detailRow('Kapasitas', esc(node.jumlah_port + ' port · ' + node.children.length + ' terpakai')) : '') +
                        detailRow('Anak/Cabang', childrenHtml) +
                    '</div>' +
                '</div>' +
                '<div class="spliter-drawer-section">' +
                    '<div class="spliter-section-title">Relasi Data</div>' +
                    '<div class="spliter-detail-list">' + relationHtml + '</div>' +
                '</div>' +
                '<div class="spliter-drawer-section">' +
                    '<div class="spliter-section-title">Detail Teknis</div>' +
                    '<div class="spliter-detail-list">' + techHtml + '</div>' +
                '</div>' +
            '</div>';
    }

    function updateSelectedCard() {
        nodesLayer.querySelectorAll('.spliter-node.is-selected').forEach((el) => {
            el.classList.remove('is-selected');
        });
        if (selectedId == null) return;
        const card = nodesLayer.querySelector('.spliter-node[data-node-id="' + selectedId + '"]');
        if (card) card.classList.add('is-selected');
    }

    function openDrawer(id) {
        const node = byId.get(id);
        if (!node) return;
        selectedId = id;
        updateSelectedCard();
        renderDrawer(node);
        if (drawer) {
            drawer.classList.add('is-open');
            drawer.setAttribute('aria-hidden', 'false');
        }
        if (drawerBackdrop) drawerBackdrop.classList.add('is-open');
    }

    function closeDrawer() {
        selectedId = null;
        updateSelectedCard();
        if (drawer) {
            drawer.classList.remove('is-open');
            drawer.setAttribute('aria-hidden', 'true');
        }
        if (drawerBackdrop) drawerBackdrop.classList.remove('is-open');
    }

    function focusNode(id, openPanel) {
        const node = byId.get(id);
        if (!node) return;
        const root = rootOf(node);
        if (root && root.id !== activeRootId) activateRoot(root.id);
        const seen = new Set();
        let parent = node.parent_id ? byId.get(node.parent_id) : null;
        while (parent && !seen.has(parent.id)) {
            seen.add(parent.id);
            collapsed.delete(parent.id);
            parent = parent.parent_id ? byId.get(parent.parent_id) : null;
        }
        renderDiagram();
        const vw = viewport.clientWidth || 800;
        const vh = viewport.clientHeight || 500;
        const drawerWidth = window.innerWidth >= 768 ? 440 : 0;
        const cx = openPanel !== false ? Math.max(140, (vw - drawerWidth) / 2) : vw / 2;
        const cy = vh / 2;
        let scale = transform.scale || 1;
        if (scale < 0.8) scale = 0.9;
        scale = clamp(scale, 0.25, 1.6);
        transform.scale = scale;
        transform.tx = cx - (node._x + W / 2) * scale;
        transform.ty = cy - (node._y + H / 2) * scale;
        transform.fitted = true;
        applyTransform();
        if (openPanel !== false) openDrawer(id);
    }

    // Klik node / tombol collapse
    let suppressClick = false;
    stage.addEventListener('click', (event) => {
        if (suppressClick) {
            suppressClick = false;
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        const target = event.target;
        if (!target || !target.closest) return;
        const toggle = target.closest('[data-toggle-node]');
        if (toggle) {
            event.stopPropagation();
            const id = Number(toggle.getAttribute('data-toggle-node'));
            if (collapsed.has(id)) collapsed.delete(id);
            else collapsed.add(id);
            renderDiagram();
            return;
        }
        const card = target.closest('.spliter-node[data-node-id]');
        if (card) {
            openDrawer(Number(card.getAttribute('data-node-id')));
        }
    });

    // Tab root / canvas
    if (rootTabs) {
        rootTabs.addEventListener('click', (event) => {
            const target = event.target;
            const tab = target && target.closest ? target.closest('[data-root-tab]') : null;
            if (!tab) return;
            const id = Number(tab.getAttribute('data-root-tab'));
            if (!byId.has(id) || id === activeRootId) return;
            if (selectedId != null) closeDrawer();
            activateRoot(id);
            renderDiagram();
            if (transform.fitted) applyTransform();
            else fitView();
        });
        rootTabs.addEventListener('keydown', (event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            const target = event.target;
            const currentTab = target && target.closest ? target.closest('[data-root-tab]') : null;
            if (!currentTab) return;
            event.preventDefault();
            const ids = roots.map((root) => root.id);
            let index = ids.indexOf(Number(currentTab.getAttribute('data-root-tab')));
            if (index < 0) return;
            if (event.key === 'ArrowLeft') index = (index - 1 + ids.length) % ids.length;
            else if (event.key === 'ArrowRight') index = (index + 1) % ids.length;
            else if (event.key === 'Home') index = 0;
            else if (event.key === 'End') index = ids.length - 1;
            const nextId = ids[index];
            if (!byId.has(nextId)) return;
            if (selectedId != null) closeDrawer();
            activateRoot(nextId);
            renderDiagram();
            if (transform.fitted) applyTransform();
            else fitView();
            const nextTab = rootTabs.querySelector('[data-root-tab="' + nextId + '"]');
            if (nextTab) nextTab.focus();
        });
    }

    if (drawerContent) {
        drawerContent.addEventListener('click', (event) => {
            const target = event.target;
            if (!target || !target.closest) return;
            if (target.closest('[data-close-drawer]')) {
                closeDrawer();
                return;
            }
            const focusBtn = target.closest('[data-focus-node]');
            if (focusBtn) {
                event.preventDefault();
                focusNode(Number(focusBtn.getAttribute('data-focus-node')), true);
            }
        });
    }
    if (drawerBackdrop) drawerBackdrop.addEventListener('click', closeDrawer);

    // Geser kartu node & pan kanvas
    let dragState = null;
    let nodeDragState = null;
    const DRAG_THRESHOLD = 4;
    viewport.addEventListener('click', (event) => {
        if (!suppressClick) return;
        suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
    }, true);
    function capturePointer(state, event) {
        if (state.captured) return;
        try {
            viewport.setPointerCapture(event.pointerId);
            state.captured = true;
        } catch (error) {
            // Lanjutkan drag tanpa pointer capture.
        }
    }
    function releasePointer(state) {
        if (!state.captured) return;
        try { viewport.releasePointerCapture(state.pointerId); } catch (error) { /* ignore */ }
    }
    viewport.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        const target = event.target;
        if (!target || !target.closest) return;
        if (target.closest('.spliter-zoom-controls, button, a, input, select, textarea')) return;
        suppressClick = false;

        const card = target.closest('.spliter-node[data-node-id]');
        if (card) {
            const node = byId.get(Number(card.getAttribute('data-node-id')));
            if (!node) return;
            nodeDragState = {
                pointerId: event.pointerId,
                node,
                card,
                startX: event.clientX,
                startY: event.clientY,
                startNodeX: node._x,
                startNodeY: node._y,
                moved: false,
                captured: false
            };
            return;
        }

        dragState = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            startTx: transform.tx,
            startTy: transform.ty,
            moved: false,
            captured: false
        };
    });
    viewport.addEventListener('pointermove', (event) => {
        if (nodeDragState && nodeDragState.pointerId === event.pointerId) {
            const state = nodeDragState;
            const dx = event.clientX - state.startX;
            const dy = event.clientY - state.startY;
            if (!state.moved) {
                if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
                state.moved = true;
                viewport.classList.add('is-dragging-node');
                state.card.classList.add('is-dragging');
                capturePointer(state, event);
            }
            const scale = transform.scale || 1;
            state.node._x = Math.max(0, state.startNodeX + dx / scale);
            state.node._y = Math.max(0, state.startNodeY + dy / scale);
            state.card.style.left = state.node._x + 'px';
            state.card.style.top = state.node._y + 'px';
            renderEdges(currentVisibleNodes);
            return;
        }

        if (!dragState || dragState.pointerId !== event.pointerId) return;
        const dx = event.clientX - dragState.startX;
        const dy = event.clientY - dragState.startY;
        if (!dragState.moved) {
            if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
            dragState.moved = true;
            viewport.classList.add('is-panning');
            capturePointer(dragState, event);
        }
        transform.tx = dragState.startTx + dx;
        transform.ty = dragState.startTy + dy;
        transform.fitted = false;
        applyTransform();
    });
    function stopDrag(event) {
        if (nodeDragState && (!event || nodeDragState.pointerId === event.pointerId)) {
            const state = nodeDragState;
            nodeDragState = null;
            viewport.classList.remove('is-dragging-node');
            if (state.card) state.card.classList.remove('is-dragging');
            releasePointer(state);
            if (state.moved) {
                suppressClick = true;
                saveNodePosition(state.node.id, state.node._x, state.node._y);
                renderDiagram();
            }
        }
        if (!dragState || (event && dragState.pointerId !== event.pointerId)) return;
        const pointerId = dragState.pointerId;
        const captured = dragState.captured;
        if (dragState.moved) suppressClick = true;
        dragState = null;
        viewport.classList.remove('is-panning');
        if (captured) {
            try { viewport.releasePointerCapture(pointerId); } catch (error) { /* ignore */ }
        }
    }
    viewport.addEventListener('pointerup', stopDrag);
    viewport.addEventListener('pointercancel', stopDrag);
    viewport.addEventListener('dragstart', (event) => event.preventDefault());

    // Zoom
    viewport.addEventListener('wheel', (event) => {
        if (!(event.ctrlKey || event.metaKey)) return;
        event.preventDefault();
        const rect = viewport.getBoundingClientRect();
        zoomAt(event.deltaY < 0 ? 1.12 : 0.89, event.clientX - rect.left, event.clientY - rect.top);
    }, { passive: false });

    if (zoomInBtn) {
        zoomInBtn.addEventListener('click', () => {
            zoomAt(1.18, viewport.clientWidth / 2, viewport.clientHeight / 2);
        });
    }
    if (zoomOutBtn) {
        zoomOutBtn.addEventListener('click', () => {
            zoomAt(0.84, viewport.clientWidth / 2, viewport.clientHeight / 2);
        });
    }
    if (zoomFitBtn) zoomFitBtn.addEventListener('click', fitView);

    // Pencarian & filter tipe
    function applyFilter() {
        computeMatches();
        if (filtering && matchIds.size) {
            const activeRoot = currentRoot();
            if (activeRoot && !subtreeHasMatch(activeRoot)) {
                const targetRoot = roots.find((root) => subtreeHasMatch(root));
                if (targetRoot) activateRoot(targetRoot.id);
            }
        }
        renderDiagram();
        if (transform.fitted) applyTransform();
        else fitView();
        updateSearchCount();
    }
    if (searchInput) {
        searchInput.addEventListener('input', applyFilter);
        searchInput.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            if (!matchIds.size) return;
            const firstId = matchIds.values().next().value;
            focusNode(firstId, true);
        });
    }
    if (typeFilterSelect) typeFilterSelect.addEventListener('change', applyFilter);

    // Arah tampilan diagram (vertikal / horizontal)
    function applyOrientation(next) {
        const value = next === 'horizontal' ? 'horizontal' : 'vertical';
        if (value === orientation) return;
        orientation = value;
        if (orientationSelect) orientationSelect.value = orientation;
        if (viewport) viewport.setAttribute('data-orientation', orientation);
        try {
            if (window.localStorage) window.localStorage.setItem(ORIENTATION_STORAGE_KEY, orientation);
        } catch (error) {
            // Abaikan bila storage tidak tersedia.
        }
        transform = createViewState();
        viewStates.clear();
        if (activeRootId != null) viewStates.set(activeRootId, transform);
        renderDiagram();
        fitView();
    }
    if (orientationSelect) {
        orientationSelect.addEventListener('change', () => applyOrientation(orientationSelect.value));
    }

    // Buka / ringkas semua cabang
    if (expandAllBtn) {
        expandAllBtn.addEventListener('click', () => {
            forEachInRoot(currentRoot(), (node) => collapsed.delete(node.id));
            renderDiagram();
            fitView();
        });
    }
    if (collapseAllBtn) {
        collapseAllBtn.addEventListener('click', () => {
            forEachInRoot(currentRoot(), (node) => {
                if (node.children.length) collapsed.add(node.id);
                else collapsed.delete(node.id);
            });
            renderDiagram();
            fitView();
        });
    }
    if (resetPositionsBtn) {
        resetPositionsBtn.addEventListener('click', () => {
            clearSavedPositions();
            transform = createViewState();
            viewStates.clear();
            if (activeRootId != null) viewStates.set(activeRootId, transform);
            renderDiagram();
            fitView();
        });
    }

    // Fullscreen
    function setFullscreen(active) {
        if (!shell) return;
        shell.classList.toggle('is-fullscreen', active);
        document.body.classList.toggle('spliter-fullscreen-open', active);
        if (fullscreenBtn) fullscreenBtn.textContent = active ? 'Keluar Layar Penuh' : 'Layar Penuh';
        window.setTimeout(fitView, 60);
    }
    if (fullscreenBtn && shell) {
        fullscreenBtn.addEventListener('click', () => {
            setFullscreen(!shell.classList.contains('is-fullscreen'));
        });
    }

    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        if (drawer && drawer.classList.contains('is-open')) {
            closeDrawer();
            return;
        }
        if (shell && shell.classList.contains('is-fullscreen')) {
            setFullscreen(false);
        }
    });

    window.addEventListener('resize', () => {
        if (shell && shell.classList.contains('is-fullscreen')) fitView();
    });

    // Inisialisasi
    computeMatches();
    updateSearchCount();
    renderDiagram();
    fitView();
    if (initialFocusId && byId.has(initialFocusId)) {
        const focusInitial = () => focusNode(initialFocusId, true);
        if (window.requestAnimationFrame) window.requestAnimationFrame(focusInitial);
        else window.setTimeout(focusInitial, 0);
    }
})();
