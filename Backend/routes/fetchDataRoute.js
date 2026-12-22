import express from 'express';
import {animapperSearch,animapperSuggest,animapperDetail,isAniMapperId} from '../services/animapper.js';
import {tenraiHome,tenraiSearch,tenraiSuggest,tenraiDetail,tenraiCategory,tenraiGenre,tenraiProducer} from '../services/tenrai.js';
// Retain old saved identifiers and source code, but never call the retired service or expose its open proxy.
export const catalogRoutes = [
 ['GET','/getdata',tenraiHome],['GET','/category/:name/:page',tenraiCategory],
 ['GET','/genre/:name/:page',tenraiGenre],['GET','/producer/:name/:page',tenraiProducer],
 ['GET','/tenrai/search',tenraiSearch],['GET','/tenrai/suggest',tenraiSuggest],
 ['GET','/animapper/search',animapperSearch],['GET','/animapper/suggest',animapperSuggest],
 ['GET','/animedata/:id',(req,res)=>isAniMapperId(req.params.id)?animapperDetail(req,res):tenraiDetail(req,res)],
];
const retired=(req,res)=>res.status(410).json({success:false,message:'Nguồn phát cũ đã ngừng hoạt động. Vui lòng xem thông tin và dịch vụ chính thức.'});
const router=express.Router();
for(const [method,path,handler] of catalogRoutes)router[method.toLowerCase()](path,handler);
router.get('/search-suggestions/q=:q',(req,res)=>tenraiSuggest({query:{q:req.params.q}},res));
router.get('/search-result/q=:q',(req,res)=>tenraiSearch({query:{q:req.params.q}},res));
router.get('/episodes/:id',retired);
router.post('/episodes-server',retired);router.post('/episodes-stream-links',retired);
router.get('/proxy-stream',retired);router.options('/proxy-stream',retired);
export default router;
