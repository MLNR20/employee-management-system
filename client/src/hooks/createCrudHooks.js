import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/**
 * Builds the TanStack Query hooks for one entity from its CRUD use cases.
 * Mutations invalidate everything under the entity's key, so lists and open
 * items refetch on their own after a change.
 *
 * @param {string} key cache key, e.g. "employees"
 * @param {{list: Function, listPage: Function, get: Function, add: Function, update: Function, remove: Function}} crud
 * @param {string[]} [alsoStale] other keys whose data includes this entity's, refetched after an update
 */
export const createCrudHooks = (key, crud, alsoStale = []) => {
  const useInvalidate = () => {
    const queryClient = useQueryClient();
    return () => Promise.all([key, ...alsoStale].map((stale) => queryClient.invalidateQueries({ queryKey: [stale] })));
  };

  return {
    useList: () => useQuery({ queryKey: [key], queryFn: crud.list }),

    // One page from the server. The previous page stays on screen while the next one loads.
    usePage: (params) =>
      useQuery({
        queryKey: [key, "page", params],
        queryFn: () => crud.listPage(params),
        placeholderData: keepPreviousData,
      }),

    useOne: (id) =>
      useQuery({ queryKey: [key, id], queryFn: () => crud.get(id), enabled: Boolean(id) }),

    useCreate: () => {
      const invalidate = useInvalidate();
      return useMutation({ mutationFn: crud.add, onSuccess: invalidate });
    },

    useUpdate: () => {
      const invalidate = useInvalidate();
      return useMutation({
        mutationFn: ({ id, data }) => crud.update(id, data),
        onSuccess: invalidate,
      });
    },

    useRemove: () => {
      const invalidate = useInvalidate();
      return useMutation({ mutationFn: crud.remove, onSuccess: invalidate });
    },
  };
};
