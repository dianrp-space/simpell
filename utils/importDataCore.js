const ExcelJS = require('exceljs');
const { DataCore, DataCoreSector } = require('../models');

function cellText(value) {
    if (value == null) return '';
    if (typeof value === 'object') {
        if (value.richText) return value.richText.map((part) => part.text || '').join('');
        if (value.text) return String(value.text);
        if (value.result != null) return String(value.result);
        if (value.formula) return '';
    }
    return String(value);
}

function clean(value) {
    return cellText(value).replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').trim();
}

function labeled(value, label) {
    return clean(value).replace(new RegExp('^' + label + '\\s*:\\s*', 'i'), '').trim();
}

function routeJenis(sheetName, lokasi) {
    const sheet = String(sheetName || '').trim();
    const name = String(lokasi || '').trim();
    if (/^trunk\b/i.test(name) || /^trunk\b/i.test(sheet)) return 'trunk';
    return 'remote';
}

function coordinatePair(value) {
    const parts = clean(value).split(/[\s,;]+/).filter(Boolean);
    if (parts.length < 2) return { latitude: null, longitude: null };
    const latitude = Number(parts[0]);
    const longitude = Number(parts[1]);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return { latitude: null, longitude: null };
    return { latitude, longitude };
}

function readSheet(sheet) {
    let noJaringan = '';
    let namaLokasi = '';
    let headerRow = 0;
    const sectors = [];
    sheet.eachRow({ includeEmpty: false }, (row, number) => {
        const first = clean(row.getCell(1).value);
        if (!headerRow && /^no jaringan\b/i.test(first)) noJaringan = labeled(first, 'No Jaringan');
        else if (!headerRow && /^nama lokasi\b/i.test(first)) namaLokasi = labeled(first, 'Nama Lokasi');
        else if (!headerRow && /^no$/i.test(first)) headerRow = number;
        else if (headerRow && first && first !== '-') {
            const coords = coordinatePair(row.getCell(3).value);
            const nama = clean(row.getCell(2).value).slice(0, 255);
            if (!nama) return;
            sectors.push({
                nama_sector: nama,
                latitude: coords.latitude,
                longitude: coords.longitude,
                keterangan: clean(row.getCell(4).value) || null
            });
        }
    });
    if (!noJaringan || !namaLokasi) return null;
    return {
        no_jaringan: noJaringan.slice(0, 100),
        nama_lokasi: namaLokasi.slice(0, 255),
        jenis: routeJenis(sheet.name, namaLokasi),
        sectors
    };
}

async function importDataCoreWorkbook(source) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(source);
    const counts = { remote: 0, trunk: 0, skipped: 0, sheets: 0 };

    for (const sheet of workbook.worksheets) {
        const parsed = readSheet(sheet);
        if (!parsed) continue;
        counts.sheets += 1;
        let record = await DataCore.findOne({
            where: { no_jaringan: parsed.no_jaringan, nama_lokasi: parsed.nama_lokasi }
        });
        if (!record) {
            record = await DataCore.create({
                no_jaringan: parsed.no_jaringan,
                nama_lokasi: parsed.nama_lokasi,
                jenis: parsed.jenis
            });
            if (parsed.sectors.length) await DataCoreSector.bulkCreate(parsed.sectors.map((sector) => ({
                ...sector,
                data_core_id: record.id
            })));
            counts[parsed.jenis] += 1;
            continue;
        }
        if (!record.jenis) await record.update({ jenis: parsed.jenis });
        const sectorCount = await DataCoreSector.count({ where: { data_core_id: record.id } });
        if (sectorCount === 0 && parsed.sectors.length) {
            await DataCoreSector.bulkCreate(parsed.sectors.map((sector) => ({
                ...sector,
                data_core_id: record.id
            })));
            counts[parsed.jenis] += 1;
        } else {
            counts.skipped += 1;
        }
    }

    if (!counts.sheets) {
        throw new Error('Tidak ada sheet jaringan. File harus berisi No Jaringan, Nama Lokasi, dan tabel sector.');
    }
    return counts;
}

module.exports = importDataCoreWorkbook;
module.exports.routeJenis = routeJenis;
