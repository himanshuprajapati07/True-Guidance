// npm run seed:demo — builds a preview demo database (safe to rerun; never touches MONGO_URI data)
require('dotenv').config();
require('fs').readdirSync(__dirname + '/../models').forEach((f) => require('../models/' + f));
const { dbFor, demoConn } = require('./context');
(async () => {
  const db = dbFor('preview');
  await db.dropDatabase();
  await require('./fixtures').seed(db);
  console.log('Users seeded:', await db.models.User.countDocuments());
  await demoConn().close();
})().catch((e) => { console.error(e); process.exit(1); });
