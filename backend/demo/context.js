// Routes every model call to the visitor's own demo database while a demo session is active.
const { AsyncLocalStorage } = require('async_hooks');
const mongoose = require('mongoose');
const als = new AsyncLocalStorage();
let conn;
const schemas = {};
const demoConn = () => {
  if (!conn) {
    const uri = process.env.DEMO_MONGODB_URI;
    if (!uri) throw new Error('DEMO_MONGODB_URI is not set');
    conn = mongoose.createConnection(uri);
  }
  return conn;
};
const dbFor = (sid) => {
  const db = demoConn().useDb(`tgd_${sid}`, { useCache: true });
  for (const [n, s] of Object.entries(schemas)) if (!db.models[n]) db.model(n, s);
  return db;
};
const tenant = (name, schema) => {
  schemas[name] = schema;
  const real = mongoose.model(name, schema);
  const pick = () => (als.getStore() ? dbFor(als.getStore()).models[name] : real);
  return new Proxy(real, {
    get: (_, k) => { const m = pick(); const v = m[k]; return typeof v === 'function' && k !== 'schema' ? v.bind(m) : v; },
    construct: (_, args) => new (pick())(...args),
  });
};
module.exports = { als, tenant, dbFor, demoConn };
