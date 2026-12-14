const config = require('./src/config');
const { closePool } = require('./src/db/pool');
const { bootstrapDatabase } = require('./src/bootstrap');
const { createApp } = require('./src/app');

async function start() {
    await bootstrapDatabase();

    const app = createApp();
    const server = app.listen(config.port, () => {
        console.log(`Scout Tracker running on port ${config.port}`);
    });

    const shutdown = async () => {
        server.close(async () => {
            await closePool();
            process.exit(0);
        });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
}

start().catch((err) => {
    console.error('Failed to start Scout Tracker:', err.message);
    process.exit(1);
});
