import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";

import { api, unwrap, type components } from "@/shared/api";

export type EmployeeView = components["schemas"]["EmployeeView"];
export type Profile = components["schemas"]["Profile"];
export type Message = components["schemas"]["MessageView"];
export type ServiceRank = components["schemas"]["ServiceStatus"]["rank"];

export const employeeKeys = {
  all: ["employees"] as const,
  profile: (id: number) => ["employees", id] as const,
  messages: (id: number) => ["employees", id, "messages"] as const,
};

export const employeesQueryOptions = queryOptions({
  queryKey: employeeKeys.all,
  queryFn: () => unwrap(api.GET("/api/employees")),
});

export const profileQueryOptions = (id: number) =>
  queryOptions({
    queryKey: employeeKeys.profile(id),
    queryFn: () => unwrap(api.GET("/api/employees/{id}", { params: { path: { id } } })),
  });

// New messages from colleagues show up while the profile is open, like the old page's polling.
export const messagesQueryOptions = (id: number) =>
  queryOptions({
    queryKey: employeeKeys.messages(id),
    queryFn: () => unwrap(api.GET("/api/employees/{id}/messages", { params: { path: { id } } })),
    refetchInterval: 30_000,
  });

function useProfileMutation<T>(id: number, send: (input: T) => Promise<Profile>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: (profile) => {
      queryClient.setQueryData(employeeKeys.profile(id), profile);
      void queryClient.invalidateQueries({ queryKey: employeeKeys.all, exact: true });
    },
  });
}

export const useSavePhoto = (id: number) =>
  useProfileMutation(id, (photo: File) =>
    unwrap(
      api.PUT("/api/employees/{id}/photo", {
        params: { path: { id } },
        body: { photo: photo as unknown as string },
        bodySerializer: () => {
          const form = new FormData();
          form.append("photo", photo);
          return form;
        },
      }),
    ),
  );

export const useChangeServicePeriod = (id: number) =>
  useProfileMutation(id, (body: { serviceStartDate: string; serviceEndDate: string | null }) =>
    unwrap(api.PUT("/api/employees/{id}/service-period", { params: { path: { id } }, body })),
  );

export function useChangePassword(id: number) {
  return useMutation({
    mutationFn: (body: components["schemas"]["PasswordRequest"]) =>
      unwrap(api.PUT("/api/employees/{id}/password", { params: { path: { id } }, body })),
  });
}

function useMessageMutation<T>(id: number, send: (input: T) => Promise<Message[]>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: (messages) => {
      queryClient.setQueryData(employeeKeys.messages(id), messages);
    },
  });
}

export const useWriteMessage = (id: number) =>
  useMessageMutation(id, (body: { content: string; anonymous: boolean }) =>
    unwrap(api.POST("/api/employees/{id}/messages", { params: { path: { id } }, body })),
  );

export const useEditMessage = (id: number) =>
  useMessageMutation(id, ({ messageId, ...body }: { messageId: number; content: string; anonymous: boolean }) =>
    unwrap(api.PUT("/api/employees/{id}/messages/{messageId}", { params: { path: { id, messageId } }, body })),
  );

export const useDeleteMessage = (id: number) =>
  useMessageMutation(id, (messageId: number) =>
    unwrap(api.DELETE("/api/employees/{id}/messages/{messageId}", { params: { path: { id, messageId } } })),
  );
