async function widenTextColumn(sequelize, table, column) {
    const [rows] = await sequelize.query(
        `SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        { replacements: [table, column] }
    );
    if (rows.length && rows[0].DATA_TYPE === 'varchar') {
        await sequelize.query(`ALTER TABLE \`${table}\` MODIFY COLUMN \`${column}\` TEXT NOT NULL`);
    }
}

async function columnExists(sequelize, table, column) {
    const [rows] = await sequelize.query(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        { replacements: [table, column] }
    );
    return rows.length > 0;
}

async function dropNetworkNumberUnique(sequelize) {
    const [indexes] = await sequelize.query(
        `SELECT INDEX_NAME AS name, NON_UNIQUE AS nonUnique, COLUMN_NAME AS columnName
         FROM INFORMATION_SCHEMA.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pelanggan' AND INDEX_NAME <> 'PRIMARY'`
    );
    const grouped = new Map();
    indexes.forEach((row) => {
        if (!grouped.has(row.name)) grouped.set(row.name, []);
        grouped.get(row.name).push(row);
    });
    for (const [name, columns] of grouped) {
        const onlyNetwork = columns.length === 1 && columns[0].columnName === 'no_jaringan';
        const unique = columns.every((column) => Number(column.nonUnique) === 0);
        if (onlyNetwork && unique) {
            await sequelize.query(`ALTER TABLE pelanggan DROP INDEX \`${name}\``);
        }
    }
}

async function ensureAksesFoNodeUnique(sequelize) {
    const [indexes] = await sequelize.query(
        `SELECT INDEX_NAME AS name, NON_UNIQUE AS nonUnique, COLUMN_NAME AS columnName
         FROM INFORMATION_SCHEMA.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'akses_fo_nodes' AND INDEX_NAME <> 'PRIMARY'`
    );
    const grouped = new Map();
    indexes.forEach((row) => {
        if (!grouped.has(row.name)) grouped.set(row.name, []);
        grouped.get(row.name).push(row);
    });
    let hasComposite = false;
    for (const [name, columns] of grouped) {
        const unique = columns.every((column) => Number(column.nonUnique) === 0);
        const onlyNode = columns.length === 1 && columns[0].columnName === 'node';
        const nodeAndJenis = columns.length === 2
            && columns.some((column) => column.columnName === 'node')
            && columns.some((column) => column.columnName === 'jenis');
        if (onlyNode && unique) {
            await sequelize.query(`ALTER TABLE akses_fo_nodes DROP INDEX \`${name}\``);
        } else if (nodeAndJenis && unique) {
            hasComposite = true;
        }
    }
    if (hasComposite) return;
    if (grouped.has('akses_fo_nodes_node_jenis_unique')) {
        await sequelize.query('ALTER TABLE akses_fo_nodes DROP INDEX `akses_fo_nodes_node_jenis_unique`');
    }
    await sequelize.query('ALTER TABLE akses_fo_nodes ADD UNIQUE INDEX akses_fo_nodes_node_jenis_unique (node, jenis)');
}

async function ensureSchema(sequelize) {
    const [tables] = await sequelize.query(
        `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'akses_fo_nodes'`
    );
    if (tables.length && !(await columnExists(sequelize, 'akses_fo_nodes', 'jenis'))) {
        await sequelize.query(
            "ALTER TABLE akses_fo_nodes ADD COLUMN jenis ENUM('FO','FO_P2P','DIRECT_LAN','FO_XCONNECT') NOT NULL DEFAULT 'FO'"
        );
    }
    if (tables.length) {
        await sequelize.query(
            "ALTER TABLE akses_fo_nodes MODIFY COLUMN jenis ENUM('FO','FO_P2P','DIRECT_LAN','FO_XCONNECT') NOT NULL DEFAULT 'FO'"
        );
        await ensureAksesFoNodeUnique(sequelize);
    }

    const pelangganColumns = {
        service: 'VARCHAR(100) NULL',
        bandwidth: 'VARCHAR(50) NULL',
        akses: 'VARCHAR(100) NULL',
        node: 'VARCHAR(100) NULL',
        kota: 'VARCHAR(100) NULL',
        koordinat: 'VARCHAR(255) NULL'
    };
    const [pelangganTables] = await sequelize.query(
        `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pelanggan'`
    );
    if (pelangganTables.length) {
        for (const [column, definition] of Object.entries(pelangganColumns)) {
            if (!(await columnExists(sequelize, 'pelanggan', column))) {
                await sequelize.query(`ALTER TABLE pelanggan ADD COLUMN ${column} ${definition}`);
            }
        }
        await dropNetworkNumberUnique(sequelize);
    }

    const [userTables] = await sequelize.query(
        `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`
    );
    if (userTables.length && !(await columnExists(sequelize, 'users', 'allowed_menus'))) {
        await sequelize.query('ALTER TABLE users ADD COLUMN allowed_menus JSON NULL');
    }
    if (userTables.length && !(await columnExists(sequelize, 'users', 'nama_mitra'))) {
        await sequelize.query('ALTER TABLE users ADD COLUMN nama_mitra VARCHAR(100) NULL');
    }

    const [pmTables] = await sequelize.query(
        `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pm_ms_fo'`
    );
    if (pmTables.length && !(await columnExists(sequelize, 'pm_ms_fo', 'pj'))) {
        await sequelize.query('ALTER TABLE pm_ms_fo ADD COLUMN pj VARCHAR(100) NULL');
    }

    const [odcCoreTables] = await sequelize.query(
        `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'odc_cores'`
    );
    if (odcCoreTables.length) {
        await sequelize.query(
            "ALTER TABLE odc_cores MODIFY COLUMN status ENUM('Active','Cut','Alokasi','Idle','None','Bad') NOT NULL DEFAULT 'None'"
        );
        const [trayColumns] = await sequelize.query(
            `SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'odc_cores' AND COLUMN_NAME = 'tray'`
        );
        if (trayColumns.length && String(trayColumns[0].DATA_TYPE).toLowerCase() !== 'varchar') {
            await sequelize.query('ALTER TABLE odc_cores MODIFY COLUMN tray VARCHAR(50) NOT NULL');
        }
    }

    const [thirdPartyTables] = await sequelize.query(
        `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'akses_third_party'`
    );
    if (thirdPartyTables.length && !(await columnExists(sequelize, 'akses_third_party', 'keterangan'))) {
        await sequelize.query('ALTER TABLE akses_third_party ADD COLUMN keterangan TEXT NULL');
    }

    const [vsatTdmaTables] = await sequelize.query(
        `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'akses_vsat_tdma'`
    );
    if (vsatTdmaTables.length) {
        if (!(await columnExists(sequelize, 'akses_vsat_tdma', 'sinyal'))) {
            await sequelize.query('ALTER TABLE akses_vsat_tdma ADD COLUMN sinyal VARCHAR(100) NULL');
        }
        if (!(await columnExists(sequelize, 'akses_vsat_tdma', 'sn'))) {
            await sequelize.query('ALTER TABLE akses_vsat_tdma ADD COLUMN sn VARCHAR(100) NULL');
        }
    }

    const [msFoTables] = await sequelize.query(
        `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ms_fo'`
    );
    if (msFoTables.length) {
        if (!(await columnExists(sequelize, 'ms_fo', 'kontak'))) {
            await sequelize.query('ALTER TABLE ms_fo ADD COLUMN kontak VARCHAR(50) NULL');
        }
        if (!(await columnExists(sequelize, 'ms_fo', 'email'))) {
            await sequelize.query('ALTER TABLE ms_fo ADD COLUMN email VARCHAR(255) NULL');
        }
        if (!(await columnExists(sequelize, 'ms_fo', 'alamat'))) {
            await sequelize.query('ALTER TABLE ms_fo ADD COLUMN alamat TEXT NULL');
        }
    }

    const [coreProjectTables] = await sequelize.query(
        `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'core_project_cores'`
    );
    if (coreProjectTables.length && !(await columnExists(sequelize, 'core_project_cores', 'custom_values'))) {
        await sequelize.query('ALTER TABLE core_project_cores ADD COLUMN custom_values JSON NULL');
    }
    await widenTextColumn(sequelize, 'core_project_cores', 'sector');
    await widenTextColumn(sequelize, 'core_project_columns', 'sector');
    await widenTextColumn(sequelize, 'core_project_tubes', 'sector');

    await sequelize.query(
        `CREATE TABLE IF NOT EXISTS sessions (
            sid VARCHAR(255) NOT NULL PRIMARY KEY,
            data TEXT NOT NULL,
            expires DATETIME NOT NULL,
            KEY sessions_expires (expires)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
    );
    await sequelize.query('DELETE FROM sessions WHERE expires < NOW()');

    const [coreTables] = await sequelize.query(
        `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'data_core'`
    );
    if (coreTables.length && !(await columnExists(sequelize, 'data_core', 'jenis'))) {
        await sequelize.query("ALTER TABLE data_core ADD COLUMN jenis ENUM('remote','trunk') NULL");
    }
    const [sectorTables] = await sequelize.query(
        `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'data_core_sectors'`
    );
    if (sectorTables.length) {
        await sequelize.query('ALTER TABLE data_core_sectors MODIFY COLUMN nama_sector VARCHAR(255) NOT NULL');
    }

    // Modul Data Spliter lama berbasis tabel baris per port sudah diganti total
    // dengan topologi node (spliter_nodes). Hapus tabel lama beserta datanya.
    try {
        await sequelize.query('DROP TABLE IF EXISTS data_spliter');
    } catch (error) {
        console.warn('Gagal menghapus tabel data_spliter lama:', error.message);
    }
}

module.exports = ensureSchema;
module.exports.dropNetworkNumberUnique = dropNetworkNumberUnique;
