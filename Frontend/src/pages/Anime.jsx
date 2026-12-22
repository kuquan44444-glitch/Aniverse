import {useEffect} from 'react'
import {useSelector, useDispatch} from 'react-redux';
import {fetchCardAnimeData,fetchAnimeRecommendations,clearRecommendations} from '../redux/apifetch/GetanimeDataSlice';
import {useParams} from 'react-router-dom';
import Season from '../components/Season';
import {useOfficialCatalog} from '../hooks/useOfficialCatalog.js';
import MoreInfo from '../components/MoreInfo';
import AnimeCards from '../components/AnimeCards'
import LoadingAnimation from '../components/LoadingAnimation';
import { motion as Motion } from 'framer-motion';


export default function Anime() {
    const dispatch = useDispatch();
    const {id} = useParams();
    const official = useOfficialCatalog(id);
    const available=official.episodes.length>0;
    useEffect(() => {
        dispatch(fetchCardAnimeData(id));
    }, [dispatch, id]);
    const CardAnimeData = useSelector(state => state.AnimeData.CardAnimeData);
    const {loading,error}=useSelector(state=>state.AnimeData.requests.detail);

    const raw = CardAnimeData?.data?.data;
    const data=raw?.anime?.info?.id===id?raw:null;
    const relatedAnimes = Array.isArray(data?.relatedAnimes)?data.relatedAnimes:[];
    const recommendationData=useSelector(state=>state.AnimeData.RecommendationsData);
    const canRecommend=data?.source==='tenrai';
    useEffect(()=>{
        if(!canRecommend)return;
        const task=dispatch(fetchAnimeRecommendations(id));
        return()=>{task.abort();dispatch(clearRecommendations());};
    },[id,canRecommend,dispatch]);
    const recommendations=recommendationData?.id===id?recommendationData.animes:(data?.recommendedAnimes||[]);
    const relatedIds=new Set(relatedAnimes.map(item=>item.id));
    const recommendedAnimes=Array.isArray(recommendations)?recommendations.filter(item=>item.id!==id&&!relatedIds.has(item.id)):[];


    if (!loading && (error || CardAnimeData?.success === false)) {
        return <div className="min-h-screen bg-black text-white flex flex-col gap-4 justify-center items-center p-6 text-center"><p role="alert">Chưa tải được thông tin anime. Nguồn cũ có thể đã ngừng hoạt động.</p><button className="bg-[#f47521] rounded-lg px-4 py-2 text-black" onClick={() => dispatch(fetchCardAnimeData(id))}>Thử lại</button></div>;
    }

    // Show loading animation while data is loading
    if (loading || !data) {
        return (
            <div className='w-full overflow-hidden'>
                <div className="w-full min-h-screen bg-black text-white flex items-center justify-center">
                    <LoadingAnimation />
                </div>
            </div>
        );
    }

    return (
        <div className='w-full overflow-hidden'>
            <Motion.div
              initial={{ opacity: 0, y: 60 }}
              whileInView={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -40 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: .6}}
            >
                <Season data={data} hasEmbeddedEpisodes={available} official={official.series ? official : null}/>
            </Motion.div>
           
          
            <MoreInfo data={data}/>
           
            {relatedAnimes.length>0&&<Motion.div
              initial={{ opacity: 0, y: 60 }}
              whileInView={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -40 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: .6}}
              className='mt-10'
            >
                <AnimeCards data={relatedAnimes} name={"Liên quan"} scroll={true}  />
            </Motion.div>}

            {recommendedAnimes.length>0&&<Motion.div
              initial={{ opacity: 0, y: 60 }}
              whileInView={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -40 }}
              viewport={{ once: true }}
              transition={{ duration: .6}}
              className='mt-5'
            >
                <AnimeCards data={recommendedAnimes} name={"Đề xuất"} scroll={true}  />
            </Motion.div>}
        </div>
    )
}
