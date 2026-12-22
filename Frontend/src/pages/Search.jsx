import { viLabel } from '../i18n/vi.js';
import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchSearchSuggestions, clearSearchSuggestions, fetchSearchResults, clearSearchResult } from '../redux/apifetch/GetanimeDataSlice';
import { FaPlay, FaSearch } from 'react-icons/fa';
import { FiX, FiFilter } from 'react-icons/fi';
import { MdOutlineSentimentDissatisfied } from 'react-icons/md';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import SearchFilter from '../components/SearchFilter';
import AnimeCards from '../components/AnimeCards';
import { useNavigate } from 'react-router-dom';
import LoadingAnimation from '../components/LoadingAnimation';

export default function Search() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const activeSearch=useRef(null);
  const pendingPage=useRef(false);
  const [source, setSource] = useState('tenrai');
  const [sourceError, setSourceError] = useState(null);
  const requestVersion = useRef(0);
  const [isSearching, setIsSearching] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [filters, setFilters] = useState({
    genres: '',
    type: '',
    sort: '',
    season: '',
    language: '',
    status: '',
    rated: '',
    start_date: '',
    score: '',
  });
  const debounceTimeout = useRef(null);

  const { SearchSuggestionsData, requests, SearchResultData } = useSelector((state) => state.AnimeData);
  const loading=requests.suggestions.loading||requests.search.loading;

  const searchResult = SearchResultData?.data?.data?.animes;
  const hasNextPage=SearchResultData?.data?.data?.hasNextPage===true;
  const [showResults, setShowResults] = useState(false);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const appliedFilters = SearchResultData?.data?.data?.searchFilters || [];

  // Memoize suggestions to prevent unnecessary re-renders
  const suggestions = useMemo(() => {
    if (isSearching) {
      return [];
    }
    if (!SearchSuggestionsData?.data?.data) {
      return [];
    }
    const data = SearchSuggestionsData.data.data;
    if (Array.isArray(data)) {
      return data;
    } else if (data.suggestions && Array.isArray(data.suggestions)) {
      return data.suggestions;
    } else if (data.animes && Array.isArray(data.animes)) {
      return data.animes;
    }
    return [];
  }, [SearchSuggestionsData, isSearching]);

  const performSearch = useCallback((searchQuery) => {
    const version = requestVersion.current;
    const formattedQuery = searchQuery.trim();
    dispatch(fetchSearchSuggestions({ q: formattedQuery, source })).then(action => {
      if (version !== requestVersion.current) return;
      setIsSearching(false);
      if (!action.payload?.success || action.meta.requestStatus === 'rejected') setSourceError('Chưa tải được dữ liệu nguồn. Vui lòng thử lại sau.');
    });
  }, [dispatch, source]);

  const debouncedSearch = useCallback((searchQuery) => {
    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }
    setIsSearching(true);
    debounceTimeout.current = setTimeout(() => {
      performSearch(searchQuery);
    }, 1000);
  }, [performSearch]);

  useEffect(() => {
    if (!query.trim()) {
      setIsSearching(false);
      return;
    }
    debouncedSearch(query);
    return () => {
      if (debounceTimeout.current) {
        clearTimeout(debounceTimeout.current);
      }
    };
  }, [query, debouncedSearch]);

  useEffect(() => {
    if (!loading && isSearching) {
      setIsSearching(false);
    }
  }, [loading, isSearching]);

  useEffect(()=>()=>{requestVersion.current++;activeSearch.current=null;pendingPage.current=false;clearTimeout(debounceTimeout.current);},[]);

  const handleClear = useCallback(() => {
    clearTimeout(debounceTimeout.current);
    requestVersion.current++; activeSearch.current=null;pendingPage.current=false;setSourceError(null); setResultsLoading(false);
    setQuery('');
    setIsSearching(false);
    dispatch(clearSearchSuggestions());
    dispatch(clearSearchResult());
    setShowResults(false);
  }, [dispatch]);

  const handleInputChange = useCallback((e) => {
    clearTimeout(debounceTimeout.current);
    requestVersion.current++; activeSearch.current=null;pendingPage.current=false;setSourceError(null); setResultsLoading(false);
    setQuery(e.target.value);
    setIsSearching(true);
    dispatch(clearSearchSuggestions());
    dispatch(clearSearchResult());
    setShowResults(false);
  }, [dispatch]);

  const requestPage=useCallback((session,page)=>{
    if(pendingPage.current)return;
    pendingPage.current=true;
    setSourceError(null);setResultsLoading(true);
    const version=requestVersion.current;
    dispatch(fetchSearchResults({q:session.q,source:session.source,filters:session.filters,page})).then(action=>{
      if(version!==requestVersion.current||activeSearch.current!==session)return;
      pendingPage.current=false;setResultsLoading(false);
      if(!action.payload?.success){
        setSourceError(page>1?'Chưa tải thêm được kết quả. Vui lòng thử lại.':'Chưa tải được dữ liệu nguồn. Vui lòng thử lại sau.');
        return;
      }
      session.page=page;
      setShowResults(true);
    });
  },[dispatch]);

  const startSearch=useCallback((selectedFilters=filters)=>{
    const q=query.trim();
    if(!q)return;
    requestVersion.current++;
    clearTimeout(debounceTimeout.current);
    dispatch(clearSearchSuggestions());dispatch(clearSearchResult());
    setIsSearching(false);setShowResults(false);
    pendingPage.current=false;
    const session={q,source,filters:source==='tenrai'?{...selectedFilters}:{},page:0};
    activeSearch.current=session;
    requestPage(session,1);
  },[dispatch,filters,query,source,requestPage]);

  const handleKeyDown = e => {
    if(e.key==='Enter'&&query.trim()){e.preventDefault();startSearch();}
  };
  const loadMore=()=>{
    const session=activeSearch.current;
    if(session&&hasNextPage&&session.page>0&&!resultsLoading)requestPage(session,session.page+1);
  };
  const handleSourceChange = e => {
    requestVersion.current++;activeSearch.current=null;pendingPage.current=false;
    clearTimeout(debounceTimeout.current);
    setSource(e.target.value);
    setSourceError(null); setShowResults(false); setResultsLoading(false); setShowFilter(false);
    dispatch(clearSearchSuggestions()); dispatch(clearSearchResult());
  };
  const handleOpenFilter = useCallback(() => setShowFilter(true), []);
  const handleCloseFilter = useCallback(() => setShowFilter(false), []);
  const handleApplyFilter = useCallback((newFilters) => {
    setFilters(newFilters);
    setShowFilter(false);
    if(query.trim())startSearch(newFilters);
  }, [query,startSearch]);

  const showDropdown = useMemo(
    () => query.trim().length > 0 && isInputFocused && !showResults,
    [query, isInputFocused, showResults]
  );

  const showLoading = loading || isSearching;

  return (
    <div className="min-h-screen bg-black text-white mt-10" onBlur={e=>{if(!e.relatedTarget?.closest?.('[data-search-focus]'))setIsInputFocused(false);}}>
      {/* Professional Header Section */}
      <div className="relative overflow-hidden">
        {/* Subtle background pattern */}
        <div className="absolute inset-0 opacity-5">
          <div className="absolute inset-0 "></div>
        </div>
        
        <div className="relative z-10 max-w-6xl mx-auto px-6 pt-12">
          {/* Search Section */}
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-white mb-1 tracking-tight">
              Khám phá <span className="text-[#f47521]">Anime</span>
            </h1>
            <p className="text-base text-gray-400 font-light">
              Tìm kiếm hàng nghìn bộ anime
            </p>
            <label className="mt-3 inline-flex items-center gap-2 text-sm text-gray-300">
              Nguồn dữ liệu
              <select value={source} onChange={handleSourceChange} className="rounded-lg px-3 py-2 bg-gray-900 text-white border border-gray-700">
                <option value="tenrai">Tenrai</option>
                <option value="animapper" disabled>AniMapper (đang gián đoạn)</option>
              </select>
            </label>
            {source === "tenrai" && <p className="text-sm text-gray-400 mt-2">Danh mục anime và liên kết xem chính thức; không phải mọi phim đều có ở Việt Nam.</p>}
            {source === "animapper" && <p className="text-sm text-gray-400 mt-2">Tìm theo tên, ưu tiên tiếng Việt. Chưa có nguồn phát đã xác minh.</p>}
          
            
          </div>


          <div className="max-w-2xl text-center mx-auto">
            <div className={`relative text-sm text-gray-500 font-light group ${isInputFocused?'':'invisible'}`} aria-hidden={!isInputFocused}>
              Nhấn Enter để xem đầy đủ kết quả
            </div>
          </div>
          {/* Professional Search Bar */}
          <div className="max-w-2xl mx-auto">
            
            <div className="relative group" data-search-focus>
              {/* Search Input Container */}
              <div className="relative">
                <div className="absolute inset-0 bg-gray-900 backdrop-blur-sm rounded-2xl border-2 border-white/10 transition-all duration-300 group-focus-within:border-[#f47521]/50 "></div>
                
                <div className="relative flex items-center">
                  <div className="absolute left-6 z-10">
                    <FaSearch className="text-[#f47521] text-lg" />
                  </div>
                  
                  <input
                    type="text"
                    className="w-full bg-transparent text-white placeholder-gray-400 text-lg font-medium px-12 py-4 rounded-2xl border-0 outline-none focus:ring-0"
                    placeholder="Tìm kiếm anime"
                    aria-label="Tìm kiếm anime"
                    value={query}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    onFocus={() => setIsInputFocused(true)}
                    autoFocus
                  />
                  
                  <div className="absolute right-4 flex items-center gap-2">
                    {query && (
                      <button
                        className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-full transition-all duration-200"
                        onClick={handleClear}
                        aria-label="Xóa từ khóa"
                      >
                        <FiX className="text-lg" />
                      </button>
                    )}
                    
                    <button
                      className="flex items-center gap-2 px-4 py-2 bg-[#f47521] hover:bg-[#ff6600] text-black rounded-xl font-medium transition-all duration-200 hover:shadow-lg"
                      onClick={handleOpenFilter}
                      aria-label="Bộ lọc"
                      disabled={source === "animapper"}
                      title={source === "animapper" ? "Bộ lọc nâng cao chưa hỗ trợ trên AniMapper" : "Bộ lọc"}
                    >
                      <FiFilter className="text-sm" />
                      <span className="hidden sm:inline">Bộ lọc</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {sourceError && !(showResults&&hasNextPage) && <p role="alert" className="text-center text-orange-300 mt-4 px-4">{sourceError}</p>}

      {/* Filter Modal */}
      <AnimatePresence>
        {showFilter && (
          <Motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            initial={{ scale: 1 }}
            animate={{ opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            <Motion.div
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={handleCloseFilter}
            />

            
            <Motion.div
              className="relative z-10 w-full flex justify-center"
              initial={{ scale: .5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ duration: .5 }}
            >
              <SearchFilter
                open={showFilter}
                onClose={handleCloseFilter}
                onApply={handleApplyFilter}
                filters={filters}
              />
            </Motion.div>
          </Motion.div>
        )}
      </AnimatePresence>

      {/* Search Suggestions Dropdown */}
      <AnimatePresence mode="wait">
        {showDropdown && !showResults && !resultsLoading && (showLoading || suggestions.length > 0) && (
          <Motion.div
            key="search-dropdown" data-search-focus
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.4 }}
            className="max-w-2xl mx-auto px-6 mt-2 relative z-20"
          >
            <div className="bg-gray-900 border border-white/10 rounded-xl shadow-2xl backdrop-blur-md max-h-96 overflow-y-auto scrollbar-hide">
              {showLoading ? (
                <div className="p-8 flex justify-center">
                  <div className="flex items-center gap-3 text-gray-400">
                    <LoadingAnimation />
                  </div>
                </div>
              ) : (
                <div className="py-2">
                  {suggestions.map((suggestion, index) => (
                    <Motion.button
                      type="button"
                      key={suggestion.id || suggestion.mal_id || index}
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.9 }}
                      onPointerDown={e=>e.preventDefault()}
                      onClick={() => navigate(`/anime/${suggestion.id}`)}
                      className="w-full text-left flex items-center gap-4 px-4 py-4 hover:bg-white/5 cursor-pointer transition-all duration-200 border-b border-white/5 last:border-b-0 group"
                    >
                      {/* Anime Thumbnail */}
                      <div className="relative w-16 h-20 flex-shrink-0 overflow-hidden rounded-lg">
                        <img
                          src={suggestion.poster}
                          alt={suggestion.title || suggestion.name}
                          className="object-cover h-full w-full transition-transform duration-300 group-hover:scale-150"
                          onError={(e) => {
                            e.target.src = '/placeholder.jpg';
                          }}
                        />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                          <FaPlay className="text-white text-lg" />
                        </div>
                      </div>
                      
                      {/* Anime Information */}
                      <div className="flex-1 min-w-0">
                        <h4 className="text-white font-semibold text-base group-hover:text-[#f47521] transition-colors duration-200">
                          {suggestion.title || suggestion.name}
                        </h4>
                        
                        <div className="flex items-center gap-3 mt-2 text-sm text-gray-400">
                          {suggestion.moreInfo && suggestion.moreInfo[1] && (
                            <span className="px-2 py-1 bg-white/10 rounded-md text-xs font-medium">
                              {suggestion.moreInfo[1]}
                            </span>
                          )}
                          {suggestion.moreInfo && suggestion.moreInfo[2] && (
                            <span>{suggestion.moreInfo[2]}</span>
                          )}
                        </div>
                      </div>
                      
                      {/* Year */}
                      {suggestion.moreInfo && suggestion.moreInfo[0] && (
                        <div className="text-gray-500 text-sm font-medium flex-shrink-0">
                          {suggestion.moreInfo[0]}
                        </div>
                      )}
                    </Motion.button>
                  ))}
                </div>
              )}
            </div>
          </Motion.div>
        )}
      </AnimatePresence>

      {/* Loading State */}
      {resultsLoading && showResults === false && (
        <div className="flex justify-center py-16">
          <div className="flex items-center gap-3 text-gray-400">
           <LoadingAnimation />
          </div>
        </div>
      )}

      {/* Search Results Section */}
      {showResults && searchResult && (
        <div className="max-w-7xl mx-auto px-6 py-12">
          {/* Results Header */}
          <div className="mb-1">
            <div className="flex md:flex-row flex-col md:items-center max-md:gap-3 justify-between mb-1">
              <h2 className="text-2xl flex gap-2 items-center font-bold text-[#f47521]">
              <div className="w-1 h-6 bg-[#f47521] rounded-full"></div>
                Kết quả tìm kiếm
                <span className="ml-1 text-lg font-normal text-gray-400">
                  ({searchResult.length} kết quả)
                </span>
              </h2>
              
              {Object.keys(appliedFilters).length > 0 && (
                <button
                  className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg transition-all duration-500 font-medium"
                  onClick={() => {
                    const empty={genres:'',type:'',sort:'',season:'',language:'',status:'',rated:'',start_date:'',end_date:'',score:''};
                    setFilters(empty);startSearch(empty);
                  }}
                >
                  Xóa tất cả bộ lọc
                </button>
              )}
            </div>

            {/* Applied Filters */}
            {Object.keys(appliedFilters).length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
                  Bộ lọc đang áp dụng
                </h3>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(appliedFilters).map(([key, value]) => (
                    <span
                      key={key}
                      className="inline-flex items-center gap-2 px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-sm font-medium transition-all duration-200 cursor-default"
                    >
                      <span className="text-gray-300">
                        {viLabel(key)}:
                      </span>
                      <span className="text-white font-semibold">{viLabel(value)}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Results Grid */}
          <div className="border-t border-white/10">
            <AnimeCards data={searchResult} />
          </div>
          {hasNextPage&&<div className="flex flex-col items-center gap-2 pb-8">
            {sourceError&&<p className="text-sm text-orange-300" role="status">{sourceError}</p>}
            <button type="button" disabled={resultsLoading} onClick={loadMore} className="bg-gray-900 border border-[#f47521]/50 rounded-xl px-5 py-3 text-[#f47521] disabled:opacity-50">
              {resultsLoading?'Đang tải…':sourceError?'Thử tải thêm':'Xem thêm'}
            </button>
          </div>}
        </div>
      )}

      {/* No Results State */}
      {showResults && searchResult && searchResult.length === 0 && !hasNextPage && (
        <div className="flex flex-col items-center justify-center pb-20 text-center">
          <MdOutlineSentimentDissatisfied className="text-6xl  mb-4 text-[#f47521]" />
          <h3 className="text-xl font-semibold text-[#f47521] mb-2">Không tìm thấy kết quả</h3>
          <p className="text-gray-400 max-w-md">
            Hãy thử thay đổi từ khóa hoặc bộ lọc tìm kiếm.
          </p>
        </div>
      )}
    </div>
  );
}