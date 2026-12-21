const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const SpliterNode = sequelize.define('SpliterNode', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    nama: {
        type: DataTypes.STRING(255),
        allowNull: false,
        comment: 'Nama node / titik topologi (boleh teks bebas)'
    },
    tipe: {
        type: DataTypes.ENUM('OLT', 'ODC', 'ODP', 'SPLITTER', 'PELANGGAN', 'LAINNYA'),
        allowNull: false,
        defaultValue: 'ODP'
    },
    parent_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Node induk pada diagram pohon'
    },
    parent_port: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Nomor port pada node induk yang dipakai node ini'
    },
    jumlah_port: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Kapasitas port node (splitter/ODC/ODP/OLT)'
    },
    rasio: {
        type: DataTypes.STRING(50),
        allowNull: true,
        comment: 'Rasio splitter, contoh 1:8'
    },
    lokasi: {
        type: DataTypes.STRING(150),
        allowNull: true
    },
    olt: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    kartu: {
        type: DataTypes.STRING(150),
        allowNull: true
    },
    tray: {
        type: DataTypes.STRING(150),
        allowNull: true
    },
    core: {
        type: DataTypes.STRING(150),
        allowNull: true
    },
    odp_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Relasi opsional ke tabel data_odp'
    },
    pelanggan_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Relasi opsional ke tabel pelanggan'
    },
    deskripsi: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    destination: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    template: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    keterangan: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    urutan: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: 0
    }
}, {
    tableName: 'spliter_nodes',
    timestamps: true,
    indexes: [
        { name: 'spliter_nodes_parent_idx', fields: ['parent_id'] },
        { name: 'spliter_nodes_tipe_idx', fields: ['tipe'] }
    ]
});

module.exports = SpliterNode;
