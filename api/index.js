// Vercel serverless entry point. Every request that is not a static file in
// public/ is rewritten here (see vercel.json) and handled by the Express app.
// `npm start` (server.js) is still used for local development, Docker and Render.
const { bootstrapDatabase } = require('../src/bootstrap');
const { createApp } = require('../src/app');

let app = null;
let ready = null;

module.exports = async (req, res) => {
    try {
        // Run migrations / default rank / first admin once per cold start.
        if (!ready) {
            ready = bootstrapDatabase().catch((err) => {
                ready = null; // retry on the next request
                throw err;
            });
        }
        await ready;

        if (!app) {
            app = createApp();
        }
        return app(req, res);
    } catch (err) {
        console.error('Startup failed:', err.code || err.message);
        res.statusCode = 503;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'The service is starting up. Please try again in a moment.' }));
    }
};
