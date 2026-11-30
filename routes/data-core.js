const express = require('express');
const { DataCore, DataCoreSector } = require('../models');
const pelangganChoices = require('../utils/pelangganChoices');
const { Op } = require('sequelize');
const { isEditor } = require('../middleware/auth');
const ExcelJS = require('exceljs');
const multer = require('multer');
const { paginate } = require('../utils/paginate');
const importDataCoreWorkbook = require('../utils/importDataCore');

const uploadExcel = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 20 * 1024 * 1024 },
    fileFilter(req, file, callback) {
        const name = (file.originalname || '').toLowerCase();
        if (name.endsWith('.xlsx')) callback(null, true);
        else callback(new Error('File harus berformat .xlsx'));
    }
});

function createDataCoreRouter(options = {}) {
    const router = express.Router();
    const base = options.base || '/data-core';
    const jenis = options.jenis || null;
    const heading = options.heading || 'Data Core';
    const subtitle = options.subtitle || 'Manajemen Data Jaringan dan Sector FO';
    const sectorInclude = {
        model: DataCoreSector,
        as: 'sectors',
        separate: true,
        order: [['id', 'ASC']]
    };

    function scope(extra = {}) {
        return {
            ...extra,
            jenis: jenis || { [Op.is]: null }
        };
    }

    function view(name, extra = {}) {
        return {
            base,
            heading,
            subtitle,
            canImport: Boolean(jenis),
            ...extra
        };
    }

    router.get('/export', async (req, res) => {
        try {
            const { search } = req.query;
            const where = scope();
            if (search) {
                where[Op.or] = [
                    { no_jaringan: { [Op.like]: `%${search}%` } },
                    { nama_lokasi: { [Op.like]: `%${search}%` } }
                ];
            }

            const data = await DataCore.findAll({
                where,
                include: [sectorInclude],
                order: [['createdAt', 'DESC']]
            });

            const workbook = new ExcelJS.Workbook();

            for (const item of data) {
                let sheetName = (item.nama_lokasi || 'Jaringan').replace(/[*?:/[\]]/g, '').substring(0, 31);
                let counter = 1;
                while (workbook.getWorksheet(sheetName)) {
                    sheetName = (item.nama_lokasi || 'Jaringan').substring(0, 28) + ` ${counter++}`;
                }

                const sheet = workbook.addWorksheet(sheetName);
                sheet.mergeCells('A1:B1');
                sheet.getCell('A1').value = 'No Jaringan : ' + (item.no_jaringan || '-');
                sheet.getCell('A1').font = { bold: true, size: 12 };
                sheet.mergeCells('A2:B2');
                sheet.getCell('A2').value = 'Nama Lokasi : ' + (item.nama_lokasi || '-');
                sheet.getCell('A2').font = { bold: true, size: 12 };
                sheet.mergeCells('A3:D3');
                sheet.getRow(4).values = ['No', 'Nama Sector', 'Koordinat', 'Keterangan'];
                sheet.columns = [
                    { key: 'no', width: 5 },
                    { key: 'nama_sector', width: 25 },
                    { key: 'koordinat', width: 30 },
                    { key: 'keterangan', width: 30 }
                ];
                const headerRow = sheet.getRow(4);
                headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
                headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4B5563' } };

                (item.sectors || []).forEach((sector, index) => {
                    const row = sheet.addRow({
                        no: index + 1,
                        nama_sector: sector.nama_sector,
                        koordinat: (sector.latitude && sector.longitude) ? `${sector.latitude}, ${sector.longitude}` : '',
                        keterangan: sector.keterangan || ''
                    });
                    if ((index + 1) % 2 === 0) {
                        row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF9FAFB' } };
                    }
                });
            }

            if (data.length === 0) workbook.addWorksheet('No Data');

            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', 'attachment; filename=' + heading.replace(/\s+/g, '_') + '_' + new Date().toISOString().slice(0, 10) + '.xlsx');
            await workbook.xlsx.write(res);
            res.end();
        } catch (error) {
            console.error('Export Error:', error);
            req.flash('error_msg', 'Gagal export data');
            res.redirect(base);
        }
    });

    if (jenis) {
        router.get('/import', isEditor, (req, res) => {
            res.render('data-core/import', view('import', {
                title: 'Impor ' + heading + ' - SIMPELL'
            }));
        });

        router.post('/import', isEditor, (req, res) => {
            uploadExcel.single('file')(req, res, async (error) => {
                if (error) {
                    req.flash('error_msg', error.message || 'Gagal membaca file');
                    return res.redirect(base + '/import');
                }
                if (!req.file) {
                    req.flash('error_msg', 'Pilih file Excel terlebih dahulu');
                    return res.redirect(base + '/import');
                }
                try {
                    const result = await importDataCoreWorkbook(req.file.buffer);
                    req.flash('success_msg', `Impor selesai. Remote ${result.remote} jaringan baru, Trunk ${result.trunk} jaringan baru. ${result.skipped} jaringan yang sudah ada tidak ditimpa.`);
                    res.redirect(base);
                } catch (importError) {
                    console.error('Import data core error:', importError);
                    req.flash('error_msg', importError.message || 'Gagal impor data core');
                    res.redirect(base + '/import');
                }
            });
        });
    }

    router.get('/', async (req, res) => {
        try {
            const { search } = req.query;
            const where = scope();
            if (search) {
                where[Op.or] = [
                    { no_jaringan: { [Op.like]: `%${search}%` } },
                    { nama_lokasi: { [Op.like]: `%${search}%` } }
                ];
            }

            const { rows, pagination } = await paginate(DataCore, req, {
                where,
                include: [sectorInclude],
                order: [['createdAt', 'DESC']]
            });

            res.render('data-core/index', view('index', {
                title: heading + ' - SIMPELL',
                data: rows,
                pagination,
                search: search || ''
            }));
        } catch (error) {
            console.error('Error:', error);
            req.flash('error_msg', 'Gagal memuat data');
            res.redirect('/');
        }
    });

    router.get('/create', isEditor, async (req, res) => {
        res.render('data-core/form', view('form', {
            title: 'Tambah ' + heading + ' - SIMPELL',
            data: null,
            pelangganList: await pelangganChoices()
        }));
    });

    router.post('/', isEditor, async (req, res) => {
        try {
            await DataCore.create({
                no_jaringan: req.body.no_jaringan,
                nama_lokasi: req.body.nama_lokasi,
                jenis
            });
            req.flash('success_msg', 'Data berhasil ditambahkan');
            res.redirect(base);
        } catch (error) {
            console.error('Error:', error);
            req.flash('error_msg', 'Gagal menambahkan data');
            res.redirect(base + '/create');
        }
    });

    router.get('/:id', async (req, res) => {
        try {
            const data = await DataCore.findOne({
                where: scope({ id: req.params.id }),
                include: [sectorInclude]
            });
            if (!data) {
                req.flash('error_msg', 'Data tidak ditemukan');
                return res.redirect(base);
            }
            res.render('data-core/detail', view('detail', {
                title: `${data.nama_lokasi} - ${heading}`,
                data
            }));
        } catch (error) {
            console.error('Error:', error);
            res.redirect(base);
        }
    });

    router.get('/:id/edit', isEditor, async (req, res) => {
        try {
            const { return_url } = req.query;
            const data = await DataCore.findOne({ where: scope({ id: req.params.id }) });
            if (!data) {
                req.flash('error_msg', 'Data tidak ditemukan');
                return res.redirect(base);
            }
            res.render('data-core/form', view('form', {
                title: 'Edit ' + heading + ' - SIMPELL',
                data,
                return_url: return_url || base,
                pelangganList: await pelangganChoices()
            }));
        } catch (error) {
            res.redirect(base);
        }
    });

    router.put('/:id', isEditor, async (req, res) => {
        try {
            const { return_url } = req.body;
            const [updated] = await DataCore.update({
                no_jaringan: req.body.no_jaringan,
                nama_lokasi: req.body.nama_lokasi
            }, { where: scope({ id: req.params.id }) });
            if (!updated) {
                req.flash('error_msg', 'Data tidak ditemukan');
                return res.redirect(base);
            }
            req.flash('success_msg', 'Data berhasil diperbarui');
            res.redirect(return_url || base);
        } catch (error) {
            console.error('Error:', error);
            res.redirect(`${base}/${req.params.id}/edit`);
        }
    });

    router.delete('/:id', isEditor, async (req, res) => {
        try {
            const data = await DataCore.findOne({ where: scope({ id: req.params.id }) });
            if (data) {
                await DataCoreSector.destroy({ where: { data_core_id: data.id } });
                await data.destroy();
            }
            req.flash('success_msg', 'Data berhasil dihapus');
        } catch (error) {
            req.flash('error_msg', 'Gagal menghapus');
        }
        res.redirect(base);
    });

    router.post('/:id/waypoints', isEditor, async (req, res) => {
        try {
            const { waypoints } = req.body;
            const [updated] = await DataCore.update(
                { waypoints: waypoints || [] },
                { where: scope({ id: req.params.id }) }
            );
            if (!updated) return res.status(404).json({ success: false, message: 'Data tidak ditemukan' });
            res.json({ success: true, message: 'Waypoints berhasil disimpan' });
        } catch (error) {
            console.error('Error saving waypoints:', error);
            res.status(500).json({ success: false, message: 'Gagal menyimpan waypoints' });
        }
    });

    router.get('/:id/sector/create', isEditor, async (req, res) => {
        try {
            const data = await DataCore.findOne({ where: scope({ id: req.params.id }) });
            if (!data) {
                req.flash('error_msg', 'Data tidak ditemukan');
                return res.redirect(base);
            }
            res.render('data-core/sector-form', view('sector-form', {
                title: 'Tambah Sector - ' + heading,
                dataCore: data,
                sector: null
            }));
        } catch (error) {
            res.redirect(base);
        }
    });

    router.post('/:id/sector', isEditor, async (req, res) => {
        try {
            const data = await DataCore.findOne({ where: scope({ id: req.params.id }) });
            if (!data) {
                req.flash('error_msg', 'Data tidak ditemukan');
                return res.redirect(base);
            }
            await DataCoreSector.create({
                data_core_id: data.id,
                nama_sector: req.body.nama_sector,
                latitude: req.body.latitude || null,
                longitude: req.body.longitude || null,
                keterangan: req.body.keterangan
            });
            req.flash('success_msg', 'Sector berhasil ditambahkan');
            res.redirect(`${base}/${data.id}`);
        } catch (error) {
            console.error('Error:', error);
            req.flash('error_msg', 'Gagal menambahkan sector');
            res.redirect(`${base}/${req.params.id}/sector/create`);
        }
    });

    router.get('/:id/sector/:sectorId/edit', isEditor, async (req, res) => {
        try {
            const data = await DataCore.findOne({ where: scope({ id: req.params.id }) });
            const sector = await DataCoreSector.findOne({
                where: { id: req.params.sectorId, data_core_id: req.params.id }
            });
            if (!data || !sector) {
                req.flash('error_msg', 'Data tidak ditemukan');
                return res.redirect(base);
            }
            res.render('data-core/sector-form', view('sector-form', {
                title: 'Edit Sector - ' + heading,
                dataCore: data,
                sector
            }));
        } catch (error) {
            res.redirect(base);
        }
    });

    router.put('/:id/sector/:sectorId', isEditor, async (req, res) => {
        try {
            const data = await DataCore.findOne({ where: scope({ id: req.params.id }) });
            if (!data) return res.redirect(base);
            const [updated] = await DataCoreSector.update({
                nama_sector: req.body.nama_sector,
                latitude: req.body.latitude || null,
                longitude: req.body.longitude || null,
                keterangan: req.body.keterangan
            }, { where: { id: req.params.sectorId, data_core_id: data.id } });
            if (!updated) {
                req.flash('error_msg', 'Sector tidak ditemukan');
                return res.redirect(`${base}/${data.id}`);
            }
            req.flash('success_msg', 'Sector berhasil diperbarui');
            res.redirect(`${base}/${data.id}`);
        } catch (error) {
            console.error('Error:', error);
            res.redirect(`${base}/${req.params.id}/sector/${req.params.sectorId}/edit`);
        }
    });

    router.delete('/:id/sector/:sectorId', isEditor, async (req, res) => {
        try {
            const data = await DataCore.findOne({ where: scope({ id: req.params.id }) });
            if (data) {
                await DataCoreSector.destroy({ where: { id: req.params.sectorId, data_core_id: data.id } });
                req.flash('success_msg', 'Sector berhasil dihapus');
                return res.redirect(`${base}/${data.id}`);
            }
            req.flash('error_msg', 'Data tidak ditemukan');
        } catch (error) {
            req.flash('error_msg', 'Gagal menghapus sector');
        }
        res.redirect(base);
    });

    return router;
}

module.exports = createDataCoreRouter;
