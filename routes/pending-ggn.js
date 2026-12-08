const express = require('express');
const router = express.Router();
const { PendingGgn, Pelanggan } = require('../models');
const { isEditor } = require('../middleware/auth');
const sequelize = require('../config/database');
const { readList, buildWhere, columnMeta, listHref } = require('../utils/listState');

const STATUSES = ['Pending', 'Progress', 'Done', 'Cancelled'];
const BASE = '/pending-ggn';
const COLUMNS = [
    { key: 'tanggal', label: 'Tanggal' },
    { key: 'no_ticket', label: 'No Ticket' },
    { key: 'no_jaringan', label: 'No Jaringan' },
    { key: 'customer', label: 'Customer' },
    { key: 'rincian', label: 'Rincian' },
    { key: 'akses', label: 'Akses' },
    { key: 'pj', label: 'PJ' },
    { key: 'status', label: 'Status' },
    { key: 'keterangan', label: 'Keterangan' }
];
const LIST_OPTIONS = {
    statuses: STATUSES,
    sort: 'tanggal',
    dir: 'desc',
    sequelize,
    dateField: 'tanggal',
    searchFields: ['no_ticket', 'no_jaringan', 'customer'],
    fieldMap: {
        no_jaringan: '$pelanggan.no_jaringan$',
        customer: '$pelanggan.nama_pelanggan$'
    }
};

function listOrder(state) {
    const dir = state.sorting ? state.dir : 'DESC';
    const key = state.sorting ? state.sortKey : 'tanggal';
    if (key === 'no_jaringan') return [[{ model: Pelanggan, as: 'pelanggan' }, 'no_jaringan', dir], ['id', 'DESC']];
    if (key === 'customer') return [[{ model: Pelanggan, as: 'pelanggan' }, 'nama_pelanggan', dir], ['id', 'DESC']];
    return [[key, dir], ['id', 'DESC']];
}

function blankCoord(value) {
    if (value === undefined || value === null) return null;
    const text = String(value).trim();
    return text === '' ? null : text;
}
const AKSES_TYPES = ['FO', 'VSAT Starlink', 'M2M', 'VSAT TDMA', 'SCPC'];

const ExcelJS = require('exceljs');
const moment = require('moment'); // Ensure moment is available or use native Date
const { paginate } = require('../utils/paginate');

router.get('/export', async (req, res) => {
    try {
        const state = readList(req.query, COLUMNS, LIST_OPTIONS);
        const data = await PendingGgn.findAll({
            where: buildWhere(state, LIST_OPTIONS),
            order: listOrder(state),
            include: [{ model: Pelanggan, as: 'pelanggan' }],
            subQuery: false
        });

        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet('Pending GGN');

        sheet.columns = [
            { header: 'Tanggal', key: 'tanggal', width: 15 },
            { header: 'No Ticket', key: 'no_ticket', width: 20 },
            { header: 'No Jaringan', key: 'no_jaringan', width: 20 },
            { header: 'Customer', key: 'customer', width: 30 },
            { header: 'Rincian', key: 'rincian', width: 40 },
            { header: 'Akses', key: 'akses', width: 15 },
            { header: 'PJ', key: 'pj', width: 20 },
            { header: 'Status', key: 'status', width: 15 },
            { header: 'Keterangan', key: 'keterangan', width: 40 }
        ];

        // Header style
        sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
        sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } };

        data.forEach(item => {
            sheet.addRow({
                tanggal: item.tanggal ? new Date(item.tanggal).toLocaleDateString('id-ID') : '-',
                no_ticket: item.no_ticket || '-',
                no_jaringan: item.pelanggan ? item.pelanggan.no_jaringan : '-',
                customer: item.pelanggan ? item.pelanggan.nama_pelanggan : '-',
                akses: item.akses || '-',
                rincian: item.rincian || '-',
                status: item.status || '-',
                keterangan: item.keterangan || '-',
                pj: item.pj || '-'
            });
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=Pending_GGN_' + new Date().toISOString().slice(0, 10) + '.xlsx');

        await workbook.xlsx.write(res);
        res.end();

    } catch (error) {
        console.error('Export Error:', error);
        req.flash('error_msg', 'Gagal export data');
        res.redirect('/pending-ggn');
    }
});

router.get('/', async (req, res) => {
    try {
        const state = readList(req.query, COLUMNS, LIST_OPTIONS);
        const { rows, pagination } = await paginate(PendingGgn, req, {
            where: buildWhere(state, LIST_OPTIONS),
            order: listOrder(state),
            include: [{ model: Pelanggan, as: 'pelanggan' }],
            subQuery: false
        });
        res.render('pending-ggn/index', {
            title: 'Pending GGN & PM - SIMPELL',
            data: rows,
            pagination,
            search: state.search,
            status: state.status,
            statuses: STATUSES,
            filters: state.filters,
            sort: state.sorting ? state.sortKey : '',
            dir: state.sorting ? state.dir.toLowerCase() : '',
            columns: columnMeta(BASE, state, COLUMNS),
            exportHref: listHref(BASE + '/export', state)
        });
    } catch (error) { req.flash('error_msg', 'Gagal memuat data'); res.redirect('/'); }
});

router.get('/create', isEditor, async (req, res) => {
    const cases = await PendingGgn.findAll({ attributes: ['case_type'], group: ['case_type'], raw: true });
    const dbAkses = await PendingGgn.findAll({ attributes: ['akses'], group: ['akses'], raw: true });
    const allAkses = [...new Set([...AKSES_TYPES, ...dbAkses.map(a => a.akses).filter(Boolean)])].sort();
    const pelangganList = await Pelanggan.findAll({
        attributes: ['id', 'no_jaringan', 'nama_pelanggan'],
        order: [['nama_pelanggan', 'ASC']]
    });

    res.render('pending-ggn/form', {
        title: 'Tambah Pending GGN - SIMPELL',
        data: null,
        caseTypes: cases.map(c => c.case_type).filter(Boolean),
        statuses: STATUSES,
        aksesTypes: allAkses,
        pelangganList
    });
});

router.post('/', isEditor, async (req, res) => {
    try {
        const payload = {
            ...req.body,
            pelanggan_id: req.body.pelanggan_id || null,
            latitude: blankCoord(req.body.latitude),
            longitude: blankCoord(req.body.longitude)
        };

        if (payload.pelanggan_id === '') payload.pelanggan_id = null;

        await PendingGgn.create(payload);
        req.flash('success_msg', 'Data berhasil ditambahkan');
        res.redirect('/pending-ggn');
    } catch (error) {
        console.error('Create Pending GGN Error:', error);
        req.flash('error_msg', 'Gagal menambahkan data: ' + error.message);
        res.redirect('/pending-ggn/create');
    }
});

router.get('/:id/edit', isEditor, async (req, res) => {
    try {
        const data = await PendingGgn.findByPk(req.params.id, {
            include: [{ model: Pelanggan, as: 'pelanggan' }]
        });
        if (!data) { req.flash('error_msg', 'Data tidak ditemukan'); return res.redirect('/pending-ggn'); }

        const cases = await PendingGgn.findAll({ attributes: ['case_type'], group: ['case_type'], raw: true });
        const dbAkses = await PendingGgn.findAll({ attributes: ['akses'], group: ['akses'], raw: true });
        const allAkses = [...new Set([...AKSES_TYPES, ...dbAkses.map(a => a.akses).filter(Boolean)])].sort();
        const pelangganList = await Pelanggan.findAll({
            attributes: ['id', 'no_jaringan', 'nama_pelanggan'],
            order: [['nama_pelanggan', 'ASC']]
        });

        res.render('pending-ggn/form', {
            title: 'Edit Pending GGN - SIMPELL',
            data,
            caseTypes: cases.map(c => c.case_type).filter(Boolean),
            statuses: STATUSES,
            aksesTypes: allAkses,
            statuses: STATUSES,
            aksesTypes: allAkses,
            pelangganList,
            returnUrl: req.query.return_url
        });

    } catch (error) { res.redirect('/pending-ggn'); }
});

router.get('/:id', async (req, res) => {
    try {
        const data = await PendingGgn.findByPk(req.params.id, {
            include: [{ model: Pelanggan, as: 'pelanggan' }]
        });
        if (!data) { req.flash('error_msg', 'Data tidak ditemukan'); return res.redirect('/pending-ggn'); }

        const cases = await PendingGgn.findAll({ attributes: ['case_type'], group: ['case_type'], raw: true });
        const dbAkses = await PendingGgn.findAll({ attributes: ['akses'], group: ['akses'], raw: true });
        const allAkses = [...new Set([...AKSES_TYPES, ...dbAkses.map(a => a.akses).filter(Boolean)])].sort();
        const pelangganList = await Pelanggan.findAll({
            attributes: ['id', 'no_jaringan', 'nama_pelanggan'],
            order: [['nama_pelanggan', 'ASC']]
        });

        res.render('pending-ggn/detail', {
            title: 'Detail Pending GGN - SIMPELL',
            data,
            caseTypes: cases.map(c => c.case_type).filter(Boolean),
            statuses: STATUSES,
            aksesTypes: allAkses,
            pelangganList,
            readonly: true
        });
    } catch (error) { res.redirect('/pending-ggn'); }
});

router.put('/:id', isEditor, async (req, res) => {
    try {
        const payload = {
            ...req.body,
            pelanggan_id: req.body.pelanggan_id || null,
            latitude: blankCoord(req.body.latitude),
            longitude: blankCoord(req.body.longitude)
        };

        if (payload.pelanggan_id === '') payload.pelanggan_id = null;

        await PendingGgn.update(payload, { where: { id: req.params.id } });
        req.flash('success_msg', 'Data berhasil diperbarui');
        req.flash('success_msg', 'Data berhasil diperbarui');
        if (req.query.return_url) {
            return res.redirect(req.query.return_url);
        }
        res.redirect('/pending-ggn');
    } catch (error) {
        console.error('Update Pending GGN Error:', error);
        req.flash('error_msg', 'Gagal memperbarui data: ' + error.message);
        res.redirect(`/pending-ggn/${req.params.id}/edit`);
    }
});

router.delete('/:id', isEditor, async (req, res) => {
    try {
        await PendingGgn.destroy({ where: { id: req.params.id } });
        req.flash('success_msg', 'Data berhasil dihapus');
        if (req.query.return_url) {
            return res.redirect(req.query.return_url);
        }
    }
    catch (error) { req.flash('error_msg', 'Gagal menghapus'); }
    res.redirect('/pending-ggn');
});

module.exports = router;
