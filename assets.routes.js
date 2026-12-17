const express=require('express');
const {getAssets}=require('./assets.controller');
const authMiddleware=require('./auth.middleware');
const router=express.Router();
router.get('/',authMiddleware,getAssets);
module.exports=router;
