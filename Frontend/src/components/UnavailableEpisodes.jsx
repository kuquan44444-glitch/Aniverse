import {useEffect} from 'react';
import {Link} from 'react-router-dom';
import {useDispatch,useSelector} from 'react-redux';
import {fetchCardAnimeData} from '../redux/apifetch/GetanimeDataSlice';
import {isTenraiId} from '../../../Backend/services/tenrai.js';

// Tenrai catalog entries without a verified in-site episode never mount the
// retired HLS player. Metadata links are already HTTPS allowlisted by Tenrai.
export default function UnavailableEpisodes({animeId}){
 const dispatch=useDispatch();
 const {CardAnimeData,requests}=useSelector(state=>state.AnimeData);
 const data=CardAnimeData?.data?.data;
 const anime=data?.anime?.info?.id===animeId?data:null;
 const hasMetadata=!!anime;
 const loading=requests.detail.loading;
 useEffect(()=>{
  if(isTenraiId(animeId)&&!hasMetadata)dispatch(fetchCardAnimeData(animeId));
 },[animeId,hasMetadata,dispatch]);
 const links=anime?.officialWatchLinks||[];
 return <div className="min-h-screen bg-black text-white flex flex-col gap-4 items-center justify-center text-center p-5">
  <p>Nguồn phát cũ không còn khả dụng. Anime này chưa có nguồn phát chính thức trên AnimeVN.</p>
  {loading&&!anime&&<p className="text-sm text-gray-400">Đang kiểm tra thông tin nguồn chính thức…</p>}
  {links.length>0&&<div className="flex flex-col items-center gap-2">
   <p className="text-sm text-gray-400">Dịch vụ chính thức được danh mục cung cấp (tùy khu vực và quyền truy cập):</p>
   {links.map(link=><a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer" className="text-[#f47521]">{link.name}{link.region?' ('+link.region+')':''}</a>)}
  </div>}
  <Link to={'/anime/'+encodeURIComponent(animeId)} className="text-[#f47521]">Quay lại thông tin anime</Link>
 </div>;
}
