import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";

import { api, unwrap, type components } from "@/shared/api";
import type { Attendance } from "@/shared/lib/attendance";

export type AdminLeave = components["schemas"]["AdminLeave"];
export type AdminEmployees = components["schemas"]["AdminEmployees"];
export type AdminEmployee = components["schemas"]["AdminEmployee"];
export type HolidayMonth = components["schemas"]["HolidayMonth"];
export type ActivityCard = components["schemas"]["Card"];
export type ActivityDetail = components["schemas"]["Detail"];
export type SupportRoster = components["schemas"]["SupportRoster"];

const adminKey = ["admin"] as const;

export const adminLeaveQueryOptions = (employeeId: number | undefined, date: string | undefined) =>
  queryOptions({
    queryKey: [...adminKey, "leave", employeeId ?? null, date ?? null] as const,
    queryFn: () =>
      unwrap(
        api.GET("/admin/leave", {
          params: { query: { ...(employeeId ? { employeeId } : {}), ...(date ? { date } : {}) } },
        }),
      ),
  });

export const adminEmployeesQueryOptions = queryOptions({
  queryKey: [...adminKey, "employees"] as const,
  queryFn: () => unwrap(api.GET("/admin/employees")),
});

export const adminEmployeeQueryOptions = (id: number) =>
  queryOptions({
    queryKey: [...adminKey, "employees", id] as const,
    queryFn: () => unwrap(api.GET("/admin/employees/{id}", { params: { path: { id } } })),
  });

export const holidaysQueryOptions = (date: string | undefined) =>
  queryOptions({
    queryKey: [...adminKey, "holidays", date ?? null] as const,
    queryFn: () => unwrap(api.GET("/admin/holidays", { params: { query: date ? { date } : {} } })),
  });

export const activitiesQueryOptions = queryOptions({
  queryKey: [...adminKey, "activities"] as const,
  queryFn: () => unwrap(api.GET("/admin/activities")),
});

export const activityQueryOptions = (code: string) =>
  queryOptions({
    queryKey: [...adminKey, "activities", code] as const,
    queryFn: () => unwrap(api.GET("/admin/activities/{code}", { params: { path: { code } } })),
  });

export const supportRosterQueryOptions = (month: string | undefined) =>
  queryOptions({
    queryKey: [...adminKey, "cafeteria-support", month ?? null] as const,
    queryFn: () => unwrap(api.GET("/admin/cafeteria-support", { params: { query: month ? { month } : {} } })),
  });

// Admin changes touch what every other screen shows, so the whole cache is refreshed rather than guessed at.
function useAdminMutation<TInput, TResult>(send: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export const useSaveEmployeeLeave = () =>
  useAdminMutation(({ employeeId, date, attendance }: { employeeId: number; date: string; attendance: Attendance }) =>
    unwrap(
      api.PUT("/admin/employees/{employeeId}/leave/{date}", {
        params: { path: { employeeId, date } },
        body: { attendance },
      }),
    ),
  );

export const useRegisterEmployee = () =>
  useAdminMutation((body: components["schemas"]["EmployeeRegistration"]) =>
    unwrap(api.POST("/admin/employees", { body })),
  );

export const useChangeWorkGroup = (id: number) =>
  useAdminMutation((workGroupCode: string) =>
    unwrap(api.PUT("/admin/employees/{id}/work-group", { params: { path: { id } }, body: { workGroupCode } })),
  );

export const useResetPassword = (id: number) =>
  useAdminMutation((password: string) =>
    unwrap(api.PUT("/admin/employees/{id}/password", { params: { path: { id } }, body: { password } })),
  );

export const useSaveTraining = (id: number) =>
  useAdminMutation((body: { startDate: string; endDate: string }) =>
    unwrap(api.POST("/admin/employees/{id}/trainings", { params: { path: { id } }, body })),
  );

export const useRetireEmployee = (id: number) =>
  useAdminMutation(() => unwrap(api.POST("/admin/employees/{id}/retirement", { params: { path: { id } } })));

export const useSaveHoliday = () =>
  useAdminMutation(({ date, name }: { date: string; name: string }) =>
    unwrap(api.PUT("/admin/holidays/{date}", { params: { path: { date } }, body: { name } })),
  );

export const useRemoveHoliday = () =>
  useAdminMutation((date: string) => unwrap(api.DELETE("/admin/holidays/{date}", { params: { path: { date } } })));

export const useToggleMember = (code: string) =>
  useAdminMutation(({ employeeId, member }: { employeeId: number; member: boolean }) =>
    member
      ? unwrap(api.PUT("/admin/activities/{code}/members/{employeeId}", { params: { path: { code, employeeId } } }))
      : unwrap(api.DELETE("/admin/activities/{code}/members/{employeeId}", { params: { path: { code, employeeId } } })),
  );

export const useSaveSupportRoster = (month: string) =>
  useAdminMutation((days: { date: string; employeeIds: number[] }[]) =>
    unwrap(api.PUT("/admin/cafeteria-support/{month}", { params: { path: { month } }, body: { days } })),
  );
