"use client";

import { useQuery } from "@tanstack/react-query";
import { api, unwrap } from "@/lib/api/client";

export function useSubjects() {
  return useQuery({ queryKey: ["subjects"], queryFn: () => unwrap(api.GET("/api/subjects")) });
}
