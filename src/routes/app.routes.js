const express = require('express');

const router = express.Router();

const apiRoutes = require('./index');
const requestSource = require('../middleware/requestSource');

// Flag downstream handlers so they know the call originated from the mobile app
router.use(requestSource('app'));
router.use('/', apiRoutes);

module.exports = router;

