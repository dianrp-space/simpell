const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { SpliterNode, DataOdp, Pelanggan } = require('../models');
const { isEditor } = require('../middleware/auth');
const logActivity = require('../utils/activityLogger');
const { cleanText, cleanNumber } = require('../utils/sheetValue');
const { FIBER_COLORS } = require('../utils/fiberColors');

const BASE = '/data-spliter';
const TIPE_LIST = ['OLT', 'ODC', 'ODP', 'SPLITTER', 'PELANGGAN', 'LAINNYA'];
const TIPE_LABEL = {
    OLT: 'OLT',
    ODC: 'ODC',
    ODP: 'ODP',
    SPLITTER: 'Splitter',
    PELANGGAN: 'Pelanggan',
    LAINNYA: 'Lainnya'
};

function positiveInt(value) {
    const number = cleanNumber(value);
    return number && number > 0 ? number : null;
}

function payloadFrom(body) {
    const tipe = TIPE_LIST.includes(body.tipe) ? body.tipe : 'ODP';
    const parentId = positiveInt(body.parent_id);
    const parentPort = positiveInt(body.parent_port);
    const rasio = cleanText(body.rasio, 50);
    let jumlahPort = positiveInt(body.jumlah_port);
    if (!jumlahPort && rasio) {
        const match = String(rasio).match(/1\s*[:/]\s*(\d+)/);
        if (match) {
            const parsed = Number(match[1]);
            if (Number.isInteger(parsed) && parsed > 0) jumlahPort = parsed;
        }
    }
    return {
        nama: cleanText(body.nama, 255),
        tipe,
        parent_id: parentId,
        parent_port: parentId ? parentPort : null,
        jumlah_port: jumlahPort,
        rasio,
        lokasi: cleanText(body.lokasi, 150),
        olt: cleanText(body.olt, 255),
        kartu: cleanText(body.kartu, 150),
        tray: cleanText(body.tray, 150),
        core: cleanText(body.core, 150),
        odp_id: positiveInt(body.odp_id),
        pelanggan_id: positiveInt(body.pelanggan_id),
        deskripsi: cleanText(body.deskripsi),
        destination: cleanText(body.destination),
        template: cleanText(body.template, 255),
        keterangan: cleanText(body.keterangan),
        urutan: cleanNumber(body.urutan) || 0
    };
}

function labelOf(row) {
    const port = row.parent_port ? ` · port ${row.parent_port}` : '';
    return `${row.nama || 'Node'} (${row.tipe || '-'})${port}`;
}

function descendantIdsFromRows(rows, rootId) {
    const childrenByParent = new Map();
    rows.forEach((row) => {
        if (!row.parent_id) return;
        const parentId = Number(row.parent_id);
        if (!childrenByParent.has(parentId)) childrenByParent.set(parentId, []);
        childrenByParent.get(parentId).push(Number(row.id));
    });
    const result = new Set();
    const stack = [...(childrenByParent.get(Number(rootId)) || [])];
    while (stack.length) {
        const id = stack.pop();
        if (result.has(id)) continue;
        result.add(id);
        stack.push(...(childrenByParent.get(id) || []));
    }
    return result;
}

async function getDescendantIds(rootId) {
    const rows = await SpliterNode.findAll({
        attributes: ['id', 'parent_id'],
        raw: true
    });
    return descendantIdsFromRows(rows, rootId);
}

function buildPaths(rows) {
    const byId = new Map(rows.map((row) => [Number(row.id), row]));
    const cache = new Map();
    function pathFor(row, seen) {
        const id = Number(row.id);
        if (cache.has(id)) return cache.get(id);
        const guard = seen || new Set();
        if (guard.has(id)) return row.nama;
        guard.add(id);
        const parent = row.parent_id ? byId.get(Number(row.parent_id)) : null;
        const label = `${row.nama} (${row.tipe})`;
        const result = parent ? `${pathFor(parent, guard)} › ${label}` : label;
        cache.set(id, result);
        return result;
    }
    return rows.map((row) => ({ ...row, path: pathFor(row) }));
}

async function formOptions(excludeId = null) {
    const [nodeRows, odpRows, pelangganRows] = await Promise.all([
        SpliterNode.findAll({
            attributes: ['id', 'nama', 'tipe', 'parent_id', 'parent_port', 'jumlah_port'],
            order: [['urutan', 'ASC'], ['id', 'ASC']],
            raw: true
        }),
        DataOdp.findAll({
            attributes: ['id', 'nama_odp'],
            order: [['nama_odp', 'ASC']],
            raw: true
        }),
        Pelanggan.findAll({
            attributes: ['id', 'nama_pelanggan', 'no_jaringan', 'status'],
            order: [['nama_pelanggan', 'ASC']],
            raw: true
        })
    ]);

    let excluded = new Set();
    if (excludeId) {
        excluded = descendantIdsFromRows(nodeRows, excludeId);
        excluded.add(Number(excludeId));
    }
    const parentOptions = buildPaths(nodeRows.filter((row) => !excluded.has(Number(row.id))))
        .sort((a, b) => String(a.path).localeCompare(String(b.path), 'id'));

    return {
        parentOptions,
        odpOptions: odpRows,
        pelangganOptions: pelangganRows
    };
}

async function validateAndPrepare(payload, currentId = null) {
    if (!payload.nama && payload.odp_id) {
        const odp = await DataOdp.findByPk(payload.odp_id);
        if (odp) payload.nama = cleanText(odp.nama_odp, 255);
    }
    if (!payload.nama && payload.pelanggan_id) {
        const pelanggan = await Pelanggan.findByPk(payload.pelanggan_id);
        if (pelanggan) payload.nama = cleanText(pelanggan.nama_pelanggan, 255);
    }
    if (!payload.nama) return 'Nama node wajib diisi';

    if (payload.odp_id) {
        const odp = await DataOdp.findByPk(payload.odp_id);
        if (!odp) return 'Data ODP yang dipilih tidak ditemukan';
    }
    if (payload.pelanggan_id) {
        const pelanggan = await Pelanggan.findByPk(payload.pelanggan_id);
        if (!pelanggan) return 'Data pelanggan yang dipilih tidak ditemukan';
    }

    if (currentId && payload.jumlah_port) {
        const overCapacity = await SpliterNode.findOne({
            where: {
                parent_id: currentId,
                parent_port: { [Op.gt]: payload.jumlah_port }
            }
        });
        if (overCapacity) {
            return `Kapasitas port ${payload.jumlah_port} lebih kecil dari port yang sudah dipakai anak (${overCapacity.nama})`;
        }
    }

    if (!payload.parent_id) {
        payload.parent_port = null;
        return null;
    }

    if (currentId && Number(payload.parent_id) === Number(currentId)) {
        return 'Node tidak bisa menjadi induk dirinya sendiri';
    }
    const parent = await SpliterNode.findByPk(payload.parent_id);
    if (!parent) return 'Node induk tidak ditemukan';

    if (currentId) {
        const descendants = await getDescendantIds(currentId);
        if (descendants.has(Number(payload.parent_id))) {
            return 'Node induk tidak boleh berada di bawah node ini (siklus)';
        }
    }

    if (payload.parent_port) {
        if (parent.jumlah_port && payload.parent_port > parent.jumlah_port) {
            return `Port induk melebihi kapasitas ${parent.nama} (${parent.jumlah_port} port)`;
        }
        const where = { parent_id: parent.id, parent_port: payload.parent_port };
        if (currentId) where.id = { [Op.ne]: currentId };
        const duplicate = await SpliterNode.findOne({ where });
        if (duplicate) {
            return `Port ${payload.parent_port} pada induk ${parent.nama} sudah dipakai oleh ${duplicate.nama}`;
        }
    }
    return null;
}

function suggestedChildType(parentTipe) {
    if (parentTipe === 'OLT') return 'ODC';
    if (parentTipe === 'ODC' || parentTipe === 'SPLITTER') return 'ODP';
    if (parentTipe === 'ODP') return 'PELANGGAN';
    return 'LAINNYA';
}

router.get('/', async (req, res) => {
    try {
        const [rows, odpRows, pelangganRows] = await Promise.all([
            SpliterNode.findAll({ order: [['urutan', 'ASC'], ['id', 'ASC']] }),
            DataOdp.findAll({ attributes: ['id', 'nama_odp'], raw: true }),
            Pelanggan.findAll({ attributes: ['id', 'nama_pelanggan', 'no_jaringan'], raw: true })
        ]);
        const odpMap = new Map(odpRows.map((row) => [Number(row.id), row]));
        const pelangganMap = new Map(pelangganRows.map((row) => [Number(row.id), row]));
        const stats = { total: rows.length, roots: 0, byType: {} };
        TIPE_LIST.forEach((tipe) => { stats.byType[tipe] = 0; });
        rows.forEach((row) => {
            stats.byType[row.tipe] = (stats.byType[row.tipe] || 0) + 1;
            if (!row.parent_id) stats.roots += 1;
        });

        const nodes = rows.map((row) => {
            const odp = row.odp_id ? odpMap.get(Number(row.odp_id)) : null;
            const pelanggan = row.pelanggan_id ? pelangganMap.get(Number(row.pelanggan_id)) : null;
            return {
                id: row.id,
                nama: row.nama,
                tipe: row.tipe,
                parent_id: row.parent_id,
                parent_port: row.parent_port,
                jumlah_port: row.jumlah_port,
                rasio: row.rasio,
                lokasi: row.lokasi,
                olt: row.olt,
                kartu: row.kartu,
                tray: row.tray,
                core: row.core,
                odp_id: row.odp_id,
                pelanggan_id: row.pelanggan_id,
                deskripsi: row.deskripsi,
                destination: row.destination,
                template: row.template,
                keterangan: row.keterangan,
                urutan: row.urutan,
                odp: odp ? { id: odp.id, nama_odp: odp.nama_odp } : null,
                pelanggan: pelanggan ? {
                    id: pelanggan.id,
                    nama_pelanggan: pelanggan.nama_pelanggan,
                    no_jaringan: pelanggan.no_jaringan
                } : null
            };
        });
        const focusId = positiveInt(req.query.focus);

        res.render('data-spliter/index', {
            title: 'Data Spliter - SIMPELL',
            heading: 'Topologi Data Spliter',
            subtitle: 'Diagram pohon dari OLT, ODC/Splitter, ODP induk dan anak, sampai pelanggan',
            nodes,
            stats,
            tipeList: TIPE_LIST,
            tipeLabel: TIPE_LABEL,
            fiberColors: FIBER_COLORS,
            focusId,
            diagramData: {
                nodes,
                fiberColors: FIBER_COLORS,
                canEdit: Boolean(res.locals.isEditor),
                focusId
            }
        });
    } catch (error) {
        console.error('Data Spliter Diagram Error:', error);
        req.flash('error_msg', 'Gagal memuat topologi data spliter');
        res.redirect('/dashboard');
    }
});

router.get('/create', isEditor, async (req, res) => {
    try {
        const options = await formOptions();
        let prefill = null;
        const parentId = positiveInt(req.query.parent_id);
        if (parentId) {
            const parent = await SpliterNode.findByPk(parentId);
            if (parent) {
                const tipe = TIPE_LIST.includes(req.query.tipe)
                    ? req.query.tipe
                    : suggestedChildType(parent.tipe);
                const siblings = await SpliterNode.findAll({
                    where: { parent_id: parent.id },
                    attributes: ['parent_port'],
                    raw: true
                });
                const usedPorts = new Set(siblings.map((row) => Number(row.parent_port)).filter(Boolean));
                let nextPort = 1;
                while (usedPorts.has(nextPort)) nextPort += 1;
                const portAvailable = !parent.jumlah_port || nextPort <= parent.jumlah_port;
                prefill = {
                    parent_id: parent.id,
                    tipe,
                    parent_port: portAvailable ? nextPort : null
                };
            }
        }
        res.render('data-spliter/form', {
            title: 'Tambah Node Spliter - SIMPELL',
            heading: 'Tambah Node Spliter',
            subtitle: 'Tambahkan node topologi baru dan atur posisinya di diagram',
            base: BASE,
            data: null,
            prefill,
            options,
            tipeList: TIPE_LIST,
            tipeLabel: TIPE_LABEL,
            fiberColors: FIBER_COLORS
        });
    } catch (error) {
        console.error('Form Create Spliter Error:', error);
        req.flash('error_msg', 'Gagal membuka form tambah node');
        res.redirect(BASE);
    }
});

router.post('/', isEditor, async (req, res) => {
    try {
        const payload = payloadFrom(req.body);
        const error = await validateAndPrepare(payload, null);
        if (error) {
            req.flash('error_msg', error);
            const back = payload.parent_id ? `${BASE}/create?parent_id=${payload.parent_id}` : `${BASE}/create`;
            return res.redirect(back);
        }
        const created = await SpliterNode.create(payload);
        await logActivity(req, 'CREATE', `Menambah node spliter: ${labelOf(created)}`, 'data_spliter', created.id);
        req.flash('success_msg', 'Node spliter berhasil ditambahkan');
        res.redirect(`${BASE}/?focus=${created.id}`);
    } catch (error) {
        console.error('Create Spliter Node Error:', error);
        req.flash('error_msg', 'Gagal menambahkan node: ' + error.message);
        res.redirect(BASE + '/create');
    }
});

router.get('/:id/edit', isEditor, async (req, res) => {
    try {
        const data = await SpliterNode.findByPk(req.params.id);
        if (!data) {
            req.flash('error_msg', 'Node tidak ditemukan');
            return res.redirect(BASE);
        }
        const options = await formOptions(data.id);
        res.render('data-spliter/form', {
            title: 'Edit Node Spliter - SIMPELL',
            heading: 'Edit Node Spliter',
            subtitle: 'Perbarui data dan posisi node pada diagram topologi',
            base: BASE,
            data,
            prefill: null,
            options,
            tipeList: TIPE_LIST,
            tipeLabel: TIPE_LABEL,
            fiberColors: FIBER_COLORS
        });
    } catch (error) {
        console.error('Form Edit Spliter Error:', error);
        req.flash('error_msg', 'Gagal membuka form edit node');
        res.redirect(BASE);
    }
});

router.put('/:id', isEditor, async (req, res) => {
    try {
        const data = await SpliterNode.findByPk(req.params.id);
        if (!data) {
            req.flash('error_msg', 'Node tidak ditemukan');
            return res.redirect(BASE);
        }
        const payload = payloadFrom(req.body);
        const error = await validateAndPrepare(payload, data.id);
        if (error) {
            req.flash('error_msg', error);
            return res.redirect(`${BASE}/${data.id}/edit`);
        }
        await data.update(payload);
        await logActivity(req, 'UPDATE', `Mengubah node spliter: ${labelOf(data)}`, 'data_spliter', data.id);
        req.flash('success_msg', 'Node spliter berhasil diperbarui');
        res.redirect(`${BASE}/?focus=${data.id}`);
    } catch (error) {
        console.error('Update Spliter Node Error:', error);
        req.flash('error_msg', 'Gagal memperbarui node: ' + error.message);
        res.redirect(`${BASE}/${req.params.id}/edit`);
    }
});

router.delete('/:id', isEditor, async (req, res) => {
    try {
        const data = await SpliterNode.findByPk(req.params.id);
        if (!data) {
            req.flash('error_msg', 'Node tidak ditemukan');
            return res.redirect(BASE);
        }
        const descendants = await getDescendantIds(data.id);
        const ids = [Number(data.id), ...descendants];
        await SpliterNode.destroy({ where: { id: { [Op.in]: ids } } });
        const branchNote = descendants.size ? ` beserta ${descendants.size} cabang` : '';
        await logActivity(req, 'DELETE', `Menghapus node spliter: ${labelOf(data)}${branchNote}`, 'data_spliter', data.id);
        req.flash('success_msg', `Node spliter berhasil dihapus${branchNote}`);
        res.redirect(BASE);
    } catch (error) {
        console.error('Delete Spliter Node Error:', error);
        req.flash('error_msg', 'Gagal menghapus node: ' + error.message);
        res.redirect(BASE);
    }
});

module.exports = router;
