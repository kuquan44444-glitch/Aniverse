import React, { useEffect } from 'react';
import {fetchAnimeData} from "../redux/apifetch/GetanimeDataSlice";
import { setActiveSection } from "../redux/apifetch/uiSlice";
import Homeview from '../components/Homeview';
import { useSelector, useDispatch } from "react-redux";
import AnimeCards from '../components/AnimeCards';
import TopAnimeList from '../components/TopAnimeList';
import MiddlePosters from '../components/MiddlePosters';
import { useLocation } from 'react-router-dom';

import { motion as Motion,useIsPresent } from 'framer-motion';
import { getUserHistory } from '../redux/apifetch/userAnime';
import { selectUser } from '../redux/apifetch/AuthSlicer';
import EpisodeHistory from '../components/EpisodeHistory';

export default function Home({navigationType}) {
    const liveAnimeData=useSelector(state=>state.AnimeData.AnimeData);
    const liveRequest=useSelector(state=>state.AnimeData.requests.home);
    const liveHistory=useSelector(state=>state.userAnime.history);
    const isPresent=useIsPresent();
    // AnimatePresence waits for the outgoing Home children. Mounting a newly
    // arrived section during exit can keep the next route waiting indefinitely.
    const lastVisible=React.useRef({data:liveAnimeData,request:liveRequest,history:liveHistory});
    if(isPresent)lastVisible.current={data:liveAnimeData,request:liveRequest,history:liveHistory};
    const {data:AnimeData,request:{loading,error},history}=lastVisible.current;
    const location = useLocation();
    const dispatch = useDispatch();
    const user = useSelector(selectUser);
    const top10Animes = AnimeData?.data?.data?.top10Animes;
    const officialAnimes = AnimeData?.data?.data?.officialAnimes || [];
    const poster1Data = AnimeData?.data?.data?.spotlightAnimes?.[6];
    const poster2Data = AnimeData?.data?.data?.spotlightAnimes?.[1];
    const poster3Data = AnimeData?.data?.data?.spotlightAnimes?.[2];

    const sections1 = [
        {
            id: "popular",
            data: AnimeData?.data?.data?.mostPopularAnimes,
            name: "Most Popular"
        },
        {
            id: "latests",
            data: AnimeData?.data?.data?.latestEpisodeAnimes,
            name: "Recently Added"
        }, {
            id: "upcomings",
            data: AnimeData?.data?.data?.topUpcomingAnimes,
            name: "Top Upcoming"
        },
    ];

    const sections2 = [
        {
            id: "airing",
            data: AnimeData?.data?.data?.topAiringAnimes,
            name: "Top Airing"
        }, {
            id: "trending",
            data: AnimeData?.data?.data?.trendingAnimes,
            name: "Trending"
        }, {
            id: "favorite",
            data: AnimeData?.data?.data?.mostFavoriteAnimes,
            name: "Most Favorite"
        }
    ];

    const sections3 = [
        {
            id: "completed",
            data: AnimeData?.data?.data?.latestCompletedAnimes,
            name: "Latest Completed"
        },
    ];

    useEffect(() => {
        if(!isPresent)return;
        const ids=["home","trending","latests","upcomings","top10","airing","popular","favorite","completed"];
        let frame=0,last=null;
        const update=()=>{
            frame=0;
            let closest="home",min=Infinity;
            if(window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-2)closest=ids.at(-1);
            else for(const id of ids){
                const rect=document.getElementById(id)?.getBoundingClientRect();
                if(rect&&rect.top<=130&&Math.abs(rect.top-130)<min){min=Math.abs(rect.top-130);closest=id;}
            }
            if(closest!==last){last=closest;dispatch(setActiveSection(closest));}
        };
        const onScroll=()=>{if(!frame)frame=requestAnimationFrame(update);};
        window.addEventListener("scroll",onScroll,{passive:true});onScroll();
        return()=>{window.removeEventListener("scroll",onScroll);cancelAnimationFrame(frame);};
    },[dispatch,isPresent]);
    // Wait for the destination section to exist, not an arbitrary route timer.
    const homeScrollKey=React.useRef(null);
    useEffect(()=>{
        const target=location.state?.scrollTo;
        if(!isPresent||navigationType==="POP"||!target||homeScrollKey.current===location.key)return;
        const scroll=()=>{const el=document.getElementById(target);if(!el)return false;
            homeScrollKey.current=location.key;el.scrollIntoView({behavior:"smooth",block:"start"});return true;};
        if(scroll())return;
        const observer=new MutationObserver(()=>{if(scroll())observer.disconnect();});
        observer.observe(document.getElementById("root"),{childList:true,subtree:true});
        return()=>observer.disconnect();
    },[location.key,location.state?.scrollTo,AnimeData,navigationType,isPresent]);

    useEffect(() => {
        if (user?.token) {
            dispatch(getUserHistory(user?.token));
        }
    }, [dispatch, user?.token]);

    return (
        <div className="text-white scroll-smooth w-full overflow-hidden">


            <Motion.div
                id="home"
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -30 }}
                transition={{ duration: .6 }}
            >
                <Homeview AnimeData={AnimeData} loading={loading||(!AnimeData&&!error)} onRetry={()=>dispatch(fetchAnimeData({force:true}))} />
            </Motion.div>

            {
                history?.length > 0 && (
                    <Motion.div
                        id="history"
                        initial={{ opacity: 0, y: 50 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -30 }}
                        transition={{ duration: .6 }}
                    >
                        <EpisodeHistory
                            historyData={history}
                            name="Lịch sử xem của bạn"
                            scroll={true}
                        />
                    </Motion.div>
                )
            }


            {officialAnimes.length>0 && <section id="official-anime"><AnimeCards data={officialAnimes} name="Anime xem trực tiếp" scroll={true}/></section>}
            {sections1.map((item, index) => (
                item?.data?.length > 0 && (
                    <Motion.section
                        key={index}
                        id={item.id}
                        initial={{ opacity: 0, y: 60 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -40 }}
                        viewport={{ once: true, margin: "-80px" }}
                        transition={{ duration: .6 }}
                    >
                        <AnimeCards data={item.data} name={item.name} scroll={true} />
                    </Motion.section>
                )
            ))}

            <Motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: .6 }}
            >
               {poster1Data && (<MiddlePosters data={poster1Data} />)} 
            </Motion.div>

            <Motion.section
                id="top10"
                initial={{ opacity: 0, y: 60 }}
                whileInView={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -40 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: .6 }}
            >
               {top10Animes && (<TopAnimeList top10Animes={top10Animes} />)}
            </Motion.section>

            <Motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: .6 }}
            >
                  {poster2Data && (<MiddlePosters data={poster2Data} />)}
                
            </Motion.div>

            {sections2.map((item, index) => (
                item?.data?.length > 0 && (
                    <Motion.section
                        key={index}
                        id={item.id}
                        initial={{ opacity: 0, y: 60 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -40 }}
                        viewport={{ once: true, margin: "-80px" }}
                        transition={{ duration: .6 }}
                    >
                        <AnimeCards data={item.data} name={item.name} scroll={true} />
                    </Motion.section>
                )
            ))}

            <Motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: .6 }}
            >
                {
                    poster3Data && (
                        <MiddlePosters data={poster3Data} />
                    )
                }


            </Motion.div>

            {sections3.map((item, index) => (
                item?.data?.length > 0 && (
                    <Motion.section
                        key={index}
                        id={item.id}
                        initial={{ opacity: 0, y: 60 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -40 }}
                        viewport={{ once: true, margin: "-80px" }}
                        transition={{ duration: .6 }}
                    >
                        <AnimeCards data={item.data} name={item.name} scroll={true} />
                    </Motion.section>
                )
            ))}
        </div>
    );
}