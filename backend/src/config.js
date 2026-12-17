const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

module.exports = {
  port: Number(process.env.PORT || 3000),
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  staffApiKey: process.env.STAFF_API_KEY,
  frontendOrigin: process.env.FRONTEND_ORIGIN || '*'
};
