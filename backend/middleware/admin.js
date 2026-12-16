// Admin middleware - checks the user is authenticated, active AND has the admin role
module.exports = require('./roles')('admin');
