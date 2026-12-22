import express from 'express'
import { animapperSearch, animapperSuggest, animapperDetail, isAniMapperId } from '../services/animapper.js'
import {
    fetchHomeData,
    fetchCategoryData,
    fetchGenreData,
    fetchAnimeData,
    fetchProducerData,
    fetchEpisodesData,
    fetchEpisodesServerData,
    fetchEpisodeStreamLinks,
    fetchSearchSuggestions,
    fetchSearchResult,
    proxyStream
} from '../controllers/fetchDataController.js';


const fetchDataRouter = express.Router()


fetchDataRouter.get('/getdata', fetchHomeData);
fetchDataRouter.get('/category/:name/:page', fetchCategoryData);
fetchDataRouter.get('/genre/:name/:page', fetchGenreData);
fetchDataRouter.get('/animapper/search', animapperSearch);
fetchDataRouter.get('/animapper/suggest', animapperSuggest);
fetchDataRouter.get('/animedata/:id', (req, res) => isAniMapperId(req.params.id) ? animapperDetail(req, res) : fetchAnimeData(req, res));
fetchDataRouter.get('/producer/:name/:page', fetchProducerData);
fetchDataRouter.get('/episodes/:id', (req, res) => isAniMapperId(req.params.id)
    ? res.status(409).json({ success:false, message:'Anime này hiện chỉ có thông tin danh mục.' })
    : fetchEpisodesData(req, res));
fetchDataRouter.post('/episodes-server', fetchEpisodesServerData);
fetchDataRouter.post('/episodes-stream-links', fetchEpisodeStreamLinks);
fetchDataRouter.get('/proxy-stream', proxyStream);
fetchDataRouter.options('/proxy-stream', proxyStream);
fetchDataRouter.get('/search-suggestions/q=:q',fetchSearchSuggestions);
fetchDataRouter.get('/search-result/q=:q',fetchSearchResult);





export default fetchDataRouter;
