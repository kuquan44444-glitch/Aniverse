import {createTenrai} from '../../../../Backend/services/tenrai.js';
const tenraiBrowser=createTenrai();
const wrapCatalog=async result=>({success:true,data:{data:await result}});
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:6789';

// Async thunk to fetch all anime data
export const fetchAnimeData = createAsyncThunk(
  'AnimeData/fetchAnimeData',
  async () => {
    return wrapCatalog(tenraiBrowser.home());
  }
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
  async ({ q, source, filters = {} }) => {
    if (source !== "animapper") return wrapCatalog(tenraiBrowser.search(q,{},5).then(x=>({suggestions:x.animes})));
    const response = await axios.get(`${backendUrl}/api/anime/animapper/suggest`, { params: { q } }); return response.data;
  }
);


export const fetchSearchResults = createAsyncThunk(
  'AnimeData/fetchSearchResults',
  async ({ q, source, filters = {} }) => {
    if (source !== "animapper") return wrapCatalog(tenraiBrowser.search(q, filters));
    const response = await axios.get(`${backendUrl}/api/anime/animapper/search`, { params: { q } }); return response.data;
  }
);


// Helper functions for localStorage
const saveEpisodeImageToStorage = (image) => {
  try {
    localStorage.setItem('episodeImage', image);
  } catch (error) {
    // console.error('Failed to save episode image to localStorage:', error);
  }
};

const getEpisodeImageFromStorage = () => {
  try {
    return localStorage.getItem('episodeImage');
  } catch (error) {
    // console.error('Failed to get episode image from localStorage:', error);
    return null;
  }
};

const clearEpisodeImageFromStorage = () => {
  try {
    localStorage.removeItem('episodeImage');
  } catch (error) {
    // console.error('Failed to clear episode image from localStorage:', error);
  }
};

// Each request family owns its loading/error state; unrelated responses cannot
// replace the current page or clear another request's pending state.
const requestStatus = () => ({loading:false,error:null,id:null});
const groups = [
  [fetchAnimeData,'AnimeData','home'],
  [fetchCardAnimeData,'CardAnimeData','detail'],
  [fetchCategoryAnimeData,'CategoryAnimeData','category',true],
  [fetchGenreAnimeData,'GenreAnimeData','genre',true],
  [fetchProducerAnimeData,'ProducerAnimeData','producer',true],
  [fetchSearchSuggestions,'SearchSuggestionsData','suggestions'],
  [fetchSearchResults,'SearchResultData','search'],
  [fetchEpisodesData,'EpisodesData','episodes'],
  [fetchEpisodesServerData,'EpisodesServerData','servers'],
  [fetchEpisodesStreamLink,'EpisodeStreamLinks','stream'],
];
const initialState = {
  ...Object.fromEntries(groups.map(([,field])=>[field,null])),
  requests:Object.fromEntries(groups.map(([,,group])=>[group,requestStatus()])),
  EpisodeImage:getEpisodeImageFromStorage(),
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
    clearCategoryData:state=>clearRequest(state,'CategoryAnimeData','category'),
    clearGenreData:state=>clearRequest(state,'GenreAnimeData','genre'),
    clearProducerData:state=>clearRequest(state,'ProducerAnimeData','producer'),
  },
  extraReducers:builder=>{
    for(const [thunk,field,group,paginated] of groups){
      builder.addCase(thunk.pending,(state,action)=>{
        state.requests[group]={loading:true,error:null,id:action.meta.requestId};
        if(group==='detail'||(paginated&&action.meta.arg.page===1))state[field]=null;
      }).addCase(thunk.fulfilled,(state,action)=>{
        if(state.requests[group].id!==action.meta.requestId)return;
        state.requests[group]=requestStatus();
        if(paginated&&action.meta.arg.page>1){
          const prev=state[field]?.data?.data?.animes||[];
          const next=action.payload.data?.data?.animes||[];
          state[field]={...action.payload,data:{...action.payload.data,data:{...action.payload.data.data,animes:[...new Map([...prev,...next].map(item=>[item.id,item])).values()]}}};
        }else state[field]=action.payload;
      }).addCase(thunk.rejected,(state,action)=>{
        if(state.requests[group].id!==action.meta.requestId)return;
        state.requests[group]={loading:false,error:action.meta.aborted?null:action.error.message,id:null};
      });
    }
  }
});
export const {setEpisodeImage,clearEpisodeImage,loadEpisodeImageFromStorage,clearSearchSuggestions,clearSearchResult,clearCategoryData,clearGenreData,clearProducerData}=GetanimeDataSlice.actions;
export default GetanimeDataSlice.reducer;
