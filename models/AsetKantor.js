const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AsetKantor = sequelize.define('AsetKantor', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    kode: {
        type: DataTypes.STRING(50),
        allowNull: true,
        unique: true
    },
    nama: {
        type: DataTypes.STRING(255),
        allowNull: false
    },
    kategori: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    jumlah: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1
    },
    jumlah_tersedia: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1
    },
    satuan: {
        type: DataTypes.STRING(50),
        allowNull: true
    },
    lokasi: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    kondisi: {
        type: DataTypes.STRING(50),
        allowNull: true
    },
    status: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: 'Tersedia'
    },
    foto: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    pemakai_terakhir: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    tanggal_pemakai_terakhir: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    jadwal_pengecekan: {
        type: DataTypes.STRING(50),
        allowNull: true
    },
    pengecekan_terakhir: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    catatan: {
        type: DataTypes.TEXT,
        allowNull: true
    }
}, {
    tableName: 'aset_kantor',
    timestamps: true
});

module.exports = AsetKantor;
