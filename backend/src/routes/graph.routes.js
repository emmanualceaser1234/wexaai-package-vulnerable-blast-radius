'use strict';

const { Router } = require('express');
const { healthCheck, getSearchOptions, explore, expandNode } = require('../controllers/graph.controller');

const router = Router();

router.get('/health', healthCheck);
router.get('/search-options', getSearchOptions);
router.get('/explore', explore);
router.get('/expand/:nodeId', expandNode);

module.exports = router;
