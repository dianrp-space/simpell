const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const moment = require('moment');
const ExcelJS = require('exceljs');
const {
    sequelize,
    AsetKantor,
    AsetKantorTransaksi,
    AsetKantorPengecekan
} = require('../models');
const { isEditor } = require('../middleware/auth');
const { paginate } = require('../utils/paginate');
const logActivity = require('../utils/activityLogger');
const { readList, buildWhere, columnMeta, listHref } = require('../utils/listState');

const BASE = '/aset-kantor';
const STATUSES = ['Tersedia', 'Dipinjam', 'Perbaikan', 'Hilang'];
const KONDISI = ['Baik', 'Rusak Ringan', 'Rusak Berat'];
const JADWAL = ['Mingguan', 'Bulanan', 'Triwulanan', 'Tahunan'];
const JADWAL_HARI = {
    Mingguan: 7,
    Bulanan: 30,
    Triwulanan: 90,
    Tahunan: 365
};
const JENIS_TRANSAKSI = ['Peminjaman', 'Pemakaian', 'Pengembalian'];

const COLUMNS = [
    { key: 'kode', label: 'Kode', placeholder: 'Kode' },
    { key: 'nama', label: 'Nama Aset', placeholder: 'Nama' },
    { key: 'kategori', label: 'Kategori', placeholder: 'Kategori' },
    { key: 'jumlah', label: 'Jumlah', placeholder: 'Total' },
    { key: 'jumlah_tersedia', label: 'Tersedia', placeholder: 'Tersedia' },
    { key: 'satuan', label: 'Satuan', placeholder: 'Satuan' },
    { key: 'lokasi', label: 'Lokasi', placeholder: 'Lokasi' },
    { key: 'kondisi', label: 'Kondisi', placeholder: 'Kondisi' },
    { key: 'status', label: 'Status' },
    { key: 'jadwal_pengecekan', label: 'Jadwal Cek', placeholder: 'Jadwal' },
    { key: 'pengecekan_terakhir', label: 'Cek Terakhir', placeholder: 'dd/mm/yyyy' },
    { key: 'pemakai_terakhir', label: 'Pemakai Terakhir', placeholder: 'Nama' }
];

const SEARCH_FIELDS = [
    'kode', 'nama', 'kategori', 'satuan', 'lokasi', 'kondisi',
    'status', 'jadwal_pengecekan', 'pemakai_terakhir', 'catatan'
];

const LIST_OPTIONS = {
    statuses: STATUSES,
    sort: 'nama',
    dir: 'asc',
    sequelize,
    dateField: 'pengecekan_terakhir',
    numericFields: ['jumlah', 'jumlah_tersedia'],
    searchFields: SEARCH_FIELDS
};

const uploadDir = path.join(__dirname, '..', 'public', 'uploads', 'aset-kantor');

const storage = multer.diskStorage({
    destination(req, file, cb) {
        if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
        cb(null, uploadDir);
    },
    filename(req, file, cb) {
        const ext = path.extname(file.originalname).toLowerCase();
        const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, 'aset-' + unique + ext);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter(req, file, cb) {
        if (!file.originalname.match(/\.(jpg|jpeg|png|gif|webp)$/i)) {
            return cb(new Error('Hanya file gambar (JPG, PNG, GIF, WEBP) yang diperbolehkan!'));
        }
        cb(null, true);
    }
});

function handleUpload(req, res, next) {
    upload.single('foto')(req, res, (error) => {
        if (!error) return next();
        req.flash('error_msg', error.message || 'Gagal mengunggah foto');
        const id = Number(req.params.id);
        if (req.method === 'POST' && id) return res.redirect(`${BASE}/${id}/edit`);
        if (req.method === 'POST') return res.redirect(`${BASE}/create`);
        return res.redirect(`${BASE}/${req.params.id}/edit`);
    });
}

function removePhoto(filename) {
    if (!filename) return;
    const filePath = path.join(uploadDir, path.basename(filename));
    if (fs.existsSync(filePath)) {
        try {
            fs.unlinkSync(filePath);
        } catch (error) {
            console.error('Gagal menghapus foto aset:', error);
        }
    }
}

function textOrNull(value) {
    const trimmed = String(value == null ? '' : value).trim();
    return trimmed || null;
}

function normalizeDate(value, fallback = null) {
    const text = String(value == null ? '' : value).trim();
    if (!text) return fallback;
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
    return fallback;
}

function assetPayload(body) {
    const status = STATUSES.includes(body.status) ? body.status : 'Tersedia';
    const kondisi = KONDISI.includes(body.kondisi) ? body.kondisi : null;
    const jadwal = JADWAL.includes(body.jadwal_pengecekan) ? body.jadwal_pengecekan : null;
    const jumlah = parseInt(body.jumlah, 10);
    return {
        nama: textOrNull(body.nama),
        kategori: textOrNull(body.kategori),
        jumlah,
        satuan: textOrNull(body.satuan),
        lokasi: textOrNull(body.lokasi),
        kondisi,
        status,
        jadwal_pengecekan: jadwal,
        pemakai_terakhir: textOrNull(body.pemakai_terakhir),
        tanggal_pemakai_terakhir: normalizeDate(body.tanggal_pemakai_terakhir),
        catatan: textOrNull(body.catatan)
    };
}

function validateAssetPayload(payload) {
    if (!payload.nama) return 'Nama aset wajib diisi';
    if (!Number.isFinite(payload.jumlah) || payload.jumlah < 1) return 'Jumlah harus berupa angka minimal 1';
    return null;
}

function computeTersedia(existing, status, jumlah) {
    if (status === 'Perbaikan' || status === 'Hilang') return 0;
    if (status === 'Dipinjam') {
        if (existing && existing.status === 'Dipinjam') {
            const borrowed = Math.max(Number(existing.jumlah || 0) - Number(existing.jumlah_tersedia || 0), 0);
            return Math.max(jumlah - borrowed, 0);
        }
        return 0;
    }
    return jumlah;
}

function checkInfo(row) {
    const days = JADWAL_HARI[row.jadwal_pengecekan];
    if (!days) return { scheduled: false, due: false, next: null };
    if (!row.pengecekan_terakhir) {
        return { scheduled: true, due: true, next: null };
    }
    const next = moment(row.pengecekan_terakhir).add(days, 'days');
    return {
        scheduled: true,
        due: next.isSameOrBefore(moment(), 'day'),
        next: next.format('YYYY-MM-DD')
    };
}

function transaksiPayload(body) {
    const tanggal = normalizeDate(body.tanggal, moment().format('YYYY-MM-DD'));
    const jenis = String(body.jenis || '').trim();
    const jumlah = parseInt(body.jumlah, 10);
    const pemakai = textOrNull(body.pemakai);
    const keterangan = textOrNull(body.keterangan);
    if (!JENIS_TRANSAKSI.includes(jenis)) throw new Error('Jenis transaksi tidak valid');
    if (!Number.isFinite(jumlah) || jumlah < 1) throw new Error('Jumlah transaksi harus minimal 1');
    if (!pemakai) throw new Error('Nama pemakai/peminjam wajib diisi');
    return { tanggal, jenis, jumlah, pemakai, keterangan };
}

function applyTransaksiToStock(total, rows) {
    const ordered = [...rows].sort((a, b) => {
        const ta = String(a.tanggal || '');
        const tb = String(b.tanggal || '');
        if (ta !== tb) return ta < tb ? -1 : 1;
        return Number(a.id || 0) - Number(b.id || 0);
    });
    let tersedia = total;
    for (const item of ordered) {
        const jumlah = Number(item.jumlah) || 0;
        if (item.jenis === 'Pengembalian') {
            tersedia += jumlah;
            if (tersedia > total) {
                throw new Error('Jumlah pengembalian melebihi jumlah aset');
            }
        } else {
            if (jumlah > tersedia) {
                throw new Error(`Stok tersedia tidak mencukupi (tersedia ${tersedia})`);
            }
            tersedia -= jumlah;
        }
    }
    return tersedia;
}

async function recalcAssetAfterTransaksi(aset, transaction) {
    const rows = await AsetKantorTransaksi.findAll({
        where: { aset_id: aset.id },
        order: [['tanggal', 'ASC'], ['id', 'ASC']],
        transaction
    });
    const total = Number(aset.jumlah) || 0;
    let tersedia = applyTransaksiToStock(total, rows);
    const last = rows.length ? rows[rows.length - 1] : null;
    let status = tersedia < total ? 'Dipinjam' : 'Tersedia';
    if (aset.status === 'Perbaikan' || aset.status === 'Hilang') {
        status = aset.status;
        tersedia = 0;
    }
    await aset.update({
        jumlah_tersedia: tersedia,
        status,
        pemakai_terakhir: last ? last.pemakai : null,
        tanggal_pemakai_terakhir: last ? last.tanggal : null
    }, { transaction });
}

async function recalcAssetAfterPengecekan(aset, transaction) {
    const last = await AsetKantorPengecekan.findOne({
        where: { aset_id: aset.id },
        order: [['tanggal', 'DESC'], ['id', 'DESC']],
        transaction
    });
    const update = { pengecekan_terakhir: last ? last.tanggal : null };
    if (last && last.kondisi) update.kondisi = last.kondisi;
    await aset.update(update, { transaction });
}

function listOrder(state) {
    const dir = state.sorting ? state.dir : 'ASC';
    const key = state.sorting ? state.sortKey : 'nama';
    return [[key, dir], ['id', 'DESC']];
}

async function suggestions() {
    const rows = await AsetKantor.findAll({
        attributes: ['kategori', 'lokasi', 'satuan', 'pemakai_terakhir'],
        raw: true
    });
    const unique = (key, extras = []) => [...new Set([
        ...extras,
        ...rows.map((row) => row[key]).filter(Boolean)
    ])].sort((a, b) => String(a).localeCompare(String(b)));
    return {
        kategori: unique('kategori', ['Peralatan', 'Wearpack', 'Tangga', 'Elektronik', 'Furniture', 'Lainnya']),
        lokasi: unique('lokasi', ['Kantor', 'Gudang', 'Lapangan']),
        satuan: unique('satuan', ['Unit', 'Pcs', 'Buah', 'Set']),
        pemakai: unique('pemakai_terakhir')
    };
}

async function findAsset(id) {
    const parsed = Number(id);
    if (!Number.isInteger(parsed) || parsed < 1) return null;
    return AsetKantor.findByPk(parsed);
}

router.get('/export', async (req, res) => {
    try {
        const state = readList(req.query, COLUMNS, LIST_OPTIONS);
        const data = await AsetKantor.findAll({
            where: buildWhere(state, LIST_OPTIONS),
            order: listOrder(state)
        });

        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet('Aset Kantor');
        sheet.columns = [
            { header: 'KODE', key: 'kode', width: 14 },
            { header: 'NAMA ASET', key: 'nama', width: 32 },
            { header: 'KATEGORI', key: 'kategori', width: 18 },
            { header: 'JUMLAH', key: 'jumlah', width: 10 },
            { header: 'TERSEDIA', key: 'jumlah_tersedia', width: 10 },
            { header: 'SATUAN', key: 'satuan', width: 12 },
            { header: 'LOKASI', key: 'lokasi', width: 22 },
            { header: 'KONDISI', key: 'kondisi', width: 16 },
            { header: 'STATUS', key: 'status', width: 14 },
            { header: 'JADWAL PENGECEKAN', key: 'jadwal_pengecekan', width: 20 },
            { header: 'PENGECEKAN TERAKHIR', key: 'pengecekan_terakhir', width: 20 },
            { header: 'PEMAKAI TERAKHIR', key: 'pemakai_terakhir', width: 24 },
            { header: 'TANGGAL PEMAKAI TERAKHIR', key: 'tanggal_pemakai_terakhir', width: 24 },
            { header: 'CATATAN', key: 'catatan', width: 50 }
        ];
        sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
        sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } };

        data.forEach((item) => {
            sheet.addRow({
                kode: item.kode || '',
                nama: item.nama || '',
                kategori: item.kategori || '',
                jumlah: item.jumlah || 0,
                jumlah_tersedia: item.jumlah_tersedia || 0,
                satuan: item.satuan || '',
                lokasi: item.lokasi || '',
                kondisi: item.kondisi || '',
                status: item.status || '',
                jadwal_pengecekan: item.jadwal_pengecekan || '',
                pengecekan_terakhir: item.pengecekan_terakhir ? moment(item.pengecekan_terakhir).format('DD/MM/YYYY') : '',
                pemakai_terakhir: item.pemakai_terakhir || '',
                tanggal_pemakai_terakhir: item.tanggal_pemakai_terakhir ? moment(item.tanggal_pemakai_terakhir).format('DD/MM/YYYY') : '',
                catatan: item.catatan || ''
            });
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=Aset_Kantor_${new Date().toISOString().slice(0, 10)}.xlsx`);
        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        console.error('Export Aset Kantor Error:', error);
        req.flash('error_msg', 'Gagal export data');
        res.redirect(BASE);
    }
});

router.get('/', async (req, res) => {
    try {
        const state = readList(req.query, COLUMNS, LIST_OPTIONS);
        const { rows } = await paginate(AsetKantor, req, {
            where: buildWhere(state, LIST_OPTIONS),
            order: listOrder(state)
        });

        const allAssets = await AsetKantor.findAll({
            attributes: ['id', 'jumlah', 'jumlah_tersedia', 'status', 'jadwal_pengecekan', 'pengecekan_terakhir'],
            raw: true
        });
        const dueIds = new Set(allAssets.filter((asset) => checkInfo(asset).due).map((asset) => asset.id));
        const stats = {
            totalJenis: allAssets.length,
            totalUnit: allAssets.reduce((sum, asset) => sum + (Number(asset.jumlah) || 0), 0),
            tersediaUnit: allAssets.reduce((sum, asset) => sum + (Number(asset.jumlah_tersedia) || 0), 0),
            dipinjamUnit: allAssets.reduce((sum, asset) => {
                if (asset.status === 'Perbaikan' || asset.status === 'Hilang') return sum;
                return sum + Math.max((Number(asset.jumlah) || 0) - (Number(asset.jumlah_tersedia) || 0), 0);
            }, 0),
            perbaikan: allAssets.filter((asset) => asset.status === 'Perbaikan').length,
            hilang: allAssets.filter((asset) => asset.status === 'Hilang').length,
            perluDicek: dueIds.size
        };

        res.render('aset-kantor/index', {
            title: 'Aset Kantor - SIMPELL',
            data: rows,
            search: state.search,
            status: state.status,
            statuses: STATUSES,
            filters: state.filters,
            sort: state.sorting ? state.sortKey : '',
            dir: state.sorting ? state.dir.toLowerCase() : '',
            columns: columnMeta(BASE, state, COLUMNS),
            exportHref: listHref(BASE + '/export', state),
            stats,
            dueIds,
            checkInfo
        });
    } catch (error) {
        console.error('Aset Kantor List Error:', error);
        req.flash('error_msg', 'Gagal memuat data Aset Kantor');
        res.redirect('/dashboard');
    }
});

router.get('/create', isEditor, async (req, res) => {
    const lists = await suggestions();
    res.render('aset-kantor/form', {
        title: 'Tambah Aset Kantor - SIMPELL',
        data: null,
        ...lists,
        statuses: STATUSES,
        kondisiList: KONDISI,
        jadwalList: JADWAL
    });
});

router.post('/', isEditor, handleUpload, async (req, res) => {
    try {
        const payload = assetPayload(req.body);
        const validationError = validateAssetPayload(payload);
        if (validationError) {
            if (req.file) removePhoto(req.file.filename);
            req.flash('error_msg', validationError);
            return res.redirect(`${BASE}/create`);
        }
        payload.kode = null;
        payload.jumlah_tersedia = computeTersedia(null, payload.status, payload.jumlah);
        payload.foto = req.file ? req.file.filename : null;

        const created = await AsetKantor.create(payload);
        await created.update({ kode: `AK-${String(created.id).padStart(4, '0')}` });
        await logActivity(req, 'CREATE', `Menambah Aset Kantor: ${created.nama} (${created.kode})`, 'aset_kantor', created.id);
        req.flash('success_msg', 'Aset Kantor berhasil ditambahkan');
        res.redirect(`${BASE}/${created.id}`);
    } catch (error) {
        console.error('Create Aset Kantor Error:', error);
        if (req.file) removePhoto(req.file.filename);
        req.flash('error_msg', 'Gagal menambahkan Aset Kantor: ' + error.message);
        res.redirect(`${BASE}/create`);
    }
});

router.get('/:id/edit', isEditor, async (req, res) => {
    const data = await findAsset(req.params.id);
    if (!data) {
        req.flash('error_msg', 'Data tidak ditemukan');
        return res.redirect(BASE);
    }
    const lists = await suggestions();
    res.render('aset-kantor/form', {
        title: 'Edit Aset Kantor - SIMPELL',
        data,
        ...lists,
        statuses: STATUSES,
        kondisiList: KONDISI,
        jadwalList: JADWAL
    });
});

router.get('/:id', async (req, res) => {
    const data = await findAsset(req.params.id);
    if (!data) {
        req.flash('error_msg', 'Data tidak ditemukan');
        return res.redirect(BASE);
    }
    const [transaksi, pengecekan, lists] = await Promise.all([
        AsetKantorTransaksi.findAll({
            where: { aset_id: data.id },
            order: [['tanggal', 'DESC'], ['id', 'DESC']]
        }),
        AsetKantorPengecekan.findAll({
            where: { aset_id: data.id },
            order: [['tanggal', 'DESC'], ['id', 'DESC']]
        }),
        suggestions()
    ]);
    res.render('aset-kantor/detail', {
        title: `Detail ${data.nama} - SIMPELL`,
        data,
        transaksi,
        pengecekan,
        ...lists,
        kondisiList: KONDISI,
        jenisTransaksi: JENIS_TRANSAKSI,
        checkInfo
    });
});

router.put('/:id', isEditor, handleUpload, async (req, res) => {
    const data = await findAsset(req.params.id);
    if (!data) {
        if (req.file) removePhoto(req.file.filename);
        req.flash('error_msg', 'Data tidak ditemukan');
        return res.redirect(BASE);
    }
    try {
        const payload = assetPayload(req.body);
        const validationError = validateAssetPayload(payload);
        if (validationError) {
            if (req.file) removePhoto(req.file.filename);
            req.flash('error_msg', validationError);
            return res.redirect(`${BASE}/${data.id}/edit`);
        }
        payload.jumlah_tersedia = computeTersedia(data, payload.status, payload.jumlah);

        const oldFoto = data.foto;
        if (req.file) {
            payload.foto = req.file.filename;
        } else if (req.body.hapus_foto === '1') {
            payload.foto = null;
        }

        await data.update(payload);
        if ((req.file || req.body.hapus_foto === '1') && oldFoto && oldFoto !== data.foto) {
            removePhoto(oldFoto);
        }
        await logActivity(req, 'UPDATE', `Mengubah Aset Kantor: ${data.nama} (${data.kode || data.id})`, 'aset_kantor', data.id);
        req.flash('success_msg', 'Aset Kantor berhasil diperbarui');
        res.redirect(`${BASE}/${data.id}`);
    } catch (error) {
        console.error('Update Aset Kantor Error:', error);
        if (req.file) removePhoto(req.file.filename);
        req.flash('error_msg', 'Gagal memperbarui Aset Kantor: ' + error.message);
        res.redirect(`${BASE}/${data.id}/edit`);
    }
});

router.delete('/:id', isEditor, async (req, res) => {
    try {
        const data = await findAsset(req.params.id);
        if (data) {
            const foto = data.foto;
            await AsetKantorTransaksi.destroy({ where: { aset_id: data.id } });
            await AsetKantorPengecekan.destroy({ where: { aset_id: data.id } });
            await logActivity(req, 'DELETE', `Menghapus Aset Kantor: ${data.nama} (${data.kode || data.id})`, 'aset_kantor', data.id);
            await data.destroy();
            removePhoto(foto);
        }
        req.flash('success_msg', 'Aset Kantor berhasil dihapus');
    } catch (error) {
        console.error('Delete Aset Kantor Error:', error);
        req.flash('error_msg', 'Gagal menghapus Aset Kantor');
    }
    res.redirect(BASE);
});

router.post('/:id/transaksi', isEditor, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        req.flash('error_msg', 'Data tidak ditemukan');
        return res.redirect(BASE);
    }
    try {
        const payload = transaksiPayload(req.body);

        await sequelize.transaction(async (transaction) => {
            const aset = await AsetKantor.findByPk(id, {
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!aset) throw new Error('Aset tidak ditemukan');
            if (aset.status === 'Perbaikan' || aset.status === 'Hilang') {
                throw new Error(`Aset sedang dalam status ${aset.status}, transaksi tidak dapat dicatat`);
            }

            await AsetKantorTransaksi.create({
                aset_id: id,
                ...payload
            }, { transaction });

            await recalcAssetAfterTransaksi(aset, transaction);
        });

        await logActivity(req, 'CREATE', `Mencatat ${payload.jenis} Aset Kantor #${id}`, 'aset_kantor_transaksi', id);
        req.flash('success_msg', `Transaksi ${payload.jenis} berhasil dicatat`);
        res.redirect(`${BASE}/${id}`);
    } catch (error) {
        console.error('Transaksi Aset Kantor Error:', error);
        req.flash('error_msg', error.message || 'Gagal mencatat transaksi');
        res.redirect(`${BASE}/${id}`);
    }
});

router.get('/:id/transaksi/:trxId/edit', isEditor, async (req, res) => {
    const data = await findAsset(req.params.id);
    const item = data ? await AsetKantorTransaksi.findOne({
        where: { id: req.params.trxId, aset_id: data.id }
    }) : null;
    if (!data || !item) {
        req.flash('error_msg', 'Transaksi tidak ditemukan');
        return res.redirect(data ? `${BASE}/${data.id}` : BASE);
    }
    const { pemakai } = await suggestions();
    res.render('aset-kantor/transaksi-edit', {
        title: `Edit Transaksi ${data.nama} - SIMPELL`,
        data,
        item,
        jenisTransaksi: JENIS_TRANSAKSI,
        pemakai
    });
});

router.put('/:id/transaksi/:trxId', isEditor, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        req.flash('error_msg', 'Data tidak ditemukan');
        return res.redirect(BASE);
    }
    try {
        const payload = transaksiPayload(req.body);
        await sequelize.transaction(async (transaction) => {
            const aset = await AsetKantor.findByPk(id, {
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!aset) throw new Error('Aset tidak ditemukan');
            if (aset.status === 'Perbaikan' || aset.status === 'Hilang') {
                throw new Error(`Aset sedang dalam status ${aset.status}, transaksi tidak dapat diubah`);
            }
            const item = await AsetKantorTransaksi.findOne({
                where: { id: req.params.trxId, aset_id: id },
                transaction
            });
            if (!item) throw new Error('Transaksi tidak ditemukan');
            await item.update(payload, { transaction });
            await recalcAssetAfterTransaksi(aset, transaction);
        });
        await logActivity(req, 'UPDATE', `Mengubah transaksi Aset Kantor #${id}`, 'aset_kantor_transaksi', id);
        req.flash('success_msg', 'Transaksi berhasil diperbarui');
    } catch (error) {
        console.error('Update Transaksi Aset Kantor Error:', error);
        req.flash('error_msg', error.message || 'Gagal memperbarui transaksi');
    }
    res.redirect(`${BASE}/${id}`);
});

router.delete('/:id/transaksi/:trxId', isEditor, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        req.flash('error_msg', 'Data tidak ditemukan');
        return res.redirect(BASE);
    }
    try {
        await sequelize.transaction(async (transaction) => {
            const aset = await AsetKantor.findByPk(id, {
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!aset) throw new Error('Aset tidak ditemukan');
            const item = await AsetKantorTransaksi.findOne({
                where: { id: req.params.trxId, aset_id: id },
                transaction
            });
            if (!item) throw new Error('Transaksi tidak ditemukan');
            await item.destroy({ transaction });
            await recalcAssetAfterTransaksi(aset, transaction);
        });
        await logActivity(req, 'DELETE', `Menghapus transaksi Aset Kantor #${id}`, 'aset_kantor_transaksi', id);
        req.flash('success_msg', 'Transaksi berhasil dihapus');
    } catch (error) {
        console.error('Delete Transaksi Aset Kantor Error:', error);
        req.flash('error_msg', error.message || 'Gagal menghapus transaksi');
    }
    res.redirect(`${BASE}/${id}`);
});

router.post('/:id/pengecekan', isEditor, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        req.flash('error_msg', 'Data tidak ditemukan');
        return res.redirect(BASE);
    }
    try {
        const tanggal = normalizeDate(req.body.tanggal, moment().format('YYYY-MM-DD'));
        const jumlahFisik = parseInt(req.body.jumlah_fisik, 10);
        const kondisi = KONDISI.includes(req.body.kondisi) ? req.body.kondisi : null;
        const petugas = textOrNull(req.body.petugas) || (req.session.user && req.session.user.nama) || null;
        const catatan = textOrNull(req.body.catatan);

        if (!Number.isFinite(jumlahFisik) || jumlahFisik < 0) {
            throw new Error('Jumlah fisik harus berupa angka minimal 0');
        }

        await sequelize.transaction(async (transaction) => {
            const aset = await AsetKantor.findByPk(id, {
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!aset) throw new Error('Aset tidak ditemukan');

            const jumlahSistem = Number(aset.jumlah) || 0;
            const selisih = jumlahFisik - jumlahSistem;
            const status = selisih === 0 ? 'Sesuai' : 'Selisih';

            await AsetKantorPengecekan.create({
                aset_id: id,
                tanggal,
                jumlah_sistem: jumlahSistem,
                jumlah_fisik: jumlahFisik,
                selisih,
                kondisi: kondisi || aset.kondisi,
                status,
                petugas,
                catatan
            }, { transaction });

            await recalcAssetAfterPengecekan(aset, transaction);
        });

        await logActivity(req, 'CREATE', `Mencatat pengecekan Aset Kantor #${id}`, 'aset_kantor_pengecekan', id);
        req.flash('success_msg', 'Hasil pengecekan berhasil dicatat');
        res.redirect(`${BASE}/${id}`);
    } catch (error) {
        console.error('Pengecekan Aset Kantor Error:', error);
        req.flash('error_msg', error.message || 'Gagal mencatat pengecekan');
        res.redirect(`${BASE}/${id}`);
    }
});

router.get('/:id/pengecekan/:cekId/edit', isEditor, async (req, res) => {
    const data = await findAsset(req.params.id);
    const item = data ? await AsetKantorPengecekan.findOne({
        where: { id: req.params.cekId, aset_id: data.id }
    }) : null;
    if (!data || !item) {
        req.flash('error_msg', 'Pengecekan tidak ditemukan');
        return res.redirect(data ? `${BASE}/${data.id}` : BASE);
    }
    res.render('aset-kantor/pengecekan-edit', {
        title: `Edit Pengecekan ${data.nama} - SIMPELL`,
        data,
        item,
        kondisiList: KONDISI
    });
});

router.put('/:id/pengecekan/:cekId', isEditor, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        req.flash('error_msg', 'Data tidak ditemukan');
        return res.redirect(BASE);
    }
    try {
        const tanggal = normalizeDate(req.body.tanggal, moment().format('YYYY-MM-DD'));
        const jumlahFisik = parseInt(req.body.jumlah_fisik, 10);
        const kondisi = KONDISI.includes(req.body.kondisi) ? req.body.kondisi : null;
        const petugas = textOrNull(req.body.petugas);
        const catatan = textOrNull(req.body.catatan);
        if (!Number.isFinite(jumlahFisik) || jumlahFisik < 0) {
            throw new Error('Jumlah fisik harus berupa angka minimal 0');
        }

        await sequelize.transaction(async (transaction) => {
            const aset = await AsetKantor.findByPk(id, {
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!aset) throw new Error('Aset tidak ditemukan');
            const item = await AsetKantorPengecekan.findOne({
                where: { id: req.params.cekId, aset_id: id },
                transaction
            });
            if (!item) throw new Error('Pengecekan tidak ditemukan');
            const jumlahSistem = Number(item.jumlah_sistem) || 0;
            const selisih = jumlahFisik - jumlahSistem;
            await item.update({
                tanggal,
                jumlah_fisik: jumlahFisik,
                selisih,
                kondisi: kondisi || aset.kondisi,
                status: selisih === 0 ? 'Sesuai' : 'Selisih',
                petugas,
                catatan
            }, { transaction });
            await recalcAssetAfterPengecekan(aset, transaction);
        });
        await logActivity(req, 'UPDATE', `Mengubah pengecekan Aset Kantor #${id}`, 'aset_kantor_pengecekan', id);
        req.flash('success_msg', 'Pengecekan berhasil diperbarui');
    } catch (error) {
        console.error('Update Pengecekan Aset Kantor Error:', error);
        req.flash('error_msg', error.message || 'Gagal memperbarui pengecekan');
    }
    res.redirect(`${BASE}/${id}`);
});

router.delete('/:id/pengecekan/:cekId', isEditor, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        req.flash('error_msg', 'Data tidak ditemukan');
        return res.redirect(BASE);
    }
    try {
        await sequelize.transaction(async (transaction) => {
            const aset = await AsetKantor.findByPk(id, {
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!aset) throw new Error('Aset tidak ditemukan');
            const item = await AsetKantorPengecekan.findOne({
                where: { id: req.params.cekId, aset_id: id },
                transaction
            });
            if (!item) throw new Error('Pengecekan tidak ditemukan');
            await item.destroy({ transaction });
            await recalcAssetAfterPengecekan(aset, transaction);
        });
        await logActivity(req, 'DELETE', `Menghapus pengecekan Aset Kantor #${id}`, 'aset_kantor_pengecekan', id);
        req.flash('success_msg', 'Pengecekan berhasil dihapus');
    } catch (error) {
        console.error('Delete Pengecekan Aset Kantor Error:', error);
        req.flash('error_msg', error.message || 'Gagal menghapus pengecekan');
    }
    res.redirect(`${BASE}/${id}`);
});

module.exports = router;
