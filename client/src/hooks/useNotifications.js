import { useEffect } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notificationUseCases } from "../container";

const KEY = ["notifications"];
const TICKETS_KEY = ["tickets"]; // the HR Tickets page's list (see useTickets)
const COUNT_KEY = [...KEY, "unread-count"];
const LIST_KEY = [...KEY, "list"];
const PAGE_SIZE = 20;

/**
 * The bell's data: the unread count, the latest notifications (loaded only while `open`), and the actions that
 * mark them read. A socket keeps it live: each pushed notification refreshes both, and a new ticket or a
 * ticket's new status also refreshes the HR Tickets list. Mount it once, inside the
 * navbar, so there is a single connection for the signed-in administrator.
 */
export function useNotifications({ open }) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });
    // A new ticket also belongs on the HR Tickets page, if it is open.
    const refreshTickets = () => queryClient.invalidateQueries({ queryKey: TICKETS_KEY });
    return notificationUseCases.subscribe({
      onNew: (notification) => {
        refresh();
        if (notification.requiredPermission === "tickets:view") refreshTickets();
      },
      // Another administrator moved a ticket to a new status.
      onTicketChange: refreshTickets,
      // Anything raised while the connection was down was never pushed.
      onConnect: () => {
        refresh();
        refreshTickets();
      },
    });
  }, [queryClient]);

  const unread = useQuery({ queryKey: COUNT_KEY, queryFn: notificationUseCases.unreadCount });

  const list = useQuery({
    queryKey: LIST_KEY,
    queryFn: () => notificationUseCases.listPage({ page: 1, pageSize: PAGE_SIZE }),
    enabled: open,
  });

  const onSettled = () => queryClient.invalidateQueries({ queryKey: KEY });
  const markAsRead = useMutation({ mutationFn: notificationUseCases.markAsRead, onSettled });
  const markAllAsRead = useMutation({ mutationFn: notificationUseCases.markAllAsRead, onSettled });

  return {
    unreadCount: unread.data ?? 0,
    notifications: list.data?.items ?? [],
    isLoading: list.isLoading,
    isError: list.isError,
    markAsRead: markAsRead.mutate,
    markAllAsRead: markAllAsRead.mutate,
  };
}

/**
 * One page for the Notifications page. It shares the bell's cache keys, so the bell's socket (mounted in the
 * navbar of the same screen) keeps this list live too.
 */
export function useNotificationPage(page) {
  const queryClient = useQueryClient();
  const unread = useQuery({ queryKey: COUNT_KEY, queryFn: notificationUseCases.unreadCount });
  const list = useQuery({
    queryKey: [...KEY, "page", page],
    queryFn: () => notificationUseCases.listPage({ page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });

  const onSettled = () => queryClient.invalidateQueries({ queryKey: KEY });
  const markAsRead = useMutation({ mutationFn: notificationUseCases.markAsRead, onSettled });
  const markAllAsRead = useMutation({ mutationFn: notificationUseCases.markAllAsRead, onSettled });

  return {
    notifications: list.data?.items ?? [],
    total: list.data?.total ?? 0,
    pageSize: PAGE_SIZE,
    unreadCount: unread.data ?? 0,
    isLoading: list.isLoading,
    isError: list.isError,
    markAsRead: markAsRead.mutate,
    markAllAsRead: markAllAsRead.mutate,
  };
}
