const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AsetKantorPengecekan = sequelize.define('AsetKantorPengecekan', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    aset_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    tanggal: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    jumlah_sistem: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    jumlah_fisik: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    selisih: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    kondisi: {
        type: DataTypes.STRING(50),
        allowNull: true
    },
    status: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: 'Sesuai'
    },
    petugas: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    catatan: {
        type: DataTypes.TEXT,
        allowNull: true
    }
}, {
    tableName: 'aset_kantor_pengecekan',
    timestamps: true
});

module.exports = AsetKantorPengecekan;
