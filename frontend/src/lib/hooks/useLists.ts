"use client";

import { useQuery } from "@tanstack/react-query";
import { api, unwrap } from "@/lib/api/client";

export function useGroups() {
  return useQuery({ queryKey: ["groups"], queryFn: () => unwrap(api.GET("/api/groups")) });
}

export function useTests() {
  return useQuery({ queryKey: ["tests"], queryFn: () => unwrap(api.GET("/api/tests")) });
}

export function useTemplates() {
  return useQuery({
    queryKey: ["test-templates"],
    queryFn: () => unwrap(api.GET("/api/test-templates")),
    staleTime: Infinity, // шаблоны меняются только с новой версией бэкенда
  });
}
