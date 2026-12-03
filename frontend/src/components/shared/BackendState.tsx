"use client";
import { LoadingSkeleton } from "./LoadingSkeleton";
import { ErrorState } from "./ErrorState";
export function BackendState({loading,error,onRetry}:{loading:boolean;error:string|null;onRetry:()=>void}) {
  if (loading) return <LoadingSkeleton />;
  return <ErrorState message={error || "No records were returned."} onRetry={onRetry} />;
}
