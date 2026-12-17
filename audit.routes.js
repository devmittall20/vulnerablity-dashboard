const express=require('express');
const authMiddleware=require('./auth.middleware');
const {getAuditTrail}=require('./audit.controller');
const router=express.Router();
router.get('/',authMiddleware,getAuditTrail);
module.exports=router;
