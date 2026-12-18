const express=require('express');
const rateLimit=require('express-rate-limit');
const authMiddleware=require('./auth.middleware');
const {getAuditTrail}=require('./audit.controller');
const readLimiter=rateLimit({windowMs:15*60*1000,limit:120,standardHeaders:'draft-8',legacyHeaders:false});
const router=express.Router();
router.get('/',readLimiter,authMiddleware,getAuditTrail);
module.exports=router;
