const express = require('express');
const router = express.Router();
const extensionController = require('../controllers/extensionController');

// Search / list
router.get('/', extensionController.searchExtensions);

// fetch single extension by id
router.get('/:id', extensionController.getExtension);

// manual ingest endpoints (for testing)
router.post('/ingest/firefox', extensionController.ingestFirefoxByQuery);
router.post('/ingest/chrome', extensionController.ingestChromeById);

module.exports = router;
