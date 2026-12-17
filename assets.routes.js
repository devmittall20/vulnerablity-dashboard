const express=require('express');
const rateLimit=require('express-rate-limit');
const {getAssets}=require('./assets.controller');
const authMiddleware=require('./auth.middleware');
const readLimiter=rateLimit({windowMs:15*60*1000,limit:120,standardHeaders:'draft-8',legacyHeaders:false});
const router=express.Router();
router.get('/',readLimiter,authMiddleware,getAssets);
module.exports=router;
