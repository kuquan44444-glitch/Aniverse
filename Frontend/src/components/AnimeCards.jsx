import { viLabel } from '../i18n/vi.js';
import { useEffect, useState } from "react";
import Title from "./Title";
import { FaHeart, FaBookmark, FaPlay } from "react-icons/fa";
import { MdVideoLibrary, MdSecurity } from "react-icons/md";
import InfiniteScroll from "react-infinite-scroll-component";
import { Link } from "react-router-dom";
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Autoplay } from 'swiper/modules';
import { useDispatch, useSelector } from 'react-redux';
import { selectUser } from '../redux/apifetch/AuthSlicer';
import { addToFavorites, addToWatchlist } from '../redux/apifetch/userAnime';
import { setShowAuthModel } from '../redux/apifetch/uiSlice';
import { useToast } from './Toast';
import 'swiper/css';
import 'swiper/css/navigation';
import LoadingAnimation from "./LoadingAnimation";
import { motion as Motion } from 'framer-motion';

export default function AnimeCards({
  data,
  name,
  scroll,
  fetchMoreData,
  hasMore
}) {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const { success, error } = useToast();
  const safeData = Array.isArray(data) ? data : [];

  const handleAddToFavorites = async (item) => {
    if (!user) {
      error("Vui lòng đăng nhập để thêm vào yêu thích");
      dispatch(setShowAuthModel(true));
      return;
    }


    try {
      const result = await dispatch(addToFavorites({
        token: user.token,
        anime: { id: item.id, name: item.name, poster: item.poster, episodes: item.episodes }
      })).unwrap();



      if (result.success) {
        success(result.message || `${item.name} đã được thêm vào yêu thích!`);
      } else {
        const errorMessage = result.message || (result.error?.message) || "Không thêm được vào yêu thích";
        error(errorMessage);
      }
    } catch (err) {

      const errorMessage = err?.response?.data?.message || err?.message || "Không thêm được vào yêu thích";
      error(errorMessage);
    }
  };

  const handleAddToWatchlist = async (item) => {
    if (!user) {
      error("Vui lòng đăng nhập để thêm vào danh sách xem sau");
      dispatch(setShowAuthModel(true));
      return;
    }
    try {
      const result = await dispatch(addToWatchlist({
        token: user.token,
        anime: { id: item.id, name: item.name, poster: item.poster, episodes: item.episodes }
      })).unwrap();

      if (result.success) {
        success(result.message || "Đã thêm vào danh sách xem sau");
      } else {
        error(result.message || (result.error?.message) || "Không thêm được vào danh sách xem sau");
      }
    } catch (err) {
      error(err?.response?.data?.message || err?.message || "Không thêm được vào danh sách xem sau");
    }
  };

  const navId = name ? name.replace(/\s+/g, '-') : 'animecards';
  const [swiper,setSwiper]=useState(null);
  const [capacity,setCapacity]=useState(Infinity);
  // Count even a partially visible slide, as Swiper does in auto mode.
  // Short rows stay finite on all viewport sizes; large rows loop only when
  // the real container can hold fewer cards than the available data.
  useEffect(()=>{
    if(!scroll||!swiper||swiper.destroyed)return;
    const el=swiper.el;
    const measure=()=>{
      const slide=el.querySelector('.swiper-slide');
      const width=slide?.getBoundingClientRect().width;
      if(width>0&&el.clientWidth>0)setCapacity(Math.ceil(el.clientWidth/(width+30)));
    };
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(el);
    const slide=el.querySelector('.swiper-slide');
    if(slide)observer.observe(slide);
    return()=>observer.disconnect();
  },[scroll,swiper,safeData.length]);
  const loop=safeData.length>Math.max(6,capacity);
  // Autoplay is allowed only in view. A deliberate user gesture keeps priority.
  useEffect(()=>{
    if(!scroll||!swiper||swiper.destroyed)return;
    const el=swiper.el,reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible=false,hover=false,touch=false,resumeTimer;
    const sync=()=>{
      if(swiper.destroyed)return;
      if(safeData.length>1&&!swiper.isLocked&&visible&&!hover&&!touch&&!document.hidden&&!reduce.matches)swiper.autoplay.start();
      else swiper.autoplay.stop();
    };
    const pause=()=>{clearTimeout(resumeTimer);touch=true;sync();};
    const release=()=>{if(!touch)return;clearTimeout(resumeTimer);resumeTimer=setTimeout(()=>{touch=false;sync();},2500);};
    const enter=()=>{hover=true;sync();};
    const leave=()=>{hover=false;sync();};
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();},{threshold:0.15});
    swiper.autoplay.stop();observer.observe(el);
    el.addEventListener('pointerenter',enter);el.addEventListener('pointerleave',leave);
    el.addEventListener('pointerdown',pause,{passive:true});
    window.addEventListener('pointerup',release,{passive:true});
    window.addEventListener('pointercancel',release,{passive:true});
    document.addEventListener('visibilitychange',sync);
    swiper.on("lock unlock resize",sync);
    reduce.addEventListener?.('change',sync);
    return()=>{observer.disconnect();clearTimeout(resumeTimer);if(!swiper.destroyed){swiper.autoplay.stop();swiper.off('lock unlock resize',sync);}
      el.removeEventListener('pointerenter',enter);el.removeEventListener('pointerleave',leave);
      el.removeEventListener('pointerdown',pause);window.removeEventListener('pointerup',release);window.removeEventListener('pointercancel',release);
      document.removeEventListener('visibilitychange',sync);reduce.removeEventListener?.('change',sync);
    };
  },[scroll,swiper,safeData.length,loop]);

  const renderCard = (item, index) => (
    <Link to={`/anime/${item.id}`} key={index}>
      <Motion.div
        {...(!scroll ? {
          initial: { opacity: 0, y: 60 },
          whileInView: { opacity: 1, y: 0 },
          exit: { opacity: 0, y: -40 },
          viewport: { once: true },
          transition: { duration: .6 }
        } : {})}
        className={`group cursor-pointer relative overflow-hidden snap-start flex-shrink-0 transition-all duration-300 ${scroll ? "min-w-[140px] sm:min-w-[180px] md:min-w-[200px] lg:min-w-[230px] xl:min-w-[270px]" : "w-full"}`}
      >
        {/* Crunchyroll-style Card Container */}
        <div className="relative overflow-hidden group-hover:border-[#f47521]/50 transition-all duration-500">

          {/* Image Container - Crunchyroll aspect ratio */}
          <div className="relative w-full aspect-[2/3] rounded-md overflow-hidden">
            <img
              src={item.poster}
              loading="lazy" decoding="async"
              alt={item.name}
              className="w-full h-full object-cover rounded-md transition-transform duration-500 group-hover:scale-150"
            />
            {item.rating && (
              <div className=" flex items-center gap-1 absolute top-3 right-3 p-1 text-sm rounded-md bg-gray-950/50 backdrop-blur-sm">
                <MdSecurity className="text-[#f47521]" size={14} />
                <span>{item.rating}</span>
              </div>
            )}
            {/* Hover Overlay */}
            <div className="absolute inset-0 rounded-md flex justify-center items-center bg-gray-950/80 opacity-0 group-hover:opacity-100 transition-all duration-500">
              {/* Top Action Buttons */}
              <div className="absolute bottom-3 left-3 flex gap-3" onClick={(e) => e.preventDefault()}>
                <button
                  type="button"
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleAddToFavorites(item); }}
                  className="w-6 h-6 md:h-10 md:w-10  flex items-center justify-center rounded-full bg-gray-900/80 backdrop-blur-sm border text-gray-400 border-[#f47521] hover:text-[#f47521] hover:bg-[#f47521]/10 transition-all duration-300"
                  title="Thêm vào yêu thích"
                >
                  <FaHeart className="text-xs md:text-base" />
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleAddToWatchlist(item); }}
                  className="w-6 h-6 md:h-10 md:w-10 flex items-center justify-center rounded-full bg-gray-900/80 backdrop-blur-sm border text-gray-400 border-[#f47521] hover:text-[#f47521] hover:bg-[#f47521]/10 transition-all duration-300"
                  title="Thêm vào xem sau"
                >
                  <FaBookmark className="text-xs md:text-base" />
                </button>
              </div>

              {/* Bottom Info on Hover */}
              <div className="absolute top-3 left-1 right-0 p-3">
                <div className="space-y-1">
                  {item.type && (
                    <span className="md:inline-block bg-[#f47521]/20 text-[#f47521] px-2 py-1 rounded text-xs font-medium border border-[#f47521]/30">
                      {viLabel(item.type)}
                    </span>
                  )}
                  {item.episodes?.sub && (
                    <div className="hidden md:flex items-center gap-1 text-sm text-gray-300">
                      <MdVideoLibrary className="text-[#f47521]" size={12} />
                      <span>Phụ đề | {item.episodes.sub} Tập</span>
                    </div>
                  )}
                  {item.episodes?.dub && (
                    <div className="hidden md:flex items-center gap-1 text-sm text-gray-300">
                      <MdVideoLibrary className="text-[#f47521]" size={12} />
                      <span>Lồng tiếng | {item.episodes.dub} Tập</span>
                    </div>
                  )}


                </div>
              </div>

              <div className="hover:scale-110 rounded-full p-3 text-[#f47521] cursor-pointer border border-[#f47521]/50 hover:text-[#f47521] bg-[#f47521]/10 transition-all duration-500"><FaPlay className="text-xs md:text-lg" /> </div>
            </div>
          </div>

          {/* Content Section - Always Visible */}
          <div className="p-3 space-y-2">
            {/* Title */}
            <h3 className="text-sm font-bold text-white group-hover:text-[#f47521] transition-colors duration-300 line-clamp-2 leading-tight">
              {item.name}
            </h3>

            {/* Episode Info - Always Visible */}
            <div className="flex items-center justify-between text-xs text-gray-400">
              <div className="flex items-center gap-2">
                {item.episodes?.sub && <span>Phụ đề</span>}
                {item.episodes?.sub && item.episodes?.dub && <span>|</span>}
                {item.episodes?.dub && <span>Lồng tiếng</span>}
              </div>

            </div>
          </div>
        </div>
      </Motion.div>
    </Link>
  );

  return (
    <div className="w-full max-w-[98%] mx-auto px-2 sm:px-4 md:px-6 py-4 text-white font-['Crunchyroll_Atyp',_sans-serif] relative">
      <div className={`${scroll ? 'my-0' : 'my-6'}`}>
        <Title name={name} anime={scroll ? "Anime" : ''} />
      </div>
      {scroll ? (
        <div className="relative">
          <div className="pointer-events-none absolute left-0 top-0 h-full w-10 z-20 bg-gradient-to-r from-black via-black/10 to-transparent" />
          <div className="pointer-events-none absolute right-0 top-0 h-full w-10 z-20 bg-gradient-to-l from-black via-black/10 to-transparent" />
          <Swiper
            modules={[Navigation, Autoplay]}
            loop={loop}
            autoplay={{
              delay: 2200,
              disableOnInteraction: true,
              pauseOnMouseEnter: false,
              reverseDirection: false
            }}
            speed={500}
            navigation={{ nextEl: `.swiper-next-${navId}`, prevEl: `.swiper-prev-${navId}` }}
            onSwiper={setSwiper}
            slidesPerView="auto"
            spaceBetween={30}
            allowTouchMove={true}
            grabCursor={true}
            watchOverflow={true}
            touchRatio={1}
            touchAngle={35}
            longSwipes={true}
            longSwipesRatio={0.5}
            longSwipesMs={300}
            followFinger={true}
            shortSwipes={true}
            threshold={12}
            touchMoveStopPropagation={false}
            simulateTouch={true}
            touchStartPreventDefault={false}
            touchStartForcePreventDefault={false}
            resistance={true}
            resistanceRatio={0.85}
            className="pb-4 rounded-2xl bg-transparent relative z-10" style={{touchAction:"pan-y"}}
          >
            {safeData.map((item, index) => (
              <SwiperSlide key={index} className="!w-[140px] sm:!w-[180px] md:!w-[200px] lg:!w-[230px] xl:!w-[270px] flex-shrink-0 snap-start">
                {renderCard(item, index)}
              </SwiperSlide>
            ))}
          </Swiper>
        </div>
      ) : (
        <div className="w-full">
          <InfiniteScroll
            dataLength={safeData.length}
            next={fetchMoreData}
            hasMore={hasMore}
            loader={
              <div className="col-span-full flex justify-center items-center py-8">
                <LoadingAnimation />
              </div>
            }
           
            className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 md:gap-5 lg:gap-6"
            style={{ overflow: 'visible' }}
          >
            {safeData.map(renderCard)}
          </InfiniteScroll>
        </div>
      )}
    </div>
  );
}