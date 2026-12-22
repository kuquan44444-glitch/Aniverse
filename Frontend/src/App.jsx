// AOS removed
import React, { useEffect, useState, lazy, Suspense } from 'react';
import { Route, Routes, useLocation, useNavigationType, useParams } from 'react-router-dom';
import './App.css';
import Category from './pages/Category';
import Genre from './pages/Genre';
import Home from './pages/Home';
import { AnimatePresence } from 'framer-motion';
import Footer from './components/Footer';
import Navbar from './components/Navbar';
import PageWrapper from './components/PageWrapper';
import Anime from './pages/Anime';
import Producer from './pages/Producer'
import { fetchAnimeData } from './redux/apifetch/GetanimeDataSlice';
const Episodes=lazy(()=>import('./pages/Episodes'));
const OfficialWatch=lazy(()=>import('./components/OfficialEpisodePlayer'));
import {getOfficialSeries} from '../../Backend/services/official-episode-catalog.js';
import UnavailableEpisodes from './components/UnavailableEpisodes';
import Search from './pages/Search';
import { setUser, selectUser } from './redux/apifetch/AuthSlicer';
const Profile=lazy(()=>import('./pages/Profile'));
import ToastContainer from './components/Toast';
import AiChat from './components/AiChat';
import { FaRobot } from 'react-icons/fa';
import aigirl from './assets/aigirl.webp';
import { useSelector,useDispatch } from 'react-redux';
import { fetchChatHistory } from './redux/apifetch/aiChatSlice';
import SparkleEffect from './components/SparkleEffect'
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
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [showGreeting, setShowGreeting] = useState(true);
    const user = useSelector(selectUser);
    const homeExpiresAt=useSelector(state=>state.AnimeData.homeExpiresAt);
    const homePartial=useSelector(state=>state.AnimeData.AnimeData?.data?.data?.partial===true);
    const homeLoading=useSelector(state=>state.AnimeData.requests.home.loading);


    


       useEffect(() => {
         if (user) {
           dispatch(fetchChatHistory(user.token));
         }
       }, [isChatOpen, user, dispatch]);
   
    useEffect(() => {
        const handleBackButton = (event) => {
            if (isChatOpen) {
                event.preventDefault();
                window.history.pushState(null, '');
                setIsChatOpen(false);
            }
        };

        window.addEventListener('popstate', handleBackButton);
        
        // Handle initial state
        if (isChatOpen) {
            window.history.pushState({ chat: true }, '');
        }
        
        return () => {
            window.removeEventListener('popstate', handleBackButton);
        };
    }, [isChatOpen]);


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
            <SparkleEffect />
            <ToastContainer />
            <Navbar />
            <AnimatePresence mode="wait">
                <Routes location={location}
                    key={
                        location.pathname
                    }>
                    <Route path="/"
                        element={
                            <PageWrapper navigationType={navigationType}><Home navigationType={navigationType} /></PageWrapper>
                        } />
                    <Route path="/category/:name"
                        element={
                            <PageWrapper navigationType={navigationType}><Category /></PageWrapper>
                        } />
                    <Route path="/genre/:name"
                        element={
                            <PageWrapper navigationType={navigationType}><Genre /></PageWrapper>
                        } />
                    <Route path="/anime/:id"
                        element={
                            <PageWrapper navigationType={navigationType}><Anime navigationType={navigationType} /></PageWrapper>
                        } />
                    <Route path="/producer/:name"
                        element={
                            <PageWrapper navigationType={navigationType}><Producer /></PageWrapper>
                        } />
                    <Route  path="/episodes/:id/:name?/:server?/:category?/:episodeId?"
                        element={
                            <PageWrapper navigationType={navigationType}><Suspense fallback={routeFallback}><WatchRoute /></Suspense></PageWrapper>
                        } />
                    <Route path="/search"
                        element={
                            <PageWrapper navigationType={navigationType}><Search /></PageWrapper>
                        } />
                    <Route path="/profile"
                        element={
                            <PageWrapper navigationType={navigationType}><Suspense fallback={routeFallback}><Profile /></Suspense></PageWrapper>
                        } />
                </Routes>
            </AnimatePresence>
            <Footer />

            <div className="fixed bottom-4 right-0 lg:right-10 z-40">
                <div className="relative group transform hover:-translate-y-2 transition-transform duration-700">
                    <button
                        onClick={() => {
                            window.history.pushState({ chat: true }, '');
                            setIsChatOpen(true);
                        }}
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


            <AiChat
                isOpen={isChatOpen}
                onClose={() => setIsChatOpen(false)}
            />

        </>
    );
}

export default App;
