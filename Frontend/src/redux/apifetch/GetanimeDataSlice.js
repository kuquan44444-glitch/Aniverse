import {createTenrai} from '../../../../Backend/services/tenrai.js';
const tenraiBrowser=createTenrai();
const wrapCatalog=async result=>({success:true,data:{data:await result}});
import { createSlice, createAsyncThunk, createAction } from '@reduxjs/toolkit';
import axios from 'axios';

const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:6789';

// Keep successful Home data in this SPA for Back/Forward navigation.
const HOME_TTL=300000, PARTIAL_TTL=30000;
const homeProgress=createAction('AnimeData/homeProgress');
export const fetchAnimeData = createAsyncThunk(
  'AnimeData/fetchAnimeData',
  async (_, {dispatch,requestId,getState}) => {
    const state=getState().AnimeData;
    const previous=state.homeExpiresAt?state.AnimeData?.data?.data:undefined;
    return wrapCatalog(tenraiBrowser.home({
      previous,
      onProgress:(data,section,succeeded)=>dispatch(homeProgress({requestId,data,section,succeeded}))
    }));
  },
  {condition:(options,{getState})=>{
    const state=getState().AnimeData;
    return !state.requests.home.loading && (options?.force===true || Date.now()>=state.homeExpiresAt);
  }}
);

// Navbar and search filters must work on a cold non-Home route.
export const fetchCatalogGenres = createAsyncThunk(
  'AnimeData/fetchCatalogGenres',
  async ()=>tenraiBrowser.genreNames(),
  {condition:(_, {getState})=>{
    const state=getState().AnimeData;
    return !state.requests.catalogGenres.loading&&Date.now()>=state.genresExpiresAt;
  }}
);

// Async thunk to fetch paginated category anime data
export const fetchCategoryAnimeData = createAsyncThunk(
  'AnimeData/fetchCategoryAnimeData',
  async ({ name, page }) => {
    return wrapCatalog(tenraiBrowser.category(name,page));
  }
);

export const fetchGenreAnimeData = createAsyncThunk(
  'AnimeData/fetchGenreAnimeData',
  async ({ name, page }) => {
    return wrapCatalog(tenraiBrowser.genre(name,page));
  }
);

export const fetchCardAnimeData = createAsyncThunk(
  'CardAnimeData/fetchCardAnimeData',
  async (id) => {
    if (String(id).startsWith("tenrai-")) return wrapCatalog(tenraiBrowser.detail(id));
    const response = await axios.get(`${backendUrl}/api/anime/animedata/${id}`);
    return response.data;
  }
);

export const fetchProducerAnimeData = createAsyncThunk(
  'AnimeData/fetchProducerAnimeData',
  async ({ name, page }) => {
    return wrapCatalog(tenraiBrowser.producer(name,page));
  }
);


export const fetchEpisodesData = createAsyncThunk(
  'AnimeData/fetchEpisodesData',
  async (id) => {
    const response = await axios.get(`${backendUrl}/api/anime/episodes/${id}`);
    return response.data;
  }
);

export const fetchEpisodesServerData = createAsyncThunk(
  'AnimeData/fetchEpisodesServerData',
  async (episodeId) => {
    const response = await axios.post(`${backendUrl}/api/anime/episodes-server`, {
      episodeId: episodeId
    });
    return response.data;
  }
);

export const fetchEpisodesStreamLink = createAsyncThunk(
  'AnimeData/fetchEpisodesStreamLink',
  async ({ episodeId, server, category }) => {
  
    const response = await axios.post(`${backendUrl}/api/anime/episodes-stream-links`, {
      episodeId: episodeId,
      server: server,
      category: category,
    });
    return response.data;
  }
);



export const fetchSearchSuggestions = createAsyncThunk(
  'AnimeData/fetchSearchSuggestions',
  async ({ q, source }) => {
    if (source !== "animapper") return wrapCatalog(tenraiBrowser.search(q,{},5).then(x=>({suggestions:x.animes})));
    const response = await axios.get(`${backendUrl}/api/anime/animapper/suggest`, { params: { q } }); return response.data;
  }
);


export const fetchSearchResults = createAsyncThunk(
  'AnimeData/fetchSearchResults',
  async ({ q, source, filters = {}, page = 1 }) => {
    if (source !== "animapper") return wrapCatalog(tenraiBrowser.search(q, filters, 20, page));
    const response = await axios.get(`${backendUrl}/api/anime/animapper/search`, { params: { q } }); return response.data;
  }
);


export const fetchAnimeRecommendations = createAsyncThunk(
  'AnimeData/fetchAnimeRecommendations',
  async id => ({id,animes:await tenraiBrowser.recommendations(id)})
);

// Helper functions for localStorage
const saveEpisodeImageToStorage = (image) => {
  try {
    localStorage.setItem('episodeImage', image);
  } catch {
    // console.error('Failed to save episode image to localStorage:', error);
  }
};

const getEpisodeImageFromStorage = () => {
  try {
    return localStorage.getItem('episodeImage');
  } catch {
    // console.error('Failed to get episode image from localStorage:', error);
    return null;
  }
};

const clearEpisodeImageFromStorage = () => {
  try {
    localStorage.removeItem('episodeImage');
  } catch {
    // console.error('Failed to clear episode image from localStorage:', error);
  }
};

// Each request family owns its loading/error state; unrelated responses cannot
// replace the current page or clear another request's pending state.
const requestStatus = () => ({loading:false,error:null,id:null});
const groups = [
  [fetchAnimeData,'AnimeData','home'],
  [fetchCatalogGenres,'CatalogGenres','catalogGenres'],
  [fetchCardAnimeData,'CardAnimeData','detail'],
  [fetchCategoryAnimeData,'CategoryAnimeData','category',true],
  [fetchGenreAnimeData,'GenreAnimeData','genre',true],
  [fetchProducerAnimeData,'ProducerAnimeData','producer',true],
  [fetchSearchSuggestions,'SearchSuggestionsData','suggestions'],
  [fetchSearchResults,'SearchResultData','search',true],
  [fetchAnimeRecommendations,'RecommendationsData','recommendations'],
  [fetchEpisodesData,'EpisodesData','episodes'],
  [fetchEpisodesServerData,'EpisodesServerData','servers'],
  [fetchEpisodesStreamLink,'EpisodeStreamLinks','stream'],
];
const initialState = {
  ...Object.fromEntries(groups.map(([,field])=>[field,null])),
  requests:Object.fromEntries(groups.map(([,,group])=>[group,requestStatus()])),
  EpisodeImage:getEpisodeImageFromStorage(),
  homeExpiresAt:0,
  genresExpiresAt:0,
};
function clearRequest(state,field,group){
  state[field]=null;
  state.requests[group]=requestStatus();
}
const GetanimeDataSlice=createSlice({
  name:'AnimeData',initialState,
  reducers:{
    setEpisodeImage:(state,action)=>{state.EpisodeImage=action.payload;saveEpisodeImageToStorage(action.payload);},
    clearEpisodeImage:state=>{state.EpisodeImage=null;clearEpisodeImageFromStorage();},
    loadEpisodeImageFromStorage:state=>{const stored=getEpisodeImageFromStorage();if(stored)state.EpisodeImage=stored;},
    clearSearchSuggestions:state=>clearRequest(state,'SearchSuggestionsData','suggestions'),
    clearSearchResult:state=>clearRequest(state,'SearchResultData','search'),
    clearRecommendations:state=>clearRequest(state,'RecommendationsData','recommendations'),
    clearCategoryData:state=>clearRequest(state,'CategoryAnimeData','category'),
    clearGenreData:state=>clearRequest(state,'GenreAnimeData','genre'),
    clearProducerData:state=>clearRequest(state,'ProducerAnimeData','producer'),
  },
  extraReducers:builder=>{
    builder.addCase(homeProgress,(state,{payload:{requestId,data,section,succeeded}})=>{
      if(state.requests.home.id!==requestId)return;
      // Preserve an existing completed Home layout until a refresh settles.
      // On first load, expose each completed row immediately.
      if(!state.homeExpiresAt)state.AnimeData={success:true,data:{data}};
      if(section==='genres'&&succeeded&&!state.requests.catalogGenres.loading){
        state.CatalogGenres=data.genres;
        state.genresExpiresAt=Date.now()+HOME_TTL;
      }
    });
    for(const [thunk,field,group,paginated] of groups){
      builder.addCase(thunk.pending,(state,action)=>{
        state.requests[group]={loading:true,error:null,id:action.meta.requestId};
        if(group==='detail'||group==='recommendations'||(paginated&&(action.meta.arg.page??1)===1))state[field]=null;
      }).addCase(thunk.fulfilled,(state,action)=>{
        if(state.requests[group].id!==action.meta.requestId)return;
        state.requests[group]=requestStatus();
        if(paginated&&(action.meta.arg.page>1||group==='search')&&Array.isArray(action.payload?.data?.data?.animes)){
          const prev=action.meta.arg.page>1?(state[field]?.data?.data?.animes||[]):[];
          const next=action.payload.data?.data?.animes||[];
          state[field]={...action.payload,data:{...action.payload.data,data:{...action.payload.data.data,animes:[...new Map([...prev,...next].map(item=>[item.id,item])).values()]}}};
        }else state[field]=action.payload;
        if(group==='home')state.homeExpiresAt=Date.now()+(action.payload.data.data.partial?PARTIAL_TTL:HOME_TTL);
        if(group==='catalogGenres')state.genresExpiresAt=Date.now()+HOME_TTL;
      }).addCase(thunk.rejected,(state,action)=>{
        if(state.requests[group].id!==action.meta.requestId)return;
        state.requests[group]={loading:false,error:action.meta.aborted?null:action.error.message,id:null};
      });
    }
  }
});
export const {setEpisodeImage,clearEpisodeImage,loadEpisodeImageFromStorage,clearSearchSuggestions,clearSearchResult,clearRecommendations,clearCategoryData,clearGenreData,clearProducerData}=GetanimeDataSlice.actions;
export default GetanimeDataSlice.reducer;
