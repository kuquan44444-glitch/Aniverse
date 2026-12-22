import { viLabel } from '../i18n/vi.js';
import { useState } from "react";
import {
    FaPlay,
    FaStar,
    FaClock,
    FaHeart
} from "react-icons/fa";
import { RiBookmarkLine } from "react-icons/ri";
import { MdHd, MdSubtitles } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import { setEpisodeImage, clearEpisodeImage } from '../redux/apifetch/GetanimeDataSlice';
import { useDispatch, useSelector } from 'react-redux';
import { selectUser } from '../redux/apifetch/AuthSlicer';
import { setShowAuthModel } from '../redux/apifetch/uiSlice';
import { addToFavorites, addToWatchlist } from '../redux/apifetch/userAnime';
import { useToast } from './Toast';


export default function Season({ data, hasEmbeddedEpisodes=false, official=null }) {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const user = useSelector(selectUser);
    const { success, error } = useToast();


    const handleAddToFavorites = async (item) => {
        if (!user) {
            error("Vui lòng đăng nhập để thêm vào yêu thích");
            dispatch(setShowAuthModel(true));
            return;
        }


        try {
            const result = await dispatch(addToFavorites({
                token: user.token,
                anime: {
                    id: item.id,
                    name: item.name,
                    poster: item.poster,
                    episodes: item.episodes
                }
            })).unwrap();


            if (result.success) {
                success(result.message || `${item.name
                    } đã được thêm vào yêu thích!`);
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
                anime: {
                    id: item.id,
                    name: item.name,
                    poster: item.poster,
                    episodes: item.episodes
                }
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


    const [showFullDescription, setShowFullDescription] = useState(false);

    if (!data)
        return null;



    const {
        poster,
        name: metadataName,
        stats,
        description,
        id,
        anilistId,
        malId
    } = data.anime.info;
    const name = official?.series.title || metadataName;
    const episodeSummary = official ? `${official.episodes.length}/${official.total} tập có nguồn chính thức` :
        (data.anime.info.totalEpisodes ? data.anime.info.totalEpisodes + " tập" : "Chưa rõ số tập");
    const subtitleCount = official ? (official.series.language === "Việt sub" ? official.episodes.length : 0) : (stats?.episodes?.sub || "Chưa rõ");
    const dubCount = official ? (official.series.language.includes("lồng tiếng") ? official.episodes.length : 0) : (stats?.episodes?.dub || "Chưa rõ");
    const { studios, genres, producers } = data.anime.moreInfo;
    const metadataOnly = data.metadataOnly === true;
    const item = {
        id: id || malId || anilistId,
        name,
        poster
    };

    return (
        <section className="relative w-full min-h-screen bg-black text-white overflow-hidden">
            {/* Enhanced background */}
            <div className="absolute inset-0">
                <img src={poster} decoding="async"
                    alt={name}
                    className="w-full h-full object-cover opacity-40" />
                <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/60 to-black/40" />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/20" />
            </div>

            {/* Main content container */}
            <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="min-h-screen flex items-center py-16 lg:pt-20 pb-0">
                    <div className="w-full">

                        {/* Mobile Poster Section - Top Center */}
                        <div className="lg:hidden flex flex-col items-center mb-8 space-y-4">
                            <div className="relative group max-w-[12rem] w-full">
                                <div className="relative overflow-hidden bg-gray-900/40 backdrop-blur-sm border-2 border-gray-700/50 rounded-xl p-2 group-hover:border-[#f47521] transition-all duration-500">
                                    <img src={poster} decoding="async"
                                        alt={name}
                                        className="w-full h-auto rounded-lg shadow-2xl transform group-hover:scale-150 transition-all duration-500" />
                                 {!metadataOnly && <div className="absolute inset-0 w-full text-[#f47521]  bg-gray-950/70 opacity-0 hover:opacity-100 transition-all duration-500 h-full flex justify-center items-center">
                                    <div 
                                    onClick={
                                        () => {
                                            if (metadataOnly) { if (hasEmbeddedEpisodes) navigate(`/episodes/${encodeURIComponent(id)}/${encodeURIComponent(name)}`); return; }
                                            navigate(`/episodes/${id || malId || anilistId
                                                }/${name}`)
                                            dispatch(clearEpisodeImage());
                                            dispatch(setEpisodeImage(poster));
                                        }
                                    }
                                    className="hover:scale-110 cursor-pointer transition-all duration-500"><FaPlay size={35} /></div>  
                                      </div>}
                                </div>
                            </div>
                            {/* Anime name below poster */}
                            <h1 className="text-xl font-black leading-tight text-[#f47521] drop-shadow-lg text-center">
                                {name}
                            </h1>
                            {metadataOnly && <p className="text-sm text-gray-300">{episodeSummary} · {data.anime.info.status || "Chưa rõ trạng thái"}{official?.status === "error" && <span> · Chưa cập nhật được danh sách. <button type="button" className="text-[#f47521]" onClick={official.retry}>Thử lại danh sách</button></span>}</p>}
                        </div>

                        {/* Mobile Content Section */}
                        <div className="lg:hidden">
                            {/* Quick Info Bar */}
                           

                            {/* Synopsis Card */}
                            <div className="bg-gray-900/10 backdrop-blur-[.1px] border border-gray-700/50 rounded-xl p-6 space-y-4">
                                <h3 className="text-xl font-bold text-white flex items-center gap-3">
                                    <div className="w-1 h-6 bg-[#f47521] rounded-full"></div>
                                    Tóm tắt nội dung
                                </h3>
                                <div className="space-y-3">
                                    <div className="relative overflow-hidden">
                                        <p className={
                                            `text-base text-gray-100 leading-relaxed transition-all duration-700 ease-in-out ${showFullDescription ? "max-h-[2000px] opacity-100" : "max-h-[130px] opacity-90"
                                            }`
                                        }>
                                            {description} </p>
                                        {
                                            // !showFullDescription && description.length > 300 && (
                                            //     // <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-gray-900/80 to-transparent pointer-events-none" />
                                            // )
                                        } </div>
                                    {
                                        description.length > 305 && (
                                            <button onClick={
                                                () => {
                                                    setShowFullDescription(!showFullDescription)
                                                    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' })
                                                }
                                            }
                                                className="inline-flex items-center gap-2 text-sm font-semibold text-[#f47521] hover:text-white transition-all duration-300 group">
                                                <span>{
                                                    showFullDescription ? "Thu gọn" : "Đọc thêm"
                                                }</span>
                                                <svg className={
                                                    `w-4 h-4 transition-transform duration-300 group-hover:translate-y-0.5 ${showFullDescription ? 'rotate-180' : ''
                                                    }`
                                                }
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M19 9l-7 7-7-7" />
                                                </svg>
                                            </button>
                                        )
                                    } </div>
                            </div>

                            {/* Enhanced Stats Grid */}
                            <div className="rounded-xl p-6">
                                {/* <h3 className="text-xl font-bold text-white flex items-center gap-3 mb-6">
                                    <div className="w-1 h-6 bg-[#f47521] rounded-full"></div>
                                    Details
                                </h3> */}
                                <div className="grid grid-cols-3 lg:grid-cols-5 gap-6">
                                    <div className="text-center space-y-1">
                                        <div className="w-12 h-12 bg-[#f47521]/20 rounded-full flex items-center justify-center mx-auto">
                                            <FaStar className="text-[#f47521]"
                                                size={20} />
                                        </div>
                                        <p className="text-xs text-gray-400 uppercase tracking-wider font-medium">Đánh giá</p>
                                        <p className="text-lg font-bold text-white">
                                            {
                                                stats?.rating || "Chưa rõ"
                                            }</p>
                                    </div>
                                    <div className="text-center space-y-1">
                                        <div className="w-12 h-12 bg-[#f47521]/20 rounded-full flex items-center justify-center mx-auto">
                                            <MdSubtitles className="text-[#f47521]"
                                                size={20} />
                                        </div>
                                        <p className="text-xs text-gray-400 uppercase tracking-wider font-medium">{official ? "Tập phụ đề chính thức" : "Tập phụ đề"}</p>
                                        <p className="text-lg font-bold text-white">
                                            {
                                                subtitleCount
                                            }</p>
                                    </div>
                                    <div className="text-center space-y-1">
                                        <div className="w-12 h-12 bg-[#f47521]/20 rounded-full flex items-center justify-center mx-auto">
                                            <MdHd className="text-[#f47521]"
                                                size={20} />
                                        </div>
                                        <p className="text-xs text-gray-400 uppercase tracking-wider font-medium">{official ? "Tập lồng tiếng chính thức" : "Tập lồng tiếng"}</p>
                                        <p className="text-lg font-bold text-white">
                                            {
                                                dubCount
                                            }</p>
                                    </div>
                                    <div className="text-center space-y-1">
                                        <div className="w-12 h-12 bg-[#f47521]/20 rounded-full flex items-center justify-center mx-auto">
                                            <FaClock className="text-[#f47521]"
                                                size={20} />
                                        </div>
                                        <p className="text-xs text-gray-400 uppercase tracking-wider font-medium">Hãng sản xuất</p>
                                        <p className="text-lg font-bold text-white truncate"
                                            title={studios}>
                                            {
                                                studios || "Chưa rõ"
                                            }</p>
                                    </div>
                                    <div className="text-center space-y-1">
                                            <div className="w-12 h-12 bg-[#f47521]/20 rounded-full flex items-center justify-center mx-auto">
                                                <MdHd className="text-[#f47521]"
                                                    size={20} />
                                            </div>
                                            <p className="text-xs text-gray-400 uppercase tracking-wider font-medium">Chất lượng</p>
                                            <p className="text-lg font-bold text-white truncate"
                                                title={studios}>
                                                {
                                                    stats.quality || "Chưa rõ"
                                                }</p>
                                        </div>
                                </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex flex-wrap items-center gap-3">
                                <button onClick={
                                    () => {
                                        if (metadataOnly) { if (hasEmbeddedEpisodes) navigate(`/episodes/${encodeURIComponent(id)}/${encodeURIComponent(name)}`); return; }
                                            navigate(`/episodes/${id || malId || anilistId
                                            }/${name}`)
                                        dispatch(clearEpisodeImage());
                                        dispatch(setEpisodeImage(poster));
                                    }
                                }
                                    disabled={metadataOnly && !hasEmbeddedEpisodes}
                                    className="group relative overflow-hidden disabled:opacity-60 disabled:cursor-not-allowed bg-[#f47521] hover:bg-[#ff6600] text-black font-bold px-3 py-4 rounded-xl transition-all duration-300">
                                    <div className="relative flex items-center gap-1">
                                        <FaPlay size={15} />
                                        <span className="text-sm font-bold">{metadataOnly && !hasEmbeddedEpisodes ? "CHƯA CÓ NGUỒN PHÁT" : "XEM PHIM"}</span>
                                    </div>
                                </button>

                                <button onClick={
                                    (e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        handleAddToWatchlist(item);
                                    }
                                }
                                title="Thêm vào xem sau"
                                    className="group relative flex items-center justify-center w-14 h-14 bg-gray-900/80 backdrop-blur-sm border-2 border-[#f47521]/50 text-[#f47521] hover:border-[#f47521] hover:bg-[#f47521]/10 rounded-xl transition-all duration-300 ">
                                    <RiBookmarkLine size={22}
                                        className="group-hover:scale-110 transition-transform duration-300" />
                                  
                                </button>

                                <button onClick={
                                    (e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        handleAddToFavorites(item);
                                    }
                                }
                                 title="Thêm vào yêu thích"
                                    className="group relative flex items-center justify-center w-14 h-14 bg-gray-900/80 backdrop-blur-sm border-2 border-gray-600/50 text-gray-400 hover:border-[#f47521]/50 hover:text-[#f47521] hover:bg-[#f47521]/10 rounded-xl transition-all duration-300">
                                    <FaHeart size={20}
                                        className="group-hover:scale-110 transition-transform duration-300" />
                                   
                                </button>
                            </div>

                            {/* Tags Card */}
                            {
                                Boolean(genres?.length || producers?.length) && (
                                    <div data-detail-tags className="bg-gray-900/10 mt-4 backdrop-blur-[.1px] border border-gray-700/50 rounded-xl p-3 sm:p-4 space-y-3">
                                      

                                        {
                                            genres?.length > 0 && (
                                                <div className="space-y-1.5">
                                                    <h4 className="text-sm font-semibold text-[#f47521] flex items-center gap-1.5">
                                                        <div className="w-1.5 h-1.5 bg-[#f47521] rounded-full"></div>
                                                        Thể loại
                                                    </h4>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {
                                                            genres.map((genre) => (
                                                                <button type="button" onClick={
                                                                    () => navigate(`/genre/${genre.replace(/\s+/g, '-')
                                                                        }`)
                                                                }
                                                                    key={genre}
                                                                    className="group cursor-pointer bg-gray-800/60  border border-gray-700/50 hover:border-[#f47521]/50 px-2.5 py-1 min-h-8 max-w-full break-words rounded-md text-xs sm:text-sm text-gray-300 hover:text-[#f47521] transition-all duration-300">
                                                                    {viLabel(genre)} </button>
                                                            ))
                                                        } </div>
                                                </div>
                                            )
                                        }

                                        {
                                            producers?.length > 0 && (
                                                <div className="space-y-1.5">
                                                    <h4 className="text-sm font-semibold text-[#f47521] flex items-center gap-1.5">
                                                        <div className="w-1.5 h-1.5 bg-[#f47521] rounded-full"></div>
                                                        Nhà sản xuất
                                                    </h4>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {
                                                            producers.map((producer) => (
                                                                <button type="button" onClick={
                                                                    () => navigate(`/producer/${producer.replace(/\s+/g, '-')
                                                                        }`)
                                                                }
                                                                    key={producer}
                                                                    className="group cursor-pointer bg-gray-800/60  border border-gray-700/50 hover:border-[#f47521]/50 px-2.5 py-1 min-h-8 max-w-full break-words rounded-md text-xs sm:text-sm text-gray-300 hover:text-[#f47521] transition-all duration-300">
                                                                    {producer} </button>
                                                            ))
                                                        } </div>
                                                </div>
                                            )
                                        } </div>
                                )
                            } </div>

                        {/* Desktop Layout */}
                        <div className="hidden lg:grid lg:grid-cols-12 gap-8 items-start">
                            {/* Main content - spans 7 columns */}
                            <div className="lg:col-span-7">
                                {/* Hero Title - Desktop only */}
                                <div className="space-y-6">
                                   
                                    {/* Quick Info Bar */}
                                   
                                </div>

                                {/* Synopsis Card */}
                                <div className="bg-gray-900/10 backdrop-blur-[.1px] border border-gray-700/50 rounded-xl p-6 space-y-4 mb-5">
                                    <h3 className="text-xl font-bold text-white flex items-center gap-3">
                                        <div className="w-1 h-6 bg-[#f47521] rounded-full"></div>
                                        Tóm tắt nội dung
                                    </h3>
                                    <div className="space-y-3">
                                        <div className="relative overflow-hidden">
                                            <p className={
                                                `text-base text-gray-100 leading-relaxed transition-all duration-700 ease-in-out ${showFullDescription ? "max-h-[2000px] opacity-100" : "max-h-[130px] opacity-90"
                                                }`
                                            }>
                                                {description} </p>
                                            {
                                                !showFullDescription && description.length > 300 && (
                                                    <div className="absolute bottom-0 left-0 right-0 h-12 pointer-events-none" />
                                                )
                                            } </div>
                                        {
                                            description.length > 305 && (
                                                <button onClick={
                                                    () => {
                                                        setShowFullDescription(!showFullDescription)
                                                        window.scrollTo({ top: 0, left: 0, behavior: 'smooth' })
                                                    }
                                                }
                                                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#f47521] hover:text-white transition-all duration-300 group">
                                                    <span>{
                                                        showFullDescription ? "Thu gọn" : "Đọc thêm"
                                                    }</span>
                                                    <svg className={
                                                        `w-4 h-4 transition-transform duration-300 ${showFullDescription ? 'rotate-180' : ''
                                                        }`
                                                    }
                                                        fill="none"
                                                        stroke="currentColor"
                                                        viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round"
                                                            strokeWidth={2}
                                                            d="M19 9l-7 7-7-7" />
                                                    </svg>
                                                </button>
                                            )
                                        } </div>
                                </div>

                                {/* Enhanced Stats Grid */}
                                <div className=" rounded-xl mb-5">
                                   
                                    <div className="grid grid-cols-3 lg:grid-cols-5 gap-3">
                                        <div className="text-center space-y-2">
                                            <div className="w-12 h-12 bg-[#f47521]/20 rounded-full flex items-center justify-center mx-auto">
                                                <FaStar className="text-[#f47521]"
                                                    size={20} />
                                            </div>
                                            <p className="text-xs text-gray-400 uppercase tracking-wider font-medium">Đánh giá</p>
                                            <p className="text-lg font-bold text-white">
                                                {
                                                    stats?.rating || "Chưa rõ"
                                                }</p>
                                        </div>
                                        <div className="text-center space-y-2">
                                            <div className="w-12 h-12 bg-[#f47521]/20 rounded-full flex items-center justify-center mx-auto">
                                                <MdSubtitles className="text-[#f47521]"
                                                    size={20} />
                                            </div>
                                            <p className="text-xs text-gray-400 uppercase tracking-wider font-medium">{official ? "Tập phụ đề chính thức" : "Tập phụ đề"}</p>
                                            <p className="text-lg font-bold text-white">
                                                {
                                                    subtitleCount
                                                }</p>
                                        </div>
                                        <div className="text-center space-y-2">
                                            <div className="w-12 h-12 bg-[#f47521]/20 rounded-full flex items-center justify-center mx-auto">
                                            <MdSubtitles className="text-[#f47521]"
                                                    size={20} />
                                            </div>
                                            <p className="text-xs text-gray-400 uppercase tracking-wider font-medium">{official ? "Tập lồng tiếng chính thức" : "Tập lồng tiếng"}</p>
                                            <p className="text-lg font-bold text-white">
                                                {
                                                    dubCount
                                                }</p>
                                        </div>
                                        <div className="text-center space-y-2">
                                            <div className="w-12 h-12 bg-[#f47521]/20 rounded-full flex items-center justify-center mx-auto">
                                                <FaClock className="text-[#f47521]"
                                                    size={20} />
                                            </div>
                                            <p className="text-xs text-gray-400 uppercase tracking-wider font-medium">Hãng sản xuất</p>
                                            <p className="text-lg font-bold text-white truncate"
                                                title={studios}>
                                                {
                                                    studios || "Chưa rõ"
                                                }</p>
                                        </div>
                                        <div className="text-center space-y-2">
                                            <div className="w-12 h-12 bg-[#f47521]/20 rounded-full flex items-center justify-center mx-auto">
                                                <MdHd className="text-[#f47521]"
                                                    size={20} />
                                            </div>
                                            <p className="text-xs text-gray-400 uppercase tracking-wider font-medium">Chất lượng</p>
                                            <p className="text-lg font-bold text-white truncate"
                                                title={studios}>
                                                {
                                                    stats.quality || "Chưa rõ"
                                                }</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="flex flex-wrap items-center gap-4 mb-5">
                                    <button onClick={
                                        () => {
                                            if (metadataOnly) { if (hasEmbeddedEpisodes) navigate(`/episodes/${encodeURIComponent(id)}/${encodeURIComponent(name)}`); return; }
                                            navigate(`/episodes/${id || malId || anilistId
                                                }/${name}`)
                                            dispatch(clearEpisodeImage());
                                            dispatch(setEpisodeImage(poster));
                                        }
                                    }
                                        disabled={metadataOnly && !hasEmbeddedEpisodes}
                                        className="group relative overflow-hidden disabled:opacity-60 disabled:cursor-not-allowed bg-[#f47521] hover:bg-[#ff6600] text-black font-bold px-8 py-4 rounded-xl transition-all duration-300   transform">
                                        <div className="relative flex items-center gap-3">
                                            <FaPlay size={18} />
                                            <span className="text-base font-bold">{metadataOnly && !hasEmbeddedEpisodes ? "CHƯA CÓ NGUỒN PHÁT" : "XEM PHIM"}</span>
                                        </div>
                                    </button>

                                    <button onClick={
                                        (e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            handleAddToWatchlist(item);
                                        }
                                    }
                                    title="Thêm vào xem sau"
                                        className="group relative flex items-center justify-center w-14 h-14 bg-gray-900/80 backdrop-blur-sm border-2 border-[#f47521]/50 text-[#f47521] hover:border-[#f47521] hover:bg-[#f47521]/10 rounded-xl transition-all duration-300 ">
                                        <RiBookmarkLine size={22}
                                            className="group-hover:scale-110 transition-transform duration-300" />
                                       
                                    </button>

                                    <button onClick={
                                        (e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            handleAddToFavorites(item);
                                        }
                                    }
                                    title="Thêm vào yêu thích"
                                        className="group relative flex items-center justify-center w-14 h-14 bg-gray-900/80 backdrop-blur-sm border-2 border-gray-600/50 text-gray-400 hover:border-[#f47521]/50 hover:text-[#f47521] hover:bg-[#f47521]/10 rounded-xl transition-all duration-300 ">
                                        <FaHeart size={20}
                                            className="group-hover:scale-110 transition-transform duration-300" />
                                       
                                    </button>
                                </div>

                                {/* Tags Card */}
                                {
                                    Boolean(genres?.length || producers?.length) && (
                                        <div data-detail-tags className="bg-gray-900/10 backdrop-blur-[.1px] border border-gray-700/50 rounded-xl p-3 sm:p-4 space-y-3">
                                            {/* <h3 className="text-xl font-bold text-white flex items-center gap-3">
                                                <div className="w-1 h-6 bg-[#f47521] rounded-full"></div>
                                                Categories
                                            </h3> */}

                                            {
                                                genres?.length > 0 && (
                                                    <div className="space-y-1.5">
                                                        <h4 className="text-sm font-semibold text-[#f47521] flex items-center gap-1.5">
                                                            <div className="w-1.5 h-1.5 bg-[#f47521] rounded-full"></div>
                                                            Thể loại
                                                        </h4>
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {
                                                                genres.map((genre) => (
                                                                    <button type="button" onClick={
                                                                        () => navigate(`/genre/${genre.replace(/\s+/g, '-')
                                                                            }`)
                                                                    }
                                                                        key={genre}
                                                                        className="group cursor-pointer bg-gray-800/60 border border-gray-700/50 hover:border-[#f47521]/50 px-2.5 py-1 min-h-8 max-w-full break-words rounded-md text-xs sm:text-sm text-gray-300 hover:text-[#f47521] transition-all duration-300">
                                                                        {viLabel(genre)} </button>
                                                                ))
                                                            } </div>
                                                    </div>
                                                )
                                            }

                                            {
                                                producers?.length > 0 && (
                                                    <div className="space-y-1.5">
                                                        <h4 className="text-sm font-semibold text-[#f47521] flex items-center gap-1.5">
                                                            <div className="w-1.5 h-1.5 bg-[#f47521] rounded-full"></div>
                                                            Nhà sản xuất
                                                        </h4>
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {
                                                                producers.map((producer) => (
                                                                    <button type="button" onClick={
                                                                      
                                                                        () => navigate(`/producer/${producer.replace(/\s+/g, '-')
                                                                            }`)
                                                                    }
                                                                        key={producer}
                                                                        className="group cursor-pointer bg-gray-800/60 border border-gray-700/50 hover:border-[#f47521]/50 px-2.5 py-1 min-h-8 max-w-full break-words rounded-md text-xs sm:text-sm text-gray-300 hover:text-[#f47521] transition-all duration-300">
                                                                        {producer} </button>
                                                                ))
                                                            } </div>
                                                    </div>
                                                )
                                            } </div>
                                    )
                                } </div>

                            {/* Desktop Sidebar - Poster */}
                            <div className="lg:col-span-5 lg:mt-10 flex justify-center lg:justify-end">
                                <div className="relative group max-w-sm w-full">
                                    <div className="relative overflow-hidden bg-gray-900/40 backdrop-blur-sm border-2 border-gray-700/50 rounded-xl p-2 group-hover:border-[#f47521] transition-all duration-500">
                                        <img src={poster} decoding="async"
                                            alt={name}
                                        className="w-full h-auto rounded-lg shadow-2xl transform group-hover:scale-150 transition-all duration-500" />
                                      {!metadataOnly && <div className="absolute inset-0 w-full text-[#f47521]  bg-gray-950/80 opacity-0 hover:opacity-100 transition-all duration-500 h-full flex justify-center items-center">
                                    <div 
                                    onClick={
                                        () => {
                                            if (metadataOnly) { if (hasEmbeddedEpisodes) navigate(`/episodes/${encodeURIComponent(id)}/${encodeURIComponent(name)}`); return; }
                                            navigate(`/episodes/${id || malId || anilistId
                                                }/${name}`)
                                            dispatch(clearEpisodeImage());
                                            dispatch(setEpisodeImage(poster));
                                        }
                                    }
                                    className="hover:scale-110 cursor-pointer rounded-full p-3 text-[#f47521] border border-[#f47521]/50 hover:text-[#f47521] bg-[#f47521]/10 transition-all duration-500"><FaPlay size={25} /></div>  
                                      </div>}
                                    </div>
                                    <h1 className="text-4xl mt-2 text-center font-black leading-tight text-[#f47521] drop-shadow-lg">
                                        {name} </h1>
                                    {metadataOnly && <p className="text-center text-sm text-gray-300 mt-2">{episodeSummary} · {data.anime.info.status || "Chưa rõ trạng thái"}{official?.status === "error" && <span> · Chưa cập nhật được danh sách. <button type="button" className="text-[#f47521]" onClick={official.retry}>Thử lại danh sách</button></span>}</p>}

                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
