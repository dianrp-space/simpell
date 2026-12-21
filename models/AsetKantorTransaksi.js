const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AsetKantorTransaksi = sequelize.define('AsetKantorTransaksi', {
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
    jenis: {
        type: DataTypes.STRING(50),
        allowNull: false
    },
    jumlah: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1
    },
    pemakai: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    keterangan: {
        type: DataTypes.TEXT,
        allowNull: true
    }
}, {
    tableName: 'aset_kantor_transaksi',
    timestamps: true
});

module.exports = AsetKantorTransaksi;
