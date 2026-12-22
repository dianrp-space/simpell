const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const CoreProjectTube = sequelize.define('CoreProjectTube', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    central_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'core_project_centrals',
            key: 'id'
        },
        onDelete: 'CASCADE'
    },
    sector: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    tube_number: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    tujuan: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    keterangan: {
        type: DataTypes.TEXT,
        allowNull: true
    }
}, {
    tableName: 'core_project_tubes',
    timestamps: true
});

module.exports = CoreProjectTube;
