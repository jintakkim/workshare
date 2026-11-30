import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";

import { api, ApiError, unwrap, type components } from "@/shared/api";

export type Session = components["schemas"]["SessionResponse"];
export type Credentials = components["schemas"]["LoginRequest"];

const sessionKey = ["session"] as const;

// A missing session is an answer, not a failure: the app shows the login screen instead of an error.
export const sessionQueryOptions = queryOptions({
  queryKey: sessionKey,
  queryFn: async (): Promise<Session | null> => {
    try {
      return await unwrap(api.GET("/api/session"));
    } catch (error) {
      if (error instanceof ApiError && error.isUnauthorized) return null;
      throw error;
    }
  },
  staleTime: "static",
});

export function getHomePath(session: Session): "/admin/leave" | "/sharing-shop" {
  return session.role === "ADMIN" ? "/admin/leave" : "/sharing-shop";
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credentials: Credentials) => unwrap(api.POST("/api/session", { body: credentials })),
    onSuccess: (session) => {
      queryClient.setQueryData(sessionKey, session);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.DELETE("/api/session")),
    onSuccess: () => {
      queryClient.clear();
    },
  });
}
