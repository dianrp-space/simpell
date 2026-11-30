const { Op } = require('sequelize');
const { Pelanggan, AksesFo, AksesThirdParty } = require('../models');

function cleanBandwidth(value) {
    const text = String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, 50);
    if (!text || text === '-' || text === '—') return '';
    return text;
}

async function syncCustomerBandwidth(pelangganId, bandwidth) {
    const id = Number(pelangganId);
    const value = cleanBandwidth(bandwidth);
    if (!id || !value) return false;
    const [updated] = await Pelanggan.update({ bandwidth: value }, { where: { id } });
    return updated > 0;
}

async function fillEmptyCustomerBandwidth() {
    const where = {
        pelanggan_id: { [Op.ne]: null },
        bandwidth: { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: '' }] }
    };
    const [ports, parties] = await Promise.all([
        AksesFo.findAll({ attributes: ['pelanggan_id', 'bandwidth', 'updatedAt'], where, raw: true }),
        AksesThirdParty.findAll({ attributes: ['pelanggan_id', 'bandwidth', 'updatedAt'], where, raw: true })
    ]);
    const latest = new Map();
    [...ports, ...parties].forEach((row) => {
        const value = cleanBandwidth(row.bandwidth);
        if (!value) return;
        const time = new Date(row.updatedAt).getTime() || 0;
        const prev = latest.get(row.pelanggan_id);
        if (!prev || time >= prev.time) latest.set(row.pelanggan_id, { value, time });
    });
    if (!latest.size) return 0;

    const customers = await Pelanggan.findAll({
        attributes: ['id', 'bandwidth'],
        where: { id: [...latest.keys()] },
        raw: true
    });
    let filled = 0;
    for (const customer of customers) {
        if (cleanBandwidth(customer.bandwidth)) continue;
        await Pelanggan.update({ bandwidth: latest.get(customer.id).value }, { where: { id: customer.id } });
        filled += 1;
    }
    return filled;
}

module.exports = {
    cleanBandwidth,
    syncCustomerBandwidth,
    fillEmptyCustomerBandwidth
};
