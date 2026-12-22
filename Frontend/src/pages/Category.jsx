import {useParams} from 'react-router-dom';
import {useSelector,useDispatch} from 'react-redux';
import {useEffect,useRef,useState} from 'react';
import AnimeCards from '../components/AnimeCards';
import LoadingAnimation from '../components/LoadingAnimation';
import {fetchCategoryAnimeData,clearCategoryData} from '../redux/apifetch/GetanimeDataSlice';

export default function Category() {
 const {name}=useParams(),dispatch=useDispatch();
 const data=useSelector(state=>state.AnimeData.CategoryAnimeData);
 const {loading,error}=useSelector(state=>state.AnimeData.requests.category);
 const page=useRef(1),pending=useRef(false),generation=useRef(0);
 const [attempted,setAttempted]=useState(false);
 useEffect(()=>{
   generation.current++;page.current=1;pending.current=true;setAttempted(false);
   const key=generation.current;
   const task=dispatch(fetchCategoryAnimeData({name,page:1}));
   task.finally(()=>{if(key===generation.current){pending.current=false;setAttempted(true);}});
   return()=>{generation.current++;task.abort();dispatch(clearCategoryData());};
 },[name,dispatch]);
 const animes=data?.data?.data?.animes||[];
 const fetchPage=(next)=>{
   if(pending.current||loading)return;
   const key=generation.current;pending.current=true;
   dispatch(fetchCategoryAnimeData({name,page:next})).then(result=>{
      if(key!==generation.current)return;
      pending.current=false;setAttempted(true);
      if(fetchCategoryAnimeData.fulfilled.match(result))page.current=next;
   });
 };
 const hasMore=!!data&&data.data?.data?.hasNextPage===true&&!error;
 if(!animes.length){
   if(!attempted||loading)return <div className="w-full min-h-screen bg-black text-white flex items-center justify-center"><LoadingAnimation/></div>;
   return <div className="min-h-screen flex flex-col gap-4 items-center justify-center text-white p-6 text-center"><p role="status">{error?"Không tải được danh mục. Vui lòng thử lại.":"Chưa có anime trong danh mục này."}</p>{error&&<button className="bg-[#f47521] rounded-lg px-4 py-2 text-black" onClick={()=>fetchPage(1)}>Thử lại</button>}</div>;
 }
 return <div className="mt-16">
   <AnimeCards data={animes} name={(data?.data?.data?.producerName||name).toUpperCase()} scroll={false} fetchMoreData={()=>fetchPage(page.current+1)} hasMore={hasMore}/>
   {error&&<div className="text-center text-white p-4"><p>Chưa tải thêm được anime.</p><button className="text-[#f47521]" onClick={()=>fetchPage(page.current+1)}>Thử lại</button></div>}
 </div>;
}
