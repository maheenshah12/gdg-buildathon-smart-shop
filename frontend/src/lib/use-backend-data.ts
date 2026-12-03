"use client";
import { useCallback, useEffect, useState } from "react";
export function useBackendData<T>(load: () => Promise<T>) {
  const [state,setState]=useState<{data:T|null;loading:boolean;error:string|null}>({data:null,loading:true,error:null});
  const [generation,setGeneration]=useState(0);
  const reload=useCallback(()=>setGeneration(v=>v+1),[]);
  useEffect(()=>{
    let active=true;
    // Never retain one tenant's results after the provider/load changes.
    Promise.resolve().then(()=>{if(active)setState({data:null,loading:true,error:null});});
    load().then(data=>{if(active)setState({data,loading:false,error:null});})
      .catch(error=>{if(active)setState({data:null,loading:false,error:error instanceof Error?error.message:"Unable to load records."});});
    return ()=>{active=false;};
  },[load,generation]);
  useEffect(()=>{window.addEventListener("smartshop:data-changed",reload);return()=>window.removeEventListener("smartshop:data-changed",reload);},[reload]);
  return {...state,reload};
}
