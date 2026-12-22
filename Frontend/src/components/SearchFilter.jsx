import { viLabel } from '../i18n/vi.js';
import React, { useState, useEffect } from 'react';
import { useSelector,useDispatch } from "react-redux";
import { fetchCatalogGenres } from "../redux/apifetch/GetanimeDataSlice";

import Dropdown from './Dropdown';
import formgirl from '../assets/formgirl.webp'

const TYPES = [ "Most-Favorite",
  "Most-Popular",
  "Recently-Updated",
  "Recently-Added",
  "Top-Upcoming",
  "Top-Airing",
  "Movie",
  "Special",
  "OVA",
  "ONA",
  "TV",
  "Completed",];
const SORTS = ['recently-added','score', 'popularity', 'date', 'title'];
const SEASONS = ['spring', 'summer', 'fall', 'winter'];
const LANGUAGES = [];
const STATUSES = ['finished-airing', 'currently-airing', 'not-yet-aired'];
const RATED = ['g', 'pg', 'pg-13', 'r'];
const SCORES = ['good', 'very-good', 'bad'];

function toOptions(arr, capitalize = false, transform = null) {
  return arr.map(v => {
    const translated = viLabel(v);
    return {
      value: v,
      label: translated !== v ? translated : (transform ? transform(v) : (capitalize ? v.charAt(0).toUpperCase() + v.slice(1) : v.toUpperCase ? v.toUpperCase() : v))
    };
  });
}



export default function SearchFilter({ open, onClose, onApply, filters }) {
  const [localFilters, setLocalFilters] = useState(filters);
  const dispatch=useDispatch();
  const { AnimeData,CatalogGenres,requests } = useSelector((state) => state.AnimeData);
  const GENRES = CatalogGenres ?? AnimeData?.data?.data?.genres ?? [];
  const genreStatus=requests.catalogGenres;
  useEffect(()=>{if(open)dispatch(fetchCatalogGenres());},[open,dispatch]);

  useEffect(() => {
    setLocalFilters(filters);
  }, [filters, open]);

  if (!open) return null;

  const handleChange = (name, value) => {
    setLocalFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleApply = () => {
    onApply({
      ...localFilters,
      start_date: localFilters.start_date || '',
      end_date: localFilters.end_date || '',
    });
  };

  return (
    <div className="bg-gray-950 rounded-2xl shadow-2xl w-full max-w-2xl px-3 py-6 mx-2 sm:p-8 relative border border-[#f47521]/80">
       <div className="absolute left-1/2 -top-[4.5rem] transform -translate-x-1/2 z-20">
                <img 
                  src={formgirl} 
                  alt="Nhân vật anime"
                  className="w-28 h-28 object-contain drop-shadow-2xl"
                />
              </div>
        <button
          className="absolute top-4 right-4 text-[#f47521] text-2xl sm:text-3xl hover:text-[#f47521]/80 focus:outline-none"
          onClick={onClose}
          aria-label="Đóng"
        >
          &times;
        </button>
        <h2 className="text-xl sm:text-3xl font-bold mb-4 sm:mb-6 text-center text-[#f47521] tracking-tight">Bộ lọc tìm kiếm</h2>
        <div className="grid grid-cols-2 gap-6">
          {/* Genres */}
          <div>
            <label className="block text-xs sm:text-sm mb-1 font-semibold text-[#f47521]">Thể loại</label>
            <Dropdown
              options={[{ value: '', label: "Tất cả" }, ...toOptions(GENRES, true)]}
              value={localFilters.genres}
              onChange={v => handleChange('genres', v)}
              placeholder="Mọi thể loại"
            />
            {!GENRES.length&&genreStatus.loading&&<p className="text-xs text-gray-400 mt-1">Đang tải thể loại…</p>}
            {!GENRES.length&&genreStatus.error&&<button type="button" onClick={()=>dispatch(fetchCatalogGenres())} className="text-xs text-[#f47521] mt-1">Thử tải lại thể loại</button>}
          </div>
          {/* Type */}
          <div>
            <label className="block text-xs sm:text-sm mb-1 font-semibold text-[#f47521]">Loại phim</label>
            <Dropdown
              options={[{ value: '', label: "Tất cả" }, ...toOptions(TYPES, false, v => v.toUpperCase())]}
              value={localFilters.type}
              onChange={v => handleChange('type', v)}
              placeholder="Mọi loại phim"
            />
          </div>
          {/* Sort */}
          <div>
            <label className="block text-xs sm:text-sm mb-1 font-semibold text-[#f47521]">Sắp xếp theo</label>
            <Dropdown
              options={[{ value: '', label: "Mặc định" }, ...toOptions(SORTS, true)]}
              value={localFilters.sort}
              onChange={v => handleChange('sort', v)}
              placeholder="Mặc định"
            />
          </div>
          {/* Season */}
          <div>
            <label className="block text-xs sm:text-sm mb-1 font-semibold text-[#f47521]">Mùa</label>
            <Dropdown
              options={[{ value: '', label: "Tất cả" }, ...toOptions(SEASONS, true)]}
              value={localFilters.season}
              onChange={v => handleChange('season', v)}
              placeholder="Mọi mùa"
            />
          </div>
          {/* Language */}
          <div>
            <label className="block text-xs sm:text-sm mb-1 font-semibold text-[#f47521]">Ngôn ngữ</label>
            <Dropdown
              options={[{ value: '', label: "Tất cả" }, ...toOptions(LANGUAGES, false, v => v.toUpperCase())]}
              value={localFilters.language}
              onChange={v => handleChange('language', v)}
              placeholder="Mọi ngôn ngữ"
            />
          </div>
          {/* Status */}
          <div>
            <label className="block text-xs sm:text-sm mb-1 font-semibold text-[#f47521]">Trạng thái</label>
            <Dropdown
              options={[{ value: '', label: "Tất cả" }, ...toOptions(STATUSES, false, v => v.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()))]}
              value={localFilters.status}
              onChange={v => handleChange('status', v)}
              placeholder="Mọi trạng thái"
            />
          </div>
          {/* Rated */}
          <div>
            <label className="block text-xs sm:text-sm mb-1 font-semibold text-[#f47521]">Phân loại độ tuổi</label>
            <Dropdown
              options={[{ value: '', label: "Tất cả" }, ...toOptions(RATED, false, v => v.toUpperCase())]}
              value={localFilters.rated}
              onChange={v => handleChange('rated', v)}
              placeholder="Mọi phân loại độ tuổi"
            />
          </div>

           <div>
          <label className="block text-xs sm:text-sm mb-1 font-semibold text-[#f47521]">Điểm đánh giá</label>

            <Dropdown
              options={[{ value: '', label: "Tất cả" }, ...toOptions(SCORES, true)]}
              value={localFilters.score}
              onChange={v => handleChange('score', v)}
              placeholder="Mọi điểm đánh giá"
            />
          </div>
          {/* Start Date */}
          <div>
            <label className="block text-xs sm:text-sm mb-1 font-semibold text-[#f47521]">Ngày bắt đầu</label>
            <input
              type="text"
              name="start_date"
              value={localFilters.start_date || ''}
              onChange={e => handleChange('start_date', e.target.value)}
              className="w-full bg-slate-900 border border-gray-700 rounded-lg text-xs sm:text-sm px-2 py-2 sm:px-3 sm:py-2 text-[#F1EFEC] focus:border-[#f47521] focus:outline-none"
              placeholder="Năm-tháng-ngày (VD: 2024-01-01)"
            />
          </div>
          {/* End Date */}
          <div>
            <label className="block text-xs sm:text-sm mb-1 font-semibold text-[#f47521]">Ngày kết thúc</label>
            <input
              type="text"
              name="end_date"
              value={localFilters.end_date || ''}
              onChange={e => handleChange('end_date', e.target.value)}
              className="w-full bg-slate-900 border border-gray-700 rounded-lg text-xs sm:text-sm px-2 py-2 sm:px-3 sm:py-2 text-[#F1EFEC] focus:border-[#f47521] focus:outline-none"
              placeholder="Năm-tháng-ngày (VD: 2024-01-01)"
            />
          </div>
          {/* Score */}
         
        </div>
        <div className="flex justify-end mt-4 sm:mt-8 gap-2 sm:gap-3">
          {/* <button
            className="px-3 sm:px-5 py-1.5 sm:py-2 rounded-lg bg-gray-700 text-xs sm:text-base text-[#F1EFEC] hover:bg-gray-600 transition-colors font-semibold shadow"
            onClick={onClose}
          >
            Cancel
          </button> */}
          <button
            className="px-3 py-2 rounded-lg bg-[#f47521] text-base text-black hover:bg-[#d65d13] transition-colors font-semibold shadow-lg"
            onClick={handleApply}
          >
            Áp dụng
          </button>
        </div>
      </div>
  );
} 