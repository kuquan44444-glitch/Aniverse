// AOS removed
import { useEffect, useLayoutEffect, useState, lazy, Suspense } from 'react';
import { Route, Routes, useLocation, useNavigate, useNavigationType, useParams, Link } from 'react-router-dom';
import './App.css';
const Category=lazy(()=>import('./pages/Category'));
const Genre=lazy(()=>import('./pages/Genre'));
import Home from './pages/Home';
import { AnimatePresence } from 'framer-motion';
import Footer from './components/Footer';
import Navbar from './components/Navbar';
import PageWrapper from './components/PageWrapper';
const Anime=lazy(()=>import('./pages/Anime'));
const Producer=lazy(()=>import('./pages/Producer'));
import { fetchAnimeData } from './redux/apifetch/GetanimeDataSlice';
const Episodes=lazy(()=>import('./pages/Episodes'));
const OfficialWatch=lazy(()=>import('./components/OfficialEpisodePlayer'));
import {getOfficialSeries} from '../../Backend/services/official-episode-catalog.js';
const UnavailableEpisodes=lazy(()=>import('./components/UnavailableEpisodes'));
const Search=lazy(()=>import('./pages/Search'));
import { setUser, selectUser } from './redux/apifetch/AuthSlicer';
const Profile=lazy(()=>import('./pages/Profile'));
import ToastContainer from './components/Toast';
const AiChat=lazy(()=>import('./components/AiChat'));
import aigirl from './assets/aigirl.webp';
import { useSelector,useDispatch } from 'react-redux';
import { fetchChatHistory, resetChatSession } from './redux/apifetch/aiChatSlice';
const SparkleEffect=lazy(()=>import('./components/SparkleEffect'));
import LoadingAnimation from './components/LoadingAnimation';
const routeFallback=<div className='min-h-screen flex items-center justify-center'><LoadingAnimation/></div>;

 

function WatchRoute(){
    const {id}=useParams();
    return getOfficialSeries(id)?<OfficialWatch key={id} animeId={id}/>:String(id).startsWith('tenrai-')?<UnavailableEpisodes key={id} animeId={id}/>:<Episodes/>;
}

function App() {
    const dispatch = useDispatch();
    const location = useLocation();
    const navigationType=useNavigationType();
    const navigate=useNavigate();
    const isChatOpen=location.state?.animevnChat===true;
    // Keep the page entry stable while the overlay owns a separate history entry.
    const chatRoute=isChatOpen?location.state?.animevnChatRoute:null;
    const routeLocation=chatRoute?{...location,key:chatRoute.key,state:chatRoute.state}:location;
    const routeNavigationType=chatRoute?.action||navigationType;
    const [chatActivated, setChatActivated] = useState(isChatOpen);
    const [sparkleActivated, setSparkleActivated] = useState(false);
    const [showGreeting, setShowGreeting] = useState(true);
    const user = useSelector(selectUser);
    const homeExpiresAt=useSelector(state=>state.AnimeData.homeExpiresAt);
    const homePartial=useSelector(state=>state.AnimeData.AnimeData?.data?.data?.partial===true);
    const homeLoading=useSelector(state=>state.AnimeData.requests.home.loading);


    


    useEffect(()=>{if(isChatOpen)setChatActivated(true);},[isChatOpen]);
    const chatToken=user?.token;
    useLayoutEffect(()=>{dispatch(resetChatSession());},[chatToken,dispatch]);
    useEffect(()=>{
        if(isChatOpen&&chatToken)dispatch(fetchChatHistory(chatToken));
    },[isChatOpen,chatToken,dispatch]);

    // The effect is decorative: initialize after first render, only when visible
    // and motion is allowed; once loaded the component pauses/resumes itself.
    useEffect(()=>{
        if(sparkleActivated)return;
        const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
        let idle,timer;
        const cancel=()=>{if(idle!==undefined)window.cancelIdleCallback?.(idle);clearTimeout(timer);};
        const activate=()=>{if(!document.hidden&&!reduce.matches)setSparkleActivated(true);};
        const schedule=()=>{
            cancel();
            if(document.hidden||reduce.matches)return;
            if(window.requestIdleCallback)idle=window.requestIdleCallback(activate,{timeout:1000});
            else timer=setTimeout(activate,100);
        };
        schedule();
        document.addEventListener('visibilitychange',schedule);
        reduce.addEventListener?.('change',schedule);
        return()=>{cancel();document.removeEventListener('visibilitychange',schedule);reduce.removeEventListener?.('change',schedule);};
    },[sparkleActivated]);

    // One real Router history entry for an open chat. Back closes it and
    // Forward can reopen it; closing never appends an extra history entry.
    const openChat=()=>{
        if(isChatOpen)return;
        setChatActivated(true);
        navigate({pathname:location.pathname,search:location.search,hash:location.hash},{
            state:{...location.state,animevnChat:true,animevnChatRoute:{key:location.key,state:location.state,action:navigationType}}
        });
    };
    const closeChat=()=>{
        if(!isChatOpen)return;
        if(window.history.state?.idx>0)navigate(-1);
        else {
            const state={...location.state};delete state.animevnChat;delete state.animevnChatRoute;
            navigate({pathname:location.pathname,search:location.search,hash:location.hash},{replace:true,state});
        }
    };

    // Control greeting visibility
    useEffect(() => {
        const toggleGreeting = () => {
            setShowGreeting(true);
            setTimeout(() => setShowGreeting(false), 4000); // Hide after 3 seconds
        };
        toggleGreeting();
        const intervalId = setInterval(toggleGreeting, 10000);
        return () => clearInterval(intervalId);
    }, []);

    useEffect(() => {
        if(location.pathname==='/')dispatch(fetchAnimeData());
    }, [dispatch,location.pathname]);

    // Retry a partial Home only while this route is active and visible.
    // Fresh successful source responses are reused by the request cache.
    useEffect(() => {
        if(location.pathname!=='/'||!homePartial||homeLoading||!homeExpiresAt)return;
        let timer;
        const schedule=()=>{
            clearTimeout(timer);
            if(document.hidden)return;
            timer=setTimeout(()=>dispatch(fetchAnimeData()),Math.max(0,homeExpiresAt-Date.now()));
        };
        schedule();
        document.addEventListener('visibilitychange',schedule);
        return()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',schedule);};
    },[dispatch,location.pathname,homePartial,homeLoading,homeExpiresAt]);

    useEffect(() => {
        const userData = localStorage.getItem('user');
        if (userData) {
            try {
                const parsedUser = JSON.parse(userData);
                dispatch(setUser(parsedUser));
            } catch {
                
                localStorage.removeItem('user');
            }
        }
    }, [dispatch]);

    return (
        <>
            {sparkleActivated&&<Suspense fallback={null}><SparkleEffect/></Suspense>}
            <ToastContainer />
            <Navbar />
            <AnimatePresence mode="wait">
                <Routes location={routeLocation}
                    key={
                        location.pathname
                    }>
                    <Route path="/"
                        element={
                            <PageWrapper navigationType={routeNavigationType}><Home navigationType={routeNavigationType} /></PageWrapper>
                        } />
                    <Route path="/category/:name"
                        element={
                            <PageWrapper navigationType={routeNavigationType}><Suspense fallback={routeFallback}><Category /></Suspense></PageWrapper>
                        } />
                    <Route path="/genre/:name"
                        element={
                            <PageWrapper navigationType={routeNavigationType}><Suspense fallback={routeFallback}><Genre /></Suspense></PageWrapper>
                        } />
                    <Route path="/anime/:id"
                        element={
                            <PageWrapper navigationType={routeNavigationType}><Suspense fallback={routeFallback}><Anime navigationType={routeNavigationType} /></Suspense></PageWrapper>
                        } />
                    <Route path="/producer/:name"
                        element={
                            <PageWrapper navigationType={routeNavigationType}><Suspense fallback={routeFallback}><Producer /></Suspense></PageWrapper>
                        } />
                    <Route  path="/episodes/:id/:name?/:server?/:category?/:episodeId?"
                        element={
                            <PageWrapper navigationType={routeNavigationType}><Suspense fallback={routeFallback}><WatchRoute /></Suspense></PageWrapper>
                        } />
                    <Route path="/search"
                        element={
                            <PageWrapper navigationType={routeNavigationType}><Suspense fallback={routeFallback}><Search /></Suspense></PageWrapper>
                        } />
                    <Route path="/profile"
                        element={
                            <PageWrapper navigationType={routeNavigationType}><Suspense fallback={routeFallback}><Profile /></Suspense></PageWrapper>
                        } />
                    <Route path="*" element={<PageWrapper navigationType={routeNavigationType}>
                        <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center gap-4 px-5 text-center">
                            <h1 className="text-5xl font-bold text-[#f47521]">404</h1>
                            <p>Không tìm thấy trang này.</p>
                            <Link to="/" className="bg-[#f47521] text-black font-bold rounded-xl px-4 py-3">Về trang chủ</Link>
                        </div>
                    </PageWrapper>}/>

                </Routes>
            </AnimatePresence>
            <Footer />

            <div className="fixed bottom-4 right-0 lg:right-10 z-40">
                <div className="relative group transform hover:-translate-y-2 transition-transform duration-700">
                    <button
                        onClick={openChat}
                        aria-label="Trợ lý trò chuyện AI"
                        className="relative w-12 lg:w-16 flex items-center justify-center hover:scale-105 transition-all duration-700"
                        title="Trợ lý trò chuyện AI"
                    >
                        <img
                            src={aigirl}
                            alt="Trợ lý AI"
                            className="w-full h-full object-contain animate-img"
                        />
                    </button>


                    {showGreeting && (
                        <div
                            className="absolute bottom-full right-0 mb-1"
                            style={{
                                animation: 'fadeInOut 4s ease-in-out'
                            }}
                        >
                            <div className="bg-gray-900/80 backdrop-blur-sm text-[#f47521] text-xs py-2 px-2 rounded-lg shadow-lg 
                            border border-[#f47521]/20 whitespace-nowrap animate-bounce">
                                Chào {user?.username ? user?.username : ''
                                }, tôi là trợ lý AI của bạn!
                                <div className="absolute bottom-1 right-20 transform translate-y-full">
                                    <div className="w-2 h-2 bg-gray-900/90 border-r border-b border-[#f47521]/20 rotate-45" />
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>


            {(chatActivated||isChatOpen)&&<Suspense fallback={isChatOpen?<div className="fixed bottom-24 right-4 z-50 bg-gray-900/80 rounded-xl p-3 text-sm text-gray-200" role="status">Đang tải trợ lý AI… <button className="text-[#f47521] ml-2" onClick={closeChat}>Đóng</button></div>:null}>
                <AiChat key={user?.id||user?._id||user?.username||'guest'} isOpen={isChatOpen} onClose={closeChat}/>
            </Suspense>}

        </>
    );
}

export default App;
